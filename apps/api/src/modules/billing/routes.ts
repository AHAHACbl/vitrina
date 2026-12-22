import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  billingCycleSchema,
  planCodeSchema,
  uuidSchema,
} from "@vitrina/shared";
import { getClientIp, requireStoreAccess } from "../../lib/auth.js";
import { parseBody } from "../../lib/errors.js";
import {
  renderB2bInvoiceHtml,
  renderUpdDocumentHtml,
} from "./document-generator.js";
import {
  cancelStoreSubscription,
  changeStorePlan,
  createB2bInvoice,
  getBillingInvoiceWithStore,
  getStoreBillingOverview,
  payBillingInvoice,
  reactivateStoreSubscription,
  simulateSubscriptionDunning,
} from "./service.js";

const storeParamsSchema = z.object({
  storeId: uuidSchema,
});

const invoiceParamsSchema = z.object({
  storeId: uuidSchema,
  invoiceId: uuidSchema,
});

const subscriptionPaymentProviderSchema = z.enum([
  "yookassa",
  "tkassa",
  "sbp",
  "invoice_b2b",
]);

const changePlanBodySchema = z.object({
  planCode: planCodeSchema,
  billingCycle: billingCycleSchema.default("monthly"),
  paymentProvider: subscriptionPaymentProviderSchema.default("yookassa"),
  returnUrl: z.string().url("Укажите корректный URL возврата").optional(),
  instantSandboxPay: z.boolean().default(false),
  savePaymentMethod: z.boolean().default(true),
});

const payInvoiceBodySchema = z.object({
  paymentProvider: subscriptionPaymentProviderSchema.default("yookassa"),
  returnUrl: z.string().url("Укажите корректный URL возврата").optional(),
  instantSandboxPay: z.boolean().default(false),
  confirmBankTransfer: z.boolean().default(false),
  savePaymentMethod: z.boolean().default(true),
});

const b2bInvoiceBodySchema = z.object({
  planCode: planCodeSchema,
  billingCycle: billingCycleSchema.default("monthly"),
  legalName: z.string().trim().min(3, "Укажите наименование юрлица или ИП").max(255).optional(),
  inn: z.string().trim().max(12).optional(),
  kpp: z.string().trim().max(9).optional(),
  legalAddress: z.string().trim().max(500).optional(),
  saveRequisitesToStore: z.boolean().default(true),
});

const documentQuerySchema = z.object({
  kind: z.enum(["invoice", "upd"]).default("invoice"),
});

const cancelBodySchema = z.object({
  immediate: z.boolean().default(false),
  reason: z.string().trim().max(500).optional(),
});

const simulateDunningBodySchema = z.object({
  mode: z
    .enum(["fail_once", "exhaust_and_suspend", "recover"])
    .default("fail_once"),
  reason: z.string().trim().max(500).optional(),
});

export async function registerBillingRoutes(
  app: FastifyInstance,
): Promise<void> {
  // GET /api/stores/:storeId/billing
  app.get("/api/stores/:storeId/billing", async (request) => {
    const { storeId } = parseBody(storeParamsSchema, request.params);
    await requireStoreAccess(request, storeId);
    return getStoreBillingOverview(storeId);
  });

  // POST /api/stores/:storeId/billing/change-plan
  app.post("/api/stores/:storeId/billing/change-plan", async (request, reply) => {
    const { storeId } = parseBody(storeParamsSchema, request.params);
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    const body = parseBody(changePlanBodySchema, request.body ?? {});

    const result = await changeStorePlan({
      storeId,
      planCode: body.planCode,
      billingCycle: body.billingCycle,
      paymentProvider: body.paymentProvider,
      returnUrl: body.returnUrl,
      instantSandboxPay: body.instantSandboxPay,
      savePaymentMethod: body.savePaymentMethod,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      ipAddress: getClientIp(request),
    });

    return reply.status(201).send(result);
  });

  // POST /api/stores/:storeId/billing/invoices/:invoiceId/pay
  app.post(
    "/api/stores/:storeId/billing/invoices/:invoiceId/pay",
    async (request) => {
      const { storeId, invoiceId } = parseBody(
        invoiceParamsSchema,
        request.params,
      );
      const { auth } = await requireStoreAccess(request, storeId, [
        "owner",
        "admin",
      ]);
      const body = parseBody(payInvoiceBodySchema, request.body ?? {});

      return payBillingInvoice({
        storeId,
        invoiceId,
        paymentProvider: body.paymentProvider,
        returnUrl: body.returnUrl,
        instantSandboxPay: body.instantSandboxPay,
        confirmBankTransfer: body.confirmBankTransfer,
        savePaymentMethod: body.savePaymentMethod,
        actorUserId: auth.userId,
        actorEmail: auth.email,
      });
    },
  );

  // POST /api/stores/:storeId/billing/b2b-invoice
  app.post(
    "/api/stores/:storeId/billing/b2b-invoice",
    async (request, reply) => {
      const { storeId } = parseBody(storeParamsSchema, request.params);
      const { auth } = await requireStoreAccess(request, storeId, [
        "owner",
        "admin",
      ]);
      const body = parseBody(b2bInvoiceBodySchema, request.body ?? {});

      const result = await createB2bInvoice({
        storeId,
        planCode: body.planCode,
        billingCycle: body.billingCycle,
        legalName: body.legalName,
        inn: body.inn,
        kpp: body.kpp,
        legalAddress: body.legalAddress,
        saveRequisitesToStore: body.saveRequisitesToStore,
        actorUserId: auth.userId,
        actorEmail: auth.email,
        ipAddress: getClientIp(request),
      });

      return reply.status(201).send(result);
    },
  );

  // GET /api/stores/:storeId/billing/invoices/:invoiceId/document?kind=invoice|upd
  app.get(
    "/api/stores/:storeId/billing/invoices/:invoiceId/document",
    async (request, reply) => {
      const { storeId, invoiceId } = parseBody(
        invoiceParamsSchema,
        request.params,
      );
      const { kind } = parseBody(documentQuerySchema, request.query ?? {});
      await requireStoreAccess(request, storeId);

      const { invoice, store } = await getBillingInvoiceWithStore(
        storeId,
        invoiceId,
      );
      const html =
        kind === "upd"
          ? renderUpdDocumentHtml(invoice, store)
          : renderB2bInvoiceHtml(invoice, store);

      return reply
        .header("Content-Type", "text/html; charset=utf-8")
        .header("Cache-Control", "no-store")
        .send(html);
    },
  );

  // POST /api/stores/:storeId/billing/cancel
  app.post("/api/stores/:storeId/billing/cancel", async (request) => {
    const { storeId } = parseBody(storeParamsSchema, request.params);
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    const body = parseBody(cancelBodySchema, request.body ?? {});

    const subscription = await cancelStoreSubscription({
      storeId,
      immediate: body.immediate,
      reason: body.reason,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      ipAddress: getClientIp(request),
    });

    return {
      subscription,
      message: body.immediate
        ? "Подписка немедленно отменена."
        : "Автопродление отключено. Подписка останется активной до конца оплаченного периода.",
    };
  });

  // POST /api/stores/:storeId/billing/reactivate
  app.post("/api/stores/:storeId/billing/reactivate", async (request) => {
    const { storeId } = parseBody(storeParamsSchema, request.params);
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);

    const subscription = await reactivateStoreSubscription({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      ipAddress: getClientIp(request),
    });

    return {
      subscription,
      message: "Подписка и автоматическое продление успешно возобновлены.",
    };
  });

  // POST /api/stores/:storeId/billing/simulate-dunning
  app.post("/api/stores/:storeId/billing/simulate-dunning", async (request) => {
    const { storeId } = parseBody(storeParamsSchema, request.params);
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    const body = parseBody(simulateDunningBodySchema, request.body ?? {});

    return simulateSubscriptionDunning({
      storeId,
      mode: body.mode,
      reason: body.reason,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      ipAddress: getClientIp(request),
    });
  });
}
