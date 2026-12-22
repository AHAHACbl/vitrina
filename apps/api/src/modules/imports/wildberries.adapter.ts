import type { ProductImageJson, ProductOptionJson } from "@vitrina/db";
import { rublesToKopecks } from "./ozon.adapter.js";
import {
  getWildberriesSandboxCatalog,
  WILDBERRIES_SANDBOX_TOTAL_COUNT,
} from "./sandbox-catalogs.js";
import type {
  MarketplaceConnectionTestResult,
  MarketplaceFetchResult,
  NormalizedImportProduct,
  NormalizedImportVariant,
  WildberriesFetchParams,
  WildberriesTestParams,
} from "./types.js";

const WB_CONTENT_BASE_URL = "https://content-api.wildberries.ru";
const WB_PRICES_BASE_URL = "https://discounts-prices-api.wildberries.ru";
const WB_MARKETPLACE_BASE_URL = "https://marketplace-api.wildberries.ru";

const WB_REQUEST_TIMEOUT_MS = 20_000;
const WB_MAX_RETRIES = 4;
const WB_BASE_BACKOFF_MS = 600;
const WB_MIN_REQUEST_INTERVAL_MS = 220;
const WB_CARDS_PAGE_LIMIT = 100;
const WB_PRICES_PAGE_LIMIT = 1000;
const WB_STOCKS_BATCH_SIZE = 1000;

// ============================================================================
// Typed Wildberries API Response Shapes
// ============================================================================

interface WbPhoto {
  big?: string;
  c516x688?: string;
  c246x328?: string;
  square?: string;
  tm?: string;
}

interface WbDimensions {
  length?: number;
  width?: number;
  height?: number;
  weightBrutto?: number;
  isValid?: boolean;
}

interface WbCharacteristic {
  id?: number;
  name?: string;
  value?: string | number | boolean | Array<string | number>;
}

interface WbCardSize {
  chrtID: number;
  techSize?: string;
  wbSize?: string;
  skus?: string[];
}

interface WbCardTag {
  id?: number;
  name?: string;
  color?: string;
}

interface WbCard {
  nmID: number;
  imtID?: number;
  nmUUID?: string;
  subjectID?: number;
  subjectName?: string;
  vendorCode?: string;
  brand?: string;
  title?: string;
  description?: string;
  photos?: WbPhoto[];
  dimensions?: WbDimensions;
  characteristics?: WbCharacteristic[];
  sizes?: WbCardSize[];
  tags?: WbCardTag[];
  updatedAt?: string;
}

interface WbCardsListResponse {
  cards?: WbCard[];
  cursor?: {
    updatedAt?: string;
    nmID?: number;
    total?: number;
  };
  error?: boolean;
  errorText?: string;
}

interface WbPriceSize {
  sizeID?: number;
  price?: number;
  discountedPrice?: number;
  clubDiscountedPrice?: number;
  techSizeName?: string;
}

interface WbGoodPrice {
  nmID: number;
  vendorCode?: string;
  discount?: number;
  editableSizePrice?: boolean;
  sizes?: WbPriceSize[];
}

interface WbPricesResponse {
  data?: {
    listGoods?: WbGoodPrice[];
  };
  error?: boolean;
  errorText?: string;
}

interface WbWarehouse {
  id: number;
  name: string;
  officeId?: number;
  cargoType?: number;
  deliveryType?: number;
}

interface WbStocksResponse {
  stocks?: Array<{
    sku: string;
    amount: number;
  }>;
}

interface WbErrorPayload {
  errorText?: string;
  detail?: string;
  title?: string;
  message?: string;
}

// ============================================================================
// Rate-Limited HTTP Client with Exponential Backoff Retry (429 / 5xx)
// ============================================================================

export class WildberriesApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "WildberriesApiError";
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeWbToken(rawToken: string | undefined): string {
  if (!rawToken) {
    return "";
  }
  return rawToken.trim().replace(/^Bearer\s+/i, "").trim();
}

function parseWbRetryDelayMs(headers: Headers): number | null {
  const wbRetry = headers.get("x-ratelimit-retry") ?? headers.get("retry-after");
  if (!wbRetry) {
    return null;
  }
  const seconds = Number(wbRetry);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(30_000, Math.round(seconds * 1000));
  }
  return null;
}

class WildberriesHttpClient {
  private lastRequestAt = 0;

  private async paceRequest(): Promise<void> {
    const now = Date.now();
    const waitMs = this.lastRequestAt + WB_MIN_REQUEST_INTERVAL_MS - now;
    if (waitMs > 0) {
      await sleep(waitMs);
    }
    this.lastRequestAt = Date.now();
  }

  async request<TResponse>(options: {
    url: string;
    method: "GET" | "POST";
    token: string;
    body?: Record<string, unknown>;
  }): Promise<TResponse> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= WB_MAX_RETRIES; attempt += 1) {
      await this.paceRequest();

      try {
        const response = await fetch(options.url, {
          method: options.method,
          headers: {
            Authorization: options.token,
            Accept: "application/json",
            ...(options.body ? { "Content-Type": "application/json" } : {}),
          },
          ...(options.body ? { body: JSON.stringify(options.body) } : {}),
          signal: AbortSignal.timeout(WB_REQUEST_TIMEOUT_MS),
        });

        if (response.ok) {
          return (await response.json()) as TResponse;
        }

        const isRetryable =
          response.status === 429 ||
          (response.status >= 500 && response.status <= 599);

        const rawText = await response.text().catch(() => "");
        let parsedError: WbErrorPayload | null = null;
        if (rawText) {
          try {
            parsedError = JSON.parse(rawText) as WbErrorPayload;
          } catch {
            parsedError = null;
          }
        }

        if (isRetryable && attempt < WB_MAX_RETRIES) {
          const retryDelay = parseWbRetryDelayMs(response.headers);
          const jitter = Math.floor(Math.random() * 250);
          const delayMs =
            retryDelay ?? WB_BASE_BACKOFF_MS * 2 ** attempt + jitter;
          await sleep(delayMs);
          continue;
        }

        if (response.status === 401 || response.status === 403) {
          throw new WildberriesApiError(
            "Недействительный токен Wildberries API или отсутствуют необходимые права доступа (Контент / Цены и скидки / Маркетплейс).",
            response.status,
          );
        }

        const detail =
          parsedError?.errorText ||
          parsedError?.detail ||
          parsedError?.title ||
          parsedError?.message ||
          rawText.slice(0, 200);

        throw new WildberriesApiError(
          `Ошибка Wildberries API (HTTP ${response.status})${detail ? `: ${detail}` : ""}`,
          response.status,
        );
      } catch (err) {
        if (err instanceof WildberriesApiError) {
          throw err;
        }
        lastError =
          err instanceof Error
            ? err
            : new Error("Сетевая ошибка при обращении к Wildberries API");
        if (attempt < WB_MAX_RETRIES) {
          const jitter = Math.floor(Math.random() * 250);
          await sleep(WB_BASE_BACKOFF_MS * 2 ** attempt + jitter);
          continue;
        }
      }
    }

    throw new WildberriesApiError(
      lastError?.message ?? "Не удалось связаться с Wildberries API",
      503,
    );
  }
}

// ============================================================================
// Pure Normalization Helpers
// ============================================================================

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function formatWbCharacteristicValue(
  value: WbCharacteristic["value"],
): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (Array.isArray(value)) {
    const joined = value
      .map((item) => String(item).trim())
      .filter((item) => item.length > 0)
      .join(", ");
    return joined.length > 0 ? joined : null;
  }
  if (typeof value === "boolean") {
    return value ? "Да" : "Нет";
  }
  const str = String(value).trim();
  return str.length > 0 ? str : null;
}

function extractCardColor(card: WbCard): string | null {
  for (const ch of card.characteristics ?? []) {
    const name = ch.name?.trim().toLowerCase() ?? "";
    if (name === "цвет" || name === "цвет товара") {
      const val = formatWbCharacteristicValue(ch.value);
      if (val) {
        return val;
      }
    }
  }
  return null;
}

function extractCardPhotos(card: WbCard): string[] {
  const urls: string[] = [];
  for (const photo of card.photos ?? []) {
    const best = photo.big || photo.c516x688 || photo.square || photo.c246x328 || photo.tm;
    if (best && best.trim().length > 0) {
      urls.push(best.trim());
    }
  }
  return urls;
}

function convertWbCmToMm(cm: number | undefined, fallbackMm: number): number {
  if (typeof cm !== "number" || !Number.isFinite(cm) || cm <= 0) {
    return fallbackMm;
  }
  return Math.max(1, Math.min(5_000, Math.round(cm * 10)));
}

function convertWbKgToGrams(
  kg: number | undefined,
  fallbackGrams: number,
): number {
  if (typeof kg !== "number" || !Number.isFinite(kg) || kg <= 0) {
    return fallbackGrams;
  }
  return Math.max(1, Math.min(500_000, Math.round(kg * 1000)));
}

function resolveSizeLabel(size: WbCardSize): string | null {
  const tech = size.techSize?.trim() ?? "";
  const wb = size.wbSize?.trim() ?? "";

  const isMeaningful = (val: string): boolean =>
    val.length > 0 && val !== "0" && val !== "-" && val.toLowerCase() !== "none";

  if (isMeaningful(tech) && isMeaningful(wb) && tech !== wb) {
    return `${wb} (${tech})`;
  }
  if (isMeaningful(tech)) {
    return tech;
  }
  if (isMeaningful(wb)) {
    return wb;
  }
  return null;
}

interface ResolvedSizePrice {
  priceKopecks: number;
  compareAtPriceKopecks: number | null;
}

function resolveWbSizePrice(
  goodPrice: WbGoodPrice | undefined,
  size: WbCardSize | undefined,
): ResolvedSizePrice {
  if (!goodPrice || !goodPrice.sizes || goodPrice.sizes.length === 0) {
    return { priceKopecks: 0, compareAtPriceKopecks: null };
  }

  const matched =
    (size
      ? goodPrice.sizes.find(
          (item) =>
            (item.sizeID !== undefined && item.sizeID === size.chrtID) ||
            (size.techSize && item.techSizeName === size.techSize),
        )
      : undefined) ?? goodPrice.sizes[0];

  if (!matched) {
    return { priceKopecks: 0, compareAtPriceKopecks: null };
  }

  const originalKopecks = rublesToKopecks(matched.price);
  const discountedKopecks = rublesToKopecks(
    matched.discountedPrice ?? matched.price,
  );
  const effectivePrice = discountedKopecks > 0 ? discountedKopecks : originalKopecks;
  const compareAt =
    originalKopecks > effectivePrice ? originalKopecks : null;

  return {
    priceKopecks: effectivePrice,
    compareAtPriceKopecks: compareAt,
  };
}

function normalizeWbCardGroup(
  groupCards: readonly WbCard[],
  pricesByNmId: ReadonlyMap<number, WbGoodPrice>,
  stocksByBarcode: ReadonlyMap<string, number>,
): NormalizedImportProduct | null {
  const primary = groupCards[0];
  if (!primary) {
    return null;
  }

  const title = (
    primary.title?.trim() ||
    primary.subjectName?.trim() ||
    primary.vendorCode?.trim() ||
    `Товар Wildberries ${primary.nmID}`
  ).slice(0, 240);

  const description = (primary.description ?? "").trim();
  const vendor = primary.brand?.trim() ? primary.brand.trim().slice(0, 120) : null;
  const productType = primary.subjectName?.trim()
    ? primary.subjectName.trim().slice(0, 120)
    : null;

  // Collect attributes across primary card characteristics
  const attributes: Record<string, string> = {};
  if (vendor) {
    attributes["Бренд"] = vendor;
  }
  for (const ch of primary.characteristics ?? []) {
    const key = ch.name?.trim();
    const val = formatWbCharacteristicValue(ch.value);
    if (key && val) {
      attributes[key] = val;
    }
  }

  // Collect deduplicated photos across all cards in imtID group
  const seenPhotoUrls = new Set<string>();
  const images: ProductImageJson[] = [];
  for (const card of groupCards) {
    for (const url of extractCardPhotos(card)) {
      if (!seenPhotoUrls.has(url) && images.length < 20) {
        seenPhotoUrls.add(url);
        images.push({
          url,
          alt: title,
          position: images.length,
        });
      }
    }
  }

  const isMultiCardGroup = groupCards.length > 1;
  const colorValuesSet = new Set<string>();
  const sizeValuesSet = new Set<string>();
  const usedSkus = new Set<string>();
  const variants: NormalizedImportVariant[] = [];

  for (let cardIndex = 0; cardIndex < groupCards.length; cardIndex += 1) {
    const card = groupCards[cardIndex];
    if (!card) {
      continue;
    }
    const cardColor =
      extractCardColor(card) ??
      (isMultiCardGroup
        ? card.vendorCode?.trim() || `Вариант ${cardIndex + 1}`
        : null);
    const cardPhotos = extractCardPhotos(card);
    const cardMainImage = cardPhotos[0] ?? images[0]?.url ?? null;
    const goodPrice = pricesByNmId.get(card.nmID);

    const weightGrams = convertWbKgToGrams(card.dimensions?.weightBrutto, 350);
    const lengthMm = convertWbCmToMm(card.dimensions?.length, 250);
    const widthMm = convertWbCmToMm(card.dimensions?.width, 200);
    const heightMm = convertWbCmToMm(card.dimensions?.height, 60);

    const cardSizes: WbCardSize[] =
      card.sizes && card.sizes.length > 0
        ? card.sizes
        : [{ chrtID: card.nmID, techSize: "0", skus: [] }];

    for (const size of cardSizes) {
      const sizeLabel = resolveSizeLabel(size);
      const optionValues: Record<string, string> = {};

      if (cardColor) {
        optionValues["Цвет"] = cardColor;
        colorValuesSet.add(cardColor);
      }
      if (sizeLabel) {
        optionValues["Размер"] = sizeLabel;
        sizeValuesSet.add(sizeLabel);
      }

      const titleParts = [cardColor, sizeLabel].filter(
        (part): part is string => Boolean(part),
      );
      const variantTitle =
        titleParts.length > 0 ? titleParts.join(" / ") : "Базовый";

      const baseSku = card.vendorCode?.trim()
        ? sizeLabel
          ? `${card.vendorCode.trim()}-${sizeLabel}`
          : card.vendorCode.trim()
        : `WB-${card.nmID}-${size.chrtID}`;

      let uniqueSku = baseSku.replace(/\s+/g, "-").slice(0, 120);
      if (usedSkus.has(uniqueSku)) {
        uniqueSku = `${uniqueSku.slice(0, 100)}-${size.chrtID}`.slice(0, 120);
      }
      usedSkus.add(uniqueSku);

      const skus = (size.skus ?? [])
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      const primaryBarcode = skus[0] ?? null;

      let inventoryQty = 0;
      for (const barcode of skus) {
        inventoryQty += stocksByBarcode.get(barcode) ?? 0;
      }

      const { priceKopecks, compareAtPriceKopecks } = resolveWbSizePrice(
        goodPrice,
        size,
      );

      variants.push({
        title: variantTitle.slice(0, 200),
        sku: uniqueSku,
        barcode: primaryBarcode ? primaryBarcode.slice(0, 64) : null,
        optionValues,
        priceKopecks,
        compareAtPriceKopecks,
        inventoryQty,
        weightGrams,
        lengthMm,
        widthMm,
        heightMm,
        imageUrl: cardMainImage,
        wbChrtId: String(size.chrtID),
      });
    }
  }

  const options: ProductOptionJson[] = [];
  if (colorValuesSet.size > 0 && (isMultiCardGroup || colorValuesSet.size > 1)) {
    options.push({ name: "Цвет", values: Array.from(colorValuesSet) });
  }
  if (sizeValuesSet.size > 0) {
    options.push({ name: "Размер", values: Array.from(sizeValuesSet) });
  }

  const tags = ["wildberries"];
  if (vendor) tags.push(vendor.toLowerCase());
  if (productType) tags.push(productType.toLowerCase());
  for (const tag of primary.tags ?? []) {
    if (tag.name?.trim()) {
      tags.push(tag.name.trim().toLowerCase());
    }
  }

  return {
    title,
    subtitle: productType && productType !== title ? productType : null,
    description,
    vendor,
    productType,
    categoryName: productType,
    tags: Array.from(new Set(tags)).slice(0, 30),
    images,
    options,
    attributes,
    vatCode: 1,
    wbNmId: String(primary.nmID),
    wbVendorCode: primary.vendorCode?.trim()
      ? primary.vendorCode.trim().slice(0, 128)
      : `WB-${primary.nmID}`,
    variants,
  };
}

// ============================================================================
// Public Wildberries API Adapter Functions
// ============================================================================

/**
 * Verifies Wildberries Seller API token via `POST /content/v2/get/cards/list` (limit: 1),
 * or validates sandbox mode instantaneously.
 */
export async function testWildberriesConnection(
  params: WildberriesTestParams,
): Promise<MarketplaceConnectionTestResult> {
  const startedAt = Date.now();

  if (params.isSandbox) {
    return {
      ok: true,
      marketplace: "wildberries",
      isSandbox: true,
      message: `Подключение к песочнице Wildberries API активно (доступно ${WILDBERRIES_SANDBOX_TOTAL_COUNT} демо-товаров).`,
      latencyMs: Date.now() - startedAt,
      sellerInfo: {
        totalProducts: WILDBERRIES_SANDBOX_TOTAL_COUNT,
        warehousesCount: 2,
        accountLabel: "Wildberries Seller Sandbox",
      },
    };
  }

  const token = normalizeWbToken(params.contentToken || params.apiToken);
  if (!token) {
    return {
      ok: false,
      marketplace: "wildberries",
      isSandbox: false,
      message:
        "Укажите API-токен Wildberries (категории «Контент», «Цены и скидки», «Маркетплейс»).",
      latencyMs: Date.now() - startedAt,
    };
  }

  try {
    const client = new WildberriesHttpClient();
    const resp = await client.request<WbCardsListResponse>({
      url: `${WB_CONTENT_BASE_URL}/content/v2/get/cards/list`,
      method: "POST",
      token,
      body: {
        settings: {
          cursor: { limit: 1 },
          filter: { withPhoto: -1 },
        },
      },
    });

    if (resp.error) {
      return {
        ok: false,
        marketplace: "wildberries",
        isSandbox: false,
        message: resp.errorText || "Wildberries API вернул ошибку при проверке токена.",
        latencyMs: Date.now() - startedAt,
      };
    }

    const sampleCount = resp.cards?.length ?? 0;
    return {
      ok: true,
      marketplace: "wildberries",
      isSandbox: false,
      message:
        sampleCount > 0
          ? "Подключение к Wildberries Content API успешно подтверждено."
          : "Подключение к Wildberries Content API подтверждено (карточек в кабинете пока нет).",
      latencyMs: Date.now() - startedAt,
      sellerInfo: {
        totalProducts: resp.cursor?.total ?? sampleCount,
        accountLabel: "Wildberries Seller API",
      },
    };
  } catch (err) {
    return {
      ok: false,
      marketplace: "wildberries",
      isSandbox: false,
      message:
        err instanceof Error
          ? err.message
          : "Не удалось проверить подключение к Wildberries API.",
      latencyMs: Date.now() - startedAt,
    };
  }
}

/**
 * Fetches and normalizes seller cards, prices, and FBS warehouse stocks from Wildberries API v2/v3,
 * or returns the rich sandbox catalog when `isSandbox: true`.
 */
export async function fetchWildberriesProducts(
  params: WildberriesFetchParams,
): Promise<MarketplaceFetchResult> {
  const limit =
    typeof params.limit === "number" && Number.isFinite(params.limit) && params.limit > 0
      ? Math.min(5_000, Math.trunc(params.limit))
      : 500;

  if (params.isSandbox) {
    const sandboxProducts = getWildberriesSandboxCatalog(limit);
    return {
      products: sandboxProducts,
      meta: {
        marketplace: "wildberries",
        isSandbox: true,
        fetchedCount: sandboxProducts.length,
        warehouses: ["WB Коледино (FBS)", "WB Подольск (FBS)"],
        warnings: [],
      },
    };
  }

  const contentToken = normalizeWbToken(params.contentToken || params.apiToken);
  const pricesToken = normalizeWbToken(params.pricesToken || params.apiToken);
  const marketplaceToken = normalizeWbToken(
    params.marketplaceToken || params.apiToken,
  );

  if (!contentToken) {
    throw new WildberriesApiError(
      "Для живого импорта с Wildberries укажите API-токен с правами «Контент» или включите режим песочницы.",
      400,
    );
  }

  const client = new WildberriesHttpClient();
  const warnings: string[] = [];

  // 1. Cursor-paginate Content API v2
  const allCards: WbCard[] = [];
  let cursorUpdatedAt: string | undefined;
  let cursorNmId: number | undefined;

  while (allCards.length < limit) {
    const pageLimit = Math.min(WB_CARDS_PAGE_LIMIT, limit - allCards.length);
    const cursorPayload: Record<string, unknown> = { limit: pageLimit };
    if (cursorUpdatedAt && cursorNmId !== undefined) {
      cursorPayload["updatedAt"] = cursorUpdatedAt;
      cursorPayload["nmID"] = cursorNmId;
    }

    const resp = await client.request<WbCardsListResponse>({
      url: `${WB_CONTENT_BASE_URL}/content/v2/get/cards/list`,
      method: "POST",
      token: contentToken,
      body: {
        settings: {
          cursor: cursorPayload,
          filter: { withPhoto: -1 },
        },
      },
    });

    if (resp.error) {
      throw new WildberriesApiError(
        resp.errorText || "Ошибка получения карточек товаров Wildberries",
        502,
      );
    }

    const pageCards = resp.cards ?? [];
    if (pageCards.length === 0) {
      break;
    }

    allCards.push(...pageCards);

    const totalInPage = resp.cursor?.total ?? pageCards.length;
    if (
      totalInPage < pageLimit ||
      !resp.cursor?.updatedAt ||
      resp.cursor?.nmID === undefined
    ) {
      break;
    }

    cursorUpdatedAt = resp.cursor.updatedAt;
    cursorNmId = resp.cursor.nmID;
  }

  const cards = allCards.slice(0, limit);
  if (cards.length === 0) {
    return {
      products: [],
      meta: {
        marketplace: "wildberries",
        isSandbox: false,
        fetchedCount: 0,
        warehouses: [],
        warnings: ["В кабинете Wildberries не найдено карточек товаров."],
      },
    };
  }

  // 2. Fetch Discounts & Prices API v2
  const pricesByNmId = new Map<number, WbGoodPrice>();
  if (pricesToken) {
    try {
      let offset = 0;
      const maxPricePages = 20;
      for (let page = 0; page < maxPricePages; page += 1) {
        const resp = await client.request<WbPricesResponse>({
          url: `${WB_PRICES_BASE_URL}/api/v2/list/goods/filter?limit=${WB_PRICES_PAGE_LIMIT}&offset=${offset}`,
          method: "GET",
          token: pricesToken,
        });
        const goods = resp.data?.listGoods ?? [];
        for (const item of goods) {
          pricesByNmId.set(item.nmID, item);
        }
        if (goods.length < WB_PRICES_PAGE_LIMIT) {
          break;
        }
        offset += WB_PRICES_PAGE_LIMIT;
      }
    } catch (err) {
      warnings.push(
        `Не удалось загрузить цены Wildberries (Discounts & Prices API): ${
          err instanceof Error ? err.message : "проверьте права токена «Цены и скидки»"
        }`,
      );
    }
  } else {
    warnings.push(
      "Токен категории «Цены и скидки» не указан — цены установлены в 0 ₽ до обновления.",
    );
  }

  // 3. Fetch Seller Warehouses & FBS Stocks API v3
  const stocksByBarcode = new Map<string, number>();
  const warehouseNames: string[] = [];

  const allBarcodes = Array.from(
    new Set(
      cards.flatMap((card) =>
        (card.sizes ?? []).flatMap((size) =>
          (size.skus ?? [])
            .map((sku) => sku.trim())
            .filter((sku) => sku.length > 0),
        ),
      ),
    ),
  );

  if (marketplaceToken && allBarcodes.length > 0) {
    try {
      const warehouses = await client.request<WbWarehouse[]>({
        url: `${WB_MARKETPLACE_BASE_URL}/api/v3/warehouses`,
        method: "GET",
        token: marketplaceToken,
      });

      const barcodeBatches = chunkArray(allBarcodes, WB_STOCKS_BATCH_SIZE);

      for (const wh of warehouses ?? []) {
        warehouseNames.push(wh.name);
        for (const batch of barcodeBatches) {
          const stockResp = await client.request<WbStocksResponse>({
            url: `${WB_MARKETPLACE_BASE_URL}/api/v3/stocks/${wh.id}`,
            method: "POST",
            token: marketplaceToken,
            body: { skus: batch },
          });
          for (const entry of stockResp.stocks ?? []) {
            const current = stocksByBarcode.get(entry.sku) ?? 0;
            stocksByBarcode.set(
              entry.sku,
              current + Math.max(0, Math.trunc(entry.amount)),
            );
          }
        }
      }
    } catch (err) {
      warnings.push(
        `Не удалось загрузить FBS-остатки Wildberries (Marketplace API v3): ${
          err instanceof Error ? err.message : "проверьте права токена «Маркетплейс»"
        }`,
      );
    }
  } else if (!marketplaceToken) {
    warnings.push(
      "Токен категории «Маркетплейс» не указан — остатки FBS не синхронизированы.",
    );
  }

  // 4. Group cards by imtID and normalize into multi-variant NormalizedImportProduct[]
  const grouped = new Map<string, WbCard[]>();
  for (const card of cards) {
    const groupKey =
      card.imtID && card.imtID > 0 ? `imt:${card.imtID}` : `nm:${card.nmID}`;
    const existing = grouped.get(groupKey);
    if (existing) {
      existing.push(card);
    } else {
      grouped.set(groupKey, [card]);
    }
  }

  const normalized: NormalizedImportProduct[] = [];
  for (const groupCards of grouped.values()) {
    const product = normalizeWbCardGroup(
      groupCards,
      pricesByNmId,
      stocksByBarcode,
    );
    if (product) {
      normalized.push(product);
    }
  }

  return {
    products: normalized,
    meta: {
      marketplace: "wildberries",
      isSandbox: false,
      fetchedCount: normalized.length,
      warehouses: warehouseNames,
      warnings,
    },
  };
}
