import { requireStoreAccess } from "../../lib/auth.js";
import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  and,
  asc,
  carts,
  collections,
  customers,
  deliveryProviderConfigs,
  desc,
  eq,
  fiscalReceipts,
  getDb,
  ilike,
  inArray,
  or,
  orderItems,
  orders,
  paymentProviderConfigs,
  productCollections,
  productReviews,
  products,
  productVariants,
  promoCodes,
  shipments,
  storeMenus,
  storePages,
  stores,
  storeThemes,
  sql,
  type CartItemJson,
  type CartRow,
  type OrderItemRow,
  type ProductRow,
  type ProductVariantRow,
  type PromoCodeRow,
  type StoreRow,
  type VitrinaDb,
} from "@vitrina/db";
import {
  DELIVERY_MODE_LABELS_RU,
  DELIVERY_PROVIDER_LIST,
  DELIVERY_PROVIDERS_CATALOG,
  ORDER_STATUS_LABELS_RU,
  PAYMENT_PROVIDER_LIST,
  PAYMENT_PROVIDERS_CATALOG,
  PAYMENT_STATUS_LABELS_RU,
  PLAN_LIST,
  SHIPMENT_STATUS_LABELS_RU,
  THEME_CATALOG_LIST,
  checkoutRequestSchema,
  deliveryModeSchema,
  deliveryProviderCodeSchema,
  formatOrderNumber,
  formatRub,
  getDefaultThemeConfig,
  getDemoThemeBySlug,
  uuidSchema,
  validatePromoCodeSchema,
  type DeliveryTariff,
} from "@vitrina/shared";
import { getEnv } from "../../lib/env.js";
import { AppError, badRequest, notFound, parseBody } from "../../lib/errors.js";
import { dispatchStoreWebhooks } from "../../lib/webhooks.js";
import {
  calculateDeliveryQuotes,
  listPickupPoints,
} from "../delivery/service.js";
import { initiateOrderPayment } from "../payments/service.js";
import {
  generateRobotsTxt,
  generateSitemapXml,
  generateYmlFeed,
  resolveStorePublicUrls,
} from "./yml-generator.js";
import { ensureDemoStoreProvisioned } from "./demo-stores.js";

// ============================================================================
// Constants & Request Schemas
// ============================================================================

const CART_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const LOW_STOCK_WEBHOOK_THRESHOLD = 5;

const slugParamsSchema = z.object({
  slug: z.string().trim().min(1).max(255),
});

const productHandleParamsSchema = z.object({
  slug: z.string().trim().min(1).max(255),
  handle: z.string().trim().min(1).max(160),
});

const collectionHandleParamsSchema = z.object({
  slug: z.string().trim().min(1).max(255),
  handle: z.string().trim().min(1).max(120),
});

const pageSlugParamsSchema = z.object({
  slug: z.string().trim().min(1).max(255),
  pageSlug: z.string().trim().min(1).max(120),
});

const trackOrderParamsSchema = z.object({
  slug: z.string().trim().min(1).max(255),
  orderNumber: z.string().trim().min(1).max(64),
});

const resolveHostQuerySchema = z.object({
  host: z.string().trim().max(255).optional(),
});

const optionalBoolQuery = z
  .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
  .transform((val) => {
    if (typeof val === "boolean") return val;
    return val === "true" || val === "1";
  })
  .optional();

const storefrontProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  search: z.string().trim().max(200).optional(),
  collectionHandle: z.string().trim().max(120).optional(),
  productType: z.string().trim().max(120).optional(),
  vendor: z.string().trim().max(120).optional(),
  minPriceKopecks: z.coerce.number().int().min(0).optional(),
  maxPriceKopecks: z.coerce.number().int().min(0).optional(),
  inStockOnly: optionalBoolQuery,
  sort: z
    .enum(["newest", "price_asc", "price_desc", "rating_desc", "title_asc"])
    .default("newest"),
});

const storefrontCreateReviewSchema = z.object({
  authorName: z.string().trim().min(2, "Укажите ваше имя").max(120),
  authorCity: z.string().trim().max(120).optional(),
  rating: z
    .number()
    .int()
    .min(1, "Оценка от 1 до 5")
    .max(5, "Оценка от 1 до 5"),
  title: z.string().trim().max(200).optional(),
  body: z.string().trim().min(5, "Напишите хотя бы несколько слов").max(3000),
  orderNumber: z.string().trim().max(64).optional(),
});

const cartQuerySchema = z.object({
  sessionToken: z.string().trim().min(1).max(128).optional(),
});

const updateCartBodySchema = z.object({
  sessionToken: z.string().trim().min(1).max(128).optional(),
  items: z
    .array(
      z.object({
        productId: uuidSchema.optional(),
        variantId: uuidSchema,
        quantity: z.number().int().min(0).max(99),
      }),
    )
    .max(100)
    .optional(),
  addItem: z
    .object({
      productId: uuidSchema.optional(),
      variantId: uuidSchema,
      quantity: z.number().int().min(1).max(99).default(1),
    })
    .optional(),
  updateItem: z
    .object({
      variantId: uuidSchema,
      quantity: z.number().int().min(0).max(99),
    })
    .optional(),
  removeVariantId: uuidSchema.optional(),
  clear: z.boolean().optional(),
  promoCode: z.string().trim().max(64).nullable().optional(),
  deliveryCity: z.string().trim().max(120).nullable().optional(),
  selectedDeliveryProvider: deliveryProviderCodeSchema.nullable().optional(),
  selectedTariffCode: z.string().trim().max(64).nullable().optional(),
  selectedPvzId: z.string().trim().max(128).nullable().optional(),
});

const storefrontDeliveryQuoteSchema = z
  .object({
    city: z
      .string()
      .trim()
      .min(2, "Укажите город доставки")
      .max(120)
      .optional(),
    toCity: z
      .string()
      .trim()
      .min(2, "Укажите город доставки")
      .max(120)
      .optional(),
    weightGrams: z.coerce.number().int().min(50).max(200_000).default(700),
    lengthMm: z.coerce.number().int().min(10).max(5_000).optional(),
    widthMm: z.coerce.number().int().min(10).max(5_000).optional(),
    heightMm: z.coerce.number().int().min(10).max(5_000).optional(),
    subtotalKopecks: z.coerce.number().int().min(0).default(0),
    providerCode: deliveryProviderCodeSchema.optional(),
    mode: deliveryModeSchema.optional(),
  })
  .refine((data) => Boolean(data.city || data.toCity), {
    message: "Укажите город доставки",
    path: ["city"],
  });

const storefrontPvzQuerySchema = z.object({
  city: z.string().trim().max(120).optional(),
  providerCode: deliveryProviderCodeSchema.optional(),
  search: z.string().trim().max(200).optional(),
  mode: deliveryModeSchema.optional(),
});

const storefrontCheckoutBodySchema = checkoutRequestSchema.extend({
  consent152Fz: z.boolean().optional(),
  personalDataConsent: z.boolean().optional(),
  consentPersonalData: z.boolean().optional(),
  agreePersonalData: z.boolean().optional(),
  acceptsMarketing: z.boolean().optional(),
  sessionToken: z.string().trim().max(128).optional(),
});

const trackOrderQuerySchema = z.object({
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().max(255).optional(),
});

// ============================================================================
// Multi-Tenant Store Resolution & Helpers
// ============================================================================

function normalizeHost(rawHost: string): string {
  return rawHost
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "");
}

/**
 * Resolves an active storefront by store slug, platform subdomain, or verified custom domain.
 */
export async function resolvePublicStore(
  slugOrHost: string,
  request: FastifyRequest,
): Promise<StoreRow> {
  const cleaned = normalizeHost(slugOrHost);
  if (!cleaned) {
    throw notFound("Магазин не найден.");
  }

  const db = await getDb();
  const { platformDomain } = getEnv();

  let candidateSlug: string | null = null;
  if (cleaned.endsWith(`.${platformDomain}`)) {
    const sub = cleaned.slice(0, -(platformDomain.length + 1));
    if (sub && sub !== "www" && !sub.includes(".")) {
      candidateSlug = sub;
    }
  } else if (!cleaned.includes(".")) {
    candidateSlug = cleaned;
  }

  if (candidateSlug && getDemoThemeBySlug(candidateSlug)) {
    await ensureDemoStoreProvisioned(candidateSlug);
  }

  const noWww = cleaned.startsWith("www.") ? cleaned.slice(4) : cleaned;

  const domainConditions = [
    and(
      eq(stores.customDomain, cleaned),
      eq(stores.customDomainVerified, true),
    ),
    ...(noWww !== cleaned
      ? [
          and(
            eq(stores.customDomain, noWww),
            eq(stores.customDomainVerified, true),
          ),
        ]
      : []),
  ];

  const lookupCondition = candidateSlug
    ? or(eq(stores.slug, candidateSlug), ...domainConditions)
    : or(...domainConditions);

  const [store] = await db
    .select()
    .from(stores)
    .where(and(eq(stores.status, "active"), lookupCondition))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден или временно приостановлен.");
  }

  if (store.settings.privateStore) {
    // Storefront previews only share the platform session on trusted origins.
    const origin = request.headers.origin;
    if (origin && !getEnv().corsOrigins.includes(origin))
      throw notFound("Магазин пока закрыт.");
    try {
      await requireStoreAccess(request, store.id);
    } catch (err) {
      if (err instanceof AppError && [401, 403].includes(err.statusCode))
        throw notFound("Магазин пока закрыт.");
      throw err;
    }
  }
  return store;
}

function extractCartToken(
  request: FastifyRequest,
  slug: string,
  explicitToken?: string,
): string | null {
  if (explicitToken && explicitToken.trim().length > 0) {
    return explicitToken.trim().slice(0, 128);
  }
  const headerToken = request.headers["x-cart-token"];
  if (typeof headerToken === "string" && headerToken.trim().length > 0) {
    return headerToken.trim().slice(0, 128);
  }
  const cookieToken = request.cookies?.[`vitrina_cart_${slug}`];
  if (typeof cookieToken === "string" && cookieToken.trim().length > 0) {
    return cookieToken.trim().slice(0, 128);
  }
  return null;
}

function serializePublicStore(store: StoreRow) {
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    customDomain: store.customDomainVerified ? store.customDomain : null,
    description: store.description,
    logoUrl: store.logoUrl,
    faviconUrl: store.faviconUrl,
    contactEmail: store.contactEmail,
    contactPhone: store.contactPhone,
    supportTelegram: store.supportTelegram,
    city: store.city,
    currency: store.currency,
    timezone: store.timezone,
    settings: {
      freeShippingThresholdKopecks: store.settings.freeShippingThresholdKopecks,
      minOrderKopecks: store.settings.minOrderKopecks,
      enableReviews: store.settings.enableReviews,
      enablePromoCodes: store.settings.enablePromoCodes,
      privateStore: store.settings.privateStore,
    },
    legal: {
      legalName: store.legalName,
      inn: store.inn,
      ogrn: store.ogrn,
      kpp: store.kpp,
      legalAddress: store.legalAddress,
      taxSystem: store.taxSystem,
    },
  };
}

type DbExecutor = Pick<VitrinaDb, "select" | "insert" | "update" | "delete">;

interface PromoEvaluationResult {
  valid: boolean;
  code: string;
  promo: PromoCodeRow | null;
  discountKopecks: number;
  freeShipping: boolean;
  shippingDiscountKopecks: number;
  message: string;
}

async function evaluatePromoCode(
  db: DbExecutor,
  storeId: string,
  rawCode: string,
  subtotalKopecks: number,
  deliveryKopecks = 0,
): Promise<PromoEvaluationResult> {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return {
      valid: false,
      code: "",
      promo: null,
      discountKopecks: 0,
      freeShipping: false,
      shippingDiscountKopecks: 0,
      message: "Введите промокод.",
    };
  }

  const [promo] = await db
    .select()
    .from(promoCodes)
    .where(and(eq(promoCodes.storeId, storeId), eq(promoCodes.code, code)))
    .limit(1);

  if (!promo) {
    return {
      valid: false,
      code,
      promo: null,
      discountKopecks: 0,
      freeShipping: false,
      shippingDiscountKopecks: 0,
      message: `Промокод «${code}» не найден.`,
    };
  }

  if (!promo.isActive) {
    return {
      valid: false,
      code,
      promo,
      discountKopecks: 0,
      freeShipping: false,
      shippingDiscountKopecks: 0,
      message: `Промокод «${code}» больше не активен.`,
    };
  }

  const now = new Date();
  if (promo.startsAt && now.getTime() < promo.startsAt.getTime()) {
    return {
      valid: false,
      code,
      promo,
      discountKopecks: 0,
      freeShipping: false,
      shippingDiscountKopecks: 0,
      message: `Промокод «${code}» ещё не начал действовать.`,
    };
  }

  if (promo.endsAt && now.getTime() > promo.endsAt.getTime()) {
    return {
      valid: false,
      code,
      promo,
      discountKopecks: 0,
      freeShipping: false,
      shippingDiscountKopecks: 0,
      message: `Срок действия промокода «${code}» истёк.`,
    };
  }

  if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) {
    return {
      valid: false,
      code,
      promo,
      discountKopecks: 0,
      freeShipping: false,
      shippingDiscountKopecks: 0,
      message: `Лимит использований промокода «${code}» исчерпан.`,
    };
  }

  if (subtotalKopecks < promo.minOrderKopecks) {
    return {
      valid: false,
      code,
      promo,
      discountKopecks: 0,
      freeShipping: false,
      shippingDiscountKopecks: 0,
      message: `Минимальная сумма заказа для промокода «${code}» — ${formatRub(promo.minOrderKopecks)}.`,
    };
  }

  let discountKopecks = 0;
  let freeShipping = false;
  let shippingDiscountKopecks = 0;

  if (promo.discountType === "percent") {
    discountKopecks = Math.round((subtotalKopecks * promo.discountValue) / 100);
    if (
      promo.maxDiscountKopecks !== null &&
      discountKopecks > promo.maxDiscountKopecks
    ) {
      discountKopecks = promo.maxDiscountKopecks;
    }
    discountKopecks = Math.min(discountKopecks, subtotalKopecks);
  } else if (promo.discountType === "fixed_kopecks") {
    discountKopecks = Math.min(promo.discountValue, subtotalKopecks);
    if (
      promo.maxDiscountKopecks !== null &&
      discountKopecks > promo.maxDiscountKopecks
    ) {
      discountKopecks = promo.maxDiscountKopecks;
    }
  } else if (promo.discountType === "free_shipping") {
    freeShipping = true;
    shippingDiscountKopecks = Math.max(0, deliveryKopecks);
  }

  const message = freeShipping
    ? `Промокод «${code}» применён: бесплатная доставка.`
    : `Промокод «${code}» применён: скидка ${formatRub(discountKopecks)}.`;

  return {
    valid: true,
    code,
    promo,
    discountKopecks,
    freeShipping,
    shippingDiscountKopecks,
    message,
  };
}

function enrichProductWithVariants(
  product: ProductRow,
  variants: ProductVariantRow[],
  collectionHandles: string[] = [],
) {
  const sortedVariants = [...variants].sort((a, b) => a.position - b.position);
  const inStock = sortedVariants.some(
    (v) => !v.trackInventory || v.inventoryQty > 0,
  );
  const totalInventoryQty = sortedVariants.reduce(
    (sum, v) => sum + (v.trackInventory ? Math.max(0, v.inventoryQty) : 999),
    0,
  );
  const prices = sortedVariants.map((v) => v.priceKopecks).filter((p) => p > 0);
  const minPriceKopecks =
    prices.length > 0 ? Math.min(...prices) : product.priceKopecks;

  return {
    ...product,
    variants: sortedVariants.map(
      ({
        costKopecks,
        reservedQty,
        ozonSku,
        wbChrtId,
        barcode,
        ...publicVariant
      }) => publicVariant,
    ),
    inStock,
    totalInventoryQty,
    minPriceKopecks,
    collectionHandles,
  };
}

interface ReconciledCartResult {
  items: CartItemJson[];
  warnings: string[];
  changed: boolean;
}

async function reconcileCartItems(
  db: VitrinaDb,
  storeId: string,
  requested: ReadonlyArray<{ variantId: string; quantity: number }>,
  strictStock: boolean,
): Promise<ReconciledCartResult> {
  // Merge duplicate variantIds
  const qtyByVariant = new Map<string, number>();
  for (const entry of requested) {
    if (entry.quantity <= 0) continue;
    const prev = qtyByVariant.get(entry.variantId) ?? 0;
    qtyByVariant.set(entry.variantId, Math.min(99, prev + entry.quantity));
  }

  const variantIds = Array.from(qtyByVariant.keys());
  if (variantIds.length === 0) {
    return { items: [], warnings: [], changed: requested.length > 0 };
  }

  const variantRows = await db
    .select()
    .from(productVariants)
    .where(
      and(
        eq(productVariants.storeId, storeId),
        inArray(productVariants.id, variantIds),
      ),
    );

  const productIds = Array.from(new Set(variantRows.map((v) => v.productId)));
  const productRows =
    productIds.length > 0
      ? await db
          .select()
          .from(products)
          .where(
            and(
              eq(products.storeId, storeId),
              eq(products.status, "active"),
              inArray(products.id, productIds),
            ),
          )
      : [];

  const variantById = new Map(variantRows.map((v) => [v.id, v]));
  const productById = new Map(productRows.map((p) => [p.id, p]));

  const items: CartItemJson[] = [];
  const warnings: string[] = [];
  let changed = false;

  for (const [variantId, rawQty] of qtyByVariant.entries()) {
    const variant = variantById.get(variantId);
    const product = variant ? productById.get(variant.productId) : undefined;

    if (!variant || !product) {
      changed = true;
      if (strictStock) {
        throw badRequest(
          "Выбранный товар или вариант больше недоступен для заказа.",
        );
      }
      warnings.push("Один из товаров в корзине снят с продажи и был удалён.");
      continue;
    }

    let finalQty = rawQty;
    if (variant.trackInventory) {
      if (variant.inventoryQty <= 0) {
        changed = true;
        if (strictStock) {
          throw badRequest(
            `Товар «${product.title} (${variant.title})» закончился на складе.`,
          );
        }
        warnings.push(
          `Товар «${product.title} (${variant.title})» закончился и был удалён из корзины.`,
        );
        continue;
      }
      if (finalQty > variant.inventoryQty) {
        if (strictStock) {
          throw badRequest(
            `Недостаточно остатков товара «${product.title} (${variant.title})»: доступно ${variant.inventoryQty} шт.`,
          );
        }
        finalQty = variant.inventoryQty;
        changed = true;
        warnings.push(
          `Количество товара «${product.title} (${variant.title})» уменьшено до доступного остатка (${variant.inventoryQty} шт.).`,
        );
      }
    }

    const sortedImages = [...product.images].sort(
      (a, b) => a.position - b.position,
    );
    const imageUrl = variant.imageUrl ?? sortedImages[0]?.url ?? null;

    items.push({
      productId: product.id,
      variantId: variant.id,
      title: product.title,
      variantTitle: variant.title,
      sku: variant.sku,
      imageUrl,
      quantity: finalQty,
      unitPriceKopecks: variant.priceKopecks,
      weightGrams: variant.weightGrams,
    });
  }

  return { items, warnings, changed };
}

async function buildCartResponse(
  db: VitrinaDb,
  store: StoreRow,
  cart: CartRow | null,
  sessionToken: string | null,
  warnings: string[],
) {
  const items = cart?.items ?? [];
  const subtotalKopecks = items.reduce(
    (sum, item) => sum + item.unitPriceKopecks * item.quantity,
    0,
  );
  const itemsCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalWeightGrams = items.reduce(
    (sum, item) => sum + item.weightGrams * item.quantity,
    0,
  );

  let promoValidation: {
    code: string;
    valid: boolean;
    discountKopecks: number;
    freeShipping: boolean;
    message: string;
  } | null = null;

  let discountKopecks = 0;
  let freeShipping = false;

  if (cart?.promoCode) {
    const evalRes = await evaluatePromoCode(
      db,
      store.id,
      cart.promoCode,
      subtotalKopecks,
      0,
    );
    promoValidation = {
      code: evalRes.code,
      valid: evalRes.valid,
      discountKopecks: evalRes.discountKopecks,
      freeShipping: evalRes.freeShipping,
      message: evalRes.message,
    };
    if (evalRes.valid) {
      discountKopecks = evalRes.discountKopecks;
      freeShipping = evalRes.freeShipping;
    }
  }

  const freeShippingThresholdKopecks =
    store.settings?.freeShippingThresholdKopecks ?? null;
  if (
    freeShippingThresholdKopecks !== null &&
    freeShippingThresholdKopecks > 0 &&
    subtotalKopecks >= freeShippingThresholdKopecks
  ) {
    freeShipping = true;
  }

  return {
    sessionToken,
    cart: cart
      ? {
          id: cart.id,
          storeId: cart.storeId,
          promoCode: cart.promoCode,
          deliveryCity: cart.deliveryCity,
          selectedDeliveryProvider: cart.selectedDeliveryProvider,
          selectedTariffCode: cart.selectedTariffCode,
          selectedPvzId: cart.selectedPvzId,
          currency: cart.currency,
          expiresAt: cart.expiresAt,
          updatedAt: cart.updatedAt,
        }
      : null,
    items,
    itemsCount,
    subtotalKopecks,
    discountKopecks,
    estimatedTotalKopecks: Math.max(0, subtotalKopecks - discountKopecks),
    freeShipping,
    freeShippingThresholdKopecks,
    totalWeightGrams,
    promoValidation,
    warnings,
  };
}

function digitsOnly(raw: string): string {
  return raw.replace(/\D/g, "");
}

function phonesMatch(phoneA: string, phoneB: string): boolean {
  const a = digitsOnly(phoneA);
  const b = digitsOnly(phoneB);
  if (a.length < 7 || b.length < 7) {
    return false;
  }
  const tailA = a.slice(-10);
  const tailB = b.slice(-10);
  return tailA === tailB;
}

function maskCustomerName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return parts[0] ?? "Покупатель";
  }
  const first = parts[0] ?? "";
  const secondInitial = (parts[1] ?? "").slice(0, 1);
  return secondInitial ? `${first} ${secondInitial}.` : first;
}

function maskPhone(phone: string): string {
  const d = digitsOnly(phone);
  if (d.length >= 4) {
    return `+7 (***) ***-**-${d.slice(-2)}`;
  }
  return "+7 (***) ***-**-**";
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) {
    return "***@***";
  }
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function formatDeliveryEtaText(tariff: DeliveryTariff): string {
  if (tariff.etaMinDays <= 0 && tariff.etaMaxDays <= 0) {
    return "Сегодня";
  }
  if (tariff.etaMinDays === tariff.etaMaxDays) {
    return `${tariff.etaMinDays} дн.`;
  }
  return `${tariff.etaMinDays}–${tariff.etaMaxDays} дн.`;
}

// ============================================================================
// Route Registration
// ============================================================================

export async function registerStorefrontRoutes(
  app: FastifyInstance,
): Promise<void> {
  // ==========================================================================
  // GET /api/public/resolve-host?host=...
  // ==========================================================================
  app.get("/api/public/resolve-host", async (request) => {
    const query = parseBody(resolveHostQuerySchema, request.query ?? {});
    const rawHost =
      query.host ||
      (typeof request.headers["x-forwarded-host"] === "string"
        ? request.headers["x-forwarded-host"]
        : "") ||
      (typeof request.headers.host === "string" ? request.headers.host : "");

    const host = normalizeHost(rawHost);
    const { platformDomain } = getEnv();

    if (
      !host ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === platformDomain ||
      host === `www.${platformDomain}` ||
      host === `api.${platformDomain}`
    ) {
      return {
        resolved: false,
        isPlatformHost: true,
        host,
        store: null,
      };
    }

    const db = await getDb();
    let store: StoreRow | undefined;

    if (host.endsWith(`.${platformDomain}`)) {
      const subdomain = host.slice(0, -(platformDomain.length + 1));
      if (subdomain && subdomain !== "www" && !subdomain.includes(".")) {
        if (getDemoThemeBySlug(subdomain)) {
          await ensureDemoStoreProvisioned(subdomain);
        }
        const [found] = await db
          .select()
          .from(stores)
          .where(and(eq(stores.slug, subdomain), eq(stores.status, "active")))
          .limit(1);
        store = found;
      }
    } else {
      const noWww = host.startsWith("www.") ? host.slice(4) : host;
      const cond =
        noWww !== host
          ? or(eq(stores.customDomain, host), eq(stores.customDomain, noWww))
          : eq(stores.customDomain, host);
      const [found] = await db
        .select()
        .from(stores)
        .where(
          and(
            eq(stores.status, "active"),
            eq(stores.customDomainVerified, true),
            cond,
          ),
        )
        .limit(1);
      store = found;
    }

    if (!store) {
      return {
        resolved: false,
        isPlatformHost: false,
        host,
        store: null,
      };
    }

    return {
      resolved: true,
      isPlatformHost: false,
      host,
      store: {
        id: store.id,
        slug: store.slug,
        name: store.name,
        customDomain: store.customDomainVerified ? store.customDomain : null,
        logoUrl: store.logoUrl,
        faviconUrl: store.faviconUrl,
      },
    };
  });

  // ==========================================================================
  // GET /api/public/themes
  // ==========================================================================
  app.get("/api/public/themes", async () => {
    return {
      themes: THEME_CATALOG_LIST,
      plans: PLAN_LIST,
      deliveryProviders: DELIVERY_PROVIDER_LIST,
      paymentProviders: PAYMENT_PROVIDER_LIST,
    };
  });

  // ==========================================================================
  // GET /api/storefront/:slug
  // ==========================================================================
  app.post(
    "/api/storefront/:slug/newsletter",
    { config: { rateLimit: { max: 6, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const { slug } = parseBody(slugParamsSchema, request.params);
      const store = await resolvePublicStore(slug, request);
      const { email } = parseBody(
        z.object({
          email: z.string().trim().max(255).email().toLowerCase(),
          consent: z.literal(true),
        }),
        request.body,
      );
      const db = await getDb();
      const [theme] = await db
        .select({ config: storeThemes.publishedConfig })
        .from(storeThemes)
        .where(
          and(
            eq(storeThemes.storeId, store.id),
            eq(storeThemes.isPublished, true),
          ),
        )
        .limit(1);
      if (
        !theme?.config?.sections.some(
          (section) => section.enabled && section.type === "newsletter_signup",
        )
      )
        throw notFound("Подписка недоступна.");
      // A request is not proof of address ownership. Never opt an existing customer in.
      const tag = "Заявка на подписку";
      await db
        .insert(customers)
        .values({
          storeId: store.id,
          email,
          fullName: "Подписчик",
          tags: [tag],
        })
        .onConflictDoUpdate({
          target: [customers.storeId, customers.email],
          set: {
            tags: sql`case when ${customers.tags} @> ${JSON.stringify([tag])}::jsonb then ${customers.tags} else ${customers.tags} || ${JSON.stringify([tag])}::jsonb end`,
          },
        });
      return reply.status(202).send({ accepted: true });
    },
  );
  app.get("/api/storefront/:slug", async (request) => {
    const { slug } = parseBody(slugParamsSchema, request.params);
    const store = await resolvePublicStore(slug, request);
    const db = await getDb();

    const [
      themeRows,
      menuRows,
      pageRows,
      collectionRows,
      productCollectionRows,
      featuredProductRows,
      recentReviewRows,
      deliveryConfigRows,
      paymentConfigRows,
    ] = await Promise.all([
      db
        .select()
        .from(storeThemes)
        .where(eq(storeThemes.storeId, store.id))
        .orderBy(desc(storeThemes.isPublished), desc(storeThemes.updatedAt)),
      db.select().from(storeMenus).where(eq(storeMenus.storeId, store.id)),
      db
        .select({
          id: storePages.id,
          slug: storePages.slug,
          title: storePages.title,
          seoTitle: storePages.seoTitle,
          seoDescription: storePages.seoDescription,
          updatedAt: storePages.updatedAt,
        })
        .from(storePages)
        .where(
          and(
            eq(storePages.storeId, store.id),
            eq(storePages.isPublished, true),
          ),
        )
        .orderBy(asc(storePages.title)),
      db
        .select()
        .from(collections)
        .where(
          and(
            eq(collections.storeId, store.id),
            eq(collections.isPublished, true),
          ),
        )
        .orderBy(asc(collections.sortOrder), asc(collections.title)),
      db
        .select()
        .from(productCollections)
        .where(eq(productCollections.storeId, store.id)),
      db
        .select()
        .from(products)
        .where(
          and(eq(products.storeId, store.id), eq(products.status, "active")),
        )
        .orderBy(desc(products.ratingAvg), desc(products.createdAt))
        .limit(80),
      db
        .select()
        .from(productReviews)
        .where(
          and(
            eq(productReviews.storeId, store.id),
            eq(productReviews.isPublished, true),
          ),
        )
        .orderBy(desc(productReviews.createdAt))
        .limit(12),
      db
        .select()
        .from(deliveryProviderConfigs)
        .where(
          and(
            eq(deliveryProviderConfigs.storeId, store.id),
            eq(deliveryProviderConfigs.isEnabled, true),
          ),
        ),
      db
        .select()
        .from(paymentProviderConfigs)
        .where(
          and(
            eq(paymentProviderConfigs.storeId, store.id),
            eq(paymentProviderConfigs.isEnabled, true),
          ),
        )
        .orderBy(asc(paymentProviderConfigs.sortOrder)),
    ]);

    // Load variants for featured products
    const featuredIds = featuredProductRows.map((p) => p.id);
    const featuredVariants =
      featuredIds.length > 0
        ? await db
            .select()
            .from(productVariants)
            .where(
              and(
                eq(productVariants.storeId, store.id),
                inArray(productVariants.productId, featuredIds),
              ),
            )
            .orderBy(asc(productVariants.position))
        : [];

    const variantsByProduct = new Map<string, ProductVariantRow[]>();
    for (const v of featuredVariants) {
      const list = variantsByProduct.get(v.productId);
      if (list) list.push(v);
      else variantsByProduct.set(v.productId, [v]);
    }

    // Count active products per collection
    const activeProductIdRows = await db
      .select({
        id: products.id,
        handle: products.handle,
        title: products.title,
      })
      .from(products)
      .where(
        and(eq(products.storeId, store.id), eq(products.status, "active")),
      );

    const activeProductMap = new Map(activeProductIdRows.map((p) => [p.id, p]));
    const collectionProductCounts = new Map<string, number>();
    const collectionHandleById = new Map(
      collectionRows.map((c) => [c.id, c.handle]),
    );
    const collectionHandlesByProduct = new Map<string, string[]>();

    for (const link of productCollectionRows) {
      if (!activeProductMap.has(link.productId)) continue;
      collectionProductCounts.set(
        link.collectionId,
        (collectionProductCounts.get(link.collectionId) ?? 0) + 1,
      );
      const handle = collectionHandleById.get(link.collectionId);
      if (handle) {
        const list = collectionHandlesByProduct.get(link.productId);
        if (list) list.push(handle);
        else collectionHandlesByProduct.set(link.productId, [handle]);
      }
    }

    const activeThemeRow = themeRows[0] ?? null;
    const themeConfig =
      activeThemeRow?.publishedConfig ??
      getDefaultThemeConfig("sever", store.name);

    const menusByLocation: Record<string, (typeof menuRows)[number]> = {};
    for (const m of menuRows) {
      menusByLocation[m.location] = m;
    }

    const enabledDeliveryProviders = deliveryConfigRows.map((cfg) => ({
      providerCode: cfg.providerCode,
      displayName: cfg.displayName,
      senderCity: cfg.senderCity,
      freeShippingFromKopecks: cfg.freeShippingFromKopecks,
      settings: cfg.settings,
      meta: DELIVERY_PROVIDERS_CATALOG[cfg.providerCode],
    }));

    const enabledPaymentProviders = paymentConfigRows.map((cfg) => ({
      providerCode: cfg.providerCode,
      displayName: cfg.displayName,
      isSandbox: cfg.isSandbox,
      sortOrder: cfg.sortOrder,
      meta: {
        code: PAYMENT_PROVIDERS_CATALOG[cfg.providerCode].code,
        name: PAYMENT_PROVIDERS_CATALOG[cfg.providerCode].name,
        shortName: PAYMENT_PROVIDERS_CATALOG[cfg.providerCode].shortName,
        description: PAYMENT_PROVIDERS_CATALOG[cfg.providerCode].description,
        badgeText: PAYMENT_PROVIDERS_CATALOG[cfg.providerCode].badgeText,
        supportsFiscal54Fz:
          PAYMENT_PROVIDERS_CATALOG[cfg.providerCode].supportsFiscal54Fz,
      },
    }));

    return {
      store: serializePublicStore(store),
      theme: {
        id: activeThemeRow?.id ?? null,
        themeCode: activeThemeRow?.themeCode ?? themeConfig.themeCode,
        name: activeThemeRow?.name ?? "Основная тема",
        config: themeConfig,
        customCss: activeThemeRow?.publishedCss ?? null,
        publishedAt: activeThemeRow?.publishedAt ?? null,
      },
      menus: menuRows,
      menusByLocation,
      pages: pageRows,
      collections: collectionRows.map((col) => ({
        ...col,
        productsCount: collectionProductCounts.get(col.id) ?? 0,
      })),
      featuredProducts: featuredProductRows.map((p) =>
        enrichProductWithVariants(
          p,
          variantsByProduct.get(p.id) ?? [],
          collectionHandlesByProduct.get(p.id) ?? [],
        ),
      ),
      reviews: recentReviewRows.map((rev) => {
        const prod = activeProductMap.get(rev.productId);
        return {
          ...rev,
          productTitle: prod?.title ?? null,
          productHandle: prod?.handle ?? null,
        };
      }),
      deliveryProviders: enabledDeliveryProviders,
      paymentProviders: enabledPaymentProviders,
    };
  });

  // ==========================================================================
  // GET /api/storefront/:slug/products
  // ==========================================================================
  app.get("/api/storefront/:slug/products", async (request) => {
    const { slug } = parseBody(slugParamsSchema, request.params);
    const query = parseBody(storefrontProductsQuerySchema, request.query ?? {});
    const store = await resolvePublicStore(slug, request);
    const db = await getDb();

    const [allActiveProducts, allVariants, allCollections, allLinks] =
      await Promise.all([
        db
          .select()
          .from(products)
          .where(
            and(eq(products.storeId, store.id), eq(products.status, "active")),
          ),
        db
          .select()
          .from(productVariants)
          .where(eq(productVariants.storeId, store.id))
          .orderBy(asc(productVariants.position)),
        db
          .select()
          .from(collections)
          .where(
            and(
              eq(collections.storeId, store.id),
              eq(collections.isPublished, true),
            ),
          )
          .orderBy(asc(collections.sortOrder), asc(collections.title)),
        db
          .select()
          .from(productCollections)
          .where(eq(productCollections.storeId, store.id)),
      ]);

    const variantsByProduct = new Map<string, ProductVariantRow[]>();
    for (const v of allVariants) {
      const list = variantsByProduct.get(v.productId);
      if (list) list.push(v);
      else variantsByProduct.set(v.productId, [v]);
    }

    const collectionById = new Map(allCollections.map((c) => [c.id, c]));
    const collectionByHandle = new Map(
      allCollections.map((c) => [c.handle, c]),
    );
    const handlesByProduct = new Map<string, string[]>();
    const countByCollectionId = new Map<string, number>();
    const activeIdSet = new Set(allActiveProducts.map((p) => p.id));

    for (const link of allLinks) {
      if (!activeIdSet.has(link.productId)) continue;
      const col = collectionById.get(link.collectionId);
      if (!col) continue;
      countByCollectionId.set(
        col.id,
        (countByCollectionId.get(col.id) ?? 0) + 1,
      );
      const list = handlesByProduct.get(link.productId);
      if (list) list.push(col.handle);
      else handlesByProduct.set(link.productId, [col.handle]);
    }

    const enrichedAll = allActiveProducts.map((p) =>
      enrichProductWithVariants(
        p,
        variantsByProduct.get(p.id) ?? [],
        handlesByProduct.get(p.id) ?? [],
      ),
    );

    // Compute facets across all active store products
    const vendorCounts = new Map<string, number>();
    const typeCounts = new Map<string, number>();
    let globalMinPrice = Number.POSITIVE_INFINITY;
    let globalMaxPrice = 0;

    for (const item of enrichedAll) {
      if (item.vendor?.trim()) {
        const key = item.vendor.trim();
        vendorCounts.set(key, (vendorCounts.get(key) ?? 0) + 1);
      }
      if (item.productType?.trim()) {
        const key = item.productType.trim();
        typeCounts.set(key, (typeCounts.get(key) ?? 0) + 1);
      }
      if (item.minPriceKopecks < globalMinPrice) {
        globalMinPrice = item.minPriceKopecks;
      }
      if (item.minPriceKopecks > globalMaxPrice) {
        globalMaxPrice = item.minPriceKopecks;
      }
    }

    const activeCollection = query.collectionHandle
      ? (collectionByHandle.get(query.collectionHandle) ?? null)
      : null;

    // Apply filters
    let filtered = enrichedAll;

    if (query.collectionHandle) {
      if (!activeCollection) {
        filtered = [];
      } else {
        filtered = filtered.filter((p) =>
          p.collectionHandles.includes(activeCollection.handle),
        );
      }
    }

    if (query.productType) {
      const targetType = query.productType.toLowerCase();
      filtered = filtered.filter(
        (p) => (p.productType ?? "").trim().toLowerCase() === targetType,
      );
    }

    if (query.vendor) {
      const targetVendor = query.vendor.toLowerCase();
      filtered = filtered.filter(
        (p) => (p.vendor ?? "").trim().toLowerCase() === targetVendor,
      );
    }

    if (query.minPriceKopecks !== undefined) {
      const minP = query.minPriceKopecks;
      filtered = filtered.filter((p) => p.minPriceKopecks >= minP);
    }

    if (query.maxPriceKopecks !== undefined) {
      const maxP = query.maxPriceKopecks;
      filtered = filtered.filter((p) => p.minPriceKopecks <= maxP);
    }

    if (query.inStockOnly) {
      filtered = filtered.filter((p) => p.inStock);
    }

    if (query.search && query.search.length > 0) {
      const needle = query.search.toLowerCase();
      filtered = filtered.filter((p) => {
        if (p.title.toLowerCase().includes(needle)) return true;
        if ((p.subtitle ?? "").toLowerCase().includes(needle)) return true;
        if (p.description.toLowerCase().includes(needle)) return true;
        if ((p.vendor ?? "").toLowerCase().includes(needle)) return true;
        if ((p.productType ?? "").toLowerCase().includes(needle)) return true;
        if (p.tags.some((t) => t.toLowerCase().includes(needle))) return true;
        if (p.variants.some((v) => v.sku.toLowerCase().includes(needle)))
          return true;
        return false;
      });
    }

    // Sort
    filtered = [...filtered].sort((a, b) => {
      switch (query.sort) {
        case "price_asc":
          return a.minPriceKopecks - b.minPriceKopecks;
        case "price_desc":
          return b.minPriceKopecks - a.minPriceKopecks;
        case "rating_desc":
          return b.ratingAvg !== a.ratingAvg
            ? b.ratingAvg - a.ratingAvg
            : b.reviewsCount - a.reviewsCount;
        case "title_asc":
          return a.title.localeCompare(b.title, "ru");
        case "newest":
        default:
          return b.createdAt.getTime() - a.createdAt.getTime();
      }
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / query.limit));
    const offset = (query.page - 1) * query.limit;
    const pageProducts = filtered.slice(offset, offset + query.limit);

    return {
      products: pageProducts,
      total,
      page: query.page,
      limit: query.limit,
      totalPages,
      activeCollection,
      facets: {
        vendors: Array.from(vendorCounts.entries())
          .map(([value, count]) => ({ value, count }))
          .sort((a, b) => a.value.localeCompare(b.value, "ru")),
        productTypes: Array.from(typeCounts.entries())
          .map(([value, count]) => ({ value, count }))
          .sort((a, b) => a.value.localeCompare(b.value, "ru")),
        collections: allCollections.map((c) => ({
          id: c.id,
          handle: c.handle,
          title: c.title,
          count: countByCollectionId.get(c.id) ?? 0,
        })),
        priceRange: {
          minKopecks: Number.isFinite(globalMinPrice) ? globalMinPrice : 0,
          maxKopecks: globalMaxPrice,
        },
      },
    };
  });

  // ==========================================================================
  // GET /api/storefront/:slug/products/:handle
  // ==========================================================================
  app.get("/api/storefront/:slug/products/:handle", async (request) => {
    const { slug, handle } = parseBody(
      productHandleParamsSchema,
      request.params,
    );
    const store = await resolvePublicStore(slug, request);
    const db = await getDb();

    const [product] = await db
      .select()
      .from(products)
      .where(
        and(
          eq(products.storeId, store.id),
          eq(products.handle, handle),
          eq(products.status, "active"),
        ),
      )
      .limit(1);

    if (!product) {
      throw notFound("Товар не найден.");
    }

    const [variants, prodLinks, reviews] = await Promise.all([
      db
        .select()
        .from(productVariants)
        .where(
          and(
            eq(productVariants.storeId, store.id),
            eq(productVariants.productId, product.id),
          ),
        )
        .orderBy(asc(productVariants.position)),
      db
        .select()
        .from(productCollections)
        .where(
          and(
            eq(productCollections.storeId, store.id),
            eq(productCollections.productId, product.id),
          ),
        ),
      db
        .select()
        .from(productReviews)
        .where(
          and(
            eq(productReviews.storeId, store.id),
            eq(productReviews.productId, product.id),
            eq(productReviews.isPublished, true),
          ),
        )
        .orderBy(desc(productReviews.createdAt)),
    ]);

    const colIds = prodLinks.map((l) => l.collectionId);
    const productCols =
      colIds.length > 0
        ? await db
            .select()
            .from(collections)
            .where(
              and(
                eq(collections.storeId, store.id),
                eq(collections.isPublished, true),
                inArray(collections.id, colIds),
              ),
            )
            .orderBy(asc(collections.sortOrder))
        : [];

    // Related products: same collections or same productType, fallback to newest active
    const otherActiveProducts = await db
      .select()
      .from(products)
      .where(and(eq(products.storeId, store.id), eq(products.status, "active")))
      .orderBy(desc(products.ratingAvg), desc(products.createdAt))
      .limit(24);

    let sameColProductIds = new Set<string>();
    if (colIds.length > 0) {
      const siblingLinks = await db
        .select({ productId: productCollections.productId })
        .from(productCollections)
        .where(
          and(
            eq(productCollections.storeId, store.id),
            inArray(productCollections.collectionId, colIds),
          ),
        );
      sameColProductIds = new Set(siblingLinks.map((l) => l.productId));
    }

    const candidates = otherActiveProducts
      .filter((p) => p.id !== product.id)
      .sort((a, b) => {
        const aScore =
          (sameColProductIds.has(a.id) ? 2 : 0) +
          (product.productType && a.productType === product.productType
            ? 1
            : 0);
        const bScore =
          (sameColProductIds.has(b.id) ? 2 : 0) +
          (product.productType && b.productType === product.productType
            ? 1
            : 0);
        return bScore - aScore;
      })
      .slice(0, 4);

    const relatedIds = candidates.map((c) => c.id);
    const relatedVariants =
      relatedIds.length > 0
        ? await db
            .select()
            .from(productVariants)
            .where(
              and(
                eq(productVariants.storeId, store.id),
                inArray(productVariants.productId, relatedIds),
              ),
            )
            .orderBy(asc(productVariants.position))
        : [];

    const relatedVariantsMap = new Map<string, ProductVariantRow[]>();
    for (const v of relatedVariants) {
      const list = relatedVariantsMap.get(v.productId);
      if (list) list.push(v);
      else relatedVariantsMap.set(v.productId, [v]);
    }

    return {
      product: enrichProductWithVariants(
        product,
        variants,
        productCols.map((c) => c.handle),
      ),
      collections: productCols,
      reviews,
      relatedProducts: candidates.map((c) =>
        enrichProductWithVariants(c, relatedVariantsMap.get(c.id) ?? []),
      ),
    };
  });

  // ==========================================================================
  // GET /api/storefront/:slug/collections & /collections/:handle
  // ==========================================================================
  app.get("/api/storefront/:slug/collections", async (request) => {
    const { slug } = parseBody(slugParamsSchema, request.params);
    const store = await resolvePublicStore(slug, request);
    const db = await getDb();

    const [colRows, linkRows, activeProds] = await Promise.all([
      db
        .select()
        .from(collections)
        .where(
          and(
            eq(collections.storeId, store.id),
            eq(collections.isPublished, true),
          ),
        )
        .orderBy(asc(collections.sortOrder), asc(collections.title)),
      db
        .select()
        .from(productCollections)
        .where(eq(productCollections.storeId, store.id)),
      db
        .select({ id: products.id })
        .from(products)
        .where(
          and(eq(products.storeId, store.id), eq(products.status, "active")),
        ),
    ]);

    const activeIds = new Set(activeProds.map((p) => p.id));
    const countByCol = new Map<string, number>();
    for (const link of linkRows) {
      if (!activeIds.has(link.productId)) continue;
      countByCol.set(
        link.collectionId,
        (countByCol.get(link.collectionId) ?? 0) + 1,
      );
    }

    return {
      collections: colRows.map((col) => ({
        ...col,
        productsCount: countByCol.get(col.id) ?? 0,
      })),
      total: colRows.length,
    };
  });

  app.get("/api/storefront/:slug/collections/:handle", async (request) => {
    const { slug, handle } = parseBody(
      collectionHandleParamsSchema,
      request.params,
    );
    const store = await resolvePublicStore(slug, request);
    const db = await getDb();

    const [collection] = await db
      .select()
      .from(collections)
      .where(
        and(
          eq(collections.storeId, store.id),
          eq(collections.handle, handle),
          eq(collections.isPublished, true),
        ),
      )
      .limit(1);

    if (!collection) {
      throw notFound("Коллекция не найдена.");
    }

    const links = await db
      .select()
      .from(productCollections)
      .where(
        and(
          eq(productCollections.storeId, store.id),
          eq(productCollections.collectionId, collection.id),
        ),
      )
      .orderBy(asc(productCollections.position));

    const prodIds = links.map((l) => l.productId);
    const [prodRows, varRows] =
      prodIds.length > 0
        ? await Promise.all([
            db
              .select()
              .from(products)
              .where(
                and(
                  eq(products.storeId, store.id),
                  eq(products.status, "active"),
                  inArray(products.id, prodIds),
                ),
              ),
            db
              .select()
              .from(productVariants)
              .where(
                and(
                  eq(productVariants.storeId, store.id),
                  inArray(productVariants.productId, prodIds),
                ),
              )
              .orderBy(asc(productVariants.position)),
          ])
        : [[], []];

    const prodById = new Map(prodRows.map((p) => [p.id, p]));
    const varsByProd = new Map<string, ProductVariantRow[]>();
    for (const v of varRows) {
      const list = varsByProd.get(v.productId);
      if (list) list.push(v);
      else varsByProd.set(v.productId, [v]);
    }

    const orderedProducts = links
      .map((l) => prodById.get(l.productId))
      .filter((p): p is ProductRow => Boolean(p))
      .map((p) =>
        enrichProductWithVariants(p, varsByProd.get(p.id) ?? [], [
          collection.handle,
        ]),
      );

    return {
      collection: {
        ...collection,
        productsCount: orderedProducts.length,
      },
      products: orderedProducts,
      total: orderedProducts.length,
    };
  });

  // ==========================================================================
  // GET /api/storefront/:slug/products/:handle/reviews
  // ==========================================================================
  app.get("/api/storefront/:slug/products/:handle/reviews", async (request) => {
    const { slug, handle } = parseBody(
      productHandleParamsSchema,
      request.params,
    );
    const store = await resolvePublicStore(slug, request);
    const db = await getDb();

    const [product] = await db
      .select()
      .from(products)
      .where(
        and(
          eq(products.storeId, store.id),
          eq(products.handle, handle),
          eq(products.status, "active"),
        ),
      )
      .limit(1);

    if (!product) {
      throw notFound("Товар не найден.");
    }

    const reviews = await db
      .select()
      .from(productReviews)
      .where(
        and(
          eq(productReviews.storeId, store.id),
          eq(productReviews.productId, product.id),
          eq(productReviews.isPublished, true),
        ),
      )
      .orderBy(desc(productReviews.createdAt));

    return {
      reviews,
      total: reviews.length,
      productRating: {
        ratingAvg: product.ratingAvg,
        reviewsCount: product.reviewsCount,
      },
    };
  });

  // ==========================================================================
  // POST /api/storefront/:slug/products/:handle/reviews
  // ==========================================================================
  app.post(
    "/api/storefront/:slug/products/:handle/reviews",
    async (request, reply) => {
      const { slug, handle } = parseBody(
        productHandleParamsSchema,
        request.params,
      );
      const body = parseBody(storefrontCreateReviewSchema, request.body);
      const store = await resolvePublicStore(slug, request);

      if (store.settings?.enableReviews === false) {
        throw badRequest(
          "Отзывы о товарах отключены в настройках этого магазина.",
        );
      }

      const db = await getDb();
      const [product] = await db
        .select()
        .from(products)
        .where(
          and(
            eq(products.storeId, store.id),
            eq(products.handle, handle),
            eq(products.status, "active"),
          ),
        )
        .limit(1);

      if (!product) {
        throw notFound("Товар не найден.");
      }

      let verifiedOrderId: string | null = null;
      let isVerifiedPurchase = false;

      if (body.orderNumber && body.orderNumber.trim().length > 0) {
        const [matchingOrder] = await db
          .select({ id: orders.id })
          .from(orders)
          .where(
            and(
              eq(orders.storeId, store.id),
              ilike(orders.orderNumber, body.orderNumber.trim()),
            ),
          )
          .limit(1);

        if (matchingOrder) {
          const [purchasedItem] = await db
            .select({ id: orderItems.id })
            .from(orderItems)
            .where(
              and(
                eq(orderItems.storeId, store.id),
                eq(orderItems.orderId, matchingOrder.id),
                eq(orderItems.productId, product.id),
              ),
            )
            .limit(1);

          if (purchasedItem) {
            verifiedOrderId = matchingOrder.id;
            isVerifiedPurchase = true;
          }
        }
      }

      const [createdReview] = await db
        .insert(productReviews)
        .values({
          storeId: store.id,
          productId: product.id,
          orderId: verifiedOrderId,
          authorName: body.authorName,
          authorCity: body.authorCity ?? null,
          rating: body.rating,
          title: body.title ?? null,
          body: body.body,
          isVerifiedPurchase,
          isPublished: true,
        })
        .returning();

      if (!createdReview) {
        throw badRequest("Не удалось сохранить отзыв.");
      }

      // Recalculate product ratingAvg and reviewsCount across all published reviews
      const publishedReviews = await db
        .select({ rating: productReviews.rating })
        .from(productReviews)
        .where(
          and(
            eq(productReviews.storeId, store.id),
            eq(productReviews.productId, product.id),
            eq(productReviews.isPublished, true),
          ),
        );

      const reviewsCount = publishedReviews.length;
      const ratingAvg =
        reviewsCount > 0
          ? Math.round(
              (publishedReviews.reduce((sum, r) => sum + r.rating, 0) /
                reviewsCount) *
                100,
            ) / 100
          : 0;

      await db
        .update(products)
        .set({
          ratingAvg,
          reviewsCount,
          updatedAt: new Date(),
        })
        .where(
          and(eq(products.id, product.id), eq(products.storeId, store.id)),
        );

      reply.code(201);
      return {
        review: createdReview,
        productRating: {
          ratingAvg,
          reviewsCount,
        },
      };
    },
  );

  // ==========================================================================
  // GET /api/storefront/:slug/pages/:pageSlug
  // ==========================================================================
  app.get("/api/storefront/:slug/pages/:pageSlug", async (request) => {
    const { slug, pageSlug } = parseBody(pageSlugParamsSchema, request.params);
    const store = await resolvePublicStore(slug, request);
    const db = await getDb();

    const [page] = await db
      .select()
      .from(storePages)
      .where(
        and(
          eq(storePages.storeId, store.id),
          eq(storePages.slug, pageSlug),
          eq(storePages.isPublished, true),
        ),
      )
      .limit(1);

    if (!page) {
      throw notFound("Страница не найдена.");
    }

    return {
      page,
      store: serializePublicStore(store),
    };
  });

  // ==========================================================================
  // GET /api/storefront/:slug/cart
  // ==========================================================================
  app.get("/api/storefront/:slug/cart", async (request) => {
    const { slug } = parseBody(slugParamsSchema, request.params);
    const query = parseBody(cartQuerySchema, request.query ?? {});
    const store = await resolvePublicStore(slug, request);
    const db = await getDb();

    const sessionToken = extractCartToken(
      request,
      store.slug,
      query.sessionToken,
    );
    if (!sessionToken) {
      return buildCartResponse(db, store, null, null, []);
    }

    const [cart] = await db
      .select()
      .from(carts)
      .where(
        and(eq(carts.storeId, store.id), eq(carts.sessionToken, sessionToken)),
      )
      .limit(1);

    if (!cart) {
      return buildCartResponse(db, store, null, sessionToken, []);
    }

    const reconciled = await reconcileCartItems(
      db,
      store.id,
      cart.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      false,
    );

    // Check if live prices/titles/weights changed even when quantities stayed identical
    const livePayloadChanged =
      reconciled.changed ||
      JSON.stringify(reconciled.items) !== JSON.stringify(cart.items);

    let currentCart = cart;
    if (livePayloadChanged) {
      const [updated] = await db
        .update(carts)
        .set({
          items: reconciled.items,
          updatedAt: new Date(),
        })
        .where(eq(carts.id, cart.id))
        .returning();
      if (updated) {
        currentCart = updated;
      }
    }

    return buildCartResponse(
      db,
      store,
      currentCart,
      sessionToken,
      reconciled.warnings,
    );
  });

  // ==========================================================================
  // PUT & POST /api/storefront/:slug/cart
  // ==========================================================================
  async function handleUpsertCart(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const { slug } = parseBody(slugParamsSchema, request.params);
    const query = parseBody(cartQuerySchema, request.query ?? {});
    const body = parseBody(updateCartBodySchema, request.body ?? {});
    const store = await resolvePublicStore(slug, request);
    const db = await getDb();

    const sessionToken =
      extractCartToken(
        request,
        store.slug,
        body.sessionToken ?? query.sessionToken,
      ) ?? randomUUID();

    const [existingCart] = await db
      .select()
      .from(carts)
      .where(
        and(eq(carts.storeId, store.id), eq(carts.sessionToken, sessionToken)),
      )
      .limit(1);

    let workingItems: Array<{ variantId: string; quantity: number }> = (
      existingCart?.items ?? []
    ).map((i) => ({ variantId: i.variantId, quantity: i.quantity }));

    let strictStock = false;

    if (body.clear) {
      workingItems = [];
    } else if (body.items !== undefined) {
      workingItems = body.items
        .filter((i) => i.quantity > 0)
        .map((i) => ({ variantId: i.variantId, quantity: i.quantity }));
      strictStock = true;
    } else {
      if (body.addItem) {
        strictStock = true;
        const idx = workingItems.findIndex(
          (i) => i.variantId === body.addItem!.variantId,
        );
        if (idx >= 0) {
          const current = workingItems[idx];
          if (current) {
            current.quantity = Math.min(
              99,
              current.quantity + body.addItem.quantity,
            );
          }
        } else {
          workingItems.push({
            variantId: body.addItem.variantId,
            quantity: body.addItem.quantity,
          });
        }
      }
      if (body.updateItem) {
        strictStock = true;
        const idx = workingItems.findIndex(
          (i) => i.variantId === body.updateItem!.variantId,
        );
        if (body.updateItem.quantity <= 0) {
          if (idx >= 0) {
            workingItems.splice(idx, 1);
          }
        } else if (idx >= 0) {
          const current = workingItems[idx];
          if (current) {
            current.quantity = body.updateItem.quantity;
          }
        } else {
          workingItems.push({
            variantId: body.updateItem.variantId,
            quantity: body.updateItem.quantity,
          });
        }
      }
      if (body.removeVariantId) {
        workingItems = workingItems.filter(
          (i) => i.variantId !== body.removeVariantId,
        );
      }
    }

    const reconciled = await reconcileCartItems(
      db,
      store.id,
      workingItems,
      strictStock,
    );

    const nextPromoCode = body.clear
      ? null
      : body.promoCode !== undefined
        ? body.promoCode
          ? body.promoCode.trim().toUpperCase()
          : null
        : (existingCart?.promoCode ?? null);

    const nextDeliveryCity =
      body.deliveryCity !== undefined
        ? body.deliveryCity
        : (existingCart?.deliveryCity ?? null);

    const nextDeliveryProvider =
      body.selectedDeliveryProvider !== undefined
        ? body.selectedDeliveryProvider
        : (existingCart?.selectedDeliveryProvider ?? null);

    const nextTariffCode =
      body.selectedTariffCode !== undefined
        ? body.selectedTariffCode
        : (existingCart?.selectedTariffCode ?? null);

    const nextPvzId =
      body.selectedPvzId !== undefined
        ? body.selectedPvzId
        : (existingCart?.selectedPvzId ?? null);

    const now = new Date();
    const expiresAt = new Date(now.getTime() + CART_TTL_MS);

    let savedCart: CartRow;
    if (existingCart) {
      const [updated] = await db
        .update(carts)
        .set({
          items: reconciled.items,
          promoCode: nextPromoCode,
          deliveryCity: nextDeliveryCity,
          selectedDeliveryProvider: nextDeliveryProvider,
          selectedTariffCode: nextTariffCode,
          selectedPvzId: nextPvzId,
          expiresAt,
          updatedAt: now,
        })
        .where(eq(carts.id, existingCart.id))
        .returning();
      savedCart = updated ?? existingCart;
    } else {
      const [inserted] = await db
        .insert(carts)
        .values({
          storeId: store.id,
          sessionToken,
          items: reconciled.items,
          promoCode: nextPromoCode,
          deliveryCity: nextDeliveryCity,
          selectedDeliveryProvider: nextDeliveryProvider,
          selectedTariffCode: nextTariffCode,
          selectedPvzId: nextPvzId,
          currency: store.currency,
          expiresAt,
        })
        .returning();
      if (!inserted) {
        throw badRequest("Не удалось сохранить корзину.");
      }
      savedCart = inserted;
    }

    reply.header("x-cart-token", sessionToken);
    return buildCartResponse(
      db,
      store,
      savedCart,
      sessionToken,
      reconciled.warnings,
    );
  }

  app.put("/api/storefront/:slug/cart", handleUpsertCart);
  app.post("/api/storefront/:slug/cart", handleUpsertCart);

  // ==========================================================================
  // POST /api/storefront/:slug/promo/validate
  // ==========================================================================
  app.post("/api/storefront/:slug/promo/validate", async (request) => {
    const { slug } = parseBody(slugParamsSchema, request.params);
    const body = parseBody(validatePromoCodeSchema, request.body);
    const store = await resolvePublicStore(slug, request);

    if (store.settings?.enablePromoCodes === false) {
      return {
        valid: false,
        code: body.code,
        discountKopecks: 0,
        freeShipping: false,
        shippingDiscountKopecks: 0,
        message: "Промокоды временно отключены в этом магазине.",
      };
    }

    const db = await getDb();
    const result = await evaluatePromoCode(
      db,
      store.id,
      body.code,
      body.subtotalKopecks,
      body.deliveryKopecks,
    );

    return {
      valid: result.valid,
      code: result.code,
      description: result.promo?.description ?? null,
      discountType: result.promo?.discountType ?? null,
      discountValue: result.promo?.discountValue ?? 0,
      discountKopecks: result.discountKopecks,
      freeShipping: result.freeShipping,
      shippingDiscountKopecks: result.shippingDiscountKopecks,
      finalSubtotalKopecks: Math.max(
        0,
        body.subtotalKopecks - result.discountKopecks,
      ),
      message: result.message,
    };
  });

  // ==========================================================================
  // POST /api/storefront/:slug/delivery/quote & /delivery/quotes
  // ==========================================================================
  async function handleDeliveryQuote(request: FastifyRequest) {
    const { slug } = parseBody(slugParamsSchema, request.params);
    const body = parseBody(storefrontDeliveryQuoteSchema, request.body);
    const store = await resolvePublicStore(slug, request);

    const toCity = body.toCity ?? body.city ?? store.city;
    const result = await calculateDeliveryQuotes({
      storeId: store.id,
      toCity,
      weightGrams: body.weightGrams,
      lengthMm: body.lengthMm,
      widthMm: body.widthMm,
      heightMm: body.heightMm,
      subtotalKopecks: body.subtotalKopecks,
      providerCode: body.providerCode,
      mode: body.mode,
    });

    return {
      fromCity: result.fromCity,
      toCity: result.toCity,
      weightGrams: result.weightGrams,
      tariffs: result.tariffs,
      quotes: result.tariffs,
    };
  }

  app.post("/api/storefront/:slug/delivery/quote", handleDeliveryQuote);
  app.post("/api/storefront/:slug/delivery/quotes", handleDeliveryQuote);

  // ==========================================================================
  // GET /api/storefront/:slug/delivery/pvz & /delivery/pickup-points
  // ==========================================================================
  async function handleDeliveryPvz(request: FastifyRequest) {
    const { slug } = parseBody(slugParamsSchema, request.params);
    const query = parseBody(storefrontPvzQuerySchema, request.query ?? {});
    const store = await resolvePublicStore(slug, request);

    const city = query.city?.trim() || store.city || "Москва";
    const points = await listPickupPoints({
      storeId: store.id,
      city,
      providerCode: query.providerCode,
      search: query.search,
      mode: query.mode,
    });

    return {
      city,
      points,
      pickupPoints: points,
      total: points.length,
    };
  }

  app.get("/api/storefront/:slug/delivery/pvz", handleDeliveryPvz);
  app.get("/api/storefront/:slug/delivery/pickup-points", handleDeliveryPvz);

  // ==========================================================================
  // POST /api/storefront/:slug/checkout
  // ==========================================================================
  app.post("/api/storefront/:slug/checkout", async (request, reply) => {
    const { slug } = parseBody(slugParamsSchema, request.params);
    const body = parseBody(storefrontCheckoutBodySchema, request.body);
    const store = await resolvePublicStore(slug, request);
    const db = await getDb();

    // 1. Validate explicit 152-ФЗ personal data consent (keep supported aliases, reject missing or contradictory values)
    const consentValues = [
      body.consent152Fz,
      body.personalDataConsent,
      body.consentPersonalData,
      body.agreePersonalData,
    ].filter((val): val is boolean => val !== undefined);

    if (consentValues.length === 0 || consentValues.some((val) => val !== true)) {
      throw badRequest(
        "Для оформления заказа необходимо согласие на обработку персональных данных (152-ФЗ).",
      );
    }

    // Resolve cart token and line items (prevent duplicate checkout from an already converted/empty cart)
    const cartToken = extractCartToken(request, store.slug, body.sessionToken);
    let sourceItems: Array<{
      productId: string;
      variantId: string;
      quantity: number;
    }> = [];

    if (cartToken) {
      const [existingCart] = await db
        .select()
        .from(carts)
        .where(
          and(eq(carts.storeId, store.id), eq(carts.sessionToken, cartToken)),
        )
        .limit(1);

      if (existingCart) {
        if (existingCart.items.length === 0) {
          throw badRequest(
            "Корзина пуста. Добавьте хотя бы один товар перед оформлением.",
          );
        }
        sourceItems =
          body.items && body.items.length > 0
            ? body.items
            : existingCart.items.map((i) => ({
                productId: i.productId,
                variantId: i.variantId,
                quantity: i.quantity,
              }));
      } else if (body.items && body.items.length > 0) {
        sourceItems = body.items;
      }
    } else if (body.items && body.items.length > 0) {
      sourceItems = body.items;
    }

    if (sourceItems.length === 0) {
      throw badRequest(
        "Корзина пуста. Добавьте хотя бы один товар перед оформлением.",
      );
    }

    // Verify payment provider is enabled in store, even when the list is empty
    const storePaymentConfigs = await db
      .select()
      .from(paymentProviderConfigs)
      .where(eq(paymentProviderConfigs.storeId, store.id));

    {
      const chosenPaymentCfg = storePaymentConfigs.find(
        (c) => c.providerCode === body.paymentProvider,
      );
      if (!chosenPaymentCfg || !chosenPaymentCfg.isEnabled) {
        throw badRequest(
          "Выбранный способ оплаты недоступен в этом магазине. Выберите другой способ.",
        );
      }
    }

    // Deduplicate requested variants
    const qtyByVariantId = new Map<string, number>();
    for (const item of sourceItems) {
      const prev = qtyByVariantId.get(item.variantId) ?? 0;
      qtyByVariantId.set(item.variantId, prev + item.quantity);
    }

    const variantIds = Array.from(qtyByVariantId.keys());
    const variantRows = await db
      .select()
      .from(productVariants)
      .where(
        and(
          eq(productVariants.storeId, store.id),
          inArray(productVariants.id, variantIds),
        ),
      );

    if (variantRows.length !== variantIds.length) {
      throw badRequest(
        "Один или несколько выбранных товаров больше недоступны.",
      );
    }

    const productIds = Array.from(new Set(variantRows.map((v) => v.productId)));
    const productRows = await db
      .select()
      .from(products)
      .where(
        and(
          eq(products.storeId, store.id),
          eq(products.status, "active"),
          inArray(products.id, productIds),
        ),
      );

    const productById = new Map(productRows.map((p) => [p.id, p]));
    const variantById = new Map(variantRows.map((v) => [v.id, v]));

    interface PreparedOrderLine {
      product: ProductRow;
      variant: ProductVariantRow;
      quantity: number;
      unitPriceKopecks: number;
      totalPriceKopecks: number;
      imageUrl: string | null;
    }

    const preparedLines: PreparedOrderLine[] = [];
    let subtotalKopecks = 0;
    let totalWeightGrams = 0;

    for (const [variantId, quantity] of qtyByVariantId.entries()) {
      const variant = variantById.get(variantId);
      if (!variant) {
        throw badRequest("Выбранный вариант товара не найден.");
      }
      const product = productById.get(variant.productId);
      if (!product) {
        throw badRequest("Один из товаров снят с продажи.");
      }
      if (variant.trackInventory && variant.inventoryQty < quantity) {
        throw badRequest(
          `Недостаточно товара «${product.title} (${variant.title})» на складе (доступно: ${variant.inventoryQty} шт.).`,
        );
      }

      const unitPriceKopecks = variant.priceKopecks;
      const totalPriceKopecks = unitPriceKopecks * quantity;
      subtotalKopecks += totalPriceKopecks;
      totalWeightGrams += variant.weightGrams * quantity;

      const sortedImages = [...product.images].sort(
        (a, b) => a.position - b.position,
      );
      preparedLines.push({
        product,
        variant,
        quantity,
        unitPriceKopecks,
        totalPriceKopecks,
        imageUrl: variant.imageUrl ?? sortedImages[0]?.url ?? null,
      });
    }

    const minOrderKopecks = store.settings?.minOrderKopecks ?? 0;
    if (minOrderKopecks > 0 && subtotalKopecks < minOrderKopecks) {
      throw badRequest(
        `Минимальная сумма заказа в магазине «${store.name}» — ${formatRub(minOrderKopecks)}.`,
      );
    }

    // 2. Re-calculate REAL delivery cost server-side (never trust client price!)
    const deliveryQuote = await calculateDeliveryQuotes({
      storeId: store.id,
      toCity: body.deliveryCity,
      weightGrams: Math.max(50, totalWeightGrams),
      subtotalKopecks,
      providerCode: body.deliveryProvider,
      mode: body.deliveryMode,
    });

    const matchedTariff =
      deliveryQuote.tariffs.find(
        (t) => t.tariffCode === body.deliveryTariffCode,
      ) ??
      deliveryQuote.tariffs.find(
        (t) =>
          t.providerCode === body.deliveryProvider &&
          t.mode === body.deliveryMode,
      ) ??
      deliveryQuote.tariffs[0];

    if (!matchedTariff) {
      throw badRequest(
        "Выбранный способ доставки недоступен для указанного города.",
      );
    }

    const deliveryEtaText = formatDeliveryEtaText(matchedTariff);
    const hasPromoCode = Boolean(body.promoCode && body.promoCode.trim().length > 0);
    if (hasPromoCode && store.settings?.enablePromoCodes === false) {
      throw badRequest("Промокоды отключены в настройках магазина.");
    }

    const isOfflinePayment =
      body.paymentProvider === "cod" ||
      body.paymentProvider === "invoice_b2b";

    // 3. Short atomic local transaction: cart conversion, stock, promo, customer, order, and line items
    const { createdOrder, insertedItems, decrementedVariants } =
      await db.transaction(async (tx) => {
        const now = new Date();

        let convertedCartId: string | null = null;
        if (cartToken) {
          const [cartInTx] = await tx
            .select({ id: carts.id })
            .from(carts)
            .where(
              and(
                eq(carts.storeId, store.id),
                eq(carts.sessionToken, cartToken),
              ),
            )
            .limit(1);

          if (cartInTx) {
            const [claimedCart] = await tx
              .update(carts)
              .set({
                items: [],
                promoCode: null,
                updatedAt: now,
              })
              .where(
                and(
                  eq(carts.id, cartInTx.id),
                  eq(carts.storeId, store.id),
                  sql`jsonb_array_length(${carts.items}) > 0`,
                ),
              )
              .returning({ id: carts.id });

            if (!claimedCart) {
              throw badRequest(
                "Корзина пуста. Добавьте хотя бы один товар перед оформлением.",
              );
            }
            convertedCartId = claimedCart.id;
          } else {
            const [insertedCart] = await tx
              .insert(carts)
              .values({
                storeId: store.id,
                sessionToken: cartToken,
                items: [],
                promoCode: null,
                currency: store.currency,
                expiresAt: new Date(now.getTime() + CART_TTL_MS),
                updatedAt: now,
              })
              .onConflictDoNothing()
              .returning({ id: carts.id });

            if (!insertedCart) {
              throw badRequest(
                "Корзина пуста. Добавьте хотя бы один товар перед оформлением.",
              );
            }
            convertedCartId = insertedCart.id;
          }
        }

        const txDecrementedVariants: Array<{
          variantId: string;
          quantity: number;
          remainingQty: number;
          title: string;
          sku: string;
        }> = [];

        for (const line of preparedLines) {
          if (!line.variant.trackInventory) {
            continue;
          }
          const [decremented] = await tx
            .update(productVariants)
            .set({
              inventoryQty: sql`${productVariants.inventoryQty} - ${line.quantity}`,
              updatedAt: now,
            })
            .where(
              and(
                eq(productVariants.id, line.variant.id),
                eq(productVariants.storeId, store.id),
                eq(productVariants.trackInventory, true),
                sql`${productVariants.inventoryQty} >= ${line.quantity}`,
              ),
            )
            .returning({
              id: productVariants.id,
              inventoryQty: productVariants.inventoryQty,
            });

          if (!decremented) {
            throw badRequest(
              `Товар «${line.product.title} (${line.variant.title})» только что закончился на складе.`,
            );
          }

          txDecrementedVariants.push({
            variantId: line.variant.id,
            quantity: line.quantity,
            remainingQty: decremented.inventoryQty,
            title: `${line.product.title} (${line.variant.title})`,
            sku: line.variant.sku,
          });
        }

        let appliedPromo: PromoCodeRow | null = null;
        let discountKopecks = 0;
        let deliveryKopecks = matchedTariff.priceKopecks;

        if (hasPromoCode && body.promoCode) {
          const promoEval = await evaluatePromoCode(
            tx,
            store.id,
            body.promoCode,
            subtotalKopecks,
            deliveryKopecks,
          );
          if (!promoEval.valid || !promoEval.promo) {
            throw badRequest(promoEval.message);
          }

          const promoWhere =
            promoEval.promo.maxUses !== null
              ? and(
                  eq(promoCodes.id, promoEval.promo.id),
                  eq(promoCodes.storeId, store.id),
                  eq(promoCodes.isActive, true),
                  sql`${promoCodes.usedCount} < ${promoEval.promo.maxUses}`,
                )
              : and(
                  eq(promoCodes.id, promoEval.promo.id),
                  eq(promoCodes.storeId, store.id),
                  eq(promoCodes.isActive, true),
                );

          const [updatedPromo] = await tx
            .update(promoCodes)
            .set({
              usedCount: sql`${promoCodes.usedCount} + 1`,
              updatedAt: now,
            })
            .where(promoWhere)
            .returning({ id: promoCodes.id });

          if (!updatedPromo) {
            throw badRequest(
              `Лимит использований промокода «${promoEval.promo.code}» исчерпан.`,
            );
          }

          appliedPromo = promoEval.promo;
          discountKopecks = promoEval.discountKopecks;
          if (promoEval.freeShipping) {
            deliveryKopecks = 0;
          }
        }

        const totalKopecks = Math.max(
          0,
          subtotalKopecks - discountKopecks + deliveryKopecks,
        );

        const [upsertedCustomer] = await tx
          .insert(customers)
          .values({
            storeId: store.id,
            email: body.customerEmail,
            phone: body.customerPhone,
            fullName: body.customerName,
            city: body.deliveryCity,
            defaultAddress: {
              city: body.deliveryCity,
              street: body.deliveryAddress,
            },
            acceptsMarketing: Boolean(body.acceptsMarketing),
            ordersCount: 1,
            totalSpentKopecks: totalKopecks,
            lastOrderAt: now,
          })
          .onConflictDoUpdate({
            target: [customers.storeId, customers.email],
            set: {
              fullName: body.customerName,
              phone: body.customerPhone,
              city: body.deliveryCity,
              defaultAddress: {
                city: body.deliveryCity,
                street: body.deliveryAddress,
              },
              acceptsMarketing:
                body.acceptsMarketing === true
                  ? true
                  : sql`${customers.acceptsMarketing}`,
              ordersCount: sql`${customers.ordersCount} + 1`,
              totalSpentKopecks: sql`${customers.totalSpentKopecks} + ${totalKopecks}`,
              lastOrderAt: now,
              updatedAt: now,
            },
          })
          .returning({ id: customers.id });

        if (!upsertedCustomer) {
          throw badRequest("Не удалось сохранить профиль покупателя.");
        }
        const customerId = upsertedCustomer.id;

        if (convertedCartId) {
          await tx
            .update(carts)
            .set({ customerId, updatedAt: now })
            .where(eq(carts.id, convertedCartId));
        }

        const [seqRow] = await tx
          .update(stores)
          .set({
            nextOrderSeq: sql`${stores.nextOrderSeq} + 1`,
            updatedAt: now,
          })
          .where(eq(stores.id, store.id))
          .returning({
            nextOrderSeq: stores.nextOrderSeq,
            orderPrefix: stores.orderPrefix,
          });

        if (!seqRow) {
          throw badRequest("Не удалось сгенерировать номер заказа.");
        }

        const allocatedSeq = seqRow.nextOrderSeq - 1;
        const orderNumber = formatOrderNumber(seqRow.orderPrefix, allocatedSeq);

        const [txOrder] = await tx
          .insert(orders)
          .values({
            storeId: store.id,
            customerId,
            orderNumber,
            status: isOfflinePayment ? "confirmed" : "new",
            paymentStatus: "pending",
            paymentProvider: body.paymentProvider,
            customerEmail: body.customerEmail,
            customerPhone: body.customerPhone,
            customerName: body.customerName,
            deliveryProvider: body.deliveryProvider,
            deliveryMode: body.deliveryMode,
            deliveryCity: deliveryQuote.toCity,
            deliveryAddress: body.deliveryAddress,
            deliveryPvzCode: body.deliveryPvzCode ?? null,
            deliveryPvzName: body.deliveryPvzName ?? null,
            deliveryTariffCode: matchedTariff.tariffCode,
            deliveryEtaText,
            promoCode: appliedPromo?.code ?? null,
            subtotalKopecks,
            discountKopecks,
            deliveryKopecks,
            totalKopecks,
            platformFeeKopecks: 0,
            currency: store.currency,
            customerNote: body.customerNote ?? null,
          })
          .returning();

        if (!txOrder) {
          throw badRequest("Не удалось создать заказ.");
        }

        const txItems: OrderItemRow[] = await tx
          .insert(orderItems)
          .values(
            preparedLines.map((line) => ({
              storeId: store.id,
              orderId: txOrder.id,
              productId: line.product.id,
              variantId: line.variant.id,
              title: line.product.title,
              variantTitle: line.variant.title,
              sku: line.variant.sku,
              imageUrl: line.imageUrl,
              quantity: line.quantity,
              unitPriceKopecks: line.unitPriceKopecks,
              totalPriceKopecks: line.totalPriceKopecks,
              vatCode: line.product.vatCode,
              weightGrams: line.variant.weightGrams,
            })),
          )
          .returning();

        if (txItems.length !== preparedLines.length) {
          throw badRequest("Не удалось сохранить позиции заказа.");
        }

        return {
          createdOrder: txOrder,
          insertedItems: txItems,
          decrementedVariants: txDecrementedVariants,
        };
      });

    // 4. External payment initialization & webhooks ONLY after transaction commit (never roll back stock of existing order)
    const urls = resolveStorePublicUrls(store, getEnv().webUrl);
    const returnUrl = `${urls.storeUrl}/track/${encodeURIComponent(createdOrder.orderNumber)}`;

    let paymentInitFailed = false;
    let paymentPayload: {
      provider: typeof body.paymentProvider;
      externalPaymentId: string | null;
      paymentUrl: string | null;
      sbpQrPayload: string | null;
      isSandbox: boolean;
      status: string;
      instructions: string | null;
    } | null = null;

    try {
      const initiated = await initiateOrderPayment({
        store,
        order: createdOrder,
        items: insertedItems,
        returnUrl,
      });

      const normalizedStatus = initiated.status.trim().toLowerCase();
      const isFailedStatus =
        normalizedStatus === "canceled" ||
        normalizedStatus === "cancelled" ||
        normalizedStatus === "failed" ||
        normalizedStatus === "rejected" ||
        normalizedStatus === "error";
      const missingOnlineTarget =
        !isOfflinePayment &&
        !initiated.paymentUrl &&
        !initiated.sbpQrPayload;

      if (isFailedStatus || missingOnlineTarget) {
        paymentInitFailed = true;
      } else {
        paymentPayload = {
          provider: initiated.provider,
          externalPaymentId: initiated.externalPaymentId,
          paymentUrl: initiated.paymentUrl,
          sbpQrPayload: initiated.sbpQrPayload,
          isSandbox: initiated.isSandbox,
          status:
            normalizedStatus === "paid" || normalizedStatus === "succeeded"
              ? "pending"
              : initiated.status,
          instructions: initiated.instructions ?? null,
        };
      }
    } catch (paymentErr) {
      request.log.error(
        {
          err: paymentErr,
          orderId: createdOrder.id,
          orderNumber: createdOrder.orderNumber,
        },
        "Payment initialization failed after order commit",
      );
      paymentInitFailed = true;
    }

    let finalOrder = createdOrder;
    try {
      if (paymentInitFailed) {
        await db
          .update(orders)
          .set({
            paymentStatus: "pending",
            paymentUrl: null,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(orders.id, createdOrder.id),
              eq(orders.storeId, store.id),
            ),
          );
      }

      const [refreshedOrder] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, createdOrder.id))
        .limit(1);

      if (refreshedOrder) {
        finalOrder = refreshedOrder;
      }
    } catch (refreshErr) {
      request.log.error(
        { err: refreshErr, orderId: createdOrder.id },
        "Failed to refresh committed order after payment step",
      );
    }

    // 5. Dispatch webhooks (`order.created` + `inventory.low`) without failing the committed order
    try {
      await dispatchStoreWebhooks(store.id, "order.created", {
        orderId: finalOrder.id,
        orderNumber: finalOrder.orderNumber,
        status: finalOrder.status,
        paymentStatus: finalOrder.paymentStatus,
        paymentProvider: finalOrder.paymentProvider,
        deliveryProvider: finalOrder.deliveryProvider,
        deliveryCity: finalOrder.deliveryCity,
        subtotalKopecks: finalOrder.subtotalKopecks,
        discountKopecks: finalOrder.discountKopecks,
        deliveryKopecks: finalOrder.deliveryKopecks,
        totalKopecks: finalOrder.totalKopecks,
        itemsCount: insertedItems.reduce((s, i) => s + i.quantity, 0),
        createdAt: finalOrder.createdAt.toISOString(),
      });

      for (const dec of decrementedVariants) {
        if (dec.remainingQty <= LOW_STOCK_WEBHOOK_THRESHOLD) {
          await dispatchStoreWebhooks(store.id, "inventory.low", {
            variantId: dec.variantId,
            sku: dec.sku,
            title: dec.title,
            remainingQty: dec.remainingQty,
            orderNumber: finalOrder.orderNumber,
          });
        }
      }
    } catch (webhookErr) {
      request.log.error(
        {
          err: webhookErr,
          orderId: finalOrder.id,
          orderNumber: finalOrder.orderNumber,
        },
        "Webhook dispatch failed after order commit",
      );
    }

    reply.code(201);

    if (paymentInitFailed || !paymentPayload) {
      const neutralMessage = `Заказ ${finalOrder.orderNumber} оформлен, но переход к онлайн-оплате сейчас временно недоступен. Пожалуйста, не оформляйте заказ повторно — сохраните номер заказа ${finalOrder.orderNumber} для отслеживания и оплаты позже.`;

      return {
        order: finalOrder,
        orderNumber: finalOrder.orderNumber,
        message: neutralMessage,
        items: insertedItems,
        payment: {
          provider: body.paymentProvider,
          externalPaymentId: null,
          paymentUrl: null,
          qrPayload: null,
          sbpQrPayload: null,
          isSandbox: false,
          status: "failed",
          instructions: neutralMessage,
        },
        paymentAvailable: false,
        externalPaymentId: null,
        paymentUrl: null,
        qrPayload: null,
        isSandbox: false,
      };
    }

    return {
      order: finalOrder,
      orderNumber: finalOrder.orderNumber,
      items: insertedItems,
      payment: {
        provider: paymentPayload.provider,
        externalPaymentId: paymentPayload.externalPaymentId,
        paymentUrl: paymentPayload.paymentUrl,
        qrPayload: paymentPayload.sbpQrPayload,
        sbpQrPayload: paymentPayload.sbpQrPayload,
        isSandbox: paymentPayload.isSandbox,
        status: paymentPayload.status,
        instructions: paymentPayload.instructions,
      },
      paymentAvailable: true,
      externalPaymentId: paymentPayload.externalPaymentId,
      paymentUrl: paymentPayload.paymentUrl,
      qrPayload: paymentPayload.sbpQrPayload,
      isSandbox: paymentPayload.isSandbox,
    };
  });

  // ==========================================================================
  // GET /api/storefront/:slug/track/:orderNumber & /orders/:orderNumber
  // ==========================================================================
  const trackOrderRateLimit = {
    config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
  };

  async function handleTrackOrder(request: FastifyRequest) {
      const { slug, orderNumber } = parseBody(
        trackOrderParamsSchema,
        request.params,
      );
      const query = parseBody(trackOrderQuerySchema, {
        ...(request.query as object),
        ...(request.headers["x-order-phone"]
          ? { phone: request.headers["x-order-phone"] }
          : {}),
      });
      const store = await resolvePublicStore(slug, request);
      const db = await getDb();

      const [order] = await db
        .select()
        .from(orders)
        .where(
          and(
            eq(orders.storeId, store.id),
            sql`lower(${orders.orderNumber}) = lower(${orderNumber.trim()})`,
          ),
        )
        .limit(1);

      if (!order) {
        throw notFound(`Заказ № ${orderNumber} не найден.`);
      }

      const phoneMatched =
        Boolean(query.phone) &&
        phonesMatch(query.phone ?? "", order.customerPhone);
      const emailMatched =
        Boolean(query.email) &&
        (query.email ?? "").trim().toLowerCase() ===
          order.customerEmail.toLowerCase();
      const isVerifiedContact = phoneMatched || emailMatched;

      const [items, orderShipments, orderReceipts] = await Promise.all([
        db
          .select()
          .from(orderItems)
          .where(
            and(
              eq(orderItems.storeId, store.id),
              eq(orderItems.orderId, order.id),
            ),
          )
          .orderBy(asc(orderItems.createdAt)),
        db
          .select()
          .from(shipments)
          .where(
            and(
              eq(shipments.storeId, store.id),
              eq(shipments.orderId, order.id),
            ),
          )
          .orderBy(desc(shipments.createdAt)),
        db
          .select()
          .from(fiscalReceipts)
          .where(
            and(
              eq(fiscalReceipts.storeId, store.id),
              eq(fiscalReceipts.orderId, order.id),
            ),
          )
          .orderBy(desc(fiscalReceipts.createdAt)),
      ]);

      const visibleAddress = isVerifiedContact
        ? order.deliveryAddress
        : `${order.deliveryCity} (укажите номер телефона для просмотра полного адреса)`;

      return {
        store: {
          name: store.name,
          slug: store.slug,
          contactEmail: store.contactEmail,
          contactPhone: store.contactPhone,
          supportTelegram: store.supportTelegram,
        },
        isVerifiedContact,
        order: {
          id: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
          statusLabel: ORDER_STATUS_LABELS_RU[order.status] ?? order.status,
          paymentStatus: order.paymentStatus,
          paymentStatusLabel:
            PAYMENT_STATUS_LABELS_RU[order.paymentStatus] ??
            order.paymentStatus,
          paymentProvider: order.paymentProvider,
          paymentProviderName:
            PAYMENT_PROVIDERS_CATALOG[order.paymentProvider]?.shortName ??
            order.paymentProvider,
          paymentUrl:
            isVerifiedContact && order.paymentStatus === "pending"
              ? order.paymentUrl
              : null,
          deliveryProvider: order.deliveryProvider,
          deliveryProviderName:
            DELIVERY_PROVIDERS_CATALOG[order.deliveryProvider]?.shortName ??
            order.deliveryProvider,
          deliveryMode: order.deliveryMode,
          deliveryModeLabel:
            DELIVERY_MODE_LABELS_RU[order.deliveryMode] ?? order.deliveryMode,
          deliveryCity: order.deliveryCity,
          deliveryAddress: visibleAddress,
          deliveryPvzCode: isVerifiedContact ? order.deliveryPvzCode : null,
          deliveryPvzName: isVerifiedContact ? order.deliveryPvzName : null,
          deliveryEtaText: order.deliveryEtaText,
          subtotalKopecks: order.subtotalKopecks,
          discountKopecks: order.discountKopecks,
          deliveryKopecks: order.deliveryKopecks,
          totalKopecks: order.totalKopecks,
          currency: order.currency,
          customerName: isVerifiedContact
            ? order.customerName
            : maskCustomerName(order.customerName),
          customerPhone: isVerifiedContact
            ? order.customerPhone
            : maskPhone(order.customerPhone),
          customerEmail: isVerifiedContact
            ? order.customerEmail
            : maskEmail(order.customerEmail),
          paidAt: order.paidAt,
          cancelledAt: order.cancelledAt,
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
        },
        items: (isVerifiedContact ? items : []).map((item) => ({
          id: item.id,
          productId: item.productId,
          variantId: item.variantId,
          title: item.title,
          variantTitle: item.variantTitle,
          sku: item.sku,
          imageUrl: item.imageUrl,
          quantity: item.quantity,
          unitPriceKopecks: item.unitPriceKopecks,
          totalPriceKopecks: item.totalPriceKopecks,
        })),
        shipments: (isVerifiedContact ? orderShipments : []).map((s) => ({
          id: s.id,
          providerCode: s.providerCode,
          providerName:
            DELIVERY_PROVIDERS_CATALOG[s.providerCode]?.shortName ??
            s.providerCode,
          mode: s.mode,
          modeLabel: DELIVERY_MODE_LABELS_RU[s.mode] ?? s.mode,
          status: s.status,
          statusLabel: SHIPMENT_STATUS_LABELS_RU[s.status] ?? s.status,
          trackingNumber: s.trackingNumber,
          tariffName: s.tariffName,
          pvzCode: s.pvzCode,
          pvzAddress: s.pvzAddress,
          recipientCity: s.recipientCity,
          recipientAddress: isVerifiedContact
            ? s.recipientAddress
            : s.recipientCity,
          estimatedDeliveryAt: s.estimatedDeliveryAt,
          deliveredAt: s.deliveredAt,
          trackingHistory: s.trackingHistory,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
        })),
        fiscalReceipts: (isVerifiedContact ? orderReceipts : []).map((r) => ({
          id: r.id,
          receiptType: r.receiptType,
          status: r.status,
          amountKopecks: r.amountKopecks,
          fiscalDocumentNumber: r.fiscalDocumentNumber,
          fiscalStorageNumber: r.fiscalStorageNumber,
          fiscalSign: r.fiscalSign,
          ofdName: r.ofdName,
          ofdReceiptUrl: r.ofdReceiptUrl,
          receiptUrl: `/api/public/receipts/${r.id}`,
          issuedAt: r.issuedAt,
        })),
      };
    }

  app.get(
    "/api/storefront/:slug/track/:orderNumber",
    trackOrderRateLimit,
    handleTrackOrder,
  );
  app.get(
    "/api/storefront/:slug/orders/:orderNumber",
    trackOrderRateLimit,
    handleTrackOrder,
  );

  // ==========================================================================
  // GET /api/storefront/:slug/feed.yml — Yandex Market / Yandex Товары YML 2.0
  // ==========================================================================
  app.get("/api/storefront/:slug/feed.yml", async (request, reply) => {
    const { slug } = parseBody(slugParamsSchema, request.params);
    const store = await resolvePublicStore(slug, request);
    const db = await getDb();

    const [colRows, prodRows, varRows, linkRows, deliveryRows] =
      await Promise.all([
        db
          .select()
          .from(collections)
          .where(
            and(
              eq(collections.storeId, store.id),
              eq(collections.isPublished, true),
            ),
          )
          .orderBy(asc(collections.sortOrder), asc(collections.title)),
        db
          .select()
          .from(products)
          .where(
            and(eq(products.storeId, store.id), eq(products.status, "active")),
          )
          .orderBy(desc(products.createdAt)),
        db
          .select()
          .from(productVariants)
          .where(eq(productVariants.storeId, store.id))
          .orderBy(asc(productVariants.position)),
        db
          .select()
          .from(productCollections)
          .where(eq(productCollections.storeId, store.id)),
        db
          .select()
          .from(deliveryProviderConfigs)
          .where(
            and(
              eq(deliveryProviderConfigs.storeId, store.id),
              eq(deliveryProviderConfigs.isEnabled, true),
            ),
          ),
      ]);

    const urls = resolveStorePublicUrls(store, getEnv().webUrl);
    const hasPickup =
      deliveryRows.length === 0 ||
      deliveryRows.some((d) => {
        const meta = DELIVERY_PROVIDERS_CATALOG[d.providerCode];
        return (
          meta.supportedModes.includes("pvz") ||
          meta.supportedModes.includes("postamat") ||
          meta.supportedModes.includes("pickup")
        );
      });
    const hasDelivery =
      deliveryRows.length === 0 ||
      deliveryRows.some((d) => d.providerCode !== "custom_pickup");

    const xml = generateYmlFeed({
      store,
      urls,
      collections: colRows,
      products: prodRows,
      variants: varRows,
      productCollections: linkRows,
      hasDelivery,
      hasPickup,
    });

    reply
      .header("Content-Type", "application/xml; charset=utf-8")
      .header("Cache-Control", "public, max-age=300")
      .send(xml);
  });

  // ==========================================================================
  // GET /api/storefront/:slug/sitemap.xml
  // ==========================================================================
  app.get("/api/storefront/:slug/sitemap.xml", async (request, reply) => {
    const { slug } = parseBody(slugParamsSchema, request.params);
    const store = await resolvePublicStore(slug, request);
    const db = await getDb();

    const [colRows, prodRows, pageRows] = await Promise.all([
      db
        .select()
        .from(collections)
        .where(
          and(
            eq(collections.storeId, store.id),
            eq(collections.isPublished, true),
          ),
        )
        .orderBy(asc(collections.sortOrder)),
      db
        .select()
        .from(products)
        .where(
          and(eq(products.storeId, store.id), eq(products.status, "active")),
        )
        .orderBy(desc(products.updatedAt)),
      db
        .select()
        .from(storePages)
        .where(
          and(
            eq(storePages.storeId, store.id),
            eq(storePages.isPublished, true),
          ),
        )
        .orderBy(asc(storePages.slug)),
    ]);

    const urls = resolveStorePublicUrls(store, getEnv().webUrl);
    const xml = generateSitemapXml({
      urls,
      collections: colRows,
      products: prodRows,
      pages: pageRows,
      storeUpdatedAt: store.updatedAt,
    });

    reply
      .header("Content-Type", "application/xml; charset=utf-8")
      .header("Cache-Control", "public, max-age=300")
      .send(xml);
  });

  // ==========================================================================
  // GET /api/storefront/:slug/robots.txt
  // ==========================================================================
  app.get("/api/storefront/:slug/robots.txt", async (request, reply) => {
    const { slug } = parseBody(slugParamsSchema, request.params);
    const store = await resolvePublicStore(slug, request);
    const { webUrl, apiUrl } = getEnv();
    const urls = resolveStorePublicUrls(store, webUrl);
    const sitemapUrl =
      store.customDomain && store.customDomainVerified
        ? `${urls.storeUrl}/sitemap.xml`
        : `${apiUrl}/api/storefront/${encodeURIComponent(store.slug)}/sitemap.xml`;

    const txt = generateRobotsTxt(urls, sitemapUrl);

    reply
      .header("Content-Type", "text/plain; charset=utf-8")
      .header("Cache-Control", "public, max-age=300")
      .send(txt);
  });
}
