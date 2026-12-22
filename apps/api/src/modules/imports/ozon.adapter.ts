import type { ProductImageJson, ProductOptionJson } from "@vitrina/db";
import type { VatCode } from "@vitrina/shared";
import {
  getOzonSandboxCatalog,
  OZON_SANDBOX_TOTAL_COUNT,
} from "./sandbox-catalogs.js";
import type {
  MarketplaceConnectionTestResult,
  MarketplaceFetchResult,
  NormalizedImportProduct,
  NormalizedImportVariant,
  OzonFetchParams,
  OzonTestParams,
} from "./types.js";

const OZON_API_BASE_URL = "https://api-seller.ozon.ru";
const OZON_REQUEST_TIMEOUT_MS = 20_000;
const OZON_MAX_RETRIES = 4;
const OZON_BASE_BACKOFF_MS = 500;
const OZON_MIN_REQUEST_INTERVAL_MS = 120;
const OZON_BATCH_SIZE = 100;
const OZON_DESCRIPTION_CONCURRENCY = 4;

// Well-known Ozon Seller dictionary attribute IDs
const OZON_ATTR_BRAND = 85;
const OZON_ATTR_TYPE = 8229;
const OZON_ATTR_ANNOTATION = 4191;
const OZON_ATTR_COLOR = 10096;
const OZON_ATTR_SIZE_RU = 4295;
const OZON_ATTR_SIZE_VENDOR = 9533;
const OZON_ATTR_MODEL = 9048;

const KNOWN_OZON_ATTRIBUTE_LABELS: Readonly<Record<number, string>> = {
  [OZON_ATTR_BRAND]: "Бренд",
  [OZON_ATTR_TYPE]: "Тип товара",
  [OZON_ATTR_COLOR]: "Цвет",
  [OZON_ATTR_SIZE_RU]: "Российский размер",
  [OZON_ATTR_SIZE_VENDOR]: "Размер производителя",
  [OZON_ATTR_MODEL]: "Модель",
  4389: "Страна-изготовитель",
  4497: "Состав",
  4496: "Материал",
  4500: "Сезон",
  9163: "Пол",
  4385: "Гарантийный срок",
  4382: "Комплектация",
  8292: "Объединение на одной карточке",
  10097: "Название цвета",
  9461: "Коммерческий тип",
};

// ============================================================================
// Typed Ozon Seller API Response Shapes
// ============================================================================

interface OzonErrorBody {
  code?: number;
  message?: string;
  details?: unknown[];
}

interface OzonProductListItem {
  product_id: number;
  offer_id: string;
  archived?: boolean;
  has_fbo_stocks?: boolean;
  has_fbs_stocks?: boolean;
}

interface OzonProductListResponse {
  result?: {
    items?: OzonProductListItem[];
    total?: number;
    last_id?: string;
  };
}

interface OzonProductInfoSource {
  sku?: number;
  source?: string;
  is_enabled?: boolean;
}

interface OzonProductInfoItem {
  id: number;
  name?: string;
  offer_id?: string;
  barcode?: string;
  barcodes?: string[];
  images?: string[];
  primary_image?: string | string[];
  color_image?: string | string[];
  price?: string;
  old_price?: string;
  marketing_price?: string;
  min_price?: string;
  vat?: string;
  sku?: number;
  sources?: OzonProductInfoSource[];
  description_category_id?: number;
  type_id?: number;
  model_info?: {
    model_id?: number;
    count?: number;
  };
}

interface OzonProductInfoListResponse {
  items?: OzonProductInfoItem[];
  result?: {
    items?: OzonProductInfoItem[];
  };
}

interface OzonAttributeValue {
  dictionary_value_id?: number;
  value?: string;
}

interface OzonAttributeEntry {
  id: number;
  complex_id?: number;
  values?: OzonAttributeValue[];
}

interface OzonAttributeImage {
  file_name?: string;
  default?: boolean;
  index?: number;
}

interface OzonProductAttributesItem {
  id: number;
  barcode?: string;
  offer_id?: string;
  name?: string;
  height?: number;
  depth?: number;
  width?: number;
  dimension_unit?: string;
  weight?: number;
  weight_unit?: string;
  images?: OzonAttributeImage[];
  primary_image?: string;
  attributes?: OzonAttributeEntry[];
}

interface OzonProductAttributesResponse {
  result?: OzonProductAttributesItem[];
  last_id?: string;
  total?: number;
}

interface OzonProductDescriptionResponse {
  result?: {
    id?: number;
    offer_id?: string;
    name?: string;
    description?: string;
  };
}

interface OzonProductPriceItem {
  product_id: number;
  offer_id?: string;
  price?: {
    price?: string;
    old_price?: string;
    marketing_price?: string;
    marketing_seller_price?: string;
    min_price?: string;
    vat?: string;
    currency_code?: string;
  };
}

interface OzonProductPricesResponse {
  items?: OzonProductPriceItem[];
  result?: {
    items?: OzonProductPriceItem[];
  };
}

interface OzonStockEntry {
  type?: string;
  present?: number;
  reserved?: number;
  sku?: number;
}

interface OzonProductStocksItem {
  product_id: number;
  offer_id?: string;
  stocks?: OzonStockEntry[];
}

interface OzonProductStocksResponse {
  items?: OzonProductStocksItem[];
  result?: {
    items?: OzonProductStocksItem[];
  };
}

// ============================================================================
// Rate-Limited HTTP Client with Exponential Backoff Retry (429 / 5xx)
// ============================================================================

export class OzonApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly ozonCode?: number,
  ) {
    super(message);
    this.name = "OzonApiError";
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(headerValue: string | null): number | null {
  if (!headerValue) {
    return null;
  }
  const numericSeconds = Number(headerValue);
  if (Number.isFinite(numericSeconds) && numericSeconds > 0) {
    return Math.min(30_000, Math.round(numericSeconds * 1000));
  }
  const timestamp = Date.parse(headerValue);
  if (!Number.isNaN(timestamp)) {
    const diff = timestamp - Date.now();
    if (diff > 0) {
      return Math.min(30_000, diff);
    }
  }
  return null;
}

class OzonHttpClient {
  private lastRequestAt = 0;

  constructor(
    private readonly clientId: string,
    private readonly apiKey: string,
    private readonly baseUrl = OZON_API_BASE_URL,
  ) {}

  private async paceRequest(): Promise<void> {
    const now = Date.now();
    const waitMs = this.lastRequestAt + OZON_MIN_REQUEST_INTERVAL_MS - now;
    if (waitMs > 0) {
      await sleep(waitMs);
    }
    this.lastRequestAt = Date.now();
  }

  async post<TResponse>(
    path: string,
    payload: Record<string, unknown>,
  ): Promise<TResponse> {
    const url = `${this.baseUrl}${path}`;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= OZON_MAX_RETRIES; attempt += 1) {
      await this.paceRequest();

      try {
        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Client-Id": this.clientId,
            "Api-Key": this.apiKey,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(OZON_REQUEST_TIMEOUT_MS),
        });

        if (response.ok) {
          return (await response.json()) as TResponse;
        }

        const isRetryable =
          response.status === 429 ||
          (response.status >= 500 && response.status <= 599);

        const rawText = await response.text().catch(() => "");
        let parsedBody: OzonErrorBody | null = null;
        if (rawText) {
          try {
            parsedBody = JSON.parse(rawText) as OzonErrorBody;
          } catch {
            parsedBody = null;
          }
        }

        if (isRetryable && attempt < OZON_MAX_RETRIES) {
          const retryAfter = parseRetryAfterMs(
            response.headers.get("retry-after"),
          );
          const jitter = Math.floor(Math.random() * 200);
          const delayMs =
            retryAfter ?? OZON_BASE_BACKOFF_MS * 2 ** attempt + jitter;
          await sleep(delayMs);
          continue;
        }

        if (response.status === 401 || response.status === 403) {
          throw new OzonApiError(
            "Неверный Client-Id или Api-Key Ozon Seller API. Проверьте ключ и права доступа (Товары, Цены, Остатки).",
            response.status,
            parsedBody?.code,
          );
        }

        const remoteMsg = parsedBody?.message || rawText.slice(0, 200);
        throw new OzonApiError(
          `Ошибка Ozon Seller API (HTTP ${response.status})${remoteMsg ? `: ${remoteMsg}` : ""}`,
          response.status,
          parsedBody?.code,
        );
      } catch (err) {
        if (err instanceof OzonApiError) {
          throw err;
        }
        lastError =
          err instanceof Error
            ? err
            : new Error("Сетевая ошибка при обращении к Ozon Seller API");
        if (attempt < OZON_MAX_RETRIES) {
          const jitter = Math.floor(Math.random() * 200);
          await sleep(OZON_BASE_BACKOFF_MS * 2 ** attempt + jitter);
          continue;
        }
      }
    }

    throw new OzonApiError(
      lastError?.message ?? "Не удалось связаться с Ozon Seller API",
      503,
    );
  }
}

// ============================================================================
// Pure Normalization Helpers
// ============================================================================

export function rublesToKopecks(raw: string | number | undefined | null): number {
  if (raw === undefined || raw === null) {
    return 0;
  }
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw < 0) {
      return 0;
    }
    return Math.round(raw * 100);
  }
  const cleaned = raw
    .trim()
    .replace(/\s+/g, "")
    .replace(/[₽рР]/g, "")
    .replace(",", ".");
  if (cleaned.length === 0) {
    return 0;
  }
  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }
  return Math.round(parsed * 100);
}

function mapOzonVatCode(rawVat: string | undefined): VatCode {
  if (!rawVat) {
    return 1;
  }
  const clean = rawVat.trim().toLowerCase();
  if (clean === "0" || clean === "0.0" || clean === "0%") {
    return 2;
  }
  if (clean === "0.1" || clean === "0.10" || clean === "10" || clean === "10%") {
    return 3;
  }
  if (clean === "0.2" || clean === "0.20" || clean === "20" || clean === "20%") {
    return 4;
  }
  return 1;
}

function convertDimensionToMm(
  value: number | undefined,
  unit: string | undefined,
  fallbackMm: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return fallbackMm;
  }
  const normalizedUnit = (unit ?? "mm").trim().toLowerCase();
  let mm = value;
  if (normalizedUnit === "cm" || normalizedUnit === "см") {
    mm = value * 10;
  } else if (normalizedUnit === "m" || normalizedUnit === "м") {
    mm = value * 1000;
  } else if (normalizedUnit === "in") {
    mm = value * 25.4;
  }
  return Math.max(1, Math.min(5_000, Math.round(mm)));
}

function convertWeightToGrams(
  value: number | undefined,
  unit: string | undefined,
  fallbackGrams: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return fallbackGrams;
  }
  const normalizedUnit = (unit ?? "g").trim().toLowerCase();
  let grams = value;
  if (normalizedUnit === "kg" || normalizedUnit === "кг") {
    grams = value * 1000;
  } else if (normalizedUnit === "lb") {
    grams = value * 453.592;
  }
  return Math.max(1, Math.min(500_000, Math.round(grams)));
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function extractStringArray(val: string | string[] | undefined): string[] {
  if (!val) {
    return [];
  }
  if (typeof val === "string") {
    return val.trim().length > 0 ? [val.trim()] : [];
  }
  return val.map((item) => item.trim()).filter((item) => item.length > 0);
}

function collectOzonImages(
  info: OzonProductInfoItem | undefined,
  attr: OzonProductAttributesItem | undefined,
  title: string,
): ProductImageJson[] {
  const seen = new Set<string>();
  const urls: string[] = [];

  const pushUrl = (rawUrl: string | undefined): void => {
    if (!rawUrl) {
      return;
    }
    const clean = rawUrl.trim();
    if (clean.length === 0 || seen.has(clean)) {
      return;
    }
    seen.add(clean);
    urls.push(clean);
  };

  for (const primary of extractStringArray(info?.primary_image)) {
    pushUrl(primary);
  }
  pushUrl(attr?.primary_image);

  if (attr?.images && attr.images.length > 0) {
    const sorted = [...attr.images].sort((a, b) => {
      if (a.default && !b.default) return -1;
      if (!a.default && b.default) return 1;
      return (a.index ?? 0) - (b.index ?? 0);
    });
    for (const img of sorted) {
      pushUrl(img.file_name);
    }
  }

  for (const url of info?.images ?? []) {
    pushUrl(url);
  }
  for (const url of extractStringArray(info?.color_image)) {
    pushUrl(url);
  }

  return urls.slice(0, 20).map((url, index) => ({
    url,
    alt: title,
    position: index,
  }));
}

async function runWithConcurrency<TInput, TResult>(
  items: readonly TInput[],
  concurrency: number,
  worker: (item: TInput) => Promise<TResult>,
): Promise<TResult[]> {
  const results: TResult[] = new Array(items.length);
  let cursor = 0;

  async function next(): Promise<void> {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      const item = items[idx];
      if (item !== undefined) {
        results[idx] = await worker(item);
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => next(),
  );
  await Promise.all(workers);
  return results;
}

// ============================================================================
// Public Ozon Seller API Adapter Functions
// ============================================================================

/**
 * Verifies Ozon Seller API credentials using `POST /v3/product/list` (limit: 1),
 * or validates sandbox mode instantaneously.
 */
export async function testOzonConnection(
  params: OzonTestParams,
): Promise<MarketplaceConnectionTestResult> {
  const startedAt = Date.now();

  if (params.isSandbox) {
    const label = params.clientId?.trim()
      ? `Ozon Sandbox (Client-Id ${params.clientId.trim()})`
      : "Ozon Seller Sandbox";
    return {
      ok: true,
      marketplace: "ozon",
      isSandbox: true,
      message: `Подключение к песочнице Ozon Seller API активно (доступно ${OZON_SANDBOX_TOTAL_COUNT} демо-товаров).`,
      latencyMs: Date.now() - startedAt,
      sellerInfo: {
        totalProducts: OZON_SANDBOX_TOTAL_COUNT,
        warehousesCount: 2,
        accountLabel: label,
      },
    };
  }

  const clientId = params.clientId?.trim() ?? "";
  const apiKey = params.apiKey?.trim() ?? "";
  if (!clientId || !apiKey) {
    return {
      ok: false,
      marketplace: "ozon",
      isSandbox: false,
      message:
        "Укажите Client-Id и Api-Key из личного кабинета Ozon Seller (Настройки -> API-ключи).",
      latencyMs: Date.now() - startedAt,
    };
  }

  try {
    const client = new OzonHttpClient(clientId, apiKey);
    const data = await client.post<OzonProductListResponse>("/v3/product/list", {
      filter: { visibility: "ALL" },
      limit: 1,
    });
    const totalProducts = data.result?.total ?? data.result?.items?.length ?? 0;

    return {
      ok: true,
      marketplace: "ozon",
      isSandbox: false,
      message: `Подключение к Ozon Seller API успешно подтверждено. Найдено товаров в кабинете: ${totalProducts}.`,
      latencyMs: Date.now() - startedAt,
      sellerInfo: {
        totalProducts,
        accountLabel: `Client-Id ${clientId}`,
      },
    };
  } catch (err) {
    return {
      ok: false,
      marketplace: "ozon",
      isSandbox: false,
      message:
        err instanceof Error
          ? err.message
          : "Не удалось проверить подключение к Ozon Seller API.",
      latencyMs: Date.now() - startedAt,
    };
  }
}

/**
 * Fetches and normalizes seller products from Ozon Seller API (v3/v4/v5 + v1 description),
 * or returns the rich sandbox catalog when `isSandbox: true`.
 */
export async function fetchOzonProducts(
  params: OzonFetchParams,
): Promise<MarketplaceFetchResult> {
  const limit =
    typeof params.limit === "number" && Number.isFinite(params.limit) && params.limit > 0
      ? Math.min(5_000, Math.trunc(params.limit))
      : 500;

  if (params.isSandbox) {
    const sandboxProducts = getOzonSandboxCatalog(limit);
    return {
      products: sandboxProducts,
      meta: {
        marketplace: "ozon",
        isSandbox: true,
        fetchedCount: sandboxProducts.length,
        warehouses: ["Ozon FBO Хоругвино", "Ozon FBS Москва"],
        warnings: [],
      },
    };
  }

  const clientId = params.clientId?.trim() ?? "";
  const apiKey = params.apiKey?.trim() ?? "";
  if (!clientId || !apiKey) {
    throw new OzonApiError(
      "Для живого импорта с Ozon укажите Client-Id и Api-Key или включите режим песочницы.",
      400,
    );
  }

  const client = new OzonHttpClient(clientId, apiKey);
  const warnings: string[] = [];

  // 1. Paginate POST /v3/product/list
  const listItems: OzonProductListItem[] = [];
  let lastId = "";
  while (listItems.length < limit) {
    const pageLimit = Math.min(1000, limit - listItems.length);
    const listResp = await client.post<OzonProductListResponse>(
      "/v3/product/list",
      {
        filter: { visibility: "ALL" },
        last_id: lastId,
        limit: pageLimit,
      },
    );
    const pageItems = listResp.result?.items ?? [];
    if (pageItems.length === 0) {
      break;
    }
    listItems.push(...pageItems);
    const nextLastId = listResp.result?.last_id ?? "";
    if (!nextLastId || nextLastId === lastId || pageItems.length < pageLimit) {
      break;
    }
    lastId = nextLastId;
  }

  const targetItems = listItems.slice(0, limit);
  if (targetItems.length === 0) {
    return {
      products: [],
      meta: {
        marketplace: "ozon",
        isSandbox: false,
        fetchedCount: 0,
        warehouses: [],
        warnings: ["В личном кабинете Ozon не найдено ни одного товара."],
      },
    };
  }

  const allProductIds = targetItems.map((item) => item.product_id);
  const idBatches = chunkArray(allProductIds, OZON_BATCH_SIZE);

  // 2. Batch POST /v3/product/info/list
  const infoMap = new Map<number, OzonProductInfoItem>();
  for (const batch of idBatches) {
    const resp = await client.post<OzonProductInfoListResponse>(
      "/v3/product/info/list",
      { product_id: batch },
    );
    const items = resp.items ?? resp.result?.items ?? [];
    for (const item of items) {
      infoMap.set(item.id, item);
    }
  }

  // 3. Batch POST /v4/product/info/attributes
  const attributesMap = new Map<number, OzonProductAttributesItem>();
  for (const batch of idBatches) {
    try {
      const resp = await client.post<OzonProductAttributesResponse>(
        "/v4/product/info/attributes",
        {
          filter: { product_id: batch, visibility: "ALL" },
          limit: OZON_BATCH_SIZE,
        },
      );
      for (const item of resp.result ?? []) {
        attributesMap.set(item.id, item);
      }
    } catch (err) {
      warnings.push(
        `Не удалось получить характеристики части товаров Ozon (/v4/product/info/attributes): ${
          err instanceof Error ? err.message : "ошибка API"
        }`,
      );
    }
  }

  // 4. Batch POST /v5/product/info/prices
  const pricesMap = new Map<number, OzonProductPriceItem>();
  for (const batch of idBatches) {
    try {
      const resp = await client.post<OzonProductPricesResponse>(
        "/v5/product/info/prices",
        {
          filter: { product_id: batch, visibility: "ALL" },
          limit: OZON_BATCH_SIZE,
        },
      );
      const items = resp.items ?? resp.result?.items ?? [];
      for (const item of items) {
        pricesMap.set(item.product_id, item);
      }
    } catch (err) {
      warnings.push(
        `Не удалось загрузить цены Ozon (/v5/product/info/prices): ${
          err instanceof Error ? err.message : "ошибка API"
        }`,
      );
    }
  }

  // 5. Batch POST /v4/product/info/stocks
  const stocksMap = new Map<number, OzonProductStocksItem>();
  const warehouseTypes = new Set<string>();
  for (const batch of idBatches) {
    try {
      const resp = await client.post<OzonProductStocksResponse>(
        "/v4/product/info/stocks",
        {
          filter: { product_id: batch, visibility: "ALL" },
          limit: OZON_BATCH_SIZE,
        },
      );
      const items = resp.items ?? resp.result?.items ?? [];
      for (const item of items) {
        stocksMap.set(item.product_id, item);
        for (const stock of item.stocks ?? []) {
          if (stock.type) {
            warehouseTypes.add(`Ozon ${stock.type.toUpperCase()}`);
          }
        }
      }
    } catch (err) {
      warnings.push(
        `Не удалось загрузить остатки Ozon (/v4/product/info/stocks): ${
          err instanceof Error ? err.message : "ошибка API"
        }`,
      );
    }
  }

  // 6. Fetch POST /v1/product/info/description for items lacking annotation attribute 4191
  const descriptionMap = new Map<number, string>();
  const idsNeedingDescription: number[] = [];

  for (const item of targetItems) {
    const attrItem = attributesMap.get(item.product_id);
    const annotationAttr = attrItem?.attributes?.find(
      (entry) => entry.id === OZON_ATTR_ANNOTATION,
    );
    const annotationText = annotationAttr?.values
      ?.map((v) => v.value?.trim() ?? "")
      .filter(Boolean)
      .join("\n");

    if (annotationText && annotationText.length > 0) {
      descriptionMap.set(item.product_id, stripHtmlTags(annotationText));
    } else {
      idsNeedingDescription.push(item.product_id);
    }
  }

  if (idsNeedingDescription.length > 0) {
    await runWithConcurrency(
      idsNeedingDescription,
      OZON_DESCRIPTION_CONCURRENCY,
      async (productId) => {
        try {
          const resp = await client.post<OzonProductDescriptionResponse>(
            "/v1/product/info/description",
            { product_id: productId },
          );
          const rawDesc = resp.result?.description ?? "";
          if (rawDesc.trim().length > 0) {
            descriptionMap.set(productId, stripHtmlTags(rawDesc));
          }
        } catch {
          // Non-fatal: item can still be imported without long description
        }
      },
    );
  }

  // 7. Normalize into NormalizedImportProduct[]
  const normalized: NormalizedImportProduct[] = [];

  for (const listItem of targetItems) {
    const productId = listItem.product_id;
    const info = infoMap.get(productId);
    const attrItem = attributesMap.get(productId);
    const priceItem = pricesMap.get(productId);
    const stockItem = stocksMap.get(productId);

    const offerId =
      info?.offer_id?.trim() ||
      attrItem?.offer_id?.trim() ||
      listItem.offer_id?.trim() ||
      `OZ-${productId}`;

    const title = (
      info?.name?.trim() ||
      attrItem?.name?.trim() ||
      `Товар Ozon ${offerId}`
    ).slice(0, 240);

    const parsedAttributes: Record<string, string> = {};
    let vendor: string | null = null;
    let productType: string | null = null;
    let colorValue: string | null = null;
    let sizeValue: string | null = null;
    let modelName: string | null = null;

    for (const entry of attrItem?.attributes ?? []) {
      if (entry.id === OZON_ATTR_ANNOTATION) {
        continue;
      }
      const joinedValue = (entry.values ?? [])
        .map((v) => v.value?.trim() ?? "")
        .filter((v) => v.length > 0)
        .join(", ");

      if (!joinedValue) {
        continue;
      }

      if (entry.id === OZON_ATTR_BRAND) {
        vendor = joinedValue.slice(0, 120);
      } else if (entry.id === OZON_ATTR_TYPE) {
        productType = joinedValue.slice(0, 120);
      } else if (entry.id === OZON_ATTR_COLOR) {
        colorValue = joinedValue;
      } else if (entry.id === OZON_ATTR_SIZE_RU || entry.id === OZON_ATTR_SIZE_VENDOR) {
        if (!sizeValue) {
          sizeValue = joinedValue;
        }
      } else if (entry.id === OZON_ATTR_MODEL) {
        modelName = joinedValue;
      }

      const label = KNOWN_OZON_ATTRIBUTE_LABELS[entry.id];
      if (label) {
        parsedAttributes[label] = joinedValue;
      }
    }

    // Price extraction: prefer marketing_seller_price / marketing_price / price from v5, fallback to v3
    const v5Price = priceItem?.price;
    const rawCurrentPrice =
      v5Price?.marketing_seller_price ||
      v5Price?.marketing_price ||
      v5Price?.price ||
      info?.marketing_price ||
      info?.price;
    const rawOldPrice = v5Price?.old_price || info?.old_price;

    const priceKopecks = rublesToKopecks(rawCurrentPrice);
    const parsedOldKopecks = rublesToKopecks(rawOldPrice);
    const compareAtPriceKopecks =
      parsedOldKopecks > priceKopecks ? parsedOldKopecks : null;

    const vatCode = mapOzonVatCode(v5Price?.vat ?? info?.vat);

    // Stocks: sum FBO + FBS available (present - reserved)
    let totalInventory = 0;
    let ozonSkuFromStocks: string | null = null;
    for (const stock of stockItem?.stocks ?? []) {
      const available = Math.max(
        0,
        (stock.present ?? 0) - (stock.reserved ?? 0),
      );
      totalInventory += available;
      if (!ozonSkuFromStocks && stock.sku && stock.sku > 0) {
        ozonSkuFromStocks = String(stock.sku);
      }
    }

    const ozonSkuFromInfo =
      info?.sources?.find((s) => s.sku && s.sku > 0)?.sku ?? info?.sku;
    const ozonSku =
      ozonSkuFromStocks ??
      (ozonSkuFromInfo && ozonSkuFromInfo > 0 ? String(ozonSkuFromInfo) : null);

    const barcode =
      info?.barcodes?.find((b) => b.trim().length > 0)?.trim() ||
      info?.barcode?.trim() ||
      attrItem?.barcode?.trim() ||
      null;

    const weightGrams = convertWeightToGrams(
      attrItem?.weight,
      attrItem?.weight_unit,
      300,
    );
    const lengthMm = convertDimensionToMm(
      attrItem?.depth,
      attrItem?.dimension_unit,
      200,
    );
    const widthMm = convertDimensionToMm(
      attrItem?.width,
      attrItem?.dimension_unit,
      150,
    );
    const heightMm = convertDimensionToMm(
      attrItem?.height,
      attrItem?.dimension_unit,
      50,
    );

    const images = collectOzonImages(info, attrItem, title);
    const optionValues: Record<string, string> = {};
    const options: ProductOptionJson[] = [];
    if (colorValue) {
      optionValues["Цвет"] = colorValue;
      options.push({ name: "Цвет", values: [colorValue] });
    }
    if (sizeValue) {
      optionValues["Размер"] = sizeValue;
      options.push({ name: "Размер", values: [sizeValue] });
    }

    const variantTitleParts = [colorValue, sizeValue].filter(
      (part): part is string => Boolean(part),
    );
    const variantTitle =
      variantTitleParts.length > 0 ? variantTitleParts.join(" / ") : "Базовый";

    const variant: NormalizedImportVariant = {
      title: variantTitle.slice(0, 200),
      sku: offerId.slice(0, 120),
      barcode: barcode ? barcode.slice(0, 64) : null,
      optionValues,
      priceKopecks,
      compareAtPriceKopecks,
      inventoryQty: totalInventory,
      weightGrams,
      lengthMm,
      widthMm,
      heightMm,
      imageUrl: images[0]?.url ?? null,
      ozonSku,
    };

    const tags = ["ozon"];
    if (vendor) tags.push(vendor.toLowerCase());
    if (productType) tags.push(productType.toLowerCase());

    normalized.push({
      title,
      subtitle: modelName && modelName !== title ? modelName.slice(0, 240) : null,
      description: descriptionMap.get(productId) ?? "",
      vendor,
      productType,
      categoryName: productType,
      tags: Array.from(new Set(tags)).slice(0, 30),
      images,
      options,
      attributes: parsedAttributes,
      vatCode,
      ozonProductId: String(productId),
      ozonOfferId: offerId.slice(0, 128),
      variants: [variant],
    });
  }

  return {
    products: normalized,
    meta: {
      marketplace: "ozon",
      isSandbox: false,
      fetchedCount: normalized.length,
      warehouses: Array.from(warehouseTypes),
      warnings,
    },
  };
}
