import { z } from "zod";
import { billingCycleSchema, planCodeSchema } from "./plans.js";
import { themeCodeSchema, themeConfigSchema } from "./themes.js";
import {
  deliveryModeSchema,
  deliveryProviderCodeSchema,
  shipmentStatusSchema,
} from "./delivery.js";
import {
  fiscalProviderCodeSchema,
  orderStatusSchema,
  paymentProviderCodeSchema,
  paymentStatusSchema,
  taxSystemSchema,
  vatCodeSchema,
} from "./payments.js";
import { validateInn } from "./format.js";

// ============================================================================
// Common primitives
// ============================================================================

export const uuidSchema = z.string().uuid("Некорректный идентификатор UUID");

export const slugSchema = z
  .string()
  .trim()
  .min(2, "Адрес должен содержать минимум 2 символа")
  .max(80, "Адрес не должен превышать 80 символов")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Используйте только строчные латинские буквы, цифры и дефис",
  );

export const phoneRuSchema = z
  .string()
  .trim()
  .min(10, "Введите корректный номер телефона")
  .max(32, "Номер телефона слишком длинный");

export const kopecksSchema = z
  .number()
  .int("Сумма должна быть целым числом в копейках")
  .min(0, "Сумма не может быть отрицательной");

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  search: z.string().trim().max(200).optional(),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

// ============================================================================
// Auth & Staff
// ============================================================================

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email("Введите корректный e-mail"),
  password: z
    .string()
    .min(8, "Пароль должен содержать минимум 8 символов")
    .max(128, "Пароль слишком длинный"),
  fullName: z
    .string()
    .trim()
    .min(2, "Укажите имя и фамилию")
    .max(120, "Имя слишком длинное"),
  phone: phoneRuSchema.optional(),
  storeName: z
    .string()
    .trim()
    .min(2, "Название магазина — от 2 символов")
    .max(120, "Название магазина — до 120 символов")
    .optional(),
  storeSlug: slugSchema.optional(),
  themeCode: themeCodeSchema.optional(),
  planCode: planCodeSchema.optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Введите корректный e-mail"),
  password: z.string().min(1, "Введите пароль"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const STORE_MEMBER_ROLES = [
  "owner",
  "admin",
  "manager",
  "fulfillment",
  "analyst",
] as const;
export type StoreMemberRole = (typeof STORE_MEMBER_ROLES)[number];
export const storeMemberRoleSchema = z.enum(STORE_MEMBER_ROLES);

export const inviteStaffSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Введите корректный e-mail сотрудника"),
  role: z
    .enum(["admin", "manager", "fulfillment", "analyst"])
    .default("manager"),
});
export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;

// ============================================================================
// Store & Legal Details
// ============================================================================

export const storeLegalDetailsSchema = z.object({
  legalName: z.string().trim().max(255).optional(),
  inn: z
    .string()
    .trim()
    .refine((val) => val === "" || validateInn(val), {
      message:
        "Некорректный ИНН (проверьте 10 или 12 цифр и контрольную сумму ФНС)",
    })
    .optional(),
  ogrn: z
    .string()
    .trim()
    .refine((val) => val === "" || /^\d{13}$|^\d{15}$/.test(val), {
      message: "ОГРН должен содержать 13 цифр (ООО) или 15 цифр (ОГРНИП)",
    })
    .optional(),
  kpp: z
    .string()
    .trim()
    .refine((val) => val === "" || /^\d{9}$/.test(val), {
      message: "КПП должен содержать 9 цифр",
    })
    .optional(),
  legalAddress: z.string().trim().max(500).optional(),
  bankName: z.string().trim().max(255).optional(),
  bik: z
    .string()
    .trim()
    .refine((val) => val === "" || /^\d{9}$/.test(val), {
      message: "БИК банка должен содержать 9 цифр",
    })
    .optional(),
  checkingAccount: z
    .string()
    .trim()
    .refine((val) => val === "" || /^\d{20}$/.test(val), {
      message: "Расчётный счёт должен содержать 20 цифр",
    })
    .optional(),
  taxSystem: taxSystemSchema.optional(),
  defaultVatCode: vatCodeSchema.optional(),
});
export type StoreLegalDetailsInput = z.infer<typeof storeLegalDetailsSchema>;

export const createStoreSchema = z.object({
  privateStore: z.boolean().optional(),
  catalogSource: z.enum(["manual", "file", "ozon", "wildberries"]).optional(),
  name: z
    .string()
    .trim()
    .min(2, "Название магазина — минимум 2 символа")
    .max(120, "Название магазина — максимум 120 символов"),
  slug: slugSchema.optional(),
  description: z.string().trim().max(1000).optional(),
  city: z.string().trim().min(2).max(120).default("Москва"),
  contactEmail: z.string().trim().email("Некорректный e-mail").optional(),
  contactPhone: phoneRuSchema.optional(),
  themeCode: themeCodeSchema.default("sever"),
  planCode: planCodeSchema.default("starter"),
});
export type CreateStoreInput = z.infer<typeof createStoreSchema>;

export const storeSettingsSchema = z.object({
  privateStore: z.boolean().optional(),
  freeShippingThresholdKopecks: kopecksSchema.nullable().optional(),
  minOrderKopecks: kopecksSchema.optional(),
  enableReviews: z.boolean().optional(),
  enablePromoCodes: z.boolean().optional(),
  metrikaCounterId: z.string().trim().max(32).optional(),
  telegramNotificationsChatId: z.string().trim().max(64).optional(),
});
export type StoreSettingsInput = z.infer<typeof storeSettingsSchema>;

export const updateStoreSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    customDomain: z
      .string()
      .trim()
      .toLowerCase()
      .regex(
        /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/,
        "Укажите корректное доменное имя, например shop.brand.ru",
      )
      .nullable()
      .optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    logoUrl: z.string().trim().max(500).nullable().optional(),
    faviconUrl: z.string().trim().max(500).nullable().optional(),
    contactEmail: z.string().trim().email().nullable().optional(),
    contactPhone: phoneRuSchema.nullable().optional(),
    supportTelegram: z.string().trim().max(120).nullable().optional(),
    city: z.string().trim().min(2).max(120).optional(),
    orderPrefix: z
      .string()
      .trim()
      .min(2)
      .max(8)
      .regex(/^[A-Z0-9]+$/i, "Префикс заказа — только латинские буквы и цифры")
      .optional(),
    settings: storeSettingsSchema.optional(),
  })
  .merge(storeLegalDetailsSchema);
export type UpdateStoreInput = z.infer<typeof updateStoreSchema>;

// ============================================================================
// Catalog: Products, Variants, Collections
// ============================================================================

export const productImageSchema = z.object({
  url: z.string().trim().min(1).max(1000),
  alt: z.string().trim().max(240).default(""),
  position: z.number().int().min(0).default(0),
});
export type ProductImageInput = z.infer<typeof productImageSchema>;

export const productOptionSchema = z.object({
  name: z.string().trim().min(1).max(80),
  values: z.array(z.string().trim().min(1).max(80)).min(1).max(50),
});
export type ProductOptionInput = z.infer<typeof productOptionSchema>;

export const productVariantInputSchema = z.object({
  id: uuidSchema.optional(),
  title: z.string().trim().min(1, "Укажите название варианта").max(200),
  sku: z.string().trim().min(1, "Укажите артикул (SKU)").max(120),
  barcode: z.string().trim().max(64).nullable().optional(),
  optionValues: z.record(z.string(), z.string()).default({}),
  priceKopecks: kopecksSchema,
  compareAtPriceKopecks: kopecksSchema.nullable().optional(),
  costKopecks: kopecksSchema.nullable().optional(),
  inventoryQty: z.number().int().min(0).default(0),
  trackInventory: z.boolean().default(true),
  weightGrams: z.number().int().min(1).max(500_000).default(300),
  lengthMm: z.number().int().min(1).max(5_000).default(200),
  widthMm: z.number().int().min(1).max(5_000).default(150),
  heightMm: z.number().int().min(1).max(5_000).default(50),
  imageUrl: z.string().trim().max(1000).nullable().optional(),
  ozonSku: z.string().trim().max(64).nullable().optional(),
  wbChrtId: z.string().trim().max(64).nullable().optional(),
  position: z.number().int().min(0).default(0),
  isDefault: z.boolean().default(false),
});
export type ProductVariantInput = z.infer<typeof productVariantInputSchema>;

export const PRODUCT_STATUSES = ["draft", "active", "archived"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];
export const productStatusSchema = z.enum(PRODUCT_STATUSES);

export const createProductSchema = z.object({
  title: z.string().trim().min(2, "Название товара — от 2 символов").max(240),
  handle: slugSchema.optional(),
  subtitle: z.string().trim().max(240).nullable().optional(),
  description: z.string().max(20_000).default(""),
  status: productStatusSchema.default("active"),
  productType: z.string().trim().max(120).nullable().optional(),
  vendor: z.string().trim().max(120).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(64)).max(30).default([]),
  images: z.array(productImageSchema).max(20).default([]),
  options: z.array(productOptionSchema).max(5).default([]),
  attributes: z.record(z.string(), z.string()).default({}),
  priceKopecks: kopecksSchema,
  compareAtPriceKopecks: kopecksSchema.nullable().optional(),
  vatCode: vatCodeSchema.default(1),
  ozonProductId: z.string().trim().max(64).nullable().optional(),
  ozonOfferId: z.string().trim().max(128).nullable().optional(),
  wbNmId: z.string().trim().max(64).nullable().optional(),
  wbVendorCode: z.string().trim().max(128).nullable().optional(),
  yandexMarketOfferId: z.string().trim().max(128).nullable().optional(),
  seoTitle: z.string().trim().max(200).nullable().optional(),
  seoDescription: z.string().trim().max(320).nullable().optional(),
  collectionIds: z.array(uuidSchema).max(20).default([]),
  variants: z
    .array(productVariantInputSchema)
    .min(1, "Добавьте минимум один вариант товара")
    .max(100),
});
export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = createProductSchema.partial();
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const productQuerySchema = paginationQuerySchema.extend({
  status: productStatusSchema.optional(),
  collectionHandle: z.string().trim().max(120).optional(),
  minPriceKopecks: z.coerce.number().int().min(0).optional(),
  maxPriceKopecks: z.coerce.number().int().min(0).optional(),
  inStockOnly: z.coerce.boolean().optional(),
  sort: z
    .enum(["newest", "price_asc", "price_desc", "rating_desc", "title_asc"])
    .default("newest"),
});
export type ProductQuery = z.infer<typeof productQuerySchema>;

export const createCollectionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Название коллекции — от 2 символов")
    .max(160),
  handle: slugSchema.optional(),
  description: z.string().max(4000).nullable().optional(),
  imageUrl: z.string().trim().max(1000).nullable().optional(),
  sortOrder: z.number().int().default(0),
  isPublished: z.boolean().default(true),
  seoTitle: z.string().trim().max(200).nullable().optional(),
  seoDescription: z.string().trim().max(320).nullable().optional(),
});
export type CreateCollectionInput = z.infer<typeof createCollectionSchema>;

export const updateCollectionSchema = createCollectionSchema.partial();
export type UpdateCollectionInput = z.infer<typeof updateCollectionSchema>;

// ============================================================================
// Themes, Pages, Menus
// ============================================================================

export const updateThemeConfigSchema = z.object({
  themeCode: themeCodeSchema.optional(),
  name: z.string().trim().min(1).max(120).optional(),
  config: themeConfigSchema,
  customCss: z.string().max(32_000).nullable().optional(),
  publish: z.boolean().default(false),
});
export type UpdateThemeConfigInput = z.infer<typeof updateThemeConfigSchema>;

export const createPageSchema = z.object({
  slug: slugSchema,
  title: z.string().trim().min(2).max(200),
  bodyMarkdown: z.string().min(1).max(50_000),
  seoTitle: z.string().trim().max(200).nullable().optional(),
  seoDescription: z.string().trim().max(320).nullable().optional(),
  isPublished: z.boolean().default(true),
});
export type CreatePageInput = z.infer<typeof createPageSchema>;

export const updatePageSchema = createPageSchema.partial();
export type UpdatePageInput = z.infer<typeof updatePageSchema>;

export const menuItemSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().trim().min(1).max(100),
  url: z.string().trim().min(1).max(300),
  openInNewTab: z.boolean().default(false),
});
export type MenuItemInput = z.infer<typeof menuItemSchema>;

export const updateMenuSchema = z.object({
  location: z.enum(["header", "footer_shop", "footer_info"]),
  title: z.string().trim().min(1).max(120),
  items: z.array(menuItemSchema).max(20),
});
export type UpdateMenuInput = z.infer<typeof updateMenuSchema>;

// ============================================================================
// Cart, Delivery Quotes, Checkout & Orders
// ============================================================================

export const addToCartSchema = z.object({
  productId: uuidSchema,
  variantId: uuidSchema,
  quantity: z.number().int().min(1).max(99).default(1),
});
export type AddToCartInput = z.infer<typeof addToCartSchema>;

export const updateCartItemSchema = z.object({
  variantId: uuidSchema,
  quantity: z.number().int().min(0).max(99),
});
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;

export const deliveryQuoteRequestSchema = z.object({
  city: z.string().trim().min(2, "Укажите город доставки").max(120),
  weightGrams: z.number().int().min(50).max(200_000).default(700),
  subtotalKopecks: kopecksSchema.default(0),
});
export type DeliveryQuoteRequest = z.infer<typeof deliveryQuoteRequestSchema>;

export const checkoutRequestSchema = z.object({
  customerName: z.string().trim().min(2, "Укажите ФИО получателя").max(200),
  customerEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Укажите корректный e-mail для чека"),
  customerPhone: phoneRuSchema,
  deliveryProvider: deliveryProviderCodeSchema,
  deliveryMode: deliveryModeSchema,
  deliveryCity: z.string().trim().min(2, "Укажите город доставки").max(120),
  deliveryAddress: z
    .string()
    .trim()
    .min(3, "Укажите адрес или пункт выдачи")
    .max(500),
  deliveryPvzCode: z.string().trim().max(128).nullable().optional(),
  deliveryPvzName: z.string().trim().max(255).nullable().optional(),
  deliveryTariffCode: z.string().trim().min(1).max(64),
  paymentProvider: paymentProviderCodeSchema,
  promoCode: z.string().trim().toUpperCase().max(64).nullable().optional(),
  customerNote: z.string().trim().max(1000).nullable().optional(),
  items: z
    .array(
      z.object({
        productId: uuidSchema,
        variantId: uuidSchema,
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .min(1, "Корзина пуста")
    .optional(),
});
export type CheckoutRequest = z.infer<typeof checkoutRequestSchema>;

export const updateOrderStatusSchema = z.object({
  status: orderStatusSchema.optional(),
  paymentStatus: paymentStatusSchema.optional(),
  internalNote: z.string().max(2000).nullable().optional(),
});
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;

export const createShipmentSchema = z.object({
  providerCode: deliveryProviderCodeSchema.optional(),
  mode: deliveryModeSchema.optional(),
  trackingNumber: z.string().trim().min(3).max(128).optional(),
  status: shipmentStatusSchema.default("created"),
  weightGrams: z.number().int().min(50).max(200_000).optional(),
});
export type CreateShipmentInput = z.infer<typeof createShipmentSchema>;

export const createRefundSchema = z.object({
  amountKopecks: kopecksSchema.positive("Сумма возврата должна быть больше 0"),
  reason: z
    .string()
    .trim()
    .min(2)
    .max(500)
    .default("Возврат по запросу покупателя"),
});
export type CreateRefundInput = z.infer<typeof createRefundSchema>;

// ============================================================================
// Promo Codes
// ============================================================================

export const PROMO_DISCOUNT_TYPES = [
  "percent",
  "fixed_kopecks",
  "free_shipping",
] as const;
export type PromoDiscountType = (typeof PROMO_DISCOUNT_TYPES)[number];
export const promoDiscountTypeSchema = z.enum(PROMO_DISCOUNT_TYPES);

export const createPromoCodeSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(3, "Промокод должен содержать от 3 символов")
      .max(40)
      .regex(/^[A-Z0-9_-]+$/, "Используйте латинские буквы, цифры, _ или -"),
    description: z.string().trim().max(255).nullable().optional(),
    discountType: promoDiscountTypeSchema,
    discountValue: z.number().int().min(0),
    minOrderKopecks: kopecksSchema.default(0),
    maxDiscountKopecks: kopecksSchema.nullable().optional(),
    maxUses: z.number().int().positive().nullable().optional(),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    isActive: z.boolean().default(true),
  })
  .refine(
    (data) =>
      data.discountType !== "percent" ||
      (data.discountValue >= 1 && data.discountValue <= 95),
    {
      message: "Процент скидки должен быть от 1% до 95%",
      path: ["discountValue"],
    },
  );
export type CreatePromoCodeInput = z.infer<typeof createPromoCodeSchema>;

export const validatePromoCodeSchema = z.object({
  code: z.string().trim().toUpperCase().min(1),
  subtotalKopecks: kopecksSchema,
  deliveryKopecks: kopecksSchema.default(0),
});
export type ValidatePromoCodeInput = z.infer<typeof validatePromoCodeSchema>;

// ============================================================================
// Marketplaces, Imports, Delivery & Payment Configs, Billing, Reviews, Webhooks
// ============================================================================

export const MARKETPLACE_CODES = [
  "ozon",
  "wildberries",
  "yandex_market",
] as const;
export type MarketplaceCode = (typeof MARKETPLACE_CODES)[number];
export const marketplaceCodeSchema = z.enum(MARKETPLACE_CODES);

export const marketplaceConnectSchema = z.object({
  marketplace: marketplaceCodeSchema,
  displayName: z.string().trim().min(2).max(120).optional(),
  isSandbox: z.boolean().default(true),
  credentials: z.record(z.string(), z.string()),
  syncStockEnabled: z.boolean().default(true),
  syncPricesEnabled: z.boolean().default(false),
  priceMarkupPercent: z.number().int().min(-50).max(200).default(0),
});
export type MarketplaceConnectInput = z.infer<typeof marketplaceConnectSchema>;

export const IMPORT_SOURCES = [
  "ozon_api",
  "wb_api",
  "yml_xml",
  "csv_xlsx",
  "shopify_csv",
] as const;
export type ImportSource = (typeof IMPORT_SOURCES)[number];
export const importSourceSchema = z.enum(IMPORT_SOURCES);

export const startImportJobSchema = z.object({
  source: importSourceSchema,
  ymlUrl: z.string().url("Укажите корректную ссылку на YML-фид").optional(),
  rawXml: z.string().max(10_000_000).optional(),
  rawCsv: z.string().max(10_000_000).optional(),
  priceMultiplier: z.number().min(0.1).max(10).default(1),
  defaultStatus: productStatusSchema.default("active"),
});
export type StartImportJobInput = z.infer<typeof startImportJobSchema>;

export const upsertDeliveryProviderConfigSchema = z.object({
  providerCode: deliveryProviderCodeSchema,
  displayName: z.string().trim().min(2).max(120).optional(),
  isEnabled: z.boolean(),
  isSandbox: z.boolean().default(true),
  credentials: z.record(z.string(), z.string()).optional(),
  senderCity: z.string().trim().min(2).max(120).default("Москва"),
  senderAddress: z.string().trim().max(500).nullable().optional(),
  freeShippingFromKopecks: kopecksSchema.nullable().optional(),
  handlingFeeKopecks: kopecksSchema.default(0),
  etaOffsetDays: z.number().int().min(0).max(14).default(0),
  settings: z
    .object({
      enabledModes: z.array(deliveryModeSchema).optional(),
      pickupAddress: z.string().max(300).optional(),
      pickupHours: z.string().max(160).optional(),
    })
    .default({}),
});
export type UpsertDeliveryProviderConfigInput = z.infer<
  typeof upsertDeliveryProviderConfigSchema
>;

export const upsertPaymentProviderConfigSchema = z.object({
  providerCode: paymentProviderCodeSchema,
  displayName: z.string().trim().min(2).max(120).optional(),
  isEnabled: z.boolean(),
  isSandbox: z.boolean().default(true),
  credentials: z.record(z.string(), z.string()).optional(),
  fiscalProvider: fiscalProviderCodeSchema.default("yookassa_54fz"),
  taxSystem: taxSystemSchema.default("usn_income"),
  defaultVatCode: vatCodeSchema.default(1),
  sortOrder: z.number().int().min(0).max(100).default(0),
});
export type UpsertPaymentProviderConfigInput = z.infer<
  typeof upsertPaymentProviderConfigSchema
>;

export const changePlanSchema = z.object({
  planCode: planCodeSchema,
  billingCycle: billingCycleSchema.default("monthly"),
});
export type ChangePlanInput = z.infer<typeof changePlanSchema>;

export const createReviewSchema = z.object({
  productId: uuidSchema,
  authorName: z.string().trim().min(2, "Укажите ваше имя").max(120),
  authorCity: z.string().trim().max(120).optional(),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(200).optional(),
  body: z.string().trim().min(5, "Напишите хотя бы несколько слов").max(3000),
});
export type CreateReviewInput = z.infer<typeof createReviewSchema>;

export const WEBHOOK_EVENTS = [
  "order.created",
  "order.paid",
  "order.status_changed",
  "order.cancelled",
  "shipment.created",
  "shipment.delivered",
  "product.updated",
  "inventory.low",
] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];
export const webhookEventSchema = z.enum(WEBHOOK_EVENTS);

export const createWebhookSchema = z.object({
  url: z.string().url("Укажите корректный HTTPS URL для вебхука"),
  events: z.array(webhookEventSchema).min(1, "Выберите минимум одно событие"),
  isActive: z.boolean().default(true),
});
export type CreateWebhookInput = z.infer<typeof createWebhookSchema>;
