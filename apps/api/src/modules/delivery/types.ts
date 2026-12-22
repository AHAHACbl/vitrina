import type {
  DeliveryConfigSettingsJson,
  ShipmentTrackingEventJson,
} from "@vitrina/db";
import type {
  DeliveryMode,
  DeliveryProviderCode,
  DeliveryTariff,
  PickupPoint,
  ShipmentStatus,
} from "@vitrina/shared";

export type CarrierCredentials = Record<string, string>;

export interface CarrierAdapterConfig {
  storeId: string;
  providerCode: DeliveryProviderCode;
  isSandbox: boolean;
  credentials: CarrierCredentials;
  senderCity: string;
  senderAddress?: string | null;
  freeShippingFromKopecks?: number | null;
  handlingFeeKopecks: number;
  etaOffsetDays: number;
  settings: DeliveryConfigSettingsJson;
  storeName?: string;
  storePhone?: string | null;
  storeCity?: string;
}

export interface CarrierQuoteRequest {
  fromCity: string;
  toCity: string;
  weightGrams: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  subtotalKopecks: number;
  mode?: DeliveryMode;
  explicitProvider?: boolean;
}

export interface CarrierPvzRequest {
  city: string;
  search?: string;
  mode?: DeliveryMode;
  explicitProvider?: boolean;
}

export interface CarrierShipmentItem {
  title: string;
  sku: string;
  quantity: number;
  unitPriceKopecks: number;
  weightGrams: number;
}

export interface CarrierCreateShipmentRequest {
  orderId: string;
  orderNumber: string;
  fromCity: string;
  fromAddress?: string | null;
  toCity: string;
  toAddress: string;
  mode: DeliveryMode;
  tariffCode?: string | null;
  pvzCode?: string | null;
  pvzAddress?: string | null;
  weightGrams: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  declaredValueKopecks: number;
  codAmountKopecks: number;
  recipientName: string;
  recipientPhone: string;
  recipientEmail: string;
  senderName: string;
  senderPhone?: string | null;
  items: CarrierShipmentItem[];
}

export interface CarrierShipmentResult {
  trackingNumber: string;
  externalShipmentId: string;
  tariffCode: string;
  tariffName: string;
  deliveryCostKopecks: number;
  estimatedDeliveryAt: Date;
  labelUrl?: string | null;
  pvzCode?: string | null;
  pvzAddress?: string | null;
  initialTrackingEvent: ShipmentTrackingEventJson;
}

export interface ParsedCarrierWebhookEvent {
  trackingNumber?: string;
  externalShipmentId?: string;
  status: ShipmentStatus;
  location: string;
  description: string;
}

export interface DeliveryProviderAdapter {
  readonly providerCode: DeliveryProviderCode;
  calculateTariffs(
    req: CarrierQuoteRequest,
    config: CarrierAdapterConfig,
  ): Promise<DeliveryTariff[]>;
  listPickupPoints(
    req: CarrierPvzRequest,
    config: CarrierAdapterConfig,
  ): Promise<PickupPoint[]>;
  createShipment(
    req: CarrierCreateShipmentRequest,
    config: CarrierAdapterConfig,
  ): Promise<CarrierShipmentResult>;
  cancelShipment?(externalId: string, config: CarrierAdapterConfig): Promise<void>;
  parseWebhook?(payload: unknown): ParsedCarrierWebhookEvent | null;
}

// ============================================================================
// Runtime type-safe JSON & HTTP helpers (zero `any`)
// ============================================================================

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readString(
  obj: Record<string, unknown>,
  key: string,
): string | undefined {
  const val = obj[key];
  if (typeof val === "string") {
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof val === "number" && Number.isFinite(val)) {
    return String(val);
  }
  return undefined;
}

export function readNumber(
  obj: Record<string, unknown>,
  key: string,
): number | undefined {
  const val = obj[key];
  if (typeof val === "number" && Number.isFinite(val)) {
    return val;
  }
  if (typeof val === "string" && val.trim().length > 0) {
    const parsed = Number(val.replace(",", "."));
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return undefined;
}

export function readBoolean(
  obj: Record<string, unknown>,
  key: string,
): boolean | undefined {
  const val = obj[key];
  if (typeof val === "boolean") {
    return val;
  }
  if (val === 1 || val === "1" || val === "true" || val === "yes") {
    return true;
  }
  if (val === 0 || val === "0" || val === "false" || val === "no") {
    return false;
  }
  return undefined;
}

export function readArray(
  obj: Record<string, unknown>,
  key: string,
): unknown[] {
  const val = obj[key];
  return Array.isArray(val) ? val : [];
}

export interface HttpFetchOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
}

export class CarrierHttpError extends Error {
  readonly statusCode: number;
  readonly responseBody: string;

  constructor(providerName: string, statusCode: number, responseBody: string) {
    super(`Ошибка API перевозчика ${providerName} (HTTP ${statusCode})`);
    this.name = "CarrierHttpError";
    this.statusCode = statusCode;
    this.responseBody = responseBody;
  }
}

export async function fetchCarrierJson(
  providerName: string,
  url: string,
  options: HttpFetchOptions = {},
): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? 12_000,
  );

  try {
    const response = await fetch(url, {
      method: options.method ?? "GET",
      headers: options.headers,
      body: options.body,
      signal: controller.signal,
    });

    const text = await response.text();
    if (!response.ok) {
      throw new CarrierHttpError(providerName, response.status, text.slice(0, 500));
    }

    if (text.trim().length === 0) {
      return {};
    }

    try {
      return JSON.parse(text) as unknown;
    } catch {
      return { raw: text };
    }
  } finally {
    clearTimeout(timeout);
  }
}

export function hasNonEmptyCredentials(
  credentials: CarrierCredentials,
  requiredKeys: readonly string[],
): boolean {
  return requiredKeys.every((key) => {
    const val = credentials[key];
    return typeof val === "string" && val.trim().length > 0;
  });
}
