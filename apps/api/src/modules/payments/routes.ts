import { randomBytes, timingSafeEqual } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  and,
  billingInvoices,
  eq,
  fiscalReceipts,
  getDb,
  orderItems,
  orders,
  paymentProviderConfigs,
  stores,
  type BillingInvoiceRow,
  type OrderRow,
} from "@vitrina/db";
import {
  PAYMENT_PROVIDERS_CATALOG,
  fiscalProviderCodeSchema,
  paymentProviderCodeSchema,
  taxSystemSchema,
  upsertPaymentProviderConfigSchema,
  uuidSchema,
  vatCodeSchema,
  type PaymentProviderCode,
} from "@vitrina/shared";
import { getClientIp, requireStoreAccess } from "../../lib/auth.js";
import { env } from "../../lib/env.js";
import { badRequest, forbidden, notFound, parseBody, unauthorized } from "../../lib/errors.js";
import { renderFiscalReceiptHtml } from "../billing/document-generator.js";
import {
  confirmBillingInvoicePayment,
  handleBillingInvoicePaymentFailure,
} from "../billing/service.js";
import { verifyTkassaWebhookToken } from "../billing/tkassa.client.js";
import {
  generateSandboxSbpQrPayload,
  yookassaValueToKopecks,
} from "../billing/yookassa.client.js";
import {
  confirmOrderPayment,
  decryptPaymentCredentials,
  failOrderPayment,
  getFiscalReceiptWithStore,
  getStorePlatformFeesSummary,
  issueFiscalReceipt,
  listStoreFiscalReceipts,
  listStorePaymentProviders,
  upsertStorePaymentProvider,
} from "./service.js";

const storeParamsSchema = z.object({
  storeId: uuidSchema,
});

const providerParamsSchema = z.object({
  storeId: uuidSchema,
  providerCode: paymentProviderCodeSchema,
});

const receiptParamsSchema = z.object({
  storeId: uuidSchema,
  receiptId: uuidSchema,
});

const publicReceiptParamsSchema = z.object({
  receiptId: uuidSchema,
});

const receiptsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

const sandboxParamsSchema = z.object({
  externalPaymentId: z.string().trim().min(3).max(128),
});

const upsertProviderBodySchema = z.object({
  displayName: z.string().trim().min(2).max(120).optional(),
  isEnabled: z.boolean(),
  isSandbox: z.boolean().default(true),
  credentials: z.record(z.string(), z.string()).optional(),
  fiscalProvider: fiscalProviderCodeSchema.default("yookassa_54fz"),
  taxSystem: taxSystemSchema.default("usn_income"),
  defaultVatCode: vatCodeSchema.default(1),
  sortOrder: z.number().int().min(0).max(100).default(0),
});

const sandboxCompleteBodySchema = z.object({
  method: z.enum(["bank_card", "sbp"]).default("bank_card"),
  cardBrand: z.string().trim().max(32).default("Мир"),
  cardLast4: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "Укажите 4 последние цифры карты")
    .default("4421"),
  savePaymentMethod: z.boolean().default(true),
});

const sandboxFailBodySchema = z.object({
  reason: z
    .string()
    .trim()
    .max(300)
    .default("Отклонено банком-эмитентом (тестовый отказ)"),
});

const yookassaWebhookSchema = z.object({
  type: z.literal("notification"),
  event: z.enum([
    "payment.succeeded",
    "payment.waiting_for_capture",
    "payment.canceled",
    "refund.succeeded",
  ]),
  object: z.object({
    id: z.string().min(1),
    status: z.string().optional(),
    payment_id: z.string().optional(),
    amount: z
      .object({
        value: z.string(),
        currency: z.string().default("RUB"),
      })
      .optional(),
    payment_method: z
      .object({
        id: z.string().optional(),
        type: z.string().optional(),
        saved: z.boolean().optional(),
        title: z.string().optional(),
        card: z
          .object({
            last4: z.string().optional(),
            card_type: z.string().optional(),
          })
          .optional(),
      })
      .optional(),
    cancellation_details: z
      .object({
        party: z.string().optional(),
        reason: z.string().optional(),
      })
      .optional(),
    metadata: z.record(z.string(), z.string()).optional(),
  }),
});

type SandboxPaymentTarget =
  | { kind: "order"; order: OrderRow; storeName: string; storeSlug: string }
  | {
      kind: "billing_invoice";
      invoice: BillingInvoiceRow;
      storeName: string;
      storeSlug: string;
    };

const SANDBOX_PAYMENT_PREFIXES = [
  "yk_sbx_",
  "tk_sbx_",
  "vp_sbx_",
  "sbp_sbx_",
  "sbx_",
] as const;

function isSandboxPaymentId(externalPaymentId: string): boolean {
  return SANDBOX_PAYMENT_PREFIXES.some((prefix) =>
    externalPaymentId.startsWith(prefix),
  );
}

function verifySecretTimingSafe(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

function assertSandboxEnvironmentAndId(externalPaymentId: string): void {
  if (
    process.env["NODE_ENV"] === "production" &&
    process.env["ALLOW_SANDBOX_PAYMENTS"] !== "true"
  ) {
    throw forbidden(
      "Тестовые платёжные эндпоинты отключены в production-окружении.",
    );
  }

  if (!isSandboxPaymentId(externalPaymentId)) {
    throw forbidden(
      "Операция разрешена только для тестовых платежей песочницы.",
    );
  }
}

async function assertSandboxTargetAllowed(
  target: SandboxPaymentTarget,
): Promise<void> {
  if (target.kind === "order") {
    const { order } = target;
    if (
      order.paymentProvider === "cod" ||
      order.paymentProvider === "invoice_b2b"
    ) {
      throw forbidden(
        "Выбранный способ оплаты не поддерживает тестовый режим песочницы.",
      );
    }

    const db = await getDb();
    const [providerConfig] = await db
      .select({ isSandbox: paymentProviderConfigs.isSandbox })
      .from(paymentProviderConfigs)
      .where(
        and(
          eq(paymentProviderConfigs.storeId, order.storeId),
          eq(paymentProviderConfigs.providerCode, order.paymentProvider),
        ),
      )
      .limit(1);

    if (providerConfig) {
      if (!providerConfig.isSandbox) {
        throw forbidden(
          "Тестовое подтверждение запрещено: провайдер работает в боевом режиме.",
        );
      }
    } else if (order.paymentProvider !== "vitrina_pay") {
      throw forbidden(
        "Тестовое подтверждение запрещено: провайдер не настроен в режиме песочницы.",
      );
    }
    return;
  }

  if (process.env["VITRINA_PAY_SANDBOX"] === "false") {
    throw forbidden(
      "Режим песочницы для оплаты подписок отключён конфигурацией платформы.",
    );
  }
}

async function findTargetByExternalPaymentId(
  externalPaymentId: string,
): Promise<SandboxPaymentTarget | null> {
  const db = await getDb();

  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.externalPaymentId, externalPaymentId))
    .limit(1);

  if (order) {
    const [store] = await db
      .select({ name: stores.name, slug: stores.slug })
      .from(stores)
      .where(eq(stores.id, order.storeId))
      .limit(1);

    return {
      kind: "order",
      order,
      storeName: store?.name ?? "Магазин Витрины",
      storeSlug: store?.slug ?? "",
    };
  }

  const [invoice] = await db
    .select()
    .from(billingInvoices)
    .where(eq(billingInvoices.externalPaymentId, externalPaymentId))
    .limit(1);

  if (invoice) {
    const [store] = await db
      .select({ name: stores.name, slug: stores.slug })
      .from(stores)
      .where(eq(stores.id, invoice.storeId))
      .limit(1);

    return {
      kind: "billing_invoice",
      invoice,
      storeName: store?.name ?? "Витрина SaaS",
      storeSlug: store?.slug ?? "",
    };
  }

  return null;
}

async function resolveTargetByOrderOrInvoiceId(
  orderOrInvoiceId: string,
): Promise<SandboxPaymentTarget | null> {
  if (!uuidSchema.safeParse(orderOrInvoiceId).success) {
    return null;
  }

  const db = await getDb();
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderOrInvoiceId))
    .limit(1);

  if (order) {
    const [store] = await db
      .select({ name: stores.name, slug: stores.slug })
      .from(stores)
      .where(eq(stores.id, order.storeId))
      .limit(1);

    return {
      kind: "order",
      order,
      storeName: store?.name ?? "Магазин Витрины",
      storeSlug: store?.slug ?? "",
    };
  }

  const [invoice] = await db
    .select()
    .from(billingInvoices)
    .where(eq(billingInvoices.id, orderOrInvoiceId))
    .limit(1);

  if (invoice) {
    const [store] = await db
      .select({ name: stores.name, slug: stores.slug })
      .from(stores)
      .where(eq(stores.id, invoice.storeId))
      .limit(1);

    return {
      kind: "billing_invoice",
      invoice,
      storeName: store?.name ?? "Витрина SaaS",
      storeSlug: store?.slug ?? "",
    };
  }

  return null;
}

async function recordExternalOrderRefund(
  order: OrderRow,
  refundAmountKopecks: number,
  reason: string,
): Promise<void> {
  const db = await getDb();
  const isFullRefund = refundAmountKopecks >= order.totalKopecks;

  if (order.paymentStatus === "refunded") {
    return;
  }

  const [updatedOrder] = await db
    .update(orders)
    .set({
      paymentStatus: isFullRefund ? "refunded" : "partially_refunded",
      status: isFullRefund ? "refunded" : order.status,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, order.id))
    .returning();

  const providerMeta = PAYMENT_PROVIDERS_CATALOG[order.paymentProvider];
  if (!providerMeta.supportsFiscal54Fz) {
    return;
  }

  const [existingRefundReceipt] = await db
    .select()
    .from(fiscalReceipts)
    .where(
      and(
        eq(fiscalReceipts.orderId, order.id),
        eq(fiscalReceipts.receiptType, "sell_refund"),
      ),
    )
    .limit(1);

  if (existingRefundReceipt) {
    return;
  }

  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, order.storeId))
    .limit(1);

  if (!store) return;

  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id));

  await issueFiscalReceipt({
    store,
    order: updatedOrder ?? order,
    orderItems: items,
    receiptType: "sell_refund",
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    amountKopecks: refundAmountKopecks > 0 ? refundAmountKopecks : order.totalKopecks,
    fiscalProvider: "yookassa_54fz",
    taxSystem: store.taxSystem,
  });
  void reason;
}

export async function registerPaymentRoutes(
  app: FastifyInstance,
): Promise<void> {
  // ==========================================================================
  // Merchant Storefront Payment Providers, 54-ФЗ Receipts & Platform Fees
  // ==========================================================================

  // GET /api/stores/:storeId/payments/providers
  app.get("/api/stores/:storeId/payments/providers", async (request) => {
    const { storeId } = parseBody(storeParamsSchema, request.params);
    await requireStoreAccess(request, storeId);
    const providers = await listStorePaymentProviders(storeId);
    return { providers };
  });

  // PUT /api/stores/:storeId/payments/providers/:providerCode
  app.put(
    "/api/stores/:storeId/payments/providers/:providerCode",
    async (request) => {
      const { storeId, providerCode } = parseBody(
        providerParamsSchema,
        request.params,
      );
      const { auth } = await requireStoreAccess(request, storeId, [
        "owner",
        "admin",
      ]);

      const rawBody = parseBody(upsertProviderBodySchema, request.body ?? {});
      const validated = parseBody(upsertPaymentProviderConfigSchema, {
        ...rawBody,
        providerCode,
      });

      const provider = await upsertStorePaymentProvider({
        storeId,
        input: validated,
        actorUserId: auth.userId,
        actorEmail: auth.email,
        ipAddress: getClientIp(request),
      });

      return { provider };
    },
  );

  // GET /api/stores/:storeId/payments/receipts
  app.get("/api/stores/:storeId/payments/receipts", async (request) => {
    const { storeId } = parseBody(storeParamsSchema, request.params);
    const { limit } = parseBody(receiptsQuerySchema, request.query ?? {});
    await requireStoreAccess(request, storeId);

    const receipts = await listStoreFiscalReceipts(storeId, limit);
    return {
      receipts: receipts.map((r) => ({
        ...r,
        htmlUrl: `/api/stores/${storeId}/payments/receipts/${r.id}/html`,
        publicUrl: `/api/public/receipts/${r.id}`,
      })),
    };
  });

  // GET /api/stores/:storeId/payments/receipts/:receiptId/html
  app.get(
    "/api/stores/:storeId/payments/receipts/:receiptId/html",
    async (request, reply) => {
      const { storeId, receiptId } = parseBody(
        receiptParamsSchema,
        request.params,
      );
      await requireStoreAccess(request, storeId);

      const { receipt, store } = await getFiscalReceiptWithStore(
        receiptId,
        storeId,
      );
      const html = renderFiscalReceiptHtml(receipt, store);

      return reply
        .header("Content-Type", "text/html; charset=utf-8")
        .header("Cache-Control", "no-store")
        .send(html);
    },
  );

  // GET /api/public/receipts/:receiptId (buyer-facing 54-ФЗ receipt link)
  app.get("/api/public/receipts/:receiptId", async (request, reply) => {
    const { receiptId } = parseBody(publicReceiptParamsSchema, request.params);
    const { receipt, store } = await getFiscalReceiptWithStore(receiptId);
    const html = renderFiscalReceiptHtml(receipt, store);

    return reply
      .header("Content-Type", "text/html; charset=utf-8")
      .header("Cache-Control", "public, max-age=300")
      .send(html);
  });

  // GET /api/stores/:storeId/payments/fees
  app.get("/api/stores/:storeId/payments/fees", async (request) => {
    const { storeId } = parseBody(storeParamsSchema, request.params);
    await requireStoreAccess(request, storeId);
    return getStorePlatformFeesSummary(storeId);
  });

  // ==========================================================================
  // Sandbox Interactive Payment Endpoints (E2E testing without live keys)
  // ==========================================================================

  // GET /api/payments/sandbox/:externalPaymentId
  app.get("/api/payments/sandbox/:externalPaymentId", async (request) => {
    const { externalPaymentId } = parseBody(sandboxParamsSchema, request.params);
    assertSandboxEnvironmentAndId(externalPaymentId);

    const target = await findTargetByExternalPaymentId(externalPaymentId);
    if (!target) {
      throw notFound("Тестовый платёж не найден.");
    }
    await assertSandboxTargetAllowed(target);

    if (target.kind === "order") {
      const { order, storeName, storeSlug } = target;
      return {
        kind: "order",
        externalPaymentId,
        orderId: order.id,
        reference: order.orderNumber,
        storeId: order.storeId,
        storeName,
        storeSlug,
        provider: order.paymentProvider,
        amountKopecks: order.totalKopecks,
        currency: order.currency,
        description: `Заказ ${order.orderNumber} в магазине «${storeName}»`,
        status: order.paymentStatus,
        alreadyPaid: order.paymentStatus === "paid",
        customerEmail: order.customerEmail,
        customerName: order.customerName,
        sbpQrPayload: generateSandboxSbpQrPayload(
          order.totalKopecks,
          externalPaymentId,
        ),
        returnUrl: `${env.webUrl}/s/${storeSlug}/track/${encodeURIComponent(order.orderNumber)}`,
      };
    }

    const { invoice, storeName, storeSlug } = target;
    const provider: PaymentProviderCode = externalPaymentId.startsWith("tk_")
      ? "tkassa"
      : "yookassa";

    return {
      kind: "billing_invoice",
      externalPaymentId,
      invoiceId: invoice.id,
      reference: invoice.invoiceNumber,
      storeId: invoice.storeId,
      storeName,
      storeSlug,
      provider,
      amountKopecks: invoice.amountKopecks,
      currency: invoice.currency,
      description: invoice.description,
      status: invoice.status,
      alreadyPaid: invoice.status === "paid",
      sbpQrPayload: generateSandboxSbpQrPayload(
        invoice.amountKopecks,
        externalPaymentId,
      ),
      returnUrl: `${env.webUrl}/admin/billing?invoiceId=${invoice.id}`,
    };
  });

  // POST /api/payments/sandbox/:externalPaymentId/complete
  app.post(
    "/api/payments/sandbox/:externalPaymentId/complete",
    async (request) => {
      const { externalPaymentId } = parseBody(
        sandboxParamsSchema,
        request.params,
      );
      assertSandboxEnvironmentAndId(externalPaymentId);
      const body = parseBody(sandboxCompleteBodySchema, request.body ?? {});

      const target = await findTargetByExternalPaymentId(externalPaymentId);
      if (!target) {
        throw notFound("Тестовый платёж не найден.");
      }
      await assertSandboxTargetAllowed(target);

      if (target.kind === "order") {
        const result = await confirmOrderPayment({
          orderId: target.order.id,
          externalPaymentId,
        });

        return {
          kind: "order",
          status: "succeeded",
          alreadyPaid: result.alreadyPaid,
          order: result.order,
          platformFee: result.platformFee,
          fiscalReceipt: result.fiscalReceipt,
          receiptUrl: result.fiscalReceipt
            ? `/api/public/receipts/${result.fiscalReceipt.id}`
            : null,
          returnUrl: `${env.webUrl}/s/${target.storeSlug}/track/${encodeURIComponent(result.order.orderNumber)}`,
        };
      }

      const isTkassa = externalPaymentId.startsWith("tk_");
      const recurringProvider: "yookassa" | "tkassa" = isTkassa
        ? "tkassa"
        : "yookassa";

      const recurringToken =
        body.savePaymentMethod && body.method !== "sbp"
          ? {
              provider: recurringProvider,
              token: isTkassa
                ? `rbl_sbx_${randomBytes(8).toString("hex")}`
                : `pm_sbx_${randomBytes(8).toString("hex")}`,
              label: `${body.cardBrand} •••• ${body.cardLast4}`,
              isSandbox: true,
            }
          : null;

      const result = await confirmBillingInvoicePayment({
        invoiceId: target.invoice.id,
        externalPaymentId,
        paymentProvider: body.method === "sbp" ? "sbp" : recurringProvider,
        recurringToken,
        issueReceipt: true,
      });

      return {
        kind: "billing_invoice",
        status: "succeeded",
        alreadyPaid: result.alreadyPaid,
        invoice: result.invoice,
        subscription: result.subscription,
        fiscalReceipt: result.fiscalReceipt,
        receiptUrl: result.fiscalReceipt
          ? `/api/public/receipts/${result.fiscalReceipt.id}`
          : null,
        returnUrl: `${env.webUrl}/admin/billing?invoiceId=${result.invoice.id}`,
      };
    },
  );

  // POST /api/payments/sandbox/:externalPaymentId/fail
  app.post("/api/payments/sandbox/:externalPaymentId/fail", async (request) => {
    const { externalPaymentId } = parseBody(sandboxParamsSchema, request.params);
    assertSandboxEnvironmentAndId(externalPaymentId);
    const body = parseBody(sandboxFailBodySchema, request.body ?? {});

    const target = await findTargetByExternalPaymentId(externalPaymentId);
    if (!target) {
      throw notFound("Тестовый платёж не найден.");
    }
    await assertSandboxTargetAllowed(target);

    if (target.kind === "order") {
      const order = await failOrderPayment({
        orderId: target.order.id,
        externalPaymentId,
        reason: body.reason,
      });

      return {
        kind: "order",
        status: "failed",
        order,
        reason: body.reason,
      };
    }

    const failed = await handleBillingInvoicePaymentFailure({
      invoiceId: target.invoice.id,
      externalPaymentId,
      reason: body.reason,
    });

    return {
      kind: "billing_invoice",
      status: "failed",
      invoice: failed.invoice,
      subscription: failed.subscription,
      storeSuspended: failed.storeSuspended,
      reason: body.reason,
    };
  });

  // ==========================================================================
  // Real Production Webhooks: ЮKassa v3 & Т-Касса v2
  // ==========================================================================

  // POST /api/webhooks/yookassa
  app.post("/api/webhooks/yookassa", async (request) => {
    const expectedSecret = process.env["YOOKASSA_WEBHOOK_SECRET"]?.trim() ?? "";
    const isProduction = process.env["NODE_ENV"] === "production";

    if (isProduction && expectedSecret.length === 0) {
      throw unauthorized(
        "Секрет вебхука ЮKassa (YOOKASSA_WEBHOOK_SECRET) не настроен в production-окружении.",
      );
    }

    if (expectedSecret.length > 0) {
      const rawHeader =
        request.headers["x-yookassa-webhook-secret"] ??
        request.headers["x-webhook-secret"];
      const provided = typeof rawHeader === "string" ? rawHeader.trim() : "";

      if (!provided || !verifySecretTimingSafe(provided, expectedSecret)) {
        throw unauthorized(
          "Некорректный или отсутствующий секрет вебхука ЮKassa.",
        );
      }
    }

    const payload = parseBody(yookassaWebhookSchema, request.body);
    const obj = payload.object;
    const meta = obj.metadata ?? {};

    if (payload.event === "refund.succeeded") {
      const paymentId = obj.payment_id ?? obj.id;
      const target = await findTargetByExternalPaymentId(paymentId);
      if (target?.kind === "order") {
        const refundKopecks = obj.amount
          ? yookassaValueToKopecks(obj.amount.value)
          : target.order.totalKopecks;
        await recordExternalOrderRefund(
          target.order,
          refundKopecks,
          "Возврат подтверждён ЮKassa",
        );
      }
      return { ok: true, event: payload.event };
    }

    // Resolve target order or billing invoice
    let target = await findTargetByExternalPaymentId(obj.id);
    if (!target && meta["invoiceId"]) {
      target = await resolveTargetByOrderOrInvoiceId(meta["invoiceId"]);
    }
    if (!target && meta["orderId"]) {
      target = await resolveTargetByOrderOrInvoiceId(meta["orderId"]);
    }

    if (!target) {
      return { ok: true, ignored: true, reason: "entity_not_found" };
    }

    if (payload.event === "payment.succeeded") {
      if (target.kind === "order") {
        await confirmOrderPayment({
          orderId: target.order.id,
          externalPaymentId: obj.id,
        });
      } else {
        const pm = obj.payment_method;
        const cardLabel = pm?.card?.last4
          ? `${pm.card.card_type === "Mir" ? "Мир" : (pm.card.card_type ?? "Карта")} •••• ${pm.card.last4}`
          : (pm?.title ?? "ЮKassa");

        const recurringToken =
          pm?.saved && pm.id
            ? {
                provider: "yookassa" as const,
                token: pm.id,
                label: cardLabel,
                isSandbox: obj.id.startsWith("yk_sbx_"),
              }
            : null;

        await confirmBillingInvoicePayment({
          invoiceId: target.invoice.id,
          externalPaymentId: obj.id,
          paymentProvider: pm?.type === "sbp" ? "sbp" : "yookassa",
          recurringToken,
          issueReceipt: true,
        });
      }
    } else if (payload.event === "payment.canceled") {
      const reason =
        obj.cancellation_details?.reason ?? "Платёж отменён в ЮKassa";
      if (target.kind === "order") {
        await failOrderPayment({
          orderId: target.order.id,
          externalPaymentId: obj.id,
          reason,
        });
      } else {
        await handleBillingInvoicePaymentFailure({
          invoiceId: target.invoice.id,
          externalPaymentId: obj.id,
          reason,
        });
      }
    }

    return { ok: true, event: payload.event };
  });

  // POST /api/webhooks/tkassa
  app.post("/api/webhooks/tkassa", async (request, reply) => {
    const rawBody = request.body;
    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      throw badRequest("Некорректное тело уведомления Т-Касса.");
    }

    const body = rawBody as Record<string, unknown>;
    const paymentId =
      body["PaymentId"] !== undefined && body["PaymentId"] !== null
        ? String(body["PaymentId"])
        : "";
    const orderIdStr =
      typeof body["OrderId"] === "string" ? body["OrderId"].trim() : "";
    const status =
      typeof body["Status"] === "string" ? body["Status"].trim().toUpperCase() : "";

    if (!paymentId && !orderIdStr) {
      throw badRequest("В уведомлении Т-Касса отсутствует PaymentId и OrderId.");
    }

    let target = paymentId
      ? await findTargetByExternalPaymentId(paymentId)
      : null;
    if (!target && orderIdStr) {
      target = await resolveTargetByOrderOrInvoiceId(orderIdStr);
    }

    // Resolve terminal password for SHA-256 Token verification
    let password = process.env["TKASSA_PASSWORD"]?.trim() ?? "";
    if (target?.kind === "order") {
      const db = await getDb();
      const [config] = await db
        .select()
        .from(paymentProviderConfigs)
        .where(
          and(
            eq(paymentProviderConfigs.storeId, target.order.storeId),
            eq(paymentProviderConfigs.providerCode, "tkassa"),
          ),
        )
        .limit(1);
      const creds = decryptPaymentCredentials(config);
      if (creds?.["password"]) {
        password = creds["password"].trim();
      }
    }

    if (!password) {
      throw unauthorized(
        "Не удалось проверить подпись Т-Касса: пароль терминала не настроен.",
      );
    }

    if (!verifyTkassaWebhookToken(body, password)) {
      throw unauthorized("Неверная SHA-256 подпись Token уведомления Т-Касса.");
    }

    if (target) {
      const amountKopecks =
        typeof body["Amount"] === "number"
          ? Math.round(body["Amount"])
          : Number.parseInt(String(body["Amount"] ?? "0"), 10) || 0;

      if (status === "CONFIRMED") {
        if (target.kind === "order") {
          await confirmOrderPayment({
            orderId: target.order.id,
            externalPaymentId: paymentId || undefined,
          });
        } else {
          const rebillId =
            body["RebillId"] !== undefined && body["RebillId"] !== null
              ? String(body["RebillId"]).trim()
              : "";
          const pan =
            typeof body["Pan"] === "string" && body["Pan"].length >= 4
              ? body["Pan"].slice(-4)
              : "7789";

          const recurringToken =
            rebillId.length > 0
              ? {
                  provider: "tkassa" as const,
                  token: rebillId,
                  label: `Т-Банк •••• ${pan}`,
                  isSandbox: paymentId.startsWith("tk_sbx_"),
                }
              : null;

          await confirmBillingInvoicePayment({
            invoiceId: target.invoice.id,
            externalPaymentId: paymentId || undefined,
            paymentProvider: "tkassa",
            recurringToken,
            issueReceipt: true,
          });
        }
      } else if (
        status === "REJECTED" ||
        status === "AUTH_FAIL" ||
        status === "DEADLINE_EXPIRED" ||
        status === "CANCELED"
      ) {
        const reason = `Т-Касса отклонила платёж (${status}, код ${String(body["ErrorCode"] ?? "unknown")})`;
        if (target.kind === "order") {
          await failOrderPayment({
            orderId: target.order.id,
            externalPaymentId: paymentId || undefined,
            reason,
          });
        } else {
          await handleBillingInvoicePaymentFailure({
            invoiceId: target.invoice.id,
            externalPaymentId: paymentId || undefined,
            reason,
          });
        }
      } else if (status === "REFUNDED" || status === "PARTIAL_REFUNDED") {
        if (target.kind === "order") {
          await recordExternalOrderRefund(
            target.order,
            amountKopecks > 0 ? amountKopecks : target.order.totalKopecks,
            `Возврат подтверждён Т-Касса (${status})`,
          );
        }
      }
    }

    // Official T-Kassa v2 specification requires literal "OK" text response with HTTP 200
    return reply
      .status(200)
      .header("Content-Type", "text/plain; charset=utf-8")
      .send("OK");
  });
}
