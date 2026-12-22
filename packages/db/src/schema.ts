import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type {
  BillingCycle,
  DeliveryMode,
  DeliveryProviderCode,
  FiscalProviderCode,
  ImportSource,
  MarketplaceCode,
  OrderStatus,
  PaymentProviderCode,
  PaymentStatus,
  PlanCode,
  ProductStatus,
  PromoDiscountType,
  ShipmentStatus,
  StoreMemberRole,
  TaxSystem,
  ThemeCode,
  ThemeConfig,
  VatCode,
} from "@vitrina/shared";

// ============================================================================
// Typed JSONB Payload Interfaces
// ============================================================================

export type PlatformRole = "super_admin" | "merchant" | "customer";
export type StoreStatus = "active" | "paused" | "suspended";
export type InvitationStatus = "pending" | "accepted" | "expired" | "revoked";
export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "cancelled";
export type BillingInvoiceType = "subscription" | "platform_fees" | "addon";
export type BillingInvoiceStatus =
  | "draft"
  | "pending"
  | "paid"
  | "overdue"
  | "void";
export type PlatformFeeStatus = "accrued" | "invoiced" | "settled" | "waived";
export type StoreMenuLocation = "header" | "footer_shop" | "footer_info";
export type MarketplaceConnectionStatus =
  | "connected"
  | "error"
  | "paused"
  | "disconnected";
export type ImportJobStatus =
  | "queued"
  | "running"
  | "completed"
  | "completed_with_errors"
  | "failed";
export type FiscalReceiptType = "sell" | "sell_refund" | "subscription";
export type FiscalReceiptStatus = "pending" | "issued" | "failed";

export interface StoreSettingsJson {
  privateStore?: boolean;
  catalogSource?: "manual" | "file" | "ozon" | "wildberries";
  freeShippingThresholdKopecks?: number | null;
  minOrderKopecks?: number;
  enableReviews?: boolean;
  enablePromoCodes?: boolean;
  metrikaCounterId?: string;
  telegramNotificationsChatId?: string;
}

export interface BillingInvoiceLineItemJson {
  title: string;
  quantity: number;
  unitPriceKopecks: number;
  totalKopecks: number;
}

export interface StoreMenuItemJson {
  id: string;
  label: string;
  url: string;
  openInNewTab?: boolean;
}

export interface ProductImageJson {
  url: string;
  alt: string;
  position: number;
}

export interface ProductOptionJson {
  name: string;
  values: string[];
}

export interface ImportJobErrorJson {
  row?: number;
  sku?: string;
  message: string;
}

export interface DeliveryConfigSettingsJson {
  enabledModes?: DeliveryMode[];
  pickupAddress?: string;
  pickupHours?: string;
}

export interface CustomerAddressJson {
  city: string;
  street?: string;
  house?: string;
  apartment?: string;
  postalCode?: string;
  comment?: string;
}

export interface CartItemJson {
  productId: string;
  variantId: string;
  title: string;
  variantTitle: string;
  sku: string;
  imageUrl?: string | null;
  quantity: number;
  unitPriceKopecks: number;
  weightGrams: number;
}

export interface ShipmentTrackingEventJson {
  timestamp: string;
  status: ShipmentStatus;
  location: string;
  description: string;
}

export interface FiscalReceiptItemJson {
  name: string;
  sku: string;
  quantity: number;
  priceKopecks: number;
  sumKopecks: number;
  vatCode: VatCode;
  paymentMethod: "full_prepayment" | "full_payment";
  paymentSubject: "commodity" | "service";
}

export interface FiscalReceiptPayloadJson {
  inn: string;
  legalName: string;
  customerEmail: string;
  customerPhone?: string;
  taxSystem: TaxSystem;
  items: FiscalReceiptItemJson[];
  totalKopecks: number;
}

// ============================================================================
// 1. users
// ============================================================================
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: varchar("full_name", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 32 }),
  platformRole: varchar("platform_role", { length: 32 })
    .$type<PlatformRole>()
    .notNull()
    .default("merchant"),
  isActive: boolean("is_active").notNull().default(true),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ============================================================================
// 2. sessions
// ============================================================================
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
    userAgent: text("user_agent"),
    ipAddress: varchar("ip_address", { length: 64 }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ],
);

// ============================================================================
// 3. stores
// ============================================================================
export const stores = pgTable(
  "stores",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 120 }).notNull(),
    slug: varchar("slug", { length: 80 }).notNull().unique(),
    customDomain: varchar("custom_domain", { length: 255 }).unique(),
    customDomainVerified: boolean("custom_domain_verified")
      .notNull()
      .default(false),
    description: text("description"),
    logoUrl: text("logo_url"),
    faviconUrl: text("favicon_url"),
    contactEmail: varchar("contact_email", { length: 255 }),
    contactPhone: varchar("contact_phone", { length: 32 }),
    supportTelegram: varchar("support_telegram", { length: 120 }),
    city: varchar("city", { length: 120 }).notNull().default("Москва"),
    currency: varchar("currency", { length: 8 }).notNull().default("RUB"),
    timezone: varchar("timezone", { length: 64 })
      .notNull()
      .default("Europe/Moscow"),
    legalName: varchar("legal_name", { length: 255 }),
    inn: varchar("inn", { length: 12 }),
    ogrn: varchar("ogrn", { length: 15 }),
    kpp: varchar("kpp", { length: 9 }),
    legalAddress: text("legal_address"),
    bankName: varchar("bank_name", { length: 255 }),
    bik: varchar("bik", { length: 9 }),
    checkingAccount: varchar("checking_account", { length: 20 }),
    taxSystem: varchar("tax_system", { length: 32 })
      .$type<TaxSystem>()
      .notNull()
      .default("usn_income"),
    defaultVatCode: integer("default_vat_code")
      .$type<VatCode>()
      .notNull()
      .default(1),
    orderPrefix: varchar("order_prefix", { length: 12 })
      .notNull()
      .default("VT"),
    nextOrderSeq: integer("next_order_seq").notNull().default(1001),
    status: varchar("status", { length: 32 })
      .$type<StoreStatus>()
      .notNull()
      .default("active"),
    settings: jsonb("settings")
      .$type<StoreSettingsJson>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("stores_owner_id_idx").on(table.ownerId),
    index("stores_status_idx").on(table.status),
  ],
);

// ============================================================================
// 4. store_members
// ============================================================================
export const storeMembers = pgTable(
  "store_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 32 })
      .$type<StoreMemberRole>()
      .notNull()
      .default("manager"),
    permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("store_members_store_user_uidx").on(
      table.storeId,
      table.userId,
    ),
    index("store_members_user_id_idx").on(table.userId),
  ],
);

// ============================================================================
// 5. store_invitations
// ============================================================================
export const storeInvitations = pgTable(
  "store_invitations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    invitedByUserId: uuid("invited_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 255 }).notNull(),
    role: varchar("role", { length: 32 })
      .$type<StoreMemberRole>()
      .notNull()
      .default("manager"),
    tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
    status: varchar("status", { length: 32 })
      .$type<InvitationStatus>()
      .notNull()
      .default("pending"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("store_invitations_store_email_idx").on(table.storeId, table.email),
  ],
);

// ============================================================================
// 6. subscriptions
// ============================================================================
export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  storeId: uuid("store_id")
    .notNull()
    .unique()
    .references(() => stores.id, { onDelete: "cascade" }),
  planCode: varchar("plan_code", { length: 32 })
    .$type<PlanCode>()
    .notNull()
    .default("starter"),
  billingCycle: varchar("billing_cycle", { length: 16 })
    .$type<BillingCycle>()
    .notNull()
    .default("monthly"),
  status: varchar("status", { length: 32 })
    .$type<SubscriptionStatus>()
    .notNull()
    .default("trialing"),
  priceKopecks: integer("price_kopecks").notNull(),
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
  currentPeriodStart: timestamp("current_period_start", {
    withTimezone: true,
  }).notNull(),
  currentPeriodEnd: timestamp("current_period_end", {
    withTimezone: true,
  }).notNull(),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  autoRenew: boolean("auto_renew").notNull().default(true),
  paymentProvider: varchar("payment_provider", {
    length: 32,
  }).$type<PaymentProviderCode>(),
  encryptedPaymentToken: text("encrypted_payment_token"),
  paymentMethodLabel: varchar("payment_method_label", { length: 120 }),
  dunningAttempts: integer("dunning_attempts").notNull().default(0),
  nextRetryAt: timestamp("next_retry_at", { withTimezone: true }),
  lastPaymentError: text("last_payment_error"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ============================================================================
// 7. billing_invoices
// ============================================================================
export const billingInvoices = pgTable(
  "billing_invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").references(() => subscriptions.id, {
      onDelete: "set null",
    }),
    invoiceNumber: varchar("invoice_number", { length: 64 }).notNull().unique(),
    type: varchar("type", { length: 32 })
      .$type<BillingInvoiceType>()
      .notNull()
      .default("subscription"),
    status: varchar("status", { length: 32 })
      .$type<BillingInvoiceStatus>()
      .notNull()
      .default("pending"),
    amountKopecks: integer("amount_kopecks").notNull(),
    currency: varchar("currency", { length: 8 }).notNull().default("RUB"),
    description: text("description").notNull(),
    periodStart: timestamp("period_start", { withTimezone: true }),
    periodEnd: timestamp("period_end", { withTimezone: true }),
    dueAt: timestamp("due_at", { withTimezone: true }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    externalPaymentId: varchar("external_payment_id", { length: 128 }),
    lineItems: jsonb("line_items")
      .$type<BillingInvoiceLineItemJson[]>()
      .notNull()
      .default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("billing_invoices_store_created_idx").on(
      table.storeId,
      table.createdAt,
    ),
  ],
);

// ============================================================================
// 8. store_themes
// ============================================================================
export const storeThemes = pgTable(
  "store_themes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    themeCode: varchar("theme_code", { length: 32 })
      .$type<ThemeCode>()
      .notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    isPublished: boolean("is_published").notNull().default(false),
    draftConfig: jsonb("draft_config").$type<ThemeConfig>().notNull(),
    publishedConfig: jsonb("published_config").$type<ThemeConfig>(),
    customCss: text("custom_css"),
    publishedCss: text("published_css"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("store_themes_store_published_idx").on(
      table.storeId,
      table.isPublished,
    ),
  ],
);

// ============================================================================
// 9. store_pages
// ============================================================================
export const storePages = pgTable(
  "store_pages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    slug: varchar("slug", { length: 120 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    bodyMarkdown: text("body_markdown").notNull(),
    seoTitle: varchar("seo_title", { length: 200 }),
    seoDescription: varchar("seo_description", { length: 320 }),
    isPublished: boolean("is_published").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("store_pages_store_slug_uidx").on(table.storeId, table.slug),
  ],
);

// ============================================================================
// 10. store_menus
// ============================================================================
export const storeMenus = pgTable(
  "store_menus",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    location: varchar("location", { length: 32 })
      .$type<StoreMenuLocation>()
      .notNull(),
    title: varchar("title", { length: 120 }).notNull(),
    items: jsonb("items").$type<StoreMenuItemJson[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("store_menus_store_loc_uidx").on(table.storeId, table.location),
  ],
);

// ============================================================================
// 11. collections
// ============================================================================
export const collections = pgTable(
  "collections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    handle: varchar("handle", { length: 120 }).notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    description: text("description"),
    imageUrl: text("image_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    isPublished: boolean("is_published").notNull().default(true),
    seoTitle: varchar("seo_title", { length: 200 }),
    seoDescription: varchar("seo_description", { length: 320 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("collections_store_handle_uidx").on(
      table.storeId,
      table.handle,
    ),
  ],
);

// ============================================================================
// 12. products
// ============================================================================
export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    handle: varchar("handle", { length: 160 }).notNull(),
    title: varchar("title", { length: 240 }).notNull(),
    subtitle: varchar("subtitle", { length: 240 }),
    description: text("description").notNull().default(""),
    status: varchar("status", { length: 24 })
      .$type<ProductStatus>()
      .notNull()
      .default("active"),
    productType: varchar("product_type", { length: 120 }),
    vendor: varchar("vendor", { length: 120 }),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    images: jsonb("images").$type<ProductImageJson[]>().notNull().default([]),
    options: jsonb("options")
      .$type<ProductOptionJson[]>()
      .notNull()
      .default([]),
    attributes: jsonb("attributes")
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
    priceKopecks: integer("price_kopecks").notNull(),
    compareAtPriceKopecks: integer("compare_at_price_kopecks"),
    vatCode: integer("vat_code").$type<VatCode>().notNull().default(1),
    ozonProductId: varchar("ozon_product_id", { length: 64 }),
    ozonOfferId: varchar("ozon_offer_id", { length: 128 }),
    wbNmId: varchar("wb_nm_id", { length: 64 }),
    wbVendorCode: varchar("wb_vendor_code", { length: 128 }),
    yandexMarketOfferId: varchar("yandex_market_offer_id", { length: 128 }),
    ratingAvg: real("rating_avg").notNull().default(0),
    reviewsCount: integer("reviews_count").notNull().default(0),
    seoTitle: varchar("seo_title", { length: 200 }),
    seoDescription: varchar("seo_description", { length: 320 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("products_store_handle_uidx").on(table.storeId, table.handle),
    index("products_store_status_idx").on(table.storeId, table.status),
    index("products_store_ozon_idx").on(table.storeId, table.ozonOfferId),
    index("products_store_wb_idx").on(table.storeId, table.wbNmId),
  ],
);

// ============================================================================
// 13. product_variants
// ============================================================================
export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull(),
    sku: varchar("sku", { length: 120 }).notNull(),
    barcode: varchar("barcode", { length: 64 }),
    optionValues: jsonb("option_values")
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
    priceKopecks: integer("price_kopecks").notNull(),
    compareAtPriceKopecks: integer("compare_at_price_kopecks"),
    costKopecks: integer("cost_kopecks"),
    inventoryQty: integer("inventory_qty").notNull().default(0),
    reservedQty: integer("reserved_qty").notNull().default(0),
    trackInventory: boolean("track_inventory").notNull().default(true),
    weightGrams: integer("weight_grams").notNull().default(300),
    lengthMm: integer("length_mm").notNull().default(200),
    widthMm: integer("width_mm").notNull().default(150),
    heightMm: integer("height_mm").notNull().default(50),
    imageUrl: text("image_url"),
    ozonSku: varchar("ozon_sku", { length: 64 }),
    wbChrtId: varchar("wb_chrt_id", { length: 64 }),
    position: integer("position").notNull().default(0),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("product_variants_store_sku_uidx").on(table.storeId, table.sku),
    index("product_variants_product_id_idx").on(table.productId),
  ],
);

// ============================================================================
// 14. product_collections
// ============================================================================
export const productCollections = pgTable(
  "product_collections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    collectionId: uuid("collection_id")
      .notNull()
      .references(() => collections.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("product_collections_prod_col_uidx").on(
      table.productId,
      table.collectionId,
    ),
    index("product_collections_col_pos_idx").on(
      table.collectionId,
      table.position,
    ),
  ],
);

// ============================================================================
// 15. marketplace_connections
// ============================================================================
export const marketplaceConnections = pgTable(
  "marketplace_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    marketplace: varchar("marketplace", { length: 32 })
      .$type<MarketplaceCode>()
      .notNull(),
    displayName: varchar("display_name", { length: 120 }).notNull(),
    status: varchar("status", { length: 32 })
      .$type<MarketplaceConnectionStatus>()
      .notNull()
      .default("connected"),
    isSandbox: boolean("is_sandbox").notNull().default(true),
    encryptedCredentials: text("encrypted_credentials").notNull(),
    credentialsMask: varchar("credentials_mask", { length: 120 }),
    syncStockEnabled: boolean("sync_stock_enabled").notNull().default(true),
    syncPricesEnabled: boolean("sync_prices_enabled").notNull().default(false),
    priceMarkupPercent: integer("price_markup_percent").notNull().default(0),
    lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
    lastSyncStatus: varchar("last_sync_status", { length: 32 }),
    lastSyncSummary:
      jsonb("last_sync_summary").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("marketplace_connections_store_mp_uidx").on(
      table.storeId,
      table.marketplace,
    ),
  ],
);

// ============================================================================
// 16. import_jobs
// ============================================================================
export const importJobs = pgTable(
  "import_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    source: varchar("source", { length: 32 }).$type<ImportSource>().notNull(),
    status: varchar("status", { length: 32 })
      .$type<ImportJobStatus>()
      .notNull()
      .default("queued"),
    totalItems: integer("total_items").notNull().default(0),
    processedItems: integer("processed_items").notNull().default(0),
    createdItems: integer("created_items").notNull().default(0),
    updatedItems: integer("updated_items").notNull().default(0),
    failedItems: integer("failed_items").notNull().default(0),
    sourceMeta: jsonb("source_meta")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    errors: jsonb("errors").$type<ImportJobErrorJson[]>().notNull().default([]),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("import_jobs_store_created_idx").on(table.storeId, table.createdAt),
  ],
);

// ============================================================================
// 17. delivery_provider_configs
// ============================================================================
export const deliveryProviderConfigs = pgTable(
  "delivery_provider_configs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    providerCode: varchar("provider_code", { length: 32 })
      .$type<DeliveryProviderCode>()
      .notNull(),
    displayName: varchar("display_name", { length: 120 }).notNull(),
    isEnabled: boolean("is_enabled").notNull().default(false),
    isSandbox: boolean("is_sandbox").notNull().default(true),
    encryptedCredentials: text("encrypted_credentials"),
    credentialsMask: varchar("credentials_mask", { length: 120 }),
    senderCity: varchar("sender_city", { length: 120 })
      .notNull()
      .default("Москва"),
    senderAddress: text("sender_address"),
    freeShippingFromKopecks: integer("free_shipping_from_kopecks"),
    handlingFeeKopecks: integer("handling_fee_kopecks").notNull().default(0),
    etaOffsetDays: integer("eta_offset_days").notNull().default(0),
    settings: jsonb("settings")
      .$type<DeliveryConfigSettingsJson>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("delivery_provider_configs_store_prov_uidx").on(
      table.storeId,
      table.providerCode,
    ),
  ],
);

// ============================================================================
// 18. payment_provider_configs
// ============================================================================
export const paymentProviderConfigs = pgTable(
  "payment_provider_configs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    providerCode: varchar("provider_code", { length: 32 })
      .$type<PaymentProviderCode>()
      .notNull(),
    displayName: varchar("display_name", { length: 120 }).notNull(),
    isEnabled: boolean("is_enabled").notNull().default(false),
    isSandbox: boolean("is_sandbox").notNull().default(true),
    encryptedCredentials: text("encrypted_credentials"),
    credentialsMask: varchar("credentials_mask", { length: 120 }),
    fiscalProvider: varchar("fiscal_provider", { length: 32 })
      .$type<FiscalProviderCode>()
      .notNull()
      .default("yookassa_54fz"),
    taxSystem: varchar("tax_system", { length: 32 })
      .$type<TaxSystem>()
      .notNull()
      .default("usn_income"),
    defaultVatCode: integer("default_vat_code")
      .$type<VatCode>()
      .notNull()
      .default(1),
    sortOrder: integer("sort_order").notNull().default(0),
    settings: jsonb("settings")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("payment_provider_configs_store_prov_uidx").on(
      table.storeId,
      table.providerCode,
    ),
  ],
);

// ============================================================================
// 19. customers
// ============================================================================
export const customers = pgTable(
  "customers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    email: varchar("email", { length: 255 }).notNull(),
    phone: varchar("phone", { length: 32 }),
    fullName: varchar("full_name", { length: 255 }).notNull(),
    city: varchar("city", { length: 120 }),
    defaultAddress: jsonb("default_address").$type<CustomerAddressJson>(),
    acceptsMarketing: boolean("accepts_marketing").notNull().default(false),
    ordersCount: integer("orders_count").notNull().default(0),
    totalSpentKopecks: integer("total_spent_kopecks").notNull().default(0),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    note: text("note"),
    lastOrderAt: timestamp("last_order_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("customers_store_email_uidx").on(table.storeId, table.email),
    index("customers_store_phone_idx").on(table.storeId, table.phone),
  ],
);

// ============================================================================
// 20. promo_codes
// ============================================================================
export const promoCodes = pgTable(
  "promo_codes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 64 }).notNull(),
    description: varchar("description", { length: 255 }),
    discountType: varchar("discount_type", { length: 24 })
      .$type<PromoDiscountType>()
      .notNull(),
    discountValue: integer("discount_value").notNull(),
    minOrderKopecks: integer("min_order_kopecks").notNull().default(0),
    maxDiscountKopecks: integer("max_discount_kopecks"),
    maxUses: integer("max_uses"),
    usedCount: integer("used_count").notNull().default(0),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("promo_codes_store_code_uidx").on(table.storeId, table.code),
  ],
);

// ============================================================================
// 21. carts
// ============================================================================
export const carts = pgTable(
  "carts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    sessionToken: varchar("session_token", { length: 128 }).notNull(),
    customerId: uuid("customer_id").references(() => customers.id, {
      onDelete: "set null",
    }),
    items: jsonb("items").$type<CartItemJson[]>().notNull().default([]),
    promoCode: varchar("promo_code", { length: 64 }),
    deliveryCity: varchar("delivery_city", { length: 120 }),
    selectedDeliveryProvider: varchar("selected_delivery_provider", {
      length: 32,
    }).$type<DeliveryProviderCode>(),
    selectedTariffCode: varchar("selected_tariff_code", { length: 64 }),
    selectedPvzId: varchar("selected_pvz_id", { length: 128 }),
    currency: varchar("currency", { length: 8 }).notNull().default("RUB"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("carts_store_session_uidx").on(
      table.storeId,
      table.sessionToken,
    ),
  ],
);

// ============================================================================
// 22. orders
// ============================================================================
export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id").references(() => customers.id, {
      onDelete: "set null",
    }),
    orderNumber: varchar("order_number", { length: 64 }).notNull(),
    status: varchar("status", { length: 32 })
      .$type<OrderStatus>()
      .notNull()
      .default("new"),
    paymentStatus: varchar("payment_status", { length: 32 })
      .$type<PaymentStatus>()
      .notNull()
      .default("pending"),
    paymentProvider: varchar("payment_provider", { length: 32 })
      .$type<PaymentProviderCode>()
      .notNull(),
    externalPaymentId: varchar("external_payment_id", { length: 128 }),
    paymentUrl: text("payment_url"),
    customerEmail: varchar("customer_email", { length: 255 }).notNull(),
    customerPhone: varchar("customer_phone", { length: 32 }).notNull(),
    customerName: varchar("customer_name", { length: 255 }).notNull(),
    deliveryProvider: varchar("delivery_provider", { length: 32 })
      .$type<DeliveryProviderCode>()
      .notNull(),
    deliveryMode: varchar("delivery_mode", { length: 32 })
      .$type<DeliveryMode>()
      .notNull(),
    deliveryCity: varchar("delivery_city", { length: 120 }).notNull(),
    deliveryAddress: text("delivery_address").notNull(),
    deliveryPvzCode: varchar("delivery_pvz_code", { length: 128 }),
    deliveryPvzName: varchar("delivery_pvz_name", { length: 255 }),
    deliveryTariffCode: varchar("delivery_tariff_code", { length: 64 }),
    deliveryEtaText: varchar("delivery_eta_text", { length: 64 }),
    promoCode: varchar("promo_code", { length: 64 }),
    subtotalKopecks: integer("subtotal_kopecks").notNull(),
    discountKopecks: integer("discount_kopecks").notNull().default(0),
    deliveryKopecks: integer("delivery_kopecks").notNull().default(0),
    totalKopecks: integer("total_kopecks").notNull(),
    platformFeeKopecks: integer("platform_fee_kopecks").notNull().default(0),
    currency: varchar("currency", { length: 8 }).notNull().default("RUB"),
    customerNote: text("customer_note"),
    internalNote: text("internal_note"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("orders_store_number_uidx").on(
      table.storeId,
      table.orderNumber,
    ),
    index("orders_store_status_idx").on(table.storeId, table.status),
    index("orders_store_created_idx").on(table.storeId, table.createdAt),
    index("orders_customer_id_idx").on(table.customerId),
  ],
);

// ============================================================================
// 23. platform_fee_ledger (references orders & billing_invoices)
// ============================================================================
export const platformFeeLedger = pgTable(
  "platform_fee_ledger",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => orders.id, {
      onDelete: "set null",
    }),
    invoiceId: uuid("invoice_id").references(() => billingInvoices.id, {
      onDelete: "set null",
    }),
    paymentProvider: varchar("payment_provider", { length: 32 })
      .$type<PaymentProviderCode>()
      .notNull(),
    orderAmountKopecks: integer("order_amount_kopecks").notNull(),
    feeRateBps: integer("fee_rate_bps").notNull(),
    feeAmountKopecks: integer("fee_amount_kopecks").notNull(),
    status: varchar("status", { length: 32 })
      .$type<PlatformFeeStatus>()
      .notNull()
      .default("accrued"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("platform_fee_ledger_store_status_idx").on(
      table.storeId,
      table.status,
    ),
    index("platform_fee_ledger_order_id_idx").on(table.orderId),
  ],
);

// ============================================================================
// 24. order_items
// ============================================================================
export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    variantId: uuid("variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),
    title: varchar("title", { length: 240 }).notNull(),
    variantTitle: varchar("variant_title", { length: 200 }),
    sku: varchar("sku", { length: 120 }).notNull(),
    imageUrl: text("image_url"),
    quantity: integer("quantity").notNull(),
    unitPriceKopecks: integer("unit_price_kopecks").notNull(),
    totalPriceKopecks: integer("total_price_kopecks").notNull(),
    vatCode: integer("vat_code").$type<VatCode>().notNull().default(1),
    weightGrams: integer("weight_grams").notNull().default(300),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("order_items_order_id_idx").on(table.orderId),
    index("order_items_store_id_idx").on(table.storeId),
  ],
);

// ============================================================================
// 25. shipments
// ============================================================================
export const shipments = pgTable(
  "shipments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    providerCode: varchar("provider_code", { length: 32 })
      .$type<DeliveryProviderCode>()
      .notNull(),
    mode: varchar("mode", { length: 32 }).$type<DeliveryMode>().notNull(),
    status: varchar("status", { length: 32 })
      .$type<ShipmentStatus>()
      .notNull()
      .default("created"),
    trackingNumber: varchar("tracking_number", { length: 128 }).notNull(),
    externalShipmentId: varchar("external_shipment_id", { length: 128 }),
    tariffCode: varchar("tariff_code", { length: 64 }),
    tariffName: varchar("tariff_name", { length: 160 }),
    labelUrl: text("label_url"),
    labelHtml: text("label_html"),
    pvzCode: varchar("pvz_code", { length: 128 }),
    pvzAddress: text("pvz_address"),
    recipientCity: varchar("recipient_city", { length: 120 }).notNull(),
    recipientAddress: text("recipient_address").notNull(),
    weightGrams: integer("weight_grams").notNull().default(500),
    deliveryCostKopecks: integer("delivery_cost_kopecks").notNull().default(0),
    estimatedDeliveryAt: timestamp("estimated_delivery_at", {
      withTimezone: true,
    }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    trackingHistory: jsonb("tracking_history")
      .$type<ShipmentTrackingEventJson[]>()
      .notNull()
      .default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("shipments_order_id_idx").on(table.orderId),
    index("shipments_store_tracking_idx").on(
      table.storeId,
      table.trackingNumber,
    ),
  ],
);

// ============================================================================
// 26. fiscal_receipts
// ============================================================================
export const fiscalReceipts = pgTable(
  "fiscal_receipts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => orders.id, {
      onDelete: "cascade",
    }),
    billingInvoiceId: uuid("billing_invoice_id").references(
      () => billingInvoices.id,
      {
        onDelete: "cascade",
      },
    ),
    provider: varchar("provider", { length: 32 })
      .$type<FiscalProviderCode>()
      .notNull(),
    receiptType: varchar("receipt_type", { length: 24 })
      .$type<FiscalReceiptType>()
      .notNull()
      .default("sell"),
    status: varchar("status", { length: 24 })
      .$type<FiscalReceiptStatus>()
      .notNull()
      .default("issued"),
    amountKopecks: integer("amount_kopecks").notNull(),
    taxSystem: varchar("tax_system", { length: 32 })
      .$type<TaxSystem>()
      .notNull(),
    fiscalDocumentNumber: varchar("fiscal_document_number", { length: 64 }),
    fiscalStorageNumber: varchar("fiscal_storage_number", { length: 64 }),
    fiscalSign: varchar("fiscal_sign", { length: 64 }),
    ofdName: varchar("ofd_name", { length: 120 }),
    ofdReceiptUrl: text("ofd_receipt_url"),
    payload: jsonb("payload").$type<FiscalReceiptPayloadJson>().notNull(),
    issuedAt: timestamp("issued_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("fiscal_receipts_order_id_idx").on(table.orderId),
    index("fiscal_receipts_billing_invoice_id_idx").on(table.billingInvoiceId),
    index("fiscal_receipts_store_created_idx").on(
      table.storeId,
      table.createdAt,
    ),
  ],
);

// ============================================================================
// 27. product_reviews
// ============================================================================
export const productReviews = pgTable(
  "product_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => orders.id, {
      onDelete: "set null",
    }),
    authorName: varchar("author_name", { length: 120 }).notNull(),
    authorCity: varchar("author_city", { length: 120 }),
    rating: integer("rating").notNull(),
    title: varchar("title", { length: 200 }),
    body: text("body").notNull(),
    isVerifiedPurchase: boolean("is_verified_purchase")
      .notNull()
      .default(false),
    isPublished: boolean("is_published").notNull().default(true),
    merchantReply: text("merchant_reply"),
    repliedAt: timestamp("replied_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("product_reviews_product_pub_idx").on(
      table.productId,
      table.isPublished,
    ),
    index("product_reviews_store_created_idx").on(
      table.storeId,
      table.createdAt,
    ),
  ],
);

// ============================================================================
// 28. webhooks
// ============================================================================
export const webhooks = pgTable(
  "webhooks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    events: jsonb("events").$type<string[]>().notNull().default([]),
    secret: varchar("secret", { length: 128 }).notNull(),
    isActive: boolean("is_active").notNull().default(true),
    lastDeliveredAt: timestamp("last_delivered_at", { withTimezone: true }),
    lastStatusCode: integer("last_status_code"),
    failureCount: integer("failure_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("webhooks_store_active_idx").on(table.storeId, table.isActive),
  ],
);

// ============================================================================
// 29. audit_logs
// ============================================================================
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id").references(() => stores.id, {
      onDelete: "cascade",
    }),
    actorUserId: uuid("actor_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    actorEmail: varchar("actor_email", { length: 255 }),
    action: varchar("action", { length: 120 }).notNull(),
    entityType: varchar("entity_type", { length: 64 }).notNull(),
    entityId: varchar("entity_id", { length: 128 }),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    ipAddress: varchar("ip_address", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("audit_logs_store_created_idx").on(table.storeId, table.createdAt),
    index("audit_logs_actor_created_idx").on(
      table.actorUserId,
      table.createdAt,
    ),
  ],
);

// ============================================================================
// Inferred Row Types
// ============================================================================

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
export type SessionRow = typeof sessions.$inferSelect;
export type StoreRow = typeof stores.$inferSelect;
export type NewStoreRow = typeof stores.$inferInsert;
export type StoreMemberRow = typeof storeMembers.$inferSelect;
export type StoreInvitationRow = typeof storeInvitations.$inferSelect;
export type SubscriptionRow = typeof subscriptions.$inferSelect;
export type BillingInvoiceRow = typeof billingInvoices.$inferSelect;
export type PlatformFeeLedgerRow = typeof platformFeeLedger.$inferSelect;
export type StoreThemeRow = typeof storeThemes.$inferSelect;
export type StorePageRow = typeof storePages.$inferSelect;
export type StoreMenuRow = typeof storeMenus.$inferSelect;
export type CollectionRow = typeof collections.$inferSelect;
export type ProductRow = typeof products.$inferSelect;
export type ProductVariantRow = typeof productVariants.$inferSelect;
export type ProductCollectionRow = typeof productCollections.$inferSelect;
export type MarketplaceConnectionRow =
  typeof marketplaceConnections.$inferSelect;
export type ImportJobRow = typeof importJobs.$inferSelect;
export type DeliveryProviderConfigRow =
  typeof deliveryProviderConfigs.$inferSelect;
export type PaymentProviderConfigRow =
  typeof paymentProviderConfigs.$inferSelect;
export type CustomerRow = typeof customers.$inferSelect;
export type PromoCodeRow = typeof promoCodes.$inferSelect;
export type CartRow = typeof carts.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;
export type OrderItemRow = typeof orderItems.$inferSelect;
export type ShipmentRow = typeof shipments.$inferSelect;
export type FiscalReceiptRow = typeof fiscalReceipts.$inferSelect;
export type ProductReviewRow = typeof productReviews.$inferSelect;
export type WebhookRow = typeof webhooks.$inferSelect;
export type AuditLogRow = typeof auditLogs.$inferSelect;

export const schema = {
  users,
  sessions,
  stores,
  storeMembers,
  storeInvitations,
  subscriptions,
  billingInvoices,
  platformFeeLedger,
  storeThemes,
  storePages,
  storeMenus,
  collections,
  products,
  productVariants,
  productCollections,
  marketplaceConnections,
  importJobs,
  deliveryProviderConfigs,
  paymentProviderConfigs,
  customers,
  promoCodes,
  carts,
  orders,
  orderItems,
  shipments,
  fiscalReceipts,
  productReviews,
  webhooks,
  auditLogs,
};
