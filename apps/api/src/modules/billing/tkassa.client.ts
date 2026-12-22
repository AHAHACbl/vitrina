import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { TaxSystem, VatCode } from "@vitrina/shared";
import {
  buildSandboxConfirmationUrl,
  generateSandboxSbpQrPayload,
} from "./yookassa.client.js";

const TKASSA_API_BASE = "https://securepay.tinkoff.ru/v2";
const REQUEST_TIMEOUT_MS = 15_000;

export interface TkassaCredentials {
  terminalKey: string;
  password: string;
}

export interface TkassaReceiptItem {
  name: string;
  priceKopecks: number;
  quantity: number;
  amountKopecks: number;
  vatCode: VatCode;
  paymentMethod?: "full_prepayment" | "full_payment";
  paymentObject?: "commodity" | "service";
}

export interface TkassaReceipt54Fz {
  taxSystem: TaxSystem;
  email?: string;
  phone?: string;
  items: TkassaReceiptItem[];
}

export interface InitTkassaPaymentParams {
  orderId: string;
  amountKopecks: number;
  description: string;
  successUrl?: string;
  failUrl?: string;
  notificationUrl?: string;
  recurrent?: boolean;
  customerKey?: string;
  paymentMethodType?: "bank_card" | "sbp";
  receipt54Fz?: TkassaReceipt54Fz;
  data?: Record<string, string>;
  isSandbox?: boolean;
  credentials?: TkassaCredentials | null;
}

export interface TkassaPaymentResult {
  paymentId: string;
  orderId: string;
  status: string;
  paid: boolean;
  amountKopecks: number;
  confirmationUrl: string | null;
  sbpQrPayload: string | null;
  rebillId: string | null;
  paymentMethodLabel: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  isSandbox: boolean;
  raw?: Record<string, unknown>;
}

export interface ChargeTkassaRecurrentParams {
  orderId: string;
  amountKopecks: number;
  rebillId: string;
  customerKey: string;
  description: string;
  receipt54Fz?: TkassaReceipt54Fz;
  isSandbox?: boolean;
  credentials?: TkassaCredentials | null;
}

export interface CancelTkassaPaymentParams {
  paymentId: string;
  amountKopecks?: number;
  receipt54Fz?: TkassaReceipt54Fz;
  isSandbox?: boolean;
  credentials?: TkassaCredentials | null;
}

export interface TkassaCancelResult {
  paymentId: string;
  status: string;
  originalAmountKopecks: number;
  newAmountKopecks: number;
  isSandbox: boolean;
  raw?: Record<string, unknown>;
}

interface TkassaBaseResponse {
  Success: boolean;
  ErrorCode: string;
  Message?: string;
  Details?: string;
  TerminalKey?: string;
  Status?: string;
  PaymentId?: string;
  OrderId?: string;
  Amount?: number;
  PaymentURL?: string;
  RebillId?: string;
  OriginalAmount?: number;
  NewAmount?: number;
}

export class TkassaApiError extends Error {
  readonly errorCode: string;
  readonly details?: string;

  constructor(message: string, errorCode: string, details?: string) {
    super(message);
    this.name = "TkassaApiError";
    this.errorCode = errorCode;
    this.details = details;
  }
}

const TAX_SYSTEM_TKASSA_MAP: Readonly<Record<TaxSystem, string>> = {
  osn: "osn",
  usn_income: "usn_income",
  usn_income_outcome: "usn_income_outcome",
  patent: "patent",
  npd: "usn_income",
};

const VAT_CODE_TKASSA_MAP: Readonly<Record<VatCode, string>> = {
  1: "none",
  2: "vat0",
  3: "vat10",
  4: "vat20",
  5: "vat110",
  6: "vat120",
};

function resolvePlatformTkassaCredentials(): TkassaCredentials | null {
  const terminalKey = process.env["TKASSA_TERMINAL_KEY"]?.trim();
  const password = process.env["TKASSA_PASSWORD"]?.trim();
  if (!terminalKey || !password) {
    return null;
  }
  return { terminalKey, password };
}

/**
 * Computes authentic Т-Касса / Tinkoff Acquiring API v2 SHA-256 request/webhook Token.
 * Rules: take all root-level primitive keys (excluding Token, null, undefined, objects, arrays),
 * append Password, sort keys lexicographically by code point, concatenate values, hash SHA-256 hex.
 */
export function computeTkassaToken(
  params: Record<string, unknown>,
  password: string,
): string {
  const flat: Record<string, string> = {
    Password: password,
  };

  for (const [key, value] of Object.entries(params)) {
    if (key === "Token" || key === "Password") {
      continue;
    }
    if (value === null || value === undefined) {
      continue;
    }
    const type = typeof value;
    if (type === "object" || type === "function" || type === "symbol") {
      continue;
    }
    flat[key] = String(value);
  }

  const sortedKeys = Object.keys(flat).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const concatenated = sortedKeys.map((k) => flat[k] ?? "").join("");

  return createHash("sha256").update(concatenated, "utf8").digest("hex");
}

/**
 * Constant-time verification of incoming Т-Касса webhook notification SHA-256 Token.
 */
export function verifyTkassaWebhookToken(
  body: Record<string, unknown>,
  password: string,
): boolean {
  const provided = body["Token"];
  if (typeof provided !== "string" || provided.trim().length === 0) {
    return false;
  }
  if (!password || password.trim().length === 0) {
    return false;
  }

  const expected = computeTkassaToken(body, password);
  const normalized = provided.trim().toLowerCase();

  if (normalized.length !== expected.length) {
    return false;
  }

  return timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(normalized, "utf8"));
}

function buildTkassaReceiptPayload(receipt: TkassaReceipt54Fz): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    Taxation: TAX_SYSTEM_TKASSA_MAP[receipt.taxSystem] ?? "usn_income",
    FfdVersion: "1.2",
    Items: receipt.items.map((item) => ({
      Name: item.name.slice(0, 128),
      Price: Math.round(item.priceKopecks),
      Quantity: item.quantity,
      Amount: Math.round(item.amountKopecks),
      Tax: VAT_CODE_TKASSA_MAP[item.vatCode] ?? "none",
      PaymentMethod: item.paymentMethod ?? "full_prepayment",
      PaymentObject: item.paymentObject ?? "commodity",
      MeasurementUnit: "шт",
    })),
  };

  if (receipt.email) {
    payload["Email"] = receipt.email;
  }
  if (receipt.phone) {
    payload["Phone"] = receipt.phone;
  }

  return payload;
}

async function tkassaPost<T extends TkassaBaseResponse>(
  endpoint: string,
  payload: Record<string, unknown>,
  credentials: TkassaCredentials,
): Promise<T> {
  const bodyWithTerminal: Record<string, unknown> = {
    ...payload,
    TerminalKey: credentials.terminalKey,
  };
  bodyWithTerminal["Token"] = computeTkassaToken(bodyWithTerminal, credentials.password);

  const response = await fetch(`${TKASSA_API_BASE}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(bodyWithTerminal),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const text = await response.text();
  let parsed: T;
  try {
    parsed = JSON.parse(text) as T;
  } catch {
    throw new TkassaApiError(
      `Некорректный ответ Т-Касса (HTTP ${response.status})`,
      String(response.status),
      text.slice(0, 300),
    );
  }

  if (!response.ok || !parsed.Success) {
    throw new TkassaApiError(
      parsed.Message ?? `Ошибка Т-Касса API (код ${parsed.ErrorCode ?? response.status})`,
      parsed.ErrorCode ?? String(response.status),
      parsed.Details,
    );
  }

  return parsed;
}

/**
 * Initiates a payment via Т-Касса `/v2/Init` or returns a realistic sandbox session.
 */
export async function initTkassaPayment(
  params: InitTkassaPaymentParams,
): Promise<TkassaPaymentResult> {
  const credentials = params.credentials ?? resolvePlatformTkassaCredentials();
  const useSandbox =
    params.isSandbox === true ||
    credentials === null ||
    !credentials.terminalKey ||
    !credentials.password;

  if (useSandbox) {
    const paymentId = `tk_sbx_${randomBytes(8).toString("hex")}`;
    const sbpQrPayload =
      params.paymentMethodType === "sbp"
        ? generateSandboxSbpQrPayload(params.amountKopecks, paymentId)
        : null;

    return {
      paymentId,
      orderId: params.orderId,
      status: "NEW",
      paid: false,
      amountKopecks: params.amountKopecks,
      confirmationUrl: buildSandboxConfirmationUrl(paymentId),
      sbpQrPayload,
      rebillId: params.recurrent ? `rbl_sbx_${randomBytes(8).toString("hex")}` : null,
      paymentMethodLabel:
        params.paymentMethodType === "sbp" ? "СБП (Т-Банк)" : "Т-Банк Мир •••• 7789",
      errorCode: null,
      errorMessage: null,
      isSandbox: true,
    };
  }

  const payload: Record<string, unknown> = {
    Amount: Math.round(params.amountKopecks),
    OrderId: params.orderId.slice(0, 36),
    Description: params.description.slice(0, 250),
    PayType: "O",
  };

  if (params.successUrl) {
    payload["SuccessURL"] = params.successUrl;
  }
  if (params.failUrl) {
    payload["FailURL"] = params.failUrl;
  }
  if (params.notificationUrl) {
    payload["NotificationURL"] = params.notificationUrl;
  }
  if (params.recurrent) {
    payload["Recurrent"] = "Y";
    if (params.customerKey) {
      payload["CustomerKey"] = params.customerKey.slice(0, 36);
    }
  }
  if (params.data && Object.keys(params.data).length > 0) {
    payload["DATA"] = params.data;
  }
  if (params.receipt54Fz && params.receipt54Fz.items.length > 0) {
    payload["Receipt"] = buildTkassaReceiptPayload(params.receipt54Fz);
  }

  const data = await tkassaPost<TkassaBaseResponse>("/Init", payload, credentials);

  return {
    paymentId: String(data.PaymentId ?? ""),
    orderId: data.OrderId ?? params.orderId,
    status: data.Status ?? "NEW",
    paid: data.Status === "CONFIRMED",
    amountKopecks: data.Amount ?? params.amountKopecks,
    confirmationUrl: data.PaymentURL ?? null,
    sbpQrPayload: null,
    rebillId: data.RebillId ?? null,
    paymentMethodLabel: "Т-Касса",
    errorCode: data.ErrorCode === "0" ? null : data.ErrorCode,
    errorMessage: data.Message ?? null,
    isSandbox: false,
    raw: data as unknown as Record<string, unknown>,
  };
}

/**
 * Charges a saved recurring payment card via Т-Касса `/v2/Init` + `/v2/Charge` using `RebillId`.
 */
export async function chargeTkassaRecurrent(
  params: ChargeTkassaRecurrentParams,
): Promise<TkassaPaymentResult> {
  const credentials = params.credentials ?? resolvePlatformTkassaCredentials();
  const useSandbox =
    params.isSandbox === true ||
    params.rebillId.startsWith("rbl_sbx_") ||
    credentials === null ||
    !credentials.terminalKey ||
    !credentials.password;

  if (useSandbox) {
    const paymentId = `tk_sbx_${randomBytes(8).toString("hex")}`;
    const shouldFail =
      params.rebillId.includes("fail") || params.rebillId.includes("declined");

    if (shouldFail) {
      return {
        paymentId,
        orderId: params.orderId,
        status: "REJECTED",
        paid: false,
        amountKopecks: params.amountKopecks,
        confirmationUrl: null,
        sbpQrPayload: null,
        rebillId: params.rebillId,
        paymentMethodLabel: "Т-Банк Мир •••• 7789",
        errorCode: "1051",
        errorMessage: "Недостаточно средств на карте",
        isSandbox: true,
      };
    }

    return {
      paymentId,
      orderId: params.orderId,
      status: "CONFIRMED",
      paid: true,
      amountKopecks: params.amountKopecks,
      confirmationUrl: null,
      sbpQrPayload: null,
      rebillId: params.rebillId,
      paymentMethodLabel: "Т-Банк Мир •••• 7789",
      errorCode: null,
      errorMessage: null,
      isSandbox: true,
    };
  }

  // Step 1: Init payment session for recurring charge
  const initPayload: Record<string, unknown> = {
    Amount: Math.round(params.amountKopecks),
    OrderId: params.orderId.slice(0, 36),
    Description: params.description.slice(0, 250),
    CustomerKey: params.customerKey.slice(0, 36),
    PayType: "O",
  };
  if (params.receipt54Fz && params.receipt54Fz.items.length > 0) {
    initPayload["Receipt"] = buildTkassaReceiptPayload(params.receipt54Fz);
  }

  const initResp = await tkassaPost<TkassaBaseResponse>("/Init", initPayload, credentials);
  const paymentId = String(initResp.PaymentId ?? "");

  // Step 2: Execute recurrent /v2/Charge with RebillId
  const chargeResp = await tkassaPost<TkassaBaseResponse>(
    "/Charge",
    {
      PaymentId: paymentId,
      RebillId: params.rebillId,
    },
    credentials,
  );

  const status = chargeResp.Status ?? "REJECTED";
  return {
    paymentId,
    orderId: chargeResp.OrderId ?? params.orderId,
    status,
    paid: status === "CONFIRMED",
    amountKopecks: chargeResp.Amount ?? params.amountKopecks,
    confirmationUrl: null,
    sbpQrPayload: null,
    rebillId: params.rebillId,
    paymentMethodLabel: "Т-Касса (автоплатёж)",
    errorCode: chargeResp.ErrorCode === "0" ? null : chargeResp.ErrorCode,
    errorMessage: chargeResp.Message ?? null,
    isSandbox: false,
    raw: chargeResp as unknown as Record<string, unknown>,
  };
}

/**
 * Cancels or refunds a payment via Т-Касса `/v2/Cancel`.
 */
export async function cancelTkassaPayment(
  params: CancelTkassaPaymentParams,
): Promise<TkassaCancelResult> {
  const credentials = params.credentials ?? resolvePlatformTkassaCredentials();
  const useSandbox =
    params.isSandbox === true ||
    params.paymentId.startsWith("tk_sbx_") ||
    credentials === null ||
    !credentials.terminalKey ||
    !credentials.password;

  if (useSandbox) {
    const amount = params.amountKopecks ?? 0;
    return {
      paymentId: params.paymentId,
      status: "REFUNDED",
      originalAmountKopecks: amount,
      newAmountKopecks: 0,
      isSandbox: true,
    };
  }

  const payload: Record<string, unknown> = {
    PaymentId: params.paymentId,
  };
  if (params.amountKopecks !== undefined) {
    payload["Amount"] = Math.round(params.amountKopecks);
  }
  if (params.receipt54Fz && params.receipt54Fz.items.length > 0) {
    payload["Receipt"] = buildTkassaReceiptPayload(params.receipt54Fz);
  }

  const data = await tkassaPost<TkassaBaseResponse>("/Cancel", payload, credentials);

  return {
    paymentId: String(data.PaymentId ?? params.paymentId),
    status: data.Status ?? "REFUNDED",
    originalAmountKopecks: data.OriginalAmount ?? params.amountKopecks ?? 0,
    newAmountKopecks: data.NewAmount ?? 0,
    isSandbox: false,
    raw: data as unknown as Record<string, unknown>,
  };
}

/**
 * Checks current payment status via Т-Касса `/v2/GetState`.
 */
export async function getTkassaPaymentState(
  paymentId: string,
  credentials?: TkassaCredentials | null,
): Promise<TkassaPaymentResult | null> {
  const resolved = credentials ?? resolvePlatformTkassaCredentials();
  if (!resolved || paymentId.startsWith("tk_sbx_")) {
    return null;
  }

  const data = await tkassaPost<TkassaBaseResponse>(
    "/GetState",
    { PaymentId: paymentId },
    resolved,
  );

  return {
    paymentId: String(data.PaymentId ?? paymentId),
    orderId: data.OrderId ?? "",
    status: data.Status ?? "UNKNOWN",
    paid: data.Status === "CONFIRMED",
    amountKopecks: data.Amount ?? 0,
    confirmationUrl: null,
    sbpQrPayload: null,
    rebillId: data.RebillId ?? null,
    paymentMethodLabel: null,
    errorCode: data.ErrorCode === "0" ? null : data.ErrorCode,
    errorMessage: data.Message ?? null,
    isSandbox: false,
    raw: data as unknown as Record<string, unknown>,
  };
}

export const tkassaClient = {
  initPayment: initTkassaPayment,
  chargeRecurrent: chargeTkassaRecurrent,
  cancelPayment: cancelTkassaPayment,
  getPaymentState: getTkassaPaymentState,
  computeToken: computeTkassaToken,
  verifyWebhookToken: verifyTkassaWebhookToken,
};
