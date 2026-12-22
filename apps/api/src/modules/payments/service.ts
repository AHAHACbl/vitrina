import { randomInt } from "node:crypto";
import {
  and,
  desc,
  eq,
  fiscalReceipts,
  getDb,
  orderItems,
  orders,
  paymentProviderConfigs,
  platformFeeLedger,
  stores,
  subscriptions,
  type BillingInvoiceRow,
  type FiscalReceiptItemJson,
  type FiscalReceiptPayloadJson,
  type FiscalReceiptRow,
  type FiscalReceiptType,
  type OrderItemRow,
  type OrderRow,
  type PaymentProviderConfigRow,
  type PlatformFeeLedgerRow,
  type StoreRow,
} from "@vitrina/db";
import {
  PAYMENT_PROVIDERS_CATALOG,
  PAYMENT_PROVIDER_LIST,
  calculatePlatformFeeKopecks,
  decryptJson,
  encryptJson,
  maskSecret,
  type FiscalProviderCode,
  type PaymentProviderCode,
  type PaymentProviderMeta,
  type PlanCode,
  type TaxSystem,
  type UpsertPaymentProviderConfigInput,
  type VatCode,
} from "@vitrina/shared";
import { recordAuditLog } from "../../lib/auth.js";
import { env } from "../../lib/env.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { dispatchStoreWebhooks } from "../../lib/webhooks.js";
import { PLATFORM_SUPPLIER_REQUISITES } from "../billing/document-generator.js";
import {
  cancelTkassaPayment,
  initTkassaPayment,
  type TkassaCredentials,
  type TkassaReceipt54Fz,
} from "../billing/tkassa.client.js";
import {
  createYookassaPayment,
  createYookassaRefund,
  type YookassaCredentials,
  type YookassaReceipt54Fz,
} from "../billing/yookassa.client.js";

// ============================================================================
// Types
// ============================================================================

export interface PaymentProviderView {
  providerCode: PaymentProviderCode;
  meta: PaymentProviderMeta;
  configId: string | null;
  displayName: string;
  isEnabled: boolean;
  isSandbox: boolean;
  hasCredentials: boolean;
  credentialsMask: string | null;
  maskedFields: Record<string, string>;
  fiscalProvider: FiscalProviderCode;
  taxSystem: TaxSystem;
  defaultVatCode: VatCode;
  sortOrder: number;
  updatedAt: string | null;
}

export interface InitiateOrderPaymentParams {
  store: StoreRow;
  order: OrderRow;
  items: readonly OrderItemRow[];
  returnUrl?: string;
}

export interface InitiateOrderPaymentResult {
  orderId: string;
  provider: PaymentProviderCode;
  externalPaymentId: string | null;
  paymentUrl: string | null;
  sbpQrPayload: string | null;
  isSandbox: boolean;
  status: string;
  instructions?: string;
}

export interface ConfirmOrderPaymentParams {
  orderId?: string;
  externalPaymentId?: string;
  paidAt?: Date;
}

export interface ConfirmOrderPaymentResult {
  order: OrderRow;
  fiscalReceipt: FiscalReceiptRow | null;
  platformFee: AccruePlatformFeeResult;
  alreadyPaid: boolean;
}

export interface RefundOrderPaymentParams {
  storeId: string;
  orderId: string;
  amountKopecks: number;
  reason?: string;
  actorUserId?: string | null;
  actorEmail?: string | null;
  ipAddress?: string | null;
}

export interface RefundOrderPaymentResult {
  order: OrderRow;
  externalRefundId: string | null;
  amountKopecks: number;
  isFullRefund: boolean;
  fiscalReceipt: FiscalReceiptRow | null;
}

export interface IssueFiscalReceiptParams {
  store: StoreRow;
  order?: OrderRow | null;
  orderItems?: readonly OrderItemRow[];
  billingInvoice?: BillingInvoiceRow | null;
  receiptType: FiscalReceiptType;
  customerEmail?: string | null;
  customerPhone?: string | null;
  amountKopecks?: number;
  fiscalProvider?: FiscalProviderCode;
  taxSystem?: TaxSystem;
}

export interface AccruePlatformFeeParams {
  storeId: string;
  orderId: string;
  orderAmountKopecks: number;
  paymentProvider: PaymentProviderCode;
}

export interface AccruePlatformFeeResult {
  planCode: PlanCode;
  feeRateBps: number;
  feeAmountKopecks: number;
  ledgerEntry: PlatformFeeLedgerRow | null;
}

// ============================================================================
// Credential Helpers (Never leak plaintext secrets!)
// ============================================================================

function computeCredentialsSummaryMask(
  providerCode: PaymentProviderCode,
  credentials: Record<string, string>,
): { summaryMask: string | null; maskedFields: Record<string, string> } {
  const meta = PAYMENT_PROVIDERS_CATALOG[providerCode];
  const maskedFields: Record<string, string> = {};
  const parts: string[] = [];

  for (const field of meta.credentialFields) {
    const raw = credentials[field.key]?.trim();
    if (!raw) continue;
    const display = field.secret ? maskSecret(raw) : raw;
    maskedFields[field.key] = display;
    parts.push(`${field.key}: ${display}`);
  }

  for (const [key, value] of Object.entries(credentials)) {
    if (key in maskedFields) continue;
    const raw = value.trim();
    if (!raw) continue;
    maskedFields[key] = maskSecret(raw);
    parts.push(`${key}: ${maskedFields[key]}`);
  }

  return {
    summaryMask: parts.length > 0 ? parts.join(" • ").slice(0, 120) : null,
    maskedFields,
  };
}

function decryptMaskedFields(
  providerCode: PaymentProviderCode,
  encryptedCredentials: string | null,
): Record<string, string> {
  if (!encryptedCredentials) {
    return {};
  }
  try {
    const decrypted = decryptJson<Record<string, string>>(encryptedCredentials);
    return computeCredentialsSummaryMask(providerCode, decrypted).maskedFields;
  } catch {
    return {};
  }
}

export function decryptPaymentCredentials(
  config: PaymentProviderConfigRow | null | undefined,
): Record<string, string> | null {
  if (!config?.encryptedCredentials) {
    return null;
  }
  try {
    return decryptJson<Record<string, string>>(config.encryptedCredentials);
  } catch {
    return null;
  }
}

function extractYookassaCredentials(
  creds: Record<string, string> | null,
): YookassaCredentials | null {
  if (!creds) return null;
  const shopId = creds["shopId"]?.trim();
  const secretKey = creds["secretKey"]?.trim();
  if (!shopId || !secretKey) return null;
  return { shopId, secretKey };
}

function extractTkassaCredentials(
  creds: Record<string, string> | null,
): TkassaCredentials | null {
  if (!creds) return null;
  const terminalKey = creds["terminalKey"]?.trim();
  const password = creds["password"]?.trim();
  if (!terminalKey || !password) return null;
  return { terminalKey, password };
}

// ============================================================================
// Payment Provider Configuration CRUD
// ============================================================================

export async function listStorePaymentProviders(
  storeId: string,
): Promise<PaymentProviderView[]> {
  const db = await getDb();
  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }

  const rows = await db
    .select()
    .from(paymentProviderConfigs)
    .where(eq(paymentProviderConfigs.storeId, storeId));

  const byCode = new Map<PaymentProviderCode, PaymentProviderConfigRow>();
  for (const row of rows) {
    byCode.set(row.providerCode, row);
  }

  return PAYMENT_PROVIDER_LIST.map((meta, idx) => {
    const existing = byCode.get(meta.code);
    const maskedFields = existing
      ? decryptMaskedFields(meta.code, existing.encryptedCredentials)
      : {};

    return {
      providerCode: meta.code,
      meta,
      configId: existing?.id ?? null,
      displayName: existing?.displayName ?? meta.shortName,
      isEnabled: existing?.isEnabled ?? false,
      isSandbox: existing?.isSandbox ?? meta.supportsSandbox,
      hasCredentials: Boolean(existing?.encryptedCredentials),
      credentialsMask: existing?.credentialsMask ?? null,
      maskedFields,
      fiscalProvider:
        existing?.fiscalProvider ??
        (meta.supportsFiscal54Fz ? "yookassa_54fz" : "none"),
      taxSystem: existing?.taxSystem ?? store.taxSystem,
      defaultVatCode: existing?.defaultVatCode ?? store.defaultVatCode,
      sortOrder: existing?.sortOrder ?? idx,
      updatedAt: existing?.updatedAt.toISOString() ?? null,
    };
  }).sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function upsertStorePaymentProvider(params: {
  storeId: string;
  input: UpsertPaymentProviderConfigInput;
  actorUserId?: string | null;
  actorEmail?: string | null;
  ipAddress?: string | null;
}): Promise<PaymentProviderView> {
  const db = await getDb();
  const { storeId, input } = params;

  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }

  const meta = PAYMENT_PROVIDERS_CATALOG[input.providerCode];

  const [existing] = await db
    .select()
    .from(paymentProviderConfigs)
    .where(
      and(
        eq(paymentProviderConfigs.storeId, storeId),
        eq(paymentProviderConfigs.providerCode, input.providerCode),
      ),
    )
    .limit(1);

  let encryptedCredentials = existing?.encryptedCredentials ?? null;
  let credentialsMask = existing?.credentialsMask ?? null;

  if (input.credentials !== undefined) {
    // Merge with existing credentials so blank secret inputs don't wipe saved keys
    const existingDecrypted = decryptPaymentCredentials(existing) ?? {};
    const merged: Record<string, string> = { ...existingDecrypted };
    for (const [key, value] of Object.entries(input.credentials)) {
      const trimmed = value.trim();
      if (trimmed.length > 0 && !trimmed.includes("••••")) {
        merged[key] = trimmed;
      }
    }

    if (Object.keys(merged).length > 0) {
      encryptedCredentials = encryptJson(merged);
      credentialsMask = computeCredentialsSummaryMask(
        input.providerCode,
        merged,
      ).summaryMask;
    } else {
      encryptedCredentials = null;
      credentialsMask = null;
    }
  }

  const now = new Date();
  const displayName = input.displayName?.trim() || existing?.displayName || meta.shortName;

  let saved: PaymentProviderConfigRow;
  if (existing) {
    const [updated] = await db
      .update(paymentProviderConfigs)
      .set({
        displayName,
        isEnabled: input.isEnabled,
        isSandbox: input.isSandbox,
        encryptedCredentials,
        credentialsMask,
        fiscalProvider: input.fiscalProvider,
        taxSystem: input.taxSystem,
        defaultVatCode: input.defaultVatCode,
        sortOrder: input.sortOrder,
        updatedAt: now,
      })
      .where(eq(paymentProviderConfigs.id, existing.id))
      .returning();

    if (!updated) {
      throw notFound("Не удалось обновить настройки платёжного провайдера.");
    }
    saved = updated;
  } else {
    const [inserted] = await db
      .insert(paymentProviderConfigs)
      .values({
        storeId,
        providerCode: input.providerCode,
        displayName,
        isEnabled: input.isEnabled,
        isSandbox: input.isSandbox,
        encryptedCredentials,
        credentialsMask,
        fiscalProvider: input.fiscalProvider,
        taxSystem: input.taxSystem,
        defaultVatCode: input.defaultVatCode,
        sortOrder: input.sortOrder,
      })
      .returning();

    if (!inserted) {
      throw badRequest("Не удалось сохранить настройки платёжного провайдера.");
    }
    saved = inserted;
  }

  await recordAuditLog({
    storeId,
    actorUserId: params.actorUserId ?? null,
    actorEmail: params.actorEmail ?? null,
    action: "payment_provider.updated",
    entityType: "payment_provider_config",
    entityId: saved.id,
    metadata: {
      providerCode: saved.providerCode,
      isEnabled: saved.isEnabled,
      isSandbox: saved.isSandbox,
      fiscalProvider: saved.fiscalProvider,
      credentialsMask: saved.credentialsMask,
    },
    ipAddress: params.ipAddress ?? null,
  });

  return {
    providerCode: meta.code,
    meta,
    configId: saved.id,
    displayName: saved.displayName,
    isEnabled: saved.isEnabled,
    isSandbox: saved.isSandbox,
    hasCredentials: Boolean(saved.encryptedCredentials),
    credentialsMask: saved.credentialsMask,
    maskedFields: decryptMaskedFields(meta.code, saved.encryptedCredentials),
    fiscalProvider: saved.fiscalProvider,
    taxSystem: saved.taxSystem,
    defaultVatCode: saved.defaultVatCode,
    sortOrder: saved.sortOrder,
    updatedAt: saved.updatedAt.toISOString(),
  };
}

// ============================================================================
// 54-ФЗ Fiscal Receipt Engine
// ============================================================================

const OFD_META_BY_PROVIDER: Readonly<
  Record<FiscalProviderCode, { ofdName: string; baseUrl: string }>
> = {
  yookassa_54fz: {
    ofdName: "Платформа ОФД",
    baseUrl: "https://lk.platformaofd.ru/web/noauth/cheque",
  },
  atol_online: {
    ofdName: "Первый ОФД (АТОЛ Онлайн)",
    baseUrl: "https://consumer.1-ofd.ru/v1",
  },
  cloudkassir: {
    ofdName: "Такском ОФД (CloudKassir)",
    baseUrl: "https://receipt.taxcom.ru/v01/show",
  },
  orange_data: {
    ofdName: "ОФД.ру (Orange Data)",
    baseUrl: "https://ofd.ru/check",
  },
  none: {
    ofdName: "Без ОФД",
    baseUrl: "https://vitrina.ru",
  },
};

function generateFiscalStorageNumber(storeId: string): string {
  // Stable realistic 16-digit ФН number starting with 72814405
  let hash = 0;
  for (let i = 0; i < storeId.length; i += 1) {
    hash = (hash * 31 + storeId.charCodeAt(i)) % 90_000_000;
  }
  const suffix = String(10_000_000 + Math.abs(hash)).slice(0, 8);
  return `72814405${suffix}`;
}

function buildAdjustedFiscalItems(
  rawItems: FiscalReceiptItemJson[],
  targetTotalKopecks: number,
  fallbackTitle: string,
  fallbackVat: VatCode,
  isService: boolean,
): FiscalReceiptItemJson[] {
  const safeTarget = Math.max(0, Math.round(targetTotalKopecks));
  if (rawItems.length === 0) {
    return [
      {
        name: fallbackTitle,
        sku: isService ? "SERVICE" : "ORDER",
        quantity: 1,
        priceKopecks: safeTarget,
        sumKopecks: safeTarget,
        vatCode: fallbackVat,
        paymentMethod: isService ? "full_payment" : "full_prepayment",
        paymentSubject: isService ? "service" : "commodity",
      },
    ];
  }

  const rawSum = rawItems.reduce((acc, item) => acc + item.sumKopecks, 0);
  if (rawSum === safeTarget || rawSum <= 0) {
    return rawItems;
  }

  // Proportionally scale item sums (e.g. promo code discount) so sum strictly equals targetTotalKopecks
  const ratio = safeTarget / rawSum;
  let running = 0;
  return rawItems.map((item, idx) => {
    const isLast = idx === rawItems.length - 1;
    const adjustedSum = isLast
      ? Math.max(0, safeTarget - running)
      : Math.max(0, Math.round(item.sumKopecks * ratio));
    running += adjustedSum;
    const adjustedUnit =
      item.quantity > 0 ? Math.round(adjustedSum / item.quantity) : adjustedSum;
    return {
      ...item,
      priceKopecks: adjustedUnit,
      sumKopecks: adjustedSum,
    };
  });
}

export async function issueFiscalReceipt(
  params: IssueFiscalReceiptParams,
): Promise<FiscalReceiptRow> {
  const db = await getDb();
  const { store, order, billingInvoice, receiptType } = params;

  const isSubscription = receiptType === "subscription";
  const isRefund = receiptType === "sell_refund";

  const amountKopecks =
    params.amountKopecks ??
    (isSubscription
      ? (billingInvoice?.amountKopecks ?? 0)
      : (order?.totalKopecks ?? 0));

  const customerEmail =
    params.customerEmail ??
    order?.customerEmail ??
    store.contactEmail ??
    "billing@vitrina.ru";

  const customerPhone =
    params.customerPhone ?? order?.customerPhone ?? store.contactPhone ?? undefined;

  const fiscalProvider: FiscalProviderCode =
    params.fiscalProvider ?? "yookassa_54fz";

  const taxSystem: TaxSystem = isSubscription
    ? "osn"
    : (params.taxSystem ?? store.taxSystem ?? "usn_income");

  let items: FiscalReceiptItemJson[];

  if (isSubscription && billingInvoice) {
    const invoiceLines =
      Array.isArray(billingInvoice.lineItems) && billingInvoice.lineItems.length > 0
        ? billingInvoice.lineItems
        : [
            {
              title: billingInvoice.description,
              quantity: 1,
              unitPriceKopecks: billingInvoice.amountKopecks,
              totalKopecks: billingInvoice.amountKopecks,
            },
          ];

    const rawSubItems: FiscalReceiptItemJson[] = invoiceLines
      .filter((line) => line.totalKopecks > 0)
      .map((line, idx) => ({
        name: line.title.slice(0, 128),
        sku: `SUB-${idx + 1}`,
        quantity: Math.max(1, line.quantity),
        priceKopecks: line.unitPriceKopecks,
        sumKopecks: line.totalKopecks,
        vatCode: 4 as VatCode, // НДС 20% for SaaS LLC
        paymentMethod: "full_payment",
        paymentSubject: "service",
      }));

    items = buildAdjustedFiscalItems(
      rawSubItems,
      amountKopecks,
      billingInvoice.description,
      4,
      true,
    );
  } else {
    const sourceItems = params.orderItems ?? [];
    const isPartialRefund =
      isRefund && order !== null && order !== undefined && amountKopecks < order.totalKopecks;

    if (isPartialRefund) {
      items = [
        {
          name: `Частичный возврат по заказу ${order.orderNumber}`,
          sku: `REFUND-${order.orderNumber}`,
          quantity: 1,
          priceKopecks: amountKopecks,
          sumKopecks: amountKopecks,
          vatCode: store.defaultVatCode,
          paymentMethod: "full_prepayment",
          paymentSubject: "commodity",
        },
      ];
    } else {
      const rawOrderItems: FiscalReceiptItemJson[] = sourceItems.map((item) => ({
        name: item.variantTitle
          ? `${item.title} (${item.variantTitle})`.slice(0, 128)
          : item.title.slice(0, 128),
        sku: item.sku,
        quantity: item.quantity,
        priceKopecks: item.unitPriceKopecks,
        sumKopecks: item.totalPriceKopecks,
        vatCode: item.vatCode,
        paymentMethod: "full_prepayment",
        paymentSubject: "commodity",
      }));

      if (order && order.deliveryKopecks > 0) {
        rawOrderItems.push({
          name: "Доставка заказа",
          sku: "DELIVERY",
          quantity: 1,
          priceKopecks: order.deliveryKopecks,
          sumKopecks: order.deliveryKopecks,
          vatCode: store.defaultVatCode,
          paymentMethod: "full_prepayment",
          paymentSubject: "service",
        });
      }

      items = buildAdjustedFiscalItems(
        rawOrderItems,
        amountKopecks,
        order ? `Заказ ${order.orderNumber}` : "Оплата заказа",
        store.defaultVatCode,
        false,
      );
    }
  }

  const payload: FiscalReceiptPayloadJson = {
    inn: isSubscription
      ? PLATFORM_SUPPLIER_REQUISITES.inn
      : (store.inn ?? "7700000000"),
    legalName: isSubscription
      ? PLATFORM_SUPPLIER_REQUISITES.shortName
      : (store.legalName ?? store.name),
    customerEmail,
    ...(customerPhone ? { customerPhone } : {}),
    taxSystem,
    items,
    totalKopecks: amountKopecks,
  };

  const fn = isSubscription
    ? "7281440500100001"
    : generateFiscalStorageNumber(store.id);
  const fd = String(randomInt(15_000, 99_999));
  const fpd = String(randomInt(1_000_000_000, 4_294_967_295));
  const ofdMeta = OFD_META_BY_PROVIDER[fiscalProvider];
  const ofdReceiptUrl = `${ofdMeta.baseUrl}?fn=${fn}&fd=${fd}&fp=${fpd}`;
  const issuedAt = new Date();

  const [created] = await db
    .insert(fiscalReceipts)
    .values({
      storeId: store.id,
      orderId: order?.id ?? null,
      billingInvoiceId: billingInvoice?.id ?? null,
      provider: fiscalProvider,
      receiptType,
      status: "issued",
      amountKopecks,
      taxSystem,
      fiscalDocumentNumber: fd,
      fiscalStorageNumber: fn,
      fiscalSign: fpd,
      ofdName: ofdMeta.ofdName,
      ofdReceiptUrl,
      payload,
      issuedAt,
    })
    .returning();

  if (!created) {
    throw badRequest("Не удалось сформировать кассовый чек 54-ФЗ.");
  }

  return created;
}

// ============================================================================
// Platform Transaction Fee Accrual
// ============================================================================

export async function accruePlatformFeeForOrder(
  params: AccruePlatformFeeParams,
): Promise<AccruePlatformFeeResult> {
  const db = await getDb();
  const { storeId, orderId, orderAmountKopecks, paymentProvider } = params;

  const [sub] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.storeId, storeId))
    .limit(1);

  const planCode: PlanCode = sub?.planCode ?? "starter";
  const providerMeta = PAYMENT_PROVIDERS_CATALOG[paymentProvider];

  // 0% for Vitrina Pay, COD, and B2B bank transfer; plan bps for external online gateways
  const { feeRateBps, feeAmountKopecks } = providerMeta.platformFeeApplies
    ? calculatePlatformFeeKopecks(orderAmountKopecks, planCode, paymentProvider)
    : { feeRateBps: 0, feeAmountKopecks: 0 };

  // Idempotency: reuse existing ledger row for this order if already accrued
  const [existing] = await db
    .select()
    .from(platformFeeLedger)
    .where(
      and(
        eq(platformFeeLedger.storeId, storeId),
        eq(platformFeeLedger.orderId, orderId),
      ),
    )
    .limit(1);

  if (existing) {
    return {
      planCode,
      feeRateBps: existing.feeRateBps,
      feeAmountKopecks: existing.feeAmountKopecks,
      ledgerEntry: existing,
    };
  }

  await db
    .update(orders)
    .set({
      platformFeeKopecks: feeAmountKopecks,
      updatedAt: new Date(),
    })
    .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId)));

  let ledgerEntry: PlatformFeeLedgerRow | null = null;
  if (feeAmountKopecks > 0) {
    const [inserted] = await db
      .insert(platformFeeLedger)
      .values({
        storeId,
        orderId,
        paymentProvider,
        orderAmountKopecks,
        feeRateBps,
        feeAmountKopecks,
        status: "accrued",
      })
      .returning();
    ledgerEntry = inserted ?? null;
  }

  return {
    planCode,
    feeRateBps,
    feeAmountKopecks,
    ledgerEntry,
  };
}

// ============================================================================
// Order Payment Lifecycle: Initiate / Confirm / Fail / Refund
// ============================================================================

function buildOrderYookassaReceipt(
  store: StoreRow,
  order: OrderRow,
  items: readonly OrderItemRow[],
  taxSystem: TaxSystem,
): YookassaReceipt54Fz {
  const mapped: FiscalReceiptItemJson[] = items.map((item) => ({
    name: item.variantTitle
      ? `${item.title} (${item.variantTitle})`
      : item.title,
    sku: item.sku,
    quantity: item.quantity,
    priceKopecks: item.unitPriceKopecks,
    sumKopecks: item.totalPriceKopecks,
    vatCode: item.vatCode,
    paymentMethod: "full_prepayment",
    paymentSubject: "commodity",
  }));

  if (order.deliveryKopecks > 0) {
    mapped.push({
      name: "Доставка заказа",
      sku: "DELIVERY",
      quantity: 1,
      priceKopecks: order.deliveryKopecks,
      sumKopecks: order.deliveryKopecks,
      vatCode: store.defaultVatCode,
      paymentMethod: "full_prepayment",
      paymentSubject: "service",
    });
  }

  const adjusted = buildAdjustedFiscalItems(
    mapped,
    order.totalKopecks,
    `Заказ ${order.orderNumber}`,
    store.defaultVatCode,
    false,
  );

  return {
    taxSystem,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    customerFullName: order.customerName,
    items: adjusted.map((i) => ({
      description: i.name,
      quantity: i.quantity,
      amountKopecks: i.priceKopecks,
      vatCode: i.vatCode,
      paymentMode: i.paymentMethod,
      paymentSubject: i.paymentSubject,
    })),
  };
}

function buildOrderTkassaReceipt(
  store: StoreRow,
  order: OrderRow,
  items: readonly OrderItemRow[],
  taxSystem: TaxSystem,
): TkassaReceipt54Fz {
  const ykReceipt = buildOrderYookassaReceipt(store, order, items, taxSystem);
  return {
    taxSystem: ykReceipt.taxSystem,
    email: ykReceipt.customerEmail,
    phone: ykReceipt.customerPhone,
    items: ykReceipt.items.map((item) => ({
      name: item.description,
      priceKopecks: item.amountKopecks,
      quantity: item.quantity,
      amountKopecks: item.amountKopecks * item.quantity,
      vatCode: item.vatCode,
      paymentMethod: item.paymentMode,
      paymentObject: item.paymentSubject,
    })),
  };
}

export async function initiateOrderPayment(
  params: InitiateOrderPaymentParams,
): Promise<InitiateOrderPaymentResult> {
  const db = await getDb();
  const { store, order, items } = params;
  const returnUrl =
    params.returnUrl ??
    `${env.webUrl}/s/${store.slug}/track/${encodeURIComponent(order.orderNumber)}`;

  const [providerConfig] = await db
    .select()
    .from(paymentProviderConfigs)
    .where(
      and(
        eq(paymentProviderConfigs.storeId, store.id),
        eq(paymentProviderConfigs.providerCode, order.paymentProvider),
      ),
    )
    .limit(1);

  if (order.paymentProvider === "cod") {
    return {
      orderId: order.id,
      provider: "cod",
      externalPaymentId: null,
      paymentUrl: null,
      sbpQrPayload: null,
      isSandbox: false,
      status: "pending",
      instructions:
        "Оплата при получении заказа в пункте выдачи или курьеру (наличными либо банковской картой).",
    };
  }

  if (order.paymentProvider === "invoice_b2b") {
    const externalPaymentId = `b2b_${order.orderNumber}`;
    await db
      .update(orders)
      .set({ externalPaymentId, updatedAt: new Date() })
      .where(eq(orders.id, order.id));

    return {
      orderId: order.id,
      provider: "invoice_b2b",
      externalPaymentId,
      paymentUrl: null,
      sbpQrPayload: null,
      isSandbox: false,
      status: "pending",
      instructions:
        "Счёт на безналичную оплату будет направлен на указанный e-mail. Заказ будет подтверждён после поступления средств.",
    };
  }

  const decryptedCreds = decryptPaymentCredentials(providerConfig);
  const isSandbox = providerConfig ? providerConfig.isSandbox : true;
  const taxSystem = providerConfig?.taxSystem ?? store.taxSystem;
  const fiscalEnabled = (providerConfig?.fiscalProvider ?? "yookassa_54fz") !== "none";
  const description = `Заказ ${order.orderNumber} в магазине «${store.name}»`;

  if (order.paymentProvider === "tkassa") {
    const tkResult = await initTkassaPayment({
      orderId: order.id,
      amountKopecks: order.totalKopecks,
      description,
      successUrl: returnUrl,
      failUrl: returnUrl,
      notificationUrl: `${env.apiUrl}/api/webhooks/tkassa`,
      receipt54Fz: fiscalEnabled
        ? buildOrderTkassaReceipt(store, order, items, taxSystem)
        : undefined,
      data: {
        kind: "order",
        orderId: order.id,
        storeId: store.id,
        orderNumber: order.orderNumber,
      },
      isSandbox,
      credentials: extractTkassaCredentials(decryptedCreds),
    });

    await db
      .update(orders)
      .set({
        externalPaymentId: tkResult.paymentId,
        paymentUrl: tkResult.confirmationUrl,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id));

    return {
      orderId: order.id,
      provider: "tkassa",
      externalPaymentId: tkResult.paymentId,
      paymentUrl: tkResult.confirmationUrl,
      sbpQrPayload: tkResult.sbpQrPayload,
      isSandbox: tkResult.isSandbox,
      status: tkResult.status,
    };
  }

  // vitrina_pay, yookassa, sbp -> ЮKassa v3 adapter (live or sandbox)
  const ykResult = await createYookassaPayment({
    amountKopecks: order.totalKopecks,
    description,
    returnUrl,
    paymentMethodType: order.paymentProvider === "sbp" ? "sbp" : "bank_card",
    receipt54Fz: fiscalEnabled
      ? buildOrderYookassaReceipt(store, order, items, taxSystem)
      : undefined,
    metadata: {
      kind: "order",
      orderId: order.id,
      storeId: store.id,
      orderNumber: order.orderNumber,
    },
    idempotenceKey: `order-${order.id}-${order.totalKopecks}`,
    isSandbox,
    credentials:
      order.paymentProvider === "yookassa"
        ? extractYookassaCredentials(decryptedCreds)
        : null,
  });

  await db
    .update(orders)
    .set({
      externalPaymentId: ykResult.id,
      paymentUrl: ykResult.confirmationUrl,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, order.id));

  return {
    orderId: order.id,
    provider: order.paymentProvider,
    externalPaymentId: ykResult.id,
    paymentUrl: ykResult.confirmationUrl,
    sbpQrPayload: ykResult.sbpQrPayload,
    isSandbox: ykResult.isSandbox,
    status: ykResult.status,
  };
}

export async function confirmOrderPayment(
  params: ConfirmOrderPaymentParams,
): Promise<ConfirmOrderPaymentResult> {
  const db = await getDb();

  let order: OrderRow | undefined;
  if (params.orderId) {
    const [found] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, params.orderId))
      .limit(1);
    order = found;
  } else if (params.externalPaymentId) {
    const [found] = await db
      .select()
      .from(orders)
      .where(eq(orders.externalPaymentId, params.externalPaymentId))
      .limit(1);
    order = found;
  }

  if (!order) {
    throw notFound("Заказ для подтверждения оплаты не найден.");
  }

  // Idempotent return if already paid
  if (order.paymentStatus === "paid") {
    const [existingReceipt] = await db
      .select()
      .from(fiscalReceipts)
      .where(
        and(
          eq(fiscalReceipts.orderId, order.id),
          eq(fiscalReceipts.receiptType, "sell"),
        ),
      )
      .orderBy(desc(fiscalReceipts.createdAt))
      .limit(1);

    const fee = await accruePlatformFeeForOrder({
      storeId: order.storeId,
      orderId: order.id,
      orderAmountKopecks: order.totalKopecks,
      paymentProvider: order.paymentProvider,
    });

    return {
      order,
      fiscalReceipt: existingReceipt ?? null,
      platformFee: fee,
      alreadyPaid: true,
    };
  }

  const paidAt = params.paidAt ?? new Date();
  const nextStatus = order.status === "new" ? "confirmed" : order.status;

  const [updatedOrder] = await db
    .update(orders)
    .set({
      paymentStatus: "paid",
      status: nextStatus,
      paidAt,
      externalPaymentId: params.externalPaymentId ?? order.externalPaymentId,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, order.id))
    .returning();

  const finalOrder = updatedOrder ?? order;

  // Accrue platform transaction fee (0% for Vitrina Pay & COD)
  const platformFee = await accruePlatformFeeForOrder({
    storeId: finalOrder.storeId,
    orderId: finalOrder.id,
    orderAmountKopecks: finalOrder.totalKopecks,
    paymentProvider: finalOrder.paymentProvider,
  });

  // Issue 54-ФЗ receipt if provider supports fiscalization
  let fiscalReceipt: FiscalReceiptRow | null = null;
  const providerMeta = PAYMENT_PROVIDERS_CATALOG[finalOrder.paymentProvider];
  const [providerConfig] = await db
    .select()
    .from(paymentProviderConfigs)
    .where(
      and(
        eq(paymentProviderConfigs.storeId, finalOrder.storeId),
        eq(paymentProviderConfigs.providerCode, finalOrder.paymentProvider),
      ),
    )
    .limit(1);

  const fiscalProvider =
    providerConfig?.fiscalProvider ??
    (providerMeta.supportsFiscal54Fz ? "yookassa_54fz" : "none");

  if (providerMeta.supportsFiscal54Fz && fiscalProvider !== "none") {
    const [store] = await db
      .select()
      .from(stores)
      .where(eq(stores.id, finalOrder.storeId))
      .limit(1);

    if (store) {
      const items = await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, finalOrder.id));

      fiscalReceipt = await issueFiscalReceipt({
        store,
        order: finalOrder,
        orderItems: items,
        receiptType: "sell",
        customerEmail: finalOrder.customerEmail,
        customerPhone: finalOrder.customerPhone,
        amountKopecks: finalOrder.totalKopecks,
        fiscalProvider,
        taxSystem: providerConfig?.taxSystem ?? store.taxSystem,
      });
    }
  }

  // Dispatch store webhook `order.paid`
  await dispatchStoreWebhooks(finalOrder.storeId, "order.paid", {
    orderId: finalOrder.id,
    orderNumber: finalOrder.orderNumber,
    status: finalOrder.status,
    paymentStatus: finalOrder.paymentStatus,
    paymentProvider: finalOrder.paymentProvider,
    totalKopecks: finalOrder.totalKopecks,
    platformFeeKopecks: platformFee.feeAmountKopecks,
    paidAt: paidAt.toISOString(),
    fiscalReceiptId: fiscalReceipt?.id ?? null,
    fiscalReceiptUrl: fiscalReceipt
      ? `/api/public/receipts/${fiscalReceipt.id}`
      : null,
  });

  return {
    order: {
      ...finalOrder,
      platformFeeKopecks: platformFee.feeAmountKopecks,
    },
    fiscalReceipt,
    platformFee,
    alreadyPaid: false,
  };
}

export async function failOrderPayment(params: {
  orderId?: string;
  externalPaymentId?: string;
  reason?: string;
}): Promise<OrderRow> {
  const db = await getDb();

  let order: OrderRow | undefined;
  if (params.orderId) {
    const [found] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, params.orderId))
      .limit(1);
    order = found;
  } else if (params.externalPaymentId) {
    const [found] = await db
      .select()
      .from(orders)
      .where(eq(orders.externalPaymentId, params.externalPaymentId))
      .limit(1);
    order = found;
  }

  if (!order) {
    throw notFound("Заказ для обновления статуса оплаты не найден.");
  }

  if (order.paymentStatus === "paid") {
    return order;
  }

  const noteSuffix = params.reason ? `Ошибка оплаты: ${params.reason}` : null;
  const internalNote = noteSuffix
    ? order.internalNote
      ? `${order.internalNote}\n${noteSuffix}`
      : noteSuffix
    : order.internalNote;

  const [updated] = await db
    .update(orders)
    .set({
      paymentStatus: "failed",
      internalNote,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, order.id))
    .returning();

  return updated ?? order;
}

export async function refundOrderPayment(
  params: RefundOrderPaymentParams,
): Promise<RefundOrderPaymentResult> {
  const db = await getDb();
  const { storeId, orderId, amountKopecks } = params;
  const reason = params.reason?.trim() || "Возврат по запросу покупателя";

  if (!Number.isInteger(amountKopecks) || amountKopecks <= 0) {
    throw badRequest("Сумма возврата должна быть положительным числом в копейках.");
  }

  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }

  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId)))
    .limit(1);

  if (!order) {
    throw notFound("Заказ не найден.");
  }

  if (
    order.paymentStatus !== "paid" &&
    order.paymentStatus !== "partially_refunded"
  ) {
    throw badRequest(
      "Возврат возможен только для оплаченных заказов.",
    );
  }

  // Sum prior refunds from sell_refund receipts to prevent over-refunding
  const priorRefundReceipts = await db
    .select({ amountKopecks: fiscalReceipts.amountKopecks })
    .from(fiscalReceipts)
    .where(
      and(
        eq(fiscalReceipts.storeId, storeId),
        eq(fiscalReceipts.orderId, orderId),
        eq(fiscalReceipts.receiptType, "sell_refund"),
      ),
    );

  const previouslyRefunded = priorRefundReceipts.reduce(
    (sum, r) => sum + r.amountKopecks,
    0,
  );
  const maxRefundable = Math.max(0, order.totalKopecks - previouslyRefunded);

  if (amountKopecks > maxRefundable) {
    throw badRequest(
      `Сумма возврата превышает доступный остаток к возврату (${(maxRefundable / 100).toFixed(2)} ₽).`,
    );
  }

  const [providerConfig] = await db
    .select()
    .from(paymentProviderConfigs)
    .where(
      and(
        eq(paymentProviderConfigs.storeId, storeId),
        eq(paymentProviderConfigs.providerCode, order.paymentProvider),
      ),
    )
    .limit(1);

  const decryptedCreds = decryptPaymentCredentials(providerConfig);
  const isSandbox = providerConfig ? providerConfig.isSandbox : true;
  const taxSystem = providerConfig?.taxSystem ?? store.taxSystem;

  let externalRefundId: string | null = null;
  if (order.externalPaymentId) {
    if (order.paymentProvider === "tkassa") {
      const cancelRes = await cancelTkassaPayment({
        paymentId: order.externalPaymentId,
        amountKopecks,
        isSandbox,
        credentials: extractTkassaCredentials(decryptedCreds),
      });
      externalRefundId = cancelRes.paymentId;
    } else if (
      order.paymentProvider === "yookassa" ||
      order.paymentProvider === "vitrina_pay" ||
      order.paymentProvider === "sbp"
    ) {
      const refundRes = await createYookassaRefund({
        paymentId: order.externalPaymentId,
        amountKopecks,
        description: `${reason} (заказ ${order.orderNumber})`,
        isSandbox,
        credentials:
          order.paymentProvider === "yookassa"
            ? extractYookassaCredentials(decryptedCreds)
            : null,
      });
      externalRefundId = refundRes.id;
    }
  }

  const totalRefunded = previouslyRefunded + amountKopecks;
  const isFullRefund = totalRefunded >= order.totalKopecks;
  const refundNote = `Возврат ${(amountKopecks / 100).toFixed(2)} ₽: ${reason}`;
  const updatedNote = order.internalNote
    ? `${order.internalNote}\n${refundNote}`
    : refundNote;

  const [updatedOrder] = await db
    .update(orders)
    .set({
      paymentStatus: isFullRefund ? "refunded" : "partially_refunded",
      status: isFullRefund ? "refunded" : order.status,
      internalNote: updatedNote,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, order.id))
    .returning();

  const finalOrder = updatedOrder ?? order;

  // Issue 54-ФЗ sell_refund receipt
  let fiscalReceipt: FiscalReceiptRow | null = null;
  const providerMeta = PAYMENT_PROVIDERS_CATALOG[order.paymentProvider];
  const fiscalProvider =
    providerConfig?.fiscalProvider ??
    (providerMeta.supportsFiscal54Fz ? "yookassa_54fz" : "none");

  if (providerMeta.supportsFiscal54Fz && fiscalProvider !== "none") {
    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));

    fiscalReceipt = await issueFiscalReceipt({
      store,
      order: finalOrder,
      orderItems: items,
      receiptType: "sell_refund",
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      amountKopecks,
      fiscalProvider,
      taxSystem,
    });
  }

  await recordAuditLog({
    storeId,
    actorUserId: params.actorUserId ?? null,
    actorEmail: params.actorEmail ?? null,
    action: "order.refunded",
    entityType: "order",
    entityId: order.id,
    metadata: {
      orderNumber: order.orderNumber,
      amountKopecks,
      reason,
      isFullRefund,
      externalRefundId,
      fiscalReceiptId: fiscalReceipt?.id ?? null,
    },
    ipAddress: params.ipAddress ?? null,
  });

  await dispatchStoreWebhooks(storeId, "order.refunded", {
    orderId: finalOrder.id,
    orderNumber: finalOrder.orderNumber,
    refundAmountKopecks: amountKopecks,
    totalRefundedKopecks: totalRefunded,
    isFullRefund,
    reason,
    externalRefundId,
    fiscalReceiptId: fiscalReceipt?.id ?? null,
  });

  return {
    order: finalOrder,
    externalRefundId,
    amountKopecks,
    isFullRefund,
    fiscalReceipt,
  };
}

// ============================================================================
// Query Helpers for Receipts & Platform Fee Ledger
// ============================================================================

export async function listStoreFiscalReceipts(
  storeId: string,
  limit = 50,
): Promise<FiscalReceiptRow[]> {
  const db = await getDb();
  return db
    .select()
    .from(fiscalReceipts)
    .where(eq(fiscalReceipts.storeId, storeId))
    .orderBy(desc(fiscalReceipts.createdAt))
    .limit(Math.min(200, Math.max(1, limit)));
}

export async function getFiscalReceiptWithStore(
  receiptId: string,
  storeId?: string,
): Promise<{ receipt: FiscalReceiptRow; store: StoreRow }> {
  const db = await getDb();
  const whereClause = storeId
    ? and(eq(fiscalReceipts.id, receiptId), eq(fiscalReceipts.storeId, storeId))
    : eq(fiscalReceipts.id, receiptId);

  const [receipt] = await db
    .select()
    .from(fiscalReceipts)
    .where(whereClause)
    .limit(1);

  if (!receipt) {
    throw notFound("Кассовый чек 54-ФЗ не найден.");
  }

  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, receipt.storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин для данного чека не найден.");
  }

  return { receipt, store };
}

export async function getStorePlatformFeesSummary(storeId: string): Promise<{
  entries: PlatformFeeLedgerRow[];
  totals: {
    accruedKopecks: number;
    invoicedKopecks: number;
    settledKopecks: number;
    totalKopecks: number;
    ordersCount: number;
  };
}> {
  const db = await getDb();
  const entries = await db
    .select()
    .from(platformFeeLedger)
    .where(eq(platformFeeLedger.storeId, storeId))
    .orderBy(desc(platformFeeLedger.createdAt))
    .limit(200);

  let accruedKopecks = 0;
  let invoicedKopecks = 0;
  let settledKopecks = 0;

  for (const row of entries) {
    if (row.status === "accrued") accruedKopecks += row.feeAmountKopecks;
    else if (row.status === "invoiced") invoicedKopecks += row.feeAmountKopecks;
    else if (row.status === "settled") settledKopecks += row.feeAmountKopecks;
  }

  return {
    entries,
    totals: {
      accruedKopecks,
      invoicedKopecks,
      settledKopecks,
      totalKopecks: accruedKopecks + invoicedKopecks + settledKopecks,
      ordersCount: entries.length,
    },
  };
}
