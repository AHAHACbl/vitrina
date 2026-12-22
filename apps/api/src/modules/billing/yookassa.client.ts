import { randomBytes, randomUUID } from "node:crypto";
import {
  TAX_SYSTEM_YOOKASSA_CODE,
  type TaxSystem,
  type VatCode,
} from "@vitrina/shared";

const YOOKASSA_API_BASE = "https://api.yookassa.ru/v3";
const REQUEST_TIMEOUT_MS = 15_000;

export interface YookassaCredentials {
  shopId: string;
  secretKey: string;
}

export interface YookassaReceiptItem {
  description: string;
  quantity: number;
  amountKopecks: number;
  vatCode: VatCode;
  paymentMode?: "full_prepayment" | "full_payment";
  paymentSubject?: "commodity" | "service";
}

export interface YookassaReceipt54Fz {
  taxSystem: TaxSystem;
  customerEmail?: string;
  customerPhone?: string;
  customerFullName?: string;
  customerInn?: string;
  items: YookassaReceiptItem[];
}

export interface CreateYookassaPaymentParams {
  amountKopecks: number;
  description: string;
  returnUrl: string;
  savePaymentMethod?: boolean;
  paymentMethodId?: string;
  paymentMethodType?: "bank_card" | "sbp";
  receipt54Fz?: YookassaReceipt54Fz;
  metadata?: Record<string, string>;
  idempotenceKey?: string;
  isSandbox?: boolean;
  credentials?: YookassaCredentials | null;
}

export interface YookassaPaymentResult {
  id: string;
  status: "pending" | "waiting_for_capture" | "succeeded" | "canceled";
  paid: boolean;
  amountKopecks: number;
  currency: "RUB";
  confirmationUrl: string | null;
  sbpQrPayload: string | null;
  paymentMethodId: string | null;
  paymentMethodLabel: string | null;
  paymentMethodSaved: boolean;
  cancellationReason: string | null;
  isSandbox: boolean;
  raw?: Record<string, unknown>;
}

export interface CreateYookassaRefundParams {
  paymentId: string;
  amountKopecks: number;
  description?: string;
  receipt54Fz?: YookassaReceipt54Fz;
  idempotenceKey?: string;
  isSandbox?: boolean;
  credentials?: YookassaCredentials | null;
}

export interface YookassaRefundResult {
  id: string;
  paymentId: string;
  status: "pending" | "succeeded" | "canceled";
  amountKopecks: number;
  currency: "RUB";
  isSandbox: boolean;
  raw?: Record<string, unknown>;
}

interface YookassaApiErrorBody {
  type?: string;
  id?: string;
  code?: string;
  description?: string;
  parameter?: string;
}

interface YookassaApiPaymentResponse {
  id: string;
  status: "pending" | "waiting_for_capture" | "succeeded" | "canceled";
  paid: boolean;
  amount: {
    value: string;
    currency: string;
  };
  confirmation?: {
    type?: string;
    confirmation_url?: string;
    confirmation_data?: string;
  };
  payment_method?: {
    id?: string;
    type?: string;
    saved?: boolean;
    title?: string;
    card?: {
      first6?: string;
      last4?: string;
      card_type?: string;
    };
  };
  cancellation_details?: {
    party?: string;
    reason?: string;
  };
  metadata?: Record<string, string>;
}

interface YookassaApiRefundResponse {
  id: string;
  payment_id: string;
  status: "pending" | "succeeded" | "canceled";
  amount: {
    value: string;
    currency: string;
  };
}

export class YookassaApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly parameter?: string;

  constructor(message: string, statusCode: number, code: string, parameter?: string) {
    super(message);
    this.name = "YookassaApiError";
    this.statusCode = statusCode;
    this.code = code;
    this.parameter = parameter;
  }
}

export function kopecksToYookassaValue(kopecks: number): string {
  const safe = Math.max(0, Math.round(kopecks));
  return (safe / 100).toFixed(2);
}

export function yookassaValueToKopecks(value: string): number {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) {
    return 0;
  }
  return Math.round(parsed * 100);
}

function resolvePlatformYookassaCredentials(): YookassaCredentials | null {
  const shopId = process.env["YOOKASSA_SHOP_ID"]?.trim();
  const secretKey = process.env["YOOKASSA_SECRET_KEY"]?.trim();
  if (!shopId || !secretKey) {
    return null;
  }
  return { shopId, secretKey };
}

function buildBasicAuthHeader(credentials: YookassaCredentials): string {
  const token = Buffer.from(`${credentials.shopId}:${credentials.secretKey}`, "utf8").toString(
    "base64",
  );
  return `Basic ${token}`;
}

function sanitizePhoneForYookassa(phone?: string): string | undefined {
  if (!phone) {
    return undefined;
  }
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("8")) {
    return `7${digits.slice(1)}`;
  }
  if (digits.length === 10) {
    return `7${digits}`;
  }
  return digits.length >= 10 ? digits : undefined;
}

function buildYookassaReceiptPayload(receipt: YookassaReceipt54Fz): Record<string, unknown> {
  const customer: Record<string, string> = {};
  if (receipt.customerEmail) {
    customer["email"] = receipt.customerEmail;
  }
  const phone = sanitizePhoneForYookassa(receipt.customerPhone);
  if (phone) {
    customer["phone"] = phone;
  }
  if (receipt.customerFullName) {
    customer["full_name"] = receipt.customerFullName.slice(0, 256);
  }
  if (receipt.customerInn) {
    customer["inn"] = receipt.customerInn;
  }

  return {
    tax_system_code: TAX_SYSTEM_YOOKASSA_CODE[receipt.taxSystem] ?? 2,
    customer,
    items: receipt.items.map((item) => ({
      description: item.description.slice(0, 128),
      quantity: item.quantity.toFixed(2),
      amount: {
        value: kopecksToYookassaValue(item.amountKopecks),
        currency: "RUB",
      },
      vat_code: item.vatCode,
      payment_mode: item.paymentMode ?? "full_prepayment",
      payment_subject: item.paymentSubject ?? "commodity",
      measure: "piece",
    })),
  };
}

function formatPaymentMethodLabel(
  method?: YookassaApiPaymentResponse["payment_method"],
): string | null {
  if (!method) {
    return null;
  }
  if (method.card?.last4) {
    const brand =
      method.card.card_type === "Mir"
        ? "Мир"
        : (method.card.card_type ?? "Карта");
    return `${brand} •••• ${method.card.last4}`;
  }
  if (method.title) {
    return method.title;
  }
  if (method.type === "sbp") {
    return "СБП (НСПК)";
  }
  return null;
}

export function generateSandboxSbpQrPayload(amountKopecks: number, reference: string): string {
  const randomPart = randomBytes(10).toString("hex").toUpperCase();
  const crc = randomBytes(2).toString("hex").toUpperCase();
  return `https://qr.nspk.ru/AD1000${randomPart}?type=02&bank=100000000111&sum=${Math.max(100, Math.round(amountKopecks))}&cur=RUB&ref=${encodeURIComponent(reference)}&crc=${crc}`;
}

export function buildSandboxConfirmationUrl(externalPaymentId: string): string {
  return `/checkout/sandbox-pay/${encodeURIComponent(externalPaymentId)}`;
}

async function yookassaFetch<T>(
  path: string,
  credentials: YookassaCredentials,
  options: {
    method: "GET" | "POST";
    body?: Record<string, unknown>;
    idempotenceKey?: string;
  },
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: buildBasicAuthHeader(credentials),
    Accept: "application/json",
  };

  if (options.method === "POST") {
    headers["Content-Type"] = "application/json";
    headers["Idempotence-Key"] = options.idempotenceKey ?? randomUUID();
  }

  const response = await fetch(`${YOOKASSA_API_BASE}${path}`, {
    method: options.method,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const text = await response.text();
  let parsed: unknown = {};
  if (text.length > 0) {
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      parsed = { description: text };
    }
  }

  if (!response.ok) {
    const errBody = parsed as YookassaApiErrorBody;
    throw new YookassaApiError(
      errBody.description ?? `Ошибка ЮKassa API (HTTP ${response.status})`,
      response.status,
      errBody.code ?? "yookassa_error",
      errBody.parameter,
    );
  }

  return parsed as T;
}

/**
 * Creates a payment via ЮKassa v3 API or returns a realistic sandbox payment
 * when `isSandbox` is true or credentials are not configured.
 */
export async function createYookassaPayment(
  params: CreateYookassaPaymentParams,
): Promise<YookassaPaymentResult> {
  const credentials = params.credentials ?? resolvePlatformYookassaCredentials();
  const useSandbox =
    params.isSandbox === true ||
    credentials === null ||
    !credentials.shopId ||
    !credentials.secretKey;

  if (useSandbox) {
    const externalId = `yk_sbx_${randomBytes(8).toString("hex")}`;

    // Recurring auto-charge via saved payment_method_id
    if (params.paymentMethodId) {
      const shouldFail =
        params.paymentMethodId.includes("fail") ||
        params.paymentMethodId.includes("declined");
      if (shouldFail) {
        return {
          id: externalId,
          status: "canceled",
          paid: false,
          amountKopecks: params.amountKopecks,
          currency: "RUB",
          confirmationUrl: null,
          sbpQrPayload: null,
          paymentMethodId: params.paymentMethodId,
          paymentMethodLabel: "Мир •••• 4421",
          paymentMethodSaved: true,
          cancellationReason: "insufficient_funds",
          isSandbox: true,
        };
      }
      return {
        id: externalId,
        status: "succeeded",
        paid: true,
        amountKopecks: params.amountKopecks,
        currency: "RUB",
        confirmationUrl: null,
        sbpQrPayload: null,
        paymentMethodId: params.paymentMethodId,
        paymentMethodLabel: "Мир •••• 4421",
        paymentMethodSaved: true,
        cancellationReason: null,
        isSandbox: true,
      };
    }

    const sbpQrPayload =
      params.paymentMethodType === "sbp"
        ? generateSandboxSbpQrPayload(params.amountKopecks, externalId)
        : null;

    return {
      id: externalId,
      status: "pending",
      paid: false,
      amountKopecks: params.amountKopecks,
      currency: "RUB",
      confirmationUrl: buildSandboxConfirmationUrl(externalId),
      sbpQrPayload,
      paymentMethodId: params.savePaymentMethod
        ? `pm_sbx_${randomBytes(8).toString("hex")}`
        : null,
      paymentMethodLabel:
        params.paymentMethodType === "sbp" ? "СБП (НСПК)" : "Мир •••• 4421",
      paymentMethodSaved: Boolean(params.savePaymentMethod),
      cancellationReason: null,
      isSandbox: true,
    };
  }

  const payload: Record<string, unknown> = {
    amount: {
      value: kopecksToYookassaValue(params.amountKopecks),
      currency: "RUB",
    },
    capture: true,
    description: params.description.slice(0, 128),
  };

  if (params.paymentMethodId) {
    payload["payment_method_id"] = params.paymentMethodId;
  } else {
    payload["confirmation"] =
      params.paymentMethodType === "sbp"
        ? { type: "qr" }
        : { type: "redirect", return_url: params.returnUrl };

    if (params.paymentMethodType) {
      payload["payment_method_data"] = { type: params.paymentMethodType };
    }
    if (params.savePaymentMethod) {
      payload["save_payment_method"] = true;
    }
  }

  if (params.receipt54Fz && params.receipt54Fz.items.length > 0) {
    payload["receipt"] = buildYookassaReceiptPayload(params.receipt54Fz);
  }

  if (params.metadata && Object.keys(params.metadata).length > 0) {
    payload["metadata"] = params.metadata;
  }

  const data = await yookassaFetch<YookassaApiPaymentResponse>("/payments", credentials, {
    method: "POST",
    body: payload,
    idempotenceKey: params.idempotenceKey,
  });

  const sbpQrPayload =
    data.confirmation?.type === "qr" ? (data.confirmation.confirmation_data ?? null) : null;

  return {
    id: data.id,
    status: data.status,
    paid: Boolean(data.paid),
    amountKopecks: yookassaValueToKopecks(data.amount.value),
    currency: "RUB",
    confirmationUrl: data.confirmation?.confirmation_url ?? null,
    sbpQrPayload,
    paymentMethodId: data.payment_method?.id ?? null,
    paymentMethodLabel: formatPaymentMethodLabel(data.payment_method),
    paymentMethodSaved: Boolean(data.payment_method?.saved),
    cancellationReason: data.cancellation_details?.reason ?? null,
    isSandbox: false,
    raw: data as unknown as Record<string, unknown>,
  };
}

/**
 * Fetches current payment state from ЮKassa v3 API.
 */
export async function getYookassaPayment(
  paymentId: string,
  credentials?: YookassaCredentials | null,
): Promise<YookassaPaymentResult | null> {
  const resolved = credentials ?? resolvePlatformYookassaCredentials();
  if (!resolved || paymentId.startsWith("yk_sbx_")) {
    return null;
  }

  const data = await yookassaFetch<YookassaApiPaymentResponse>(
    `/payments/${encodeURIComponent(paymentId)}`,
    resolved,
    { method: "GET" },
  );

  return {
    id: data.id,
    status: data.status,
    paid: Boolean(data.paid),
    amountKopecks: yookassaValueToKopecks(data.amount.value),
    currency: "RUB",
    confirmationUrl: data.confirmation?.confirmation_url ?? null,
    sbpQrPayload:
      data.confirmation?.type === "qr" ? (data.confirmation.confirmation_data ?? null) : null,
    paymentMethodId: data.payment_method?.id ?? null,
    paymentMethodLabel: formatPaymentMethodLabel(data.payment_method),
    paymentMethodSaved: Boolean(data.payment_method?.saved),
    cancellationReason: data.cancellation_details?.reason ?? null,
    isSandbox: false,
    raw: data as unknown as Record<string, unknown>,
  };
}

/**
 * Creates a full or partial refund via ЮKassa v3 API (`/v3/refunds`).
 */
export async function createYookassaRefund(
  params: CreateYookassaRefundParams,
): Promise<YookassaRefundResult> {
  const credentials = params.credentials ?? resolvePlatformYookassaCredentials();
  const useSandbox =
    params.isSandbox === true ||
    params.paymentId.startsWith("yk_sbx_") ||
    credentials === null ||
    !credentials.shopId ||
    !credentials.secretKey;

  if (useSandbox) {
    return {
      id: `ykr_sbx_${randomBytes(8).toString("hex")}`,
      paymentId: params.paymentId,
      status: "succeeded",
      amountKopecks: params.amountKopecks,
      currency: "RUB",
      isSandbox: true,
    };
  }

  const payload: Record<string, unknown> = {
    payment_id: params.paymentId,
    amount: {
      value: kopecksToYookassaValue(params.amountKopecks),
      currency: "RUB",
    },
  };

  if (params.description) {
    payload["description"] = params.description.slice(0, 250);
  }

  if (params.receipt54Fz && params.receipt54Fz.items.length > 0) {
    payload["receipt"] = buildYookassaReceiptPayload(params.receipt54Fz);
  }

  const data = await yookassaFetch<YookassaApiRefundResponse>("/refunds", credentials, {
    method: "POST",
    body: payload,
    idempotenceKey: params.idempotenceKey,
  });

  return {
    id: data.id,
    paymentId: data.payment_id,
    status: data.status,
    amountKopecks: yookassaValueToKopecks(data.amount.value),
    currency: "RUB",
    isSandbox: false,
    raw: data as unknown as Record<string, unknown>,
  };
}

export const yookassaClient = {
  createPayment: createYookassaPayment,
  getPayment: getYookassaPayment,
  createRefund: createYookassaRefund,
};
