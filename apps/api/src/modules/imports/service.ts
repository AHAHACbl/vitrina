import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";
import {
  and,
  collections,
  desc,
  eq,
  getDb,
  importJobs,
  inArray,
  marketplaceConnections,
  productCollections,
  products,
  productVariants,
  subscriptions,
  type CollectionRow,
  type ImportJobErrorJson,
  type ImportJobStatus,
  type MarketplaceConnectionRow,
  type ProductRow,
  type ProductVariantRow,
  type SubscriptionRow,
} from "@vitrina/db";
import {
  decryptJson,
  encryptJson,
  maskSecret,
  PLANS,
  slugifyRu,
  type ImportSource,
  type MarketplaceCode,
} from "@vitrina/shared";
import { enforcePlanQuota } from "../../lib/auth.js";
import { AppError, badRequest, notFound } from "../../lib/errors.js";
import { dispatchStoreWebhooks } from "../../lib/webhooks.js";
import {
  parseImportFile,
  previewImportFile,
  type FileInputPayload,
} from "./file-parser.js";
import {
  fetchOzonProducts,
  OzonApiError,
  testOzonConnection,
} from "./ozon.adapter.js";
import {
  toImportJobSummary,
  toSafeMarketplaceConnection,
  type ColumnMapping,
  type FilePreviewResult,
  type ImportFileFormat,
  type ImportJobSummary,
  type ImportJobsQuery,
  type MarketplaceConnectionTestResult,
  type NormalizedImportProduct,
  type OzonCredentials,
  type PricingRuleOptions,
  type RawMarketplaceCredentials,
  type RunImportUpsertOptions,
  type SafeMarketplaceConnection,
  type ScheduledSyncRunReport,
  type StartMarketplaceImportBody,
  type TestMarketplaceConnectionBody,
  type UpsertMarketplaceConnectionBody,
  type WildberriesCredentials,
} from "./types.js";
import {
  fetchWildberriesProducts,
  testWildberriesConnection,
  WildberriesApiError,
} from "./wildberries.adapter.js";

const DEFAULT_MARKETPLACE_NAMES: Readonly<Record<MarketplaceCode, string>> = {
  ozon: "Ozon Seller",
  wildberries: "Wildberries Seller",
  yandex_market: "Яндекс Маркет",
};

const MAX_STORED_ERRORS = 200;
const YML_FETCH_TIMEOUT_MS = 15_000;
const YML_MAX_BYTES = 25 * 1024 * 1024;
const YML_MAX_REDIRECTS = 3;
const SSRF_BLOCKED_MESSAGE =
  "Запрещён доступ к локальным или внутренним сетевым адресам.";

// ============================================================================
// Pricing & Rounding Engine
// ============================================================================

/**
 * Applies merchant markup/markdown percentage (can be negative, e.g. -15%)
 * and psychological Russian price rounding ("none" | "to_10" | "to_90")
 * accurately in integer kopecks.
 *
 * Examples:
 * - 341_200 kopecks (3 412 ₽) with "to_90" -> 349_000 kopecks (3 490 ₽)
 * - 341_200 kopecks (3 412 ₽) with "to_10" -> 341_000 kopecks (3 410 ₽)
 * - 100_000 kopecks (1 000 ₽) with -15% and "none" -> 85_000 kopecks (850 ₽)
 */
export function applyPriceMarkupAndRounding(
  baseKopecks: number,
  options: PricingRuleOptions,
): number {
  if (!Number.isFinite(baseKopecks) || baseKopecks <= 0) {
    return 0;
  }

  const multiplier = 1 + options.priceMarkupPercent / 100;
  const adjustedKopecks = Math.max(100, Math.round(baseKopecks * multiplier));

  if (options.roundingMode === "none") {
    return adjustedKopecks;
  }

  const rubles = adjustedKopecks / 100;

  if (options.roundingMode === "to_10") {
    const roundedRubles = Math.max(10, Math.round(rubles / 10) * 10);
    return roundedRubles * 100;
  }

  // "to_90": psychological Russian pricing ending in 90 ₽ (e.g. 3 412 ₽ -> 3 490 ₽)
  const roundedRubles =
    rubles < 90 ? 90 : Math.floor(rubles / 100) * 100 + 90;
  return roundedRubles * 100;
}

// ============================================================================
// Credential Extraction & Masking Helpers
// ============================================================================

function extractOzonCredentials(
  creds: RawMarketplaceCredentials,
): OzonCredentials {
  return {
    clientId: (
      creds["clientId"] ??
      creds["client_id"] ??
      creds["ClientId"] ??
      ""
    ).trim(),
    apiKey: (
      creds["apiKey"] ??
      creds["api_key"] ??
      creds["ApiKey"] ??
      creds["token"] ??
      ""
    ).trim(),
  };
}

function extractWildberriesCredentials(
  creds: RawMarketplaceCredentials,
): WildberriesCredentials {
  const apiToken = (
    creds["apiToken"] ??
    creds["api_token"] ??
    creds["token"] ??
    ""
  ).trim();
  const contentToken = (
    creds["contentToken"] ??
    creds["content_token"] ??
    ""
  ).trim();
  const pricesToken = (
    creds["pricesToken"] ??
    creds["prices_token"] ??
    ""
  ).trim();
  const marketplaceToken = (
    creds["marketplaceToken"] ??
    creds["marketplace_token"] ??
    ""
  ).trim();

  return {
    ...(apiToken ? { apiToken } : {}),
    ...(contentToken ? { contentToken } : {}),
    ...(pricesToken ? { pricesToken } : {}),
    ...(marketplaceToken ? { marketplaceToken } : {}),
  };
}

function buildCredentialsMask(
  marketplace: MarketplaceCode,
  creds: RawMarketplaceCredentials,
  isSandbox: boolean,
): string {
  if (marketplace === "ozon") {
    const { clientId, apiKey } = extractOzonCredentials(creds);
    if (clientId && apiKey) {
      return `Client-Id ${clientId} · ${maskSecret(apiKey)}`.slice(0, 120);
    }
    if (apiKey) {
      return maskSecret(apiKey).slice(0, 120);
    }
    return isSandbox ? "Песочница Ozon (демо-ключи)" : "Не указаны";
  }

  if (marketplace === "wildberries") {
    const wb = extractWildberriesCredentials(creds);
    const primary = wb.apiToken || wb.contentToken || wb.pricesToken || wb.marketplaceToken;
    if (primary) {
      return maskSecret(primary).slice(0, 120);
    }
    return isSandbox ? "Песочница WB (демо-токен)" : "Не указаны";
  }

  const ymKey = (creds["apiKey"] ?? creds["token"] ?? "").trim();
  if (ymKey) {
    return maskSecret(ymKey).slice(0, 120);
  }
  return isSandbox ? "Песочница Яндекс Маркет" : "Не указаны";
}

function decryptStoredCredentials(
  encrypted: string,
): RawMarketplaceCredentials {
  if (!encrypted || encrypted.trim().length === 0) {
    return {};
  }
  try {
    const parsed = decryptJson<unknown>(encrypted);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const result: RawMarketplaceCredentials = {};
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof v === "string") {
          result[k] = v;
        }
      }
      return result;
    }
    return {};
  } catch {
    return {};
  }
}

// ============================================================================
// Marketplace Connection CRUD & Connection Testing
// ============================================================================

export async function listMarketplaceConnections(
  storeId: string,
): Promise<SafeMarketplaceConnection[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(marketplaceConnections)
    .where(eq(marketplaceConnections.storeId, storeId))
    .orderBy(desc(marketplaceConnections.updatedAt));

  return rows.map(toSafeMarketplaceConnection);
}

export async function upsertMarketplaceConnection(
  storeId: string,
  marketplace: MarketplaceCode,
  body: UpsertMarketplaceConnectionBody,
): Promise<SafeMarketplaceConnection> {
  const db = await getDb();

  const [existing] = await db
    .select()
    .from(marketplaceConnections)
    .where(
      and(
        eq(marketplaceConnections.storeId, storeId),
        eq(marketplaceConnections.marketplace, marketplace),
      ),
    )
    .limit(1);

  const existingCreds = existing
    ? decryptStoredCredentials(existing.encryptedCredentials)
    : {};

  const hasNewCredentials =
    body.credentials !== undefined && Object.keys(body.credentials).length > 0;
  const effectiveCreds: RawMarketplaceCredentials = hasNewCredentials
    ? { ...existingCreds, ...body.credentials }
    : existingCreds;

  // Validate required credentials when saving in live mode
  if (!body.isSandbox) {
    if (marketplace === "ozon") {
      const ozon = extractOzonCredentials(effectiveCreds);
      if (!ozon.clientId || !ozon.apiKey) {
        throw badRequest(
          "Для рабочего режима Ozon укажите Client-Id и Api-Key или включите режим песочницы.",
        );
      }
    } else if (marketplace === "wildberries") {
      const wb = extractWildberriesCredentials(effectiveCreds);
      if (!wb.apiToken && !wb.contentToken) {
        throw badRequest(
          "Для рабочего режима Wildberries укажите API-токен или включите режим песочницы.",
        );
      }
    }
  }

  const encryptedCredentials = encryptJson(effectiveCreds);
  const credentialsMask = buildCredentialsMask(
    marketplace,
    effectiveCreds,
    body.isSandbox,
  );
  const displayName =
    body.displayName?.trim() ||
    existing?.displayName ||
    DEFAULT_MARKETPLACE_NAMES[marketplace];

  const now = new Date();

  if (existing) {
    const [updated] = await db
      .update(marketplaceConnections)
      .set({
        displayName,
        status: body.status ?? "connected",
        isSandbox: body.isSandbox,
        encryptedCredentials,
        credentialsMask,
        syncStockEnabled: body.syncStockEnabled,
        syncPricesEnabled: body.syncPricesEnabled,
        priceMarkupPercent: body.priceMarkupPercent,
        updatedAt: now,
      })
      .where(
        and(
          eq(marketplaceConnections.id, existing.id),
          eq(marketplaceConnections.storeId, storeId),
        ),
      )
      .returning();

    if (!updated) {
      throw notFound("Интеграция маркетплейса не найдена.");
    }
    return toSafeMarketplaceConnection(updated);
  }

  const [inserted] = await db
    .insert(marketplaceConnections)
    .values({
      storeId,
      marketplace,
      displayName,
      status: body.status ?? "connected",
      isSandbox: body.isSandbox,
      encryptedCredentials,
      credentialsMask,
      syncStockEnabled: body.syncStockEnabled,
      syncPricesEnabled: body.syncPricesEnabled,
      priceMarkupPercent: body.priceMarkupPercent,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  if (!inserted) {
    throw new AppError(
      500,
      "INTERNAL_ERROR",
      "Не удалось сохранить подключение маркетплейса.",
    );
  }

  return toSafeMarketplaceConnection(inserted);
}

export async function disconnectMarketplaceConnection(
  storeId: string,
  marketplace: MarketplaceCode,
): Promise<{ disconnected: true; marketplace: MarketplaceCode }> {
  const db = await getDb();
  const deleted = await db
    .delete(marketplaceConnections)
    .where(
      and(
        eq(marketplaceConnections.storeId, storeId),
        eq(marketplaceConnections.marketplace, marketplace),
      ),
    )
    .returning({ id: marketplaceConnections.id });

  if (deleted.length === 0) {
    throw notFound(
      `Подключение ${DEFAULT_MARKETPLACE_NAMES[marketplace]} не найдено.`,
    );
  }

  return { disconnected: true, marketplace };
}

export async function testMarketplaceConnection(
  storeId: string,
  marketplace: MarketplaceCode,
  body?: TestMarketplaceConnectionBody,
): Promise<MarketplaceConnectionTestResult> {
  const db = await getDb();
  const [existing] = await db
    .select()
    .from(marketplaceConnections)
    .where(
      and(
        eq(marketplaceConnections.storeId, storeId),
        eq(marketplaceConnections.marketplace, marketplace),
      ),
    )
    .limit(1);

  const isSandbox = body?.isSandbox ?? existing?.isSandbox ?? true;
  const storedCreds = existing
    ? decryptStoredCredentials(existing.encryptedCredentials)
    : {};
  const effectiveCreds: RawMarketplaceCredentials =
    body?.credentials && Object.keys(body.credentials).length > 0
      ? { ...storedCreds, ...body.credentials }
      : storedCreds;

  let result: MarketplaceConnectionTestResult;

  if (marketplace === "ozon") {
    const ozon = extractOzonCredentials(effectiveCreds);
    result = await testOzonConnection({
      clientId: ozon.clientId,
      apiKey: ozon.apiKey,
      isSandbox,
    });
  } else if (marketplace === "wildberries") {
    const wb = extractWildberriesCredentials(effectiveCreds);
    result = await testWildberriesConnection({
      apiToken: wb.apiToken,
      contentToken: wb.contentToken,
      isSandbox,
    });
  } else {
    const startedAt = Date.now();
    const apiKey = (effectiveCreds["apiKey"] ?? effectiveCreds["token"] ?? "").trim();
    result = {
      ok: isSandbox || apiKey.length > 0,
      marketplace: "yandex_market",
      isSandbox,
      message: isSandbox
        ? "Песочница Яндекс Маркета активна (для импорта фида используйте загрузку YML XML)."
        : apiKey.length > 0
          ? "Ключ Яндекс Маркета сохранён. Для загрузки каталога используйте YML XML-импорт."
          : "Укажите API-ключ Яндекс Маркета или воспользуйтесь YML-импортом.",
      latencyMs: Date.now() - startedAt,
    };
  }

  // Update persisted connection status if testing the saved connection
  if (existing && !body?.credentials) {
    await db
      .update(marketplaceConnections)
      .set({
        status: result.ok ? "connected" : "error",
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(marketplaceConnections.id, existing.id),
          eq(marketplaceConnections.storeId, storeId),
        ),
      );
  }

  return result;
}

// ============================================================================
// Core Idempotent Sync & Upsert Engine
// ============================================================================

function allocateUniqueHandle(
  baseTitle: string,
  usedHandles: Set<string>,
): string {
  const base = slugifyRu(baseTitle, 130) || "tovar";
  if (!usedHandles.has(base)) {
    usedHandles.add(base);
    return base;
  }
  for (let suffix = 2; suffix < 10_000; suffix += 1) {
    const candidate = `${base.slice(0, 145)}-${suffix}`;
    if (!usedHandles.has(candidate)) {
      usedHandles.add(candidate);
      return candidate;
    }
  }
  const fallback = `${base.slice(0, 120)}-${Date.now()}`;
  usedHandles.add(fallback);
  return fallback;
}

function allocateUniqueSku(
  desiredSku: string,
  usedSkus: Set<string>,
  fallbackPrefix: string,
): string {
  const cleanBase = desiredSku.trim().slice(0, 110) || fallbackPrefix;
  if (!usedSkus.has(cleanBase)) {
    usedSkus.add(cleanBase);
    return cleanBase;
  }
  for (let suffix = 2; suffix < 10_000; suffix += 1) {
    const candidate = `${cleanBase.slice(0, 108)}-${suffix}`;
    if (!usedSkus.has(candidate)) {
      usedSkus.add(candidate);
      return candidate;
    }
  }
  const fallback = `${cleanBase.slice(0, 95)}-${Date.now()}`;
  usedSkus.add(fallback);
  return fallback;
}

/**
 * Executes an idempotent import/sync of normalized products into a tenant store:
 * - Applies markup/markdown & rounding rules
 * - Matches existing products by ozonOfferId / ozonProductId / wbNmId / wbVendorCode / variant SKU
 * - Auto-creates collections when enabled
 * - Enforces plan maxProducts quota without crashing mid-batch
 * - Tracks live stats & errors in `import_jobs`
 */
export async function executeNormalizedImport(
  options: RunImportUpsertOptions,
): Promise<ImportJobSummary> {
  const db = await getDb();
  const startedAt = new Date();

  const initialErrors: ImportJobErrorJson[] = [
    ...(options.initialErrors ?? []),
  ].slice(0, MAX_STORED_ERRORS);

  const [createdJob] = await db
    .insert(importJobs)
    .values({
      storeId: options.storeId,
      createdByUserId: options.createdByUserId ?? null,
      source: options.source,
      status: "running",
      totalItems: options.products.length,
      processedItems: 0,
      createdItems: 0,
      updatedItems: 0,
      failedItems: 0,
      sourceMeta: {
        ...options.sourceMeta,
        priceMarkupPercent: options.priceMarkupPercent,
        roundingMode: options.roundingMode,
        autoPublish: options.autoPublish,
        overwriteExisting: options.overwriteExisting,
        createCollections: options.createCollections,
      },
      errors: initialErrors,
      startedAt,
      createdAt: startedAt,
      updatedAt: startedAt,
    })
    .returning();

  if (!createdJob) {
    throw new AppError(
      500,
      "INTERNAL_ERROR",
      "Не удалось создать задачу импорта.",
    );
  }

  // Pre-load existing store catalog scoped strictly by storeId
  const existingProducts = await db
    .select()
    .from(products)
    .where(eq(products.storeId, options.storeId));

  const existingVariants = await db
    .select()
    .from(productVariants)
    .where(eq(productVariants.storeId, options.storeId));

  const productById = new Map<string, ProductRow>();
  const productByOzonOfferId = new Map<string, ProductRow>();
  const productByOzonProductId = new Map<string, ProductRow>();
  const productByWbNmId = new Map<string, ProductRow>();
  const productByWbVendorCode = new Map<string, ProductRow>();
  const productByYandexOfferId = new Map<string, ProductRow>();
  const usedHandles = new Set<string>();

  for (const prod of existingProducts) {
    productById.set(prod.id, prod);
    usedHandles.add(prod.handle);
    if (prod.ozonOfferId) {
      productByOzonOfferId.set(prod.ozonOfferId, prod);
    }
    if (prod.ozonProductId) {
      productByOzonProductId.set(prod.ozonProductId, prod);
    }
    if (prod.wbNmId) {
      productByWbNmId.set(prod.wbNmId, prod);
    }
    if (prod.wbVendorCode) {
      productByWbVendorCode.set(prod.wbVendorCode, prod);
    }
    if (prod.yandexMarketOfferId) {
      productByYandexOfferId.set(prod.yandexMarketOfferId, prod);
    }
  }

  const variantsByProductId = new Map<string, ProductVariantRow[]>();
  const variantBySku = new Map<string, ProductVariantRow>();
  const usedSkus = new Set<string>();

  for (const variant of existingVariants) {
    usedSkus.add(variant.sku);
    variantBySku.set(variant.sku, variant);
    const list = variantsByProductId.get(variant.productId);
    if (list) {
      list.push(variant);
    } else {
      variantsByProductId.set(variant.productId, [variant]);
    }
  }

  // Pre-load store collections & links if createCollections is enabled
  const collectionByHandle = new Map<string, CollectionRow>();
  const existingCollectionLinks = new Set<string>();

  if (options.createCollections) {
    const storeCollections = await db
      .select()
      .from(collections)
      .where(eq(collections.storeId, options.storeId));

    for (const col of storeCollections) {
      collectionByHandle.set(col.handle, col);
    }

    const links = await db
      .select({
        productId: productCollections.productId,
        collectionId: productCollections.collectionId,
      })
      .from(productCollections)
      .where(eq(productCollections.storeId, options.storeId));

    for (const link of links) {
      existingCollectionLinks.add(`${link.productId}:${link.collectionId}`);
    }
  }

  async function ensureProductCollectionLink(
    productId: string,
    categoryTitle: string | null | undefined,
    fallbackImageUrl: string | null,
  ): Promise<void> {
    if (!options.createCollections || !categoryTitle) {
      return;
    }
    const trimmed = categoryTitle.trim();
    if (trimmed.length < 2) {
      return;
    }

    const colHandle = slugifyRu(trimmed, 110);
    if (!colHandle) {
      return;
    }

    let collection = collectionByHandle.get(colHandle);
    if (!collection) {
      const [insertedCol] = await db
        .insert(collections)
        .values({
          storeId: options.storeId,
          handle: colHandle,
          title: trimmed.slice(0, 160),
          description: `Автоматически созданная коллекция для категории «${trimmed.slice(0, 140)}»`,
          imageUrl: fallbackImageUrl,
          sortOrder: collectionByHandle.size,
          isPublished: true,
        })
        .returning();

      if (insertedCol) {
        collection = insertedCol;
        collectionByHandle.set(colHandle, insertedCol);
      }
    }

    if (!collection) {
      return;
    }

    const linkKey = `${productId}:${collection.id}`;
    if (existingCollectionLinks.has(linkKey)) {
      return;
    }

    await db
      .insert(productCollections)
      .values({
        storeId: options.storeId,
        productId,
        collectionId: collection.id,
        position: 0,
      })
      .onConflictDoNothing();

    existingCollectionLinks.add(linkKey);
  }

  const pricingRules: PricingRuleOptions = {
    priceMarkupPercent: options.priceMarkupPercent,
    roundingMode: options.roundingMode,
  };
  const updatePrices = options.updatePrices ?? true;
  const updateStocks = options.updateStocks ?? true;
  const syncStocksOnly = options.syncStocksOnly ?? false;

  let processedItems = 0;
  let createdItems = 0;
  let updatedItems = 0;
  let failedItems = 0;
  const errors: ImportJobErrorJson[] = [...initialErrors];
  let quotaExhaustedMessage: string | null = null;

  const pushError = (err: ImportJobErrorJson): void => {
    if (errors.length < MAX_STORED_ERRORS) {
      errors.push(err);
    }
  };

  for (let idx = 0; idx < options.products.length; idx += 1) {
    const item = options.products[idx];
    if (!item) {
      continue;
    }

    const rowNumber = idx + 1;
    const primarySku = item.variants[0]?.sku ?? item.ozonOfferId ?? item.wbVendorCode ?? undefined;

    try {
      if (!item.title || item.title.trim().length === 0) {
        failedItems += 1;
        processedItems += 1;
        pushError({
          row: rowNumber,
          ...(primarySku ? { sku: primarySku } : {}),
          message: "Отсутствует название товара.",
        });
        continue;
      }

      if (item.variants.length === 0) {
        failedItems += 1;
        processedItems += 1;
        pushError({
          row: rowNumber,
          ...(primarySku ? { sku: primarySku } : {}),
          message: `У товара «${item.title}» отсутствует хотя бы один вариант.`,
        });
        continue;
      }

      // Compute priced variants
      const pricedVariants = item.variants.map((variant) => {
        const priceKopecks = applyPriceMarkupAndRounding(
          variant.priceKopecks,
          pricingRules,
        );
        const rawCompareAt =
          variant.compareAtPriceKopecks && variant.compareAtPriceKopecks > 0
            ? applyPriceMarkupAndRounding(
                variant.compareAtPriceKopecks,
                pricingRules,
              )
            : null;
        const compareAtPriceKopecks =
          rawCompareAt && rawCompareAt > priceKopecks ? rawCompareAt : null;

        return {
          ...variant,
          priceKopecks,
          compareAtPriceKopecks,
        };
      });

      const minPriceKopecks = pricedVariants.reduce(
        (min, v) => (v.priceKopecks < min ? v.priceKopecks : min),
        pricedVariants[0]?.priceKopecks ?? 0,
      );
      const firstCompareAt =
        pricedVariants.find(
          (v) =>
            v.compareAtPriceKopecks !== null &&
            v.compareAtPriceKopecks > minPriceKopecks,
        )?.compareAtPriceKopecks ?? null;

      // Match existing store product idempotently
      let existingProduct: ProductRow | undefined;
      if (item.ozonOfferId) {
        existingProduct = productByOzonOfferId.get(item.ozonOfferId);
      }
      if (!existingProduct && item.ozonProductId) {
        existingProduct = productByOzonProductId.get(item.ozonProductId);
      }
      if (!existingProduct && item.wbNmId) {
        existingProduct = productByWbNmId.get(item.wbNmId);
      }
      if (!existingProduct && item.wbVendorCode) {
        existingProduct = productByWbVendorCode.get(item.wbVendorCode);
      }
      if (!existingProduct && item.yandexMarketOfferId) {
        existingProduct = productByYandexOfferId.get(item.yandexMarketOfferId);
      }
      if (!existingProduct) {
        for (const variant of pricedVariants) {
          const matchedVariant = variantBySku.get(variant.sku);
          if (matchedVariant) {
            existingProduct = productById.get(matchedVariant.productId);
            if (existingProduct) {
              break;
            }
          }
        }
      }

      const now = new Date();

      if (existingProduct) {
        if (!options.overwriteExisting && !syncStocksOnly) {
          processedItems += 1;
          continue;
        }

        // Update existing product metadata / prices
        const productUpdatePayload: Partial<typeof products.$inferInsert> = {
          updatedAt: now,
        };

        if (!syncStocksOnly) {
          productUpdatePayload.title = item.title.slice(0, 240);
          productUpdatePayload.subtitle = item.subtitle
            ? item.subtitle.slice(0, 240)
            : existingProduct.subtitle;
          if (item.description.trim().length > 0) {
            productUpdatePayload.description = item.description;
          }
          if (item.productType) {
            productUpdatePayload.productType = item.productType.slice(0, 120);
          }
          if (item.vendor) {
            productUpdatePayload.vendor = item.vendor.slice(0, 120);
          }
          if (item.tags.length > 0) {
            productUpdatePayload.tags = item.tags.slice(0, 30);
          }
          if (item.images.length > 0) {
            productUpdatePayload.images = item.images.slice(0, 20);
          }
          if (item.options.length > 0) {
            productUpdatePayload.options = item.options.slice(0, 5);
          }
          if (Object.keys(item.attributes).length > 0) {
            productUpdatePayload.attributes = {
              ...existingProduct.attributes,
              ...item.attributes,
            };
          }
          productUpdatePayload.vatCode = item.vatCode;
          if (item.ozonProductId) {
            productUpdatePayload.ozonProductId = item.ozonProductId;
          }
          if (item.ozonOfferId) {
            productUpdatePayload.ozonOfferId = item.ozonOfferId;
          }
          if (item.wbNmId) {
            productUpdatePayload.wbNmId = item.wbNmId;
          }
          if (item.wbVendorCode) {
            productUpdatePayload.wbVendorCode = item.wbVendorCode;
          }
          if (item.yandexMarketOfferId) {
            productUpdatePayload.yandexMarketOfferId = item.yandexMarketOfferId;
          }
        }

        if (updatePrices) {
          productUpdatePayload.priceKopecks = minPriceKopecks;
          productUpdatePayload.compareAtPriceKopecks = firstCompareAt;
        }

        const [updatedProd] = await db
          .update(products)
          .set(productUpdatePayload)
          .where(
            and(
              eq(products.id, existingProduct.id),
              eq(products.storeId, options.storeId),
            ),
          )
          .returning();

        const currentProduct = updatedProd ?? existingProduct;
        productById.set(currentProduct.id, currentProduct);
        if (currentProduct.ozonOfferId) {
          productByOzonOfferId.set(currentProduct.ozonOfferId, currentProduct);
        }
        if (currentProduct.ozonProductId) {
          productByOzonProductId.set(currentProduct.ozonProductId, currentProduct);
        }
        if (currentProduct.wbNmId) {
          productByWbNmId.set(currentProduct.wbNmId, currentProduct);
        }
        if (currentProduct.wbVendorCode) {
          productByWbVendorCode.set(currentProduct.wbVendorCode, currentProduct);
        }

        // Upsert variants of this existing product
        const existingProdVariants =
          variantsByProductId.get(currentProduct.id) ?? [];

        for (let vIdx = 0; vIdx < pricedVariants.length; vIdx += 1) {
          const incomingVar = pricedVariants[vIdx];
          if (!incomingVar) {
            continue;
          }

          const matchedVar = existingProdVariants.find(
            (ev) =>
              ev.sku === incomingVar.sku ||
              (incomingVar.ozonSku && ev.ozonSku === incomingVar.ozonSku) ||
              (incomingVar.wbChrtId && ev.wbChrtId === incomingVar.wbChrtId) ||
              (incomingVar.barcode && ev.barcode === incomingVar.barcode),
          );

          if (matchedVar) {
            const varUpdate: Partial<typeof productVariants.$inferInsert> = {
              updatedAt: now,
            };

            if (updateStocks) {
              varUpdate.inventoryQty = Math.max(
                0,
                Math.trunc(incomingVar.inventoryQty),
              );
            }
            if (updatePrices) {
              varUpdate.priceKopecks = incomingVar.priceKopecks;
              varUpdate.compareAtPriceKopecks = incomingVar.compareAtPriceKopecks;
            }
            if (!syncStocksOnly) {
              varUpdate.title = incomingVar.title.slice(0, 200);
              varUpdate.optionValues = incomingVar.optionValues;
              varUpdate.barcode = incomingVar.barcode ?? matchedVar.barcode;
              varUpdate.weightGrams = incomingVar.weightGrams;
              varUpdate.lengthMm = incomingVar.lengthMm;
              varUpdate.widthMm = incomingVar.widthMm;
              varUpdate.heightMm = incomingVar.heightMm;
              if (incomingVar.imageUrl) {
                varUpdate.imageUrl = incomingVar.imageUrl;
              }
              if (incomingVar.ozonSku) {
                varUpdate.ozonSku = incomingVar.ozonSku;
              }
              if (incomingVar.wbChrtId) {
                varUpdate.wbChrtId = incomingVar.wbChrtId;
              }
            }

            const [updatedVar] = await db
              .update(productVariants)
              .set(varUpdate)
              .where(
                and(
                  eq(productVariants.id, matchedVar.id),
                  eq(productVariants.storeId, options.storeId),
                ),
              )
              .returning();

            if (updatedVar) {
              const targetIdx = existingProdVariants.findIndex(
                (v) => v.id === matchedVar.id,
              );
              if (targetIdx >= 0) {
                existingProdVariants[targetIdx] = updatedVar;
              }
              variantBySku.set(updatedVar.sku, updatedVar);
            }
          } else if (!syncStocksOnly) {
            const uniqueSku = allocateUniqueSku(
              incomingVar.sku,
              usedSkus,
              `SKU-${rowNumber}-${vIdx + 1}`,
            );

            const [insertedVar] = await db
              .insert(productVariants)
              .values({
                storeId: options.storeId,
                productId: currentProduct.id,
                title: incomingVar.title.slice(0, 200),
                sku: uniqueSku,
                barcode: incomingVar.barcode ?? null,
                optionValues: incomingVar.optionValues,
                priceKopecks: incomingVar.priceKopecks,
                compareAtPriceKopecks: incomingVar.compareAtPriceKopecks,
                costKopecks: incomingVar.costKopecks ?? null,
                inventoryQty: Math.max(0, Math.trunc(incomingVar.inventoryQty)),
                trackInventory: true,
                weightGrams: incomingVar.weightGrams,
                lengthMm: incomingVar.lengthMm,
                widthMm: incomingVar.widthMm,
                heightMm: incomingVar.heightMm,
                imageUrl:
                  incomingVar.imageUrl ?? currentProduct.images[0]?.url ?? null,
                ozonSku: incomingVar.ozonSku ?? null,
                wbChrtId: incomingVar.wbChrtId ?? null,
                position: existingProdVariants.length,
                isDefault: existingProdVariants.length === 0,
              })
              .returning();

            if (insertedVar) {
              existingProdVariants.push(insertedVar);
              variantsByProductId.set(currentProduct.id, existingProdVariants);
              variantBySku.set(insertedVar.sku, insertedVar);
            }
          }
        }

        if (!syncStocksOnly) {
          await ensureProductCollectionLink(
            currentProduct.id,
            item.categoryName ?? item.productType,
            item.images[0]?.url ?? null,
          );
        }

        updatedItems += 1;
        processedItems += 1;
      } else {
        // Creating a brand-new product
        if (syncStocksOnly) {
          processedItems += 1;
          continue;
        }

        // Enforce store plan maxProducts quota gracefully without crashing the whole import job
        if (quotaExhaustedMessage) {
          failedItems += 1;
          processedItems += 1;
          pushError({
            row: rowNumber,
            ...(primarySku ? { sku: primarySku } : {}),
            message: quotaExhaustedMessage,
          });
          continue;
        }

        try {
          await enforcePlanQuota(options.storeId, "products", 1);
        } catch (quotaErr) {
          const msg =
            quotaErr instanceof AppError
              ? quotaErr.message
              : "Достигнут лимит товаров текущего тарифа.";
          quotaExhaustedMessage = msg;
          failedItems += 1;
          processedItems += 1;
          pushError({
            row: rowNumber,
            ...(primarySku ? { sku: primarySku } : {}),
            message: msg,
          });
          continue;
        }

        const handle = allocateUniqueHandle(item.title, usedHandles);

        const [insertedProd] = await db
          .insert(products)
          .values({
            storeId: options.storeId,
            handle,
            title: item.title.slice(0, 240),
            subtitle: item.subtitle ? item.subtitle.slice(0, 240) : null,
            description: item.description,
            status: options.autoPublish ? "active" : "draft",
            productType: item.productType ? item.productType.slice(0, 120) : null,
            vendor: item.vendor ? item.vendor.slice(0, 120) : null,
            tags: item.tags.slice(0, 30),
            images: item.images.slice(0, 20),
            options: item.options.slice(0, 5),
            attributes: item.attributes,
            priceKopecks: minPriceKopecks,
            compareAtPriceKopecks: firstCompareAt,
            vatCode: item.vatCode,
            ozonProductId: item.ozonProductId ?? null,
            ozonOfferId: item.ozonOfferId ?? null,
            wbNmId: item.wbNmId ?? null,
            wbVendorCode: item.wbVendorCode ?? null,
            yandexMarketOfferId: item.yandexMarketOfferId ?? null,
            createdAt: now,
            updatedAt: now,
          })
          .returning();

        if (!insertedProd) {
          throw new Error("База данных не вернула созданный товар.");
        }

        const insertedVariants: ProductVariantRow[] = [];
        for (let vIdx = 0; vIdx < pricedVariants.length; vIdx += 1) {
          const incomingVar = pricedVariants[vIdx];
          if (!incomingVar) {
            continue;
          }
          const uniqueSku = allocateUniqueSku(
            incomingVar.sku,
            usedSkus,
            `SKU-${rowNumber}-${vIdx + 1}`,
          );

          const [insertedVar] = await db
            .insert(productVariants)
            .values({
              storeId: options.storeId,
              productId: insertedProd.id,
              title: incomingVar.title.slice(0, 200),
              sku: uniqueSku,
              barcode: incomingVar.barcode ?? null,
              optionValues: incomingVar.optionValues,
              priceKopecks: incomingVar.priceKopecks,
              compareAtPriceKopecks: incomingVar.compareAtPriceKopecks,
              costKopecks: incomingVar.costKopecks ?? null,
              inventoryQty: Math.max(0, Math.trunc(incomingVar.inventoryQty)),
              trackInventory: true,
              weightGrams: incomingVar.weightGrams,
              lengthMm: incomingVar.lengthMm,
              widthMm: incomingVar.widthMm,
              heightMm: incomingVar.heightMm,
              imageUrl:
                incomingVar.imageUrl ?? insertedProd.images[0]?.url ?? null,
              ozonSku: incomingVar.ozonSku ?? null,
              wbChrtId: incomingVar.wbChrtId ?? null,
              position: vIdx,
              isDefault: vIdx === 0,
            })
            .returning();

          if (insertedVar) {
            insertedVariants.push(insertedVar);
            variantBySku.set(insertedVar.sku, insertedVar);
          }
        }

        productById.set(insertedProd.id, insertedProd);
        variantsByProductId.set(insertedProd.id, insertedVariants);
        if (insertedProd.ozonOfferId) {
          productByOzonOfferId.set(insertedProd.ozonOfferId, insertedProd);
        }
        if (insertedProd.ozonProductId) {
          productByOzonProductId.set(insertedProd.ozonProductId, insertedProd);
        }
        if (insertedProd.wbNmId) {
          productByWbNmId.set(insertedProd.wbNmId, insertedProd);
        }
        if (insertedProd.wbVendorCode) {
          productByWbVendorCode.set(insertedProd.wbVendorCode, insertedProd);
        }
        if (insertedProd.yandexMarketOfferId) {
          productByYandexOfferId.set(
            insertedProd.yandexMarketOfferId,
            insertedProd,
          );
        }

        await ensureProductCollectionLink(
          insertedProd.id,
          item.categoryName ?? item.productType,
          item.images[0]?.url ?? null,
        );

        createdItems += 1;
        processedItems += 1;
      }
    } catch (itemErr) {
      failedItems += 1;
      processedItems += 1;
      pushError({
        row: rowNumber,
        ...(primarySku ? { sku: primarySku } : {}),
        message:
          itemErr instanceof Error
            ? itemErr.message
            : "Непредвиденная ошибка при сохранении товара.",
      });
    }

    // Periodic live progress flush for large imports
    if (processedItems % 10 === 0) {
      await db
        .update(importJobs)
        .set({
          processedItems,
          createdItems,
          updatedItems,
          failedItems,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(importJobs.id, createdJob.id),
            eq(importJobs.storeId, options.storeId),
          ),
        );
    }
  }

  let finalStatus: ImportJobStatus = "completed";
  if (failedItems > 0 || errors.length > 0) {
    finalStatus =
      createdItems > 0 || updatedItems > 0 ? "completed_with_errors" : "failed";
  }

  const finishedAt = new Date();
  const [finalJob] = await db
    .update(importJobs)
    .set({
      status: finalStatus,
      processedItems,
      createdItems,
      updatedItems,
      failedItems,
      errors,
      finishedAt,
      updatedAt: finishedAt,
    })
    .where(
      and(
        eq(importJobs.id, createdJob.id),
        eq(importJobs.storeId, options.storeId),
      ),
    )
    .returning();

  if (createdItems > 0 || updatedItems > 0) {
    void dispatchStoreWebhooks(options.storeId, "product.updated", {
      eventType: "catalog_import_completed",
      importJobId: createdJob.id,
      source: options.source,
      createdItems,
      updatedItems,
      failedItems,
    });
  }

  return toImportJobSummary(finalJob ?? createdJob);
}

// ============================================================================
// High-Level Marketplace Import Orchestrator
// ============================================================================

export async function startMarketplaceImport(
  storeId: string,
  createdByUserId: string | null,
  input: StartMarketplaceImportBody,
): Promise<{
  job: ImportJobSummary;
  warnings: string[];
  warehouses: string[];
  isSandbox: boolean;
}> {
  if (input.marketplace === "yandex_market") {
    throw badRequest(
      "Для импорта каталога из Яндекс Маркета загрузите YML XML-фид через импорт файлов.",
    );
  }

  const db = await getDb();
  const [connection] = await db
    .select()
    .from(marketplaceConnections)
    .where(
      and(
        eq(marketplaceConnections.storeId, storeId),
        eq(marketplaceConnections.marketplace, input.marketplace),
      ),
    )
    .limit(1);

  const isSandbox = input.isSandbox ?? connection?.isSandbox ?? true;
  if (!isSandbox && !connection) {
    throw badRequest(
      `Сначала подключите ${DEFAULT_MARKETPLACE_NAMES[input.marketplace]} в настройках интеграций или запустите быстрый импорт в режиме песочницы.`,
    );
  }

  const storedCreds = connection
    ? decryptStoredCredentials(connection.encryptedCredentials)
    : {};

  let fetchResult;
  try {
    fetchResult =
      input.marketplace === "ozon"
        ? await fetchOzonProducts({
            ...extractOzonCredentials(storedCreds),
            isSandbox,
            limit: input.limit,
          })
        : await fetchWildberriesProducts({
            ...extractWildberriesCredentials(storedCreds),
            isSandbox,
            limit: input.limit,
          });
  } catch (err) {
    if (err instanceof OzonApiError || err instanceof WildberriesApiError) {
      if (connection) {
        await db
          .update(marketplaceConnections)
          .set({
            status: err.statusCode === 401 || err.statusCode === 403 ? "error" : connection.status,
            lastSyncAt: new Date(),
            lastSyncStatus: "error",
            lastSyncSummary: { error: err.message, isSandbox },
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(marketplaceConnections.id, connection.id),
              eq(marketplaceConnections.storeId, storeId),
            ),
          );
      }
      const httpStatus =
        err.statusCode === 400
          ? 400
          : err.statusCode === 401 || err.statusCode === 403
            ? 422
            : 502;
      throw new AppError(httpStatus, "MARKETPLACE_API_ERROR", err.message);
    }
    throw err;
  }

  const effectiveMarkup =
    input.priceMarkupPercent ?? connection?.priceMarkupPercent ?? 0;

  const source: ImportSource =
    input.marketplace === "ozon" ? "ozon_api" : "wb_api";

  const job = await executeNormalizedImport({
    storeId,
    createdByUserId,
    source,
    products: fetchResult.products,
    sourceMeta: {
      marketplace: input.marketplace,
      isSandbox,
      fetchedCount: fetchResult.meta.fetchedCount,
      warehouses: fetchResult.meta.warehouses,
      warnings: fetchResult.meta.warnings,
    },
    priceMarkupPercent: effectiveMarkup,
    roundingMode: input.roundingMode,
    autoPublish: input.autoPublish,
    overwriteExisting: input.overwriteExisting,
    createCollections: input.createCollections,
  });

  if (connection) {
    await db
      .update(marketplaceConnections)
      .set({
        status: job.status === "failed" ? "error" : "connected",
        lastSyncAt: job.finishedAt ?? new Date(),
        lastSyncStatus:
          job.status === "completed"
            ? "ok"
            : job.status === "completed_with_errors"
              ? "partial"
              : "error",
        lastSyncSummary: {
          jobId: job.id,
          syncedProducts: job.createdItems + job.updatedItems,
          createdItems: job.createdItems,
          updatedItems: job.updatedItems,
          failedItems: job.failedItems,
          isSandbox,
        },
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(marketplaceConnections.id, connection.id),
          eq(marketplaceConnections.storeId, storeId),
        ),
      );
  }

  return {
    job,
    warnings: fetchResult.meta.warnings,
    warehouses: fetchResult.meta.warehouses,
    isSandbox,
  };
}

// ============================================================================
// File Import Preview & Execution (CSV / XLSX / YML XML / Remote YML URL)
// ============================================================================

// ============================================================================
// SSRF-Hardened Remote URL Validation (IPv4 / IPv6 / DNS / Redirects)
// ============================================================================

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) {
    return null;
  }
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      return null;
    }
    const num = Number.parseInt(part, 10);
    if (!Number.isInteger(num) || num < 0 || num > 255) {
      return null;
    }
    octets.push(num);
  }
  const [a, b, c, d] = octets;
  if (
    a === undefined ||
    b === undefined ||
    c === undefined ||
    d === undefined
  ) {
    return null;
  }
  return [a, b, c, d];
}

function isBlockedIpv4Octets(
  a: number,
  b: number,
  c: number,
  _d: number,
): boolean {
  // 0.0.0.0/8 ("this network")
  if (a === 0) return true;
  // 10.0.0.0/8 (RFC 1918 private)
  if (a === 10) return true;
  // 100.64.0.0/10 (RFC 6598 CGNAT)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 127.0.0.0/8 (loopback)
  if (a === 127) return true;
  // 169.254.0.0/16 (link-local & cloud metadata 169.254.169.254)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12 (RFC 1918 private)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.0.0.0/24 (IETF protocol assignments) & 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  // 192.168.0.0/16 (RFC 1918 private)
  if (a === 192 && b === 168) return true;
  // 198.18.0.0/15 (benchmark) & 198.51.100.0/24 (TEST-NET-2)
  if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) {
    return true;
  }
  // 203.0.113.0/24 (TEST-NET-3)
  if (a === 203 && b === 0 && c === 113) return true;
  // 224.0.0.0/4 (multicast) & 240.0.0.0/4 (reserved / broadcast)
  if (a >= 224) return true;
  return false;
}

function parseIpv6Groups(rawIp: string): number[] | null {
  const withoutZone = rawIp.split("%")[0]?.trim().toLowerCase() ?? "";
  if (withoutZone.length === 0) {
    return null;
  }

  // Handle embedded IPv4 tail (e.g. ::ffff:127.0.0.1 or 64:ff9b::10.0.0.1)
  let normalized = withoutZone;
  const lastColon = normalized.lastIndexOf(":");
  if (lastColon !== -1 && normalized.includes(".")) {
    const ipv4Tail = normalized.slice(lastColon + 1);
    const octets = parseIpv4Octets(ipv4Tail);
    if (!octets) {
      return null;
    }
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    normalized = `${normalized.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const doubleColonParts = normalized.split("::");
  if (doubleColonParts.length > 2) {
    return null;
  }

  const parseSegment = (segment: string): number[] | null => {
    if (segment.length === 0) {
      return [];
    }
    const hexParts = segment.split(":");
    const nums: number[] = [];
    for (const hex of hexParts) {
      if (!/^[0-9a-f]{1,4}$/.test(hex)) {
        return null;
      }
      nums.push(Number.parseInt(hex, 16));
    }
    return nums;
  };

  if (doubleColonParts.length === 1) {
    const groups = parseSegment(doubleColonParts[0] ?? "");
    return groups && groups.length === 8 ? groups : null;
  }

  const left = parseSegment(doubleColonParts[0] ?? "");
  const right = parseSegment(doubleColonParts[1] ?? "");
  if (!left || !right) {
    return null;
  }
  const missing = 8 - (left.length + right.length);
  if (missing < 1) {
    return null;
  }

  return [...left, ...Array<number>(missing).fill(0), ...right];
}

function isBlockedIpv6Groups(groups: readonly number[]): boolean {
  if (groups.length !== 8) {
    return true;
  }
  const [g0, g1, g2, g3, g4, g5, g6, g7] = groups;
  if (
    g0 === undefined ||
    g1 === undefined ||
    g2 === undefined ||
    g3 === undefined ||
    g4 === undefined ||
    g5 === undefined ||
    g6 === undefined ||
    g7 === undefined
  ) {
    return true;
  }

  // Unspecified ::/128
  if (
    g0 === 0 &&
    g1 === 0 &&
    g2 === 0 &&
    g3 === 0 &&
    g4 === 0 &&
    g5 === 0 &&
    g6 === 0 &&
    g7 === 0
  ) {
    return true;
  }

  // Loopback ::1/128
  if (
    g0 === 0 &&
    g1 === 0 &&
    g2 === 0 &&
    g3 === 0 &&
    g4 === 0 &&
    g5 === 0 &&
    g6 === 0 &&
    g7 === 1
  ) {
    return true;
  }

  // IPv4-mapped ::ffff:0:0/96
  if (
    g0 === 0 &&
    g1 === 0 &&
    g2 === 0 &&
    g3 === 0 &&
    g4 === 0 &&
    g5 === 0xffff
  ) {
    return isBlockedIpv4Octets(
      (g6 >> 8) & 0xff,
      g6 & 0xff,
      (g7 >> 8) & 0xff,
      g7 & 0xff,
    );
  }

  // Deprecated IPv4-compatible ::/96
  if (
    g0 === 0 &&
    g1 === 0 &&
    g2 === 0 &&
    g3 === 0 &&
    g4 === 0 &&
    g5 === 0
  ) {
    return true;
  }

  // NAT64 well-known prefix 64:ff9b::/96 & local-use 64:ff9b:1::/48
  if (g0 === 0x0064 && g1 === 0xff9b) {
    if (g2 === 0x0001) {
      return true;
    }
    if (g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
      return isBlockedIpv4Octets(
        (g6 >> 8) & 0xff,
        g6 & 0xff,
        (g7 >> 8) & 0xff,
        g7 & 0xff,
      );
    }
  }

  // Unique Local Addresses (ULA) fc00::/7 (fc00:: - fdff::)
  if ((g0 & 0xfe00) === 0xfc00) {
    return true;
  }

  // Link-local fe80::/10 & deprecated site-local fec0::/10
  if ((g0 & 0xffc0) === 0xfe80 || (g0 & 0xffc0) === 0xfec0) {
    return true;
  }

  // Multicast ff00::/8
  if ((g0 & 0xff00) === 0xff00) {
    return true;
  }

  // Discard prefix 100::/64
  if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) {
    return true;
  }

  // Documentation 2001:db8::/32
  if (g0 === 0x2001 && g1 === 0x0db8) {
    return true;
  }

  // 6to4 2002::/16 — inspect embedded IPv4
  if (g0 === 0x2002) {
    return isBlockedIpv4Octets(
      (g1 >> 8) & 0xff,
      g1 & 0xff,
      (g2 >> 8) & 0xff,
      g2 & 0xff,
    );
  }

  return false;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const clean = rawIp
    .trim()
    .replace(/^\[/, "")
    .replace(/\]$/, "")
    .split("%")[0]
    ?.trim() ?? "";

  const version = isIP(clean);
  if (version === 4) {
    const octets = parseIpv4Octets(clean);
    return !octets || isBlockedIpv4Octets(octets[0], octets[1], octets[2], octets[3]);
  }
  if (version === 6) {
    const groups = parseIpv6Groups(clean);
    return !groups || isBlockedIpv6Groups(groups);
  }
  // Fail closed on unrecognized IP format
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase().replace(/\.+$/, "");
  if (clean.length === 0) {
    return true;
  }
  return (
    clean === "localhost" ||
    clean === "ip6-localhost" ||
    clean === "ip6-loopback" ||
    clean === "metadata" ||
    clean === "metadata.google" ||
    clean.endsWith(".localhost") ||
    clean.endsWith(".local") ||
    clean.endsWith(".internal") ||
    clean.endsWith(".home.arpa")
  );
}

/**
 * Validates that a remote URL uses HTTP/HTTPS and does not target localhost,
 * private/loopback/link-local/metadata IP ranges directly or via DNS resolution.
 */
export async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    throw badRequest("Укажите корректный URL YML-фида.");
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw badRequest("Разрешены только HTTP/HTTPS ссылки на YML-фид.");
  }

  const host = parsedUrl.hostname
    .trim()
    .replace(/^\[/, "")
    .replace(/\]$/, "")
    .split("%")[0]
    ?.trim() ?? "";

  if (host.length === 0) {
    throw badRequest("Укажите корректный URL YML-фида.");
  }

  const ipVersion = isIP(host);
  if (ipVersion === 4 || ipVersion === 6) {
    if (isPrivateOrReservedIp(host)) {
      throw badRequest(SSRF_BLOCKED_MESSAGE);
    }
    return parsedUrl;
  }

  if (isBlockedHostname(host)) {
    throw badRequest(SSRF_BLOCKED_MESSAGE);
  }

  let resolvedAddresses: Array<{ address: string; family: number }>;
  try {
    resolvedAddresses = await dnsLookup(host, { all: true, verbatim: true });
  } catch {
    throw badRequest(
      "Не удалось разрешить доменное имя сервера YML-фида. Проверьте корректность ссылки.",
    );
  }

  if (resolvedAddresses.length === 0) {
    throw badRequest("Не удалось разрешить доменное имя сервера YML-фида.");
  }

  for (const record of resolvedAddresses) {
    if (isPrivateOrReservedIp(record.address)) {
      throw badRequest(SSRF_BLOCKED_MESSAGE);
    }
  }

  return parsedUrl;
}

async function readResponseTextWithLimit(
  response: Response,
  maxBytes: number,
): Promise<string> {
  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredBytes = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredBytes) && declaredBytes > maxBytes) {
      await response.body?.cancel().catch(() => undefined);
      throw badRequest("Размер YML-фида превышает допустимый лимит 25 МБ.");
    }
  }

  if (!response.body) {
    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > maxBytes) {
      throw badRequest("Размер YML-фида превышает допустимый лимит 25 МБ.");
    }
    return Buffer.from(arrayBuffer).toString("utf8");
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => undefined);
          throw badRequest("Размер YML-фида превышает допустимый лимит 25 МБ.");
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks, totalBytes).toString("utf8");
}

function isRedirectStatus(status: number): boolean {
  return (
    status === 301 ||
    status === 302 ||
    status === 303 ||
    status === 307 ||
    status === 308
  );
}

export async function fetchRemoteYmlXml(ymlUrl: string): Promise<string> {
  let currentUrl = ymlUrl;
  let response: Response | null = null;

  for (let hop = 0; hop <= YML_MAX_REDIRECTS; hop += 1) {
    const safeUrl = await assertSafeExternalUrl(currentUrl);

    let nextResponse: Response;
    try {
      nextResponse = await fetch(safeUrl.toString(), {
        method: "GET",
        redirect: "manual",
        headers: {
          Accept: "application/xml, text/xml, */*",
          "User-Agent": "Vitrina-YML-Importer/1.0",
        },
        signal: AbortSignal.timeout(YML_FETCH_TIMEOUT_MS),
      });
    } catch (err) {
      throw badRequest(
        `Не удалось загрузить YML-фид по ссылке: ${
          err instanceof Error ? err.message : "ошибка соединения"
        }`,
      );
    }

    if (isRedirectStatus(nextResponse.status)) {
      await nextResponse.body?.cancel().catch(() => undefined);

      if (hop >= YML_MAX_REDIRECTS) {
        throw badRequest(
          `Превышено допустимое число перенаправлений при загрузке YML-фида (максимум ${YML_MAX_REDIRECTS}).`,
        );
      }

      const location = nextResponse.headers.get("location");
      if (!location || location.trim().length === 0) {
        throw badRequest(
          "Удалённый сервер YML-фида вернул перенаправление без заголовка Location.",
        );
      }

      try {
        currentUrl = new URL(location.trim(), safeUrl).toString();
      } catch {
        throw badRequest(
          "Удалённый сервер YML-фида вернул некорректный URL перенаправления.",
        );
      }
      continue;
    }

    response = nextResponse;
    break;
  }

  if (!response) {
    throw badRequest("Не удалось получить ответ от сервера YML-фида.");
  }

  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw badRequest(
      `Удалённый сервер YML-фида вернул ошибку HTTP ${response.status}.`,
    );
  }

  return readResponseTextWithLimit(response, YML_MAX_BYTES);
}

export async function resolveFilePayload(input: {
  format?: ImportFileFormat;
  fileName?: string;
  buffer?: Buffer;
  contentBase64?: string;
  text?: string;
  ymlUrl?: string;
  columnMapping?: ColumnMapping;
}): Promise<FileInputPayload> {
  if (input.buffer && input.buffer.length > 0) {
    return {
      format: input.format,
      fileName: input.fileName,
      buffer: input.buffer,
      columnMapping: input.columnMapping,
    };
  }

  if (input.contentBase64 && input.contentBase64.trim().length > 0) {
    const cleaned = input.contentBase64.replace(/^data:[^;]+;base64,/, "").trim();
    const buffer = Buffer.from(cleaned, "base64");
    if (buffer.length === 0) {
      throw badRequest("Передан пустой файл в кодировке base64.");
    }
    return {
      format: input.format,
      fileName: input.fileName,
      buffer,
      columnMapping: input.columnMapping,
    };
  }

  if (input.text && input.text.trim().length > 0) {
    return {
      format: input.format,
      fileName: input.fileName,
      text: input.text,
      columnMapping: input.columnMapping,
    };
  }

  if (input.ymlUrl) {
    const xmlText = await fetchRemoteYmlXml(input.ymlUrl);
    return {
      format: "yml",
      fileName: input.fileName ?? "remote-feed.yml",
      text: xmlText,
      columnMapping: input.columnMapping,
    };
  }

  throw badRequest(
    "Не передан файл или содержимое для импорта (CSV, XLSX или YML XML).",
  );
}

export async function previewUploadedImportFile(input: {
  format?: ImportFileFormat;
  fileName?: string;
  buffer?: Buffer;
  contentBase64?: string;
  text?: string;
  ymlUrl?: string;
  columnMapping?: ColumnMapping;
}): Promise<FilePreviewResult> {
  const payload = await resolveFilePayload(input);
  try {
    return previewImportFile(payload);
  } catch (err) {
    throw badRequest(
      err instanceof Error
        ? err.message
        : "Не удалось разобрать файл для предпросмотра.",
    );
  }
}

export async function executeFileImport(
  storeId: string,
  createdByUserId: string | null,
  input: {
    format?: ImportFileFormat;
    fileName?: string;
    buffer?: Buffer;
    contentBase64?: string;
    text?: string;
    ymlUrl?: string;
    columnMapping?: ColumnMapping;
    priceMarkupPercent: number;
    roundingMode: "none" | "to_10" | "to_90";
    autoPublish: boolean;
    overwriteExisting: boolean;
    createCollections: boolean;
  },
): Promise<{
  job: ImportJobSummary;
  format: ImportFileFormat;
  warnings: string[];
  detectedColumns: string[];
  appliedMapping: ColumnMapping;
}> {
  const payload = await resolveFilePayload(input);

  let parsed;
  try {
    parsed = parseImportFile(payload);
  } catch (err) {
    throw badRequest(
      err instanceof Error
        ? err.message
        : "Ошибка разбора файла импорта. Проверьте формат CSV/XLSX/YML.",
    );
  }

  const isShopifyCsv =
    parsed.format === "csv" &&
    parsed.detectedColumns.some((c) => c.toLowerCase() === "handle") &&
    parsed.detectedColumns.some((c) => c.toLowerCase() === "variant sku");

  const source: ImportSource =
    parsed.format === "yml"
      ? "yml_xml"
      : isShopifyCsv
        ? "shopify_csv"
        : "csv_xlsx";

  const job = await executeNormalizedImport({
    storeId,
    createdByUserId,
    source,
    products: parsed.products,
    initialErrors: parsed.errors,
    sourceMeta: {
      format: parsed.format,
      fileName: input.fileName ?? null,
      ymlUrl: input.ymlUrl ?? null,
      totalRows: parsed.totalRows,
      detectedColumns: parsed.detectedColumns,
      appliedMapping: parsed.appliedMapping,
      warnings: parsed.warnings,
    },
    priceMarkupPercent: input.priceMarkupPercent,
    roundingMode: input.roundingMode,
    autoPublish: input.autoPublish,
    overwriteExisting: input.overwriteExisting,
    createCollections: input.createCollections,
  });

  return {
    job,
    format: parsed.format,
    warnings: parsed.warnings,
    detectedColumns: parsed.detectedColumns,
    appliedMapping: parsed.appliedMapping,
  };
}

// ============================================================================
// Import Jobs Queries
// ============================================================================

export async function listImportJobs(
  storeId: string,
  query: ImportJobsQuery,
): Promise<ImportJobSummary[]> {
  const db = await getDb();
  const conditions = [eq(importJobs.storeId, storeId)];
  if (query.source) {
    conditions.push(eq(importJobs.source, query.source));
  }

  const rows = await db
    .select()
    .from(importJobs)
    .where(and(...conditions))
    .orderBy(desc(importJobs.createdAt))
    .limit(query.limit);

  return rows.map(toImportJobSummary);
}

export async function getImportJobById(
  storeId: string,
  jobId: string,
): Promise<ImportJobSummary> {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(importJobs)
    .where(and(eq(importJobs.id, jobId), eq(importJobs.storeId, storeId)))
    .limit(1);

  if (!row) {
    throw notFound("Задача импорта не найдена.");
  }

  return toImportJobSummary(row);
}

// ============================================================================
// Background Worker Entrypoint: Scheduled Marketplace Delta Sync
// ============================================================================

/**
 * Checks all enabled `marketplace_connections`, respects each store's subscription plan
 * `syncIntervalMinutes`, and executes delta stock/price synchronization cleanly.
 * Designed to be invoked periodically by `apps/api/src/worker.ts`.
 */
export async function runScheduledMarketplaceSync(): Promise<ScheduledSyncRunReport> {
  const db = await getDb();
  const report: ScheduledSyncRunReport = {
    checkedConnections: 0,
    syncedConnections: 0,
    skippedConnections: 0,
    failedConnections: 0,
    details: [],
  };

  const activeConnections = await db
    .select()
    .from(marketplaceConnections)
    .where(eq(marketplaceConnections.status, "connected"));

  const eligibleConnections = activeConnections.filter(
    (conn) =>
      (conn.marketplace === "ozon" || conn.marketplace === "wildberries") &&
      (conn.syncStockEnabled || conn.syncPricesEnabled),
  );

  report.checkedConnections = eligibleConnections.length;
  if (eligibleConnections.length === 0) {
    return report;
  }

  const storeIds = Array.from(
    new Set(eligibleConnections.map((conn) => conn.storeId)),
  );
  const storeSubs = await db
    .select()
    .from(subscriptions)
    .where(inArray(subscriptions.storeId, storeIds));

  const subByStoreId = new Map<string, SubscriptionRow>();
  for (const sub of storeSubs) {
    subByStoreId.set(sub.storeId, sub);
  }

  const nowMs = Date.now();

  for (const conn of eligibleConnections) {
    const sub = subByStoreId.get(conn.storeId);
    if (sub && sub.status !== "active" && sub.status !== "trialing") {
      report.skippedConnections += 1;
      report.details.push({
        storeId: conn.storeId,
        marketplace: conn.marketplace,
        action: "skipped",
        reason: `Подписка в статусе ${sub.status}`,
      });
      continue;
    }

    const plan = PLANS[sub?.planCode ?? "starter"];
    if (!plan.quotas.marketplaceSyncAllowed) {
      report.skippedConnections += 1;
      report.details.push({
        storeId: conn.storeId,
        marketplace: conn.marketplace,
        action: "skipped",
        reason: "Синхронизация не включена в тариф",
      });
      continue;
    }

    const intervalMs = plan.quotas.syncIntervalMinutes * 60_000;
    if (conn.lastSyncAt && nowMs - conn.lastSyncAt.getTime() < intervalMs) {
      report.skippedConnections += 1;
      report.details.push({
        storeId: conn.storeId,
        marketplace: conn.marketplace,
        action: "skipped",
        reason: `Следующая синхронизация по тарифу «${plan.name}» через ${plan.quotas.syncIntervalMinutes} мин.`,
      });
      continue;
    }

    try {
      const job = await runDeltaSyncForConnection(conn);
      report.syncedConnections += 1;
      report.details.push({
        storeId: conn.storeId,
        marketplace: conn.marketplace,
        action: "synced",
        jobId: job.id,
      });
    } catch (err) {
      report.failedConnections += 1;
      const errMessage =
        err instanceof Error
          ? err.message
          : "Ошибка фоновой синхронизации маркетплейса";

      await db
        .update(marketplaceConnections)
        .set({
          lastSyncAt: new Date(),
          lastSyncStatus: "error",
          lastSyncSummary: {
            error: errMessage,
            scheduled: true,
          },
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(marketplaceConnections.id, conn.id),
            eq(marketplaceConnections.storeId, conn.storeId),
          ),
        );

      report.details.push({
        storeId: conn.storeId,
        marketplace: conn.marketplace,
        action: "failed",
        reason: errMessage,
      });
    }
  }

  return report;
}

async function runDeltaSyncForConnection(
  conn: MarketplaceConnectionRow,
): Promise<ImportJobSummary> {
  const db = await getDb();
  const creds = decryptStoredCredentials(conn.encryptedCredentials);

  const fetchResult =
    conn.marketplace === "ozon"
      ? await fetchOzonProducts({
          ...extractOzonCredentials(creds),
          isSandbox: conn.isSandbox,
          limit: 1000,
        })
      : await fetchWildberriesProducts({
          ...extractWildberriesCredentials(creds),
          isSandbox: conn.isSandbox,
          limit: 1000,
        });

  const source: ImportSource =
    conn.marketplace === "ozon" ? "ozon_api" : "wb_api";

  const job = await executeNormalizedImport({
    storeId: conn.storeId,
    createdByUserId: null,
    source,
    products: fetchResult.products,
    sourceMeta: {
      marketplace: conn.marketplace,
      isSandbox: conn.isSandbox,
      scheduledDeltaSync: true,
      syncStockEnabled: conn.syncStockEnabled,
      syncPricesEnabled: conn.syncPricesEnabled,
      warehouses: fetchResult.meta.warehouses,
      warnings: fetchResult.meta.warnings,
    },
    priceMarkupPercent: conn.priceMarkupPercent,
    roundingMode: "none",
    autoPublish: true,
    overwriteExisting: true,
    createCollections: false,
    syncStocksOnly: conn.syncStockEnabled && !conn.syncPricesEnabled,
    updateStocks: conn.syncStockEnabled,
    updatePrices: conn.syncPricesEnabled,
  });

  await db
    .update(marketplaceConnections)
    .set({
      lastSyncAt: job.finishedAt ?? new Date(),
      lastSyncStatus:
        job.status === "completed"
          ? "ok"
          : job.status === "completed_with_errors"
            ? "partial"
            : "error",
      lastSyncSummary: {
        jobId: job.id,
        scheduled: true,
        updatedItems: job.updatedItems,
        createdItems: job.createdItems,
        failedItems: job.failedItems,
      },
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(marketplaceConnections.id, conn.id),
        eq(marketplaceConnections.storeId, conn.storeId),
      ),
    );

  return job;
}
