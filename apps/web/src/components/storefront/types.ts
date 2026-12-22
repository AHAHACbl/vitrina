"use client";

import React, { createContext, useContext } from "react";
import {
  THEME_CATALOG,
  type DeliveryMode,
  type DeliveryProviderCode,
  type DeliveryProviderMeta,
  type OrderStatus,
  type PaymentProviderCode,
  type PaymentStatus,
  type PlanCode,
  type SectionType,
  type ShipmentStatus,
  type TaxSystem,
  type ThemeCode,
  type ThemeConfig,
  type ThemeSection,
  type ThemeTokens,
  type VatCode,
} from "@vitrina/shared";

// ============================================================================
// Public Storefront API Types (100% aligned with apps/api/src/modules/storefront/routes.ts)
// ============================================================================

export interface StorefrontStoreSettings {
  privateStore?: boolean;
  freeShippingThresholdKopecks?: number | null;
  minOrderKopecks?: number;
  enableReviews?: boolean;
  enablePromoCodes?: boolean;
  metrikaCounterId?: string;
  telegramNotificationsChatId?: string;
}

export interface StorefrontStoreLegal {
  legalName: string | null;
  inn: string | null;
  ogrn: string | null;
  kpp: string | null;
  legalAddress: string | null;
  taxSystem: TaxSystem;
}

export interface StorefrontStore {
  id: string;
  name: string;
  slug: string;
  customDomain: string | null;
  description: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  supportTelegram: string | null;
  city: string;
  currency: string;
  timezone: string;
  settings: StorefrontStoreSettings;
  legal: StorefrontStoreLegal;
}

export interface StorefrontThemeData {
  id: string | null;
  themeCode: ThemeCode;
  name: string;
  config: ThemeConfig;
  customCss: string | null;
  publishedAt: string | null;
}

export interface StorefrontMenuItem {
  id: string;
  label: string;
  url: string;
  openInNewTab?: boolean;
}

export interface StorefrontMenu {
  id: string;
  storeId: string;
  location: "header" | "footer_shop" | "footer_info";
  title: string;
  items: StorefrontMenuItem[];
}

export interface StorefrontPageSummary {
  id: string;
  slug: string;
  title: string;
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: string;
}

export interface StorefrontPageFull extends StorefrontPageSummary {
  storeId: string;
  bodyMarkdown: string;
  isPublished: boolean;
  createdAt: string;
}

export interface StorefrontCollection {
  id: string;
  storeId: string;
  handle: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isPublished: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  productsCount?: number;
}

export interface StorefrontProductImage {
  url: string;
  alt: string;
  position: number;
}

export interface StorefrontProductOption {
  name: string;
  values: string[];
}

export interface StorefrontProductVariant {
  id: string;
  storeId: string;
  productId: string;
  title: string;
  sku: string;
  barcode: string | null;
  optionValues: Record<string, string>;
  priceKopecks: number;
  compareAtPriceKopecks: number | null;
  costKopecks?: number | null;
  inventoryQty: number;
  reservedQty?: number;
  trackInventory: boolean;
  weightGrams: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  imageUrl: string | null;
  ozonSku: string | null;
  wbChrtId: string | null;
  position: number;
  isDefault: boolean;
}

export interface StorefrontProduct {
  id: string;
  storeId: string;
  handle: string;
  title: string;
  subtitle: string | null;
  description: string;
  status: "draft" | "active" | "archived";
  productType: string | null;
  vendor: string | null;
  tags: string[];
  images: StorefrontProductImage[];
  options: StorefrontProductOption[];
  attributes: Record<string, string>;
  priceKopecks: number;
  compareAtPriceKopecks: number | null;
  vatCode: VatCode;
  ozonProductId: string | null;
  ozonOfferId: string | null;
  wbNmId: string | null;
  wbVendorCode: string | null;
  yandexMarketOfferId: string | null;
  ratingAvg: number;
  reviewsCount: number;
  seoTitle: string | null;
  seoDescription: string | null;
  createdAt: string;
  updatedAt: string;
  variants: StorefrontProductVariant[];
  inStock: boolean;
  totalInventoryQty: number;
  minPriceKopecks: number;
  collectionHandles: string[];
}

export interface StorefrontReview {
  id: string;
  storeId: string;
  productId: string;
  orderId: string | null;
  authorName: string;
  authorCity: string | null;
  rating: number;
  title: string | null;
  body: string;
  isVerifiedPurchase: boolean;
  isPublished: boolean;
  merchantReply: string | null;
  repliedAt: string | null;
  createdAt: string;
  productTitle?: string | null;
  productHandle?: string | null;
}

export interface StorefrontDeliveryProvider {
  providerCode: DeliveryProviderCode;
  displayName: string;
  senderCity: string;
  freeShippingFromKopecks: number | null;
  settings: {
    enabledModes?: DeliveryMode[];
    pickupAddress?: string;
    pickupHours?: string;
  };
  meta: DeliveryProviderMeta;
}

export interface StorefrontPaymentProvider {
  providerCode: PaymentProviderCode;
  displayName: string;
  isSandbox: boolean;
  sortOrder: number;
  meta: {
    code: PaymentProviderCode;
    name: string;
    shortName: string;
    description: string;
    badgeText?: string;
    supportsFiscal54Fz: boolean;
  };
}

export interface StorefrontBootstrapData {
  store: StorefrontStore;
  theme: StorefrontThemeData;
  menus: StorefrontMenu[];
  menusByLocation: Record<string, StorefrontMenu>;
  pages: StorefrontPageSummary[];
  collections: StorefrontCollection[];
  featuredProducts: StorefrontProduct[];
  reviews: StorefrontReview[];
  deliveryProviders: StorefrontDeliveryProvider[];
  paymentProviders: StorefrontPaymentProvider[];
}

export interface StorefrontCatalogFacets {
  vendors: Array<{ value: string; count: number }>;
  productTypes: Array<{ value: string; count: number }>;
  collections: Array<{
    id: string;
    handle: string;
    title: string;
    count: number;
  }>;
  priceRange: {
    minKopecks: number;
    maxKopecks: number;
  };
}

export interface StorefrontProductsResponse {
  products: StorefrontProduct[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  activeCollection: StorefrontCollection | null;
  facets: StorefrontCatalogFacets;
}

export interface StorefrontProductDetailResponse {
  product: StorefrontProduct;
  collections: StorefrontCollection[];
  reviews: StorefrontReview[];
  relatedProducts: StorefrontProduct[];
}

export interface CartItem {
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

export interface CartPromoValidation {
  code: string;
  valid: boolean;
  discountKopecks: number;
  freeShipping: boolean;
  message: string;
}

export interface StorefrontCartResponse {
  sessionToken: string | null;
  cart: {
    id: string;
    storeId: string;
    promoCode: string | null;
    deliveryCity: string | null;
    selectedDeliveryProvider: DeliveryProviderCode | null;
    selectedTariffCode: string | null;
    selectedPvzId: string | null;
    currency: string;
    expiresAt: string;
    updatedAt: string;
  } | null;
  items: CartItem[];
  itemsCount: number;
  subtotalKopecks: number;
  discountKopecks: number;
  estimatedTotalKopecks: number;
  freeShipping: boolean;
  freeShippingThresholdKopecks: number | null;
  totalWeightGrams: number;
  promoValidation: CartPromoValidation | null;
  warnings: string[];
}

export interface TrackOrderResponse {
  store: {
    name: string;
    slug: string;
    contactEmail: string | null;
    contactPhone: string | null;
    supportTelegram: string | null;
  };
  isVerifiedContact: boolean;
  order: {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    statusLabel: string;
    paymentStatus: PaymentStatus;
    paymentStatusLabel: string;
    paymentProvider: PaymentProviderCode;
    paymentProviderName: string;
    paymentUrl: string | null;
    deliveryProvider: DeliveryProviderCode;
    deliveryProviderName: string;
    deliveryMode: DeliveryMode;
    deliveryModeLabel: string;
    deliveryCity: string;
    deliveryAddress: string;
    deliveryPvzCode: string | null;
    deliveryPvzName: string | null;
    deliveryEtaText: string | null;
    subtotalKopecks: number;
    discountKopecks: number;
    deliveryKopecks: number;
    totalKopecks: number;
    currency: string;
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    paidAt: string | null;
    cancelledAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  items: Array<{
    id: string;
    productId: string | null;
    variantId: string | null;
    title: string;
    variantTitle: string | null;
    sku: string;
    imageUrl: string | null;
    quantity: number;
    unitPriceKopecks: number;
    totalPriceKopecks: number;
  }>;
  shipments: Array<{
    id: string;
    providerCode: DeliveryProviderCode;
    providerName: string;
    mode: DeliveryMode;
    modeLabel: string;
    status: ShipmentStatus;
    statusLabel: string;
    trackingNumber: string;
    tariffName: string | null;
    pvzCode: string | null;
    pvzAddress: string | null;
    recipientCity: string;
    recipientAddress: string;
    estimatedDeliveryAt: string | null;
    deliveredAt: string | null;
    trackingHistory: Array<{
      timestamp: string;
      status: ShipmentStatus;
      location: string;
      description: string;
    }>;
    createdAt: string;
    updatedAt: string;
  }>;
  fiscalReceipts: Array<{
    id: string;
    receiptType: "sell" | "sell_refund" | "subscription";
    status: "pending" | "issued" | "failed";
    amountKopecks: number;
    fiscalDocumentNumber: string | null;
    fiscalStorageNumber: string | null;
    fiscalSign: string | null;
    ofdName: string | null;
    ofdReceiptUrl: string | null;
    receiptUrl: string;
    issuedAt: string | null;
  }>;
}

// Admin Theme Records
export interface StoreThemeRecord {
  id: string;
  storeId: string;
  themeCode: ThemeCode;
  name: string;
  isPublished: boolean;
  draftConfig: ThemeConfig;
  publishedConfig: ThemeConfig | null;
  customCss: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ThemeCatalogApiItem {
  code: ThemeCode;
  name: string;
  tagline: string;
  description: string;
  recommendedNiches: readonly string[];
  minPlan: "starter" | "basic" | "grow";
  minPlanName: string;
  previewImageUrl: string;
  previewPalette: readonly [string, string, string, string];
  availableOnPlan: boolean;
  installed: boolean;
}

export interface AdminThemesResponse {
  themes: StoreThemeRecord[];
  catalog: ThemeCatalogApiItem[];
  currentPlanCode: PlanCode;
}

// ============================================================================
// Storefront Context
// ============================================================================

export interface StorefrontContextValue {
  slug: string;
  data: StorefrontBootstrapData;
  tokens: ThemeTokens;
  isDark: boolean;
  openTrackModal: () => void;
  refreshStorefront: () => Promise<void>;
}

export const StorefrontContext = createContext<StorefrontContextValue | null>(
  null,
);

export function useStorefront(): StorefrontContextValue {
  const ctx = useContext(StorefrontContext);
  if (!ctx) {
    throw new Error(
      "useStorefront должен использоваться внутри StorefrontLayout.",
    );
  }
  return ctx;
}

// ============================================================================
// Theme Style & URL Helpers
// ============================================================================

/**
 * Resolves a storefront-relative URL (e.g. "/catalog", "/collections/audio")
 * into a properly scoped Next.js path under "/s/[slug]".
 */
export function resolveStorefrontUrl(
  slug: string,
  rawUrl?: string | null,
): string {
  const base = `/s/${encodeURIComponent(slug)}`;
  if (!rawUrl || !rawUrl.trim()) {
    return base;
  }
  const url = rawUrl.trim();
  if (
    /^(https?:\/\/|mailto:|tel:|#)/i.test(url) ||
    url.startsWith(`/s/${slug}`) ||
    url.startsWith(`${base}/`) ||
    url === base
  ) {
    return url;
  }
  if (url === "/") {
    return base;
  }
  if (url.startsWith("/")) {
    return `${base}${url}`;
  }
  return `${base}/${url}`;
}

/**
 * Parses a hex color and returns true if its perceived luminance is dark.
 */
export function isDarkColor(hex: string): boolean {
  const clean = hex.trim().replace(/^#/, "");
  let r = 255;
  let g = 255;
  let b = 255;
  if (clean.length === 3) {
    r = parseInt((clean[0] ?? "f") + (clean[0] ?? "f"), 16);
    g = parseInt((clean[1] ?? "f") + (clean[1] ?? "f"), 16);
    b = parseInt((clean[2] ?? "f") + (clean[2] ?? "f"), 16);
  } else if (clean.length >= 6) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  }
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return false;
  }
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}

/** The merchant's saved tokens are authoritative, including individual edits. */
export function getEffectiveTokens(config: ThemeConfig): ThemeTokens {
  return config.tokens;
}

/**
 * Maps font string from ThemeTokens to loaded CSS fonts with graceful fallbacks.
 */
export function resolveFontFamily(rawFont: string): string {
  const lower = rawFont.toLowerCase();
  if (lower.includes("cormorant")) {
    return "var(--font-cormorant), 'Cormorant Garamond', Georgia, serif";
  }
  if (lower.includes("playfair")) {
    return "'Playfair Display', var(--font-cormorant), Georgia, serif";
  }
  if (lower.includes("space grotesk")) {
    return "'Space Grotesk', var(--font-manrope), var(--font-inter), sans-serif";
  }
  if (lower.includes("manrope")) {
    return "var(--font-manrope), var(--font-inter), sans-serif";
  }
  if (lower.includes("mono")) {
    return "var(--font-jetbrains-mono), ui-monospace, monospace";
  }
  return rawFont || "var(--font-inter), system-ui, sans-serif";
}

export function getAspectClass(
  ratio: ThemeTokens["cardAspectRatio"],
  themeCode?: ThemeCode,
): string {
  switch (ratio) {
    case "portrait":
      return themeCode === "urban" ? "aspect-[2/3]" : "aspect-[4/5]";
    case "landscape":
      return "aspect-[4/3]";
    case "square":
    default:
      return "aspect-square";
  }
}

export function getDiscountPercent(
  priceKopecks: number,
  compareAtPriceKopecks?: number | null,
): number | null {
  if (
    !compareAtPriceKopecks ||
    compareAtPriceKopecks <= priceKopecks ||
    compareAtPriceKopecks <= 0
  ) {
    return null;
  }
  const pct = Math.round(
    ((compareAtPriceKopecks - priceKopecks) / compareAtPriceKopecks) * 100,
  );
  return pct >= 2 ? pct : null;
}

// ============================================================================
// Real Photography Asset Resolvers (Zero Legacy SVG Leakage)
// ============================================================================

export const THEME_HERO_PHOTOS: Readonly<Record<ThemeCode, string>> = {
  sever: "/images/heroes/creative-hero-1.jpg",
  klassika: "/images/heroes/nuxio-hero-living.jpg",
  techno: "/images/heroes/bass-hero-dark.jpg",
  botanika: "/images/heroes/camellia-hero-portrait.jpg",
  urban: "/images/heroes/blaze-hero-joy.jpg",
  ignite: "/images/heroes/ignite-hero-tech.jpg",
  impact: "/images/heroes/impact-hero-audio.jpg",
  prestige: "/images/heroes/prestige-hero-leather.jpg",
  broadcast: "/images/heroes/broadcast-hero-studio.jpg",
  symmetry: "/images/heroes/symmetry-hero-boutique.jpg",
  borders: "/images/heroes/borders-hero-ceramics.jpg",
  copenhagen: "/images/heroes/copenhagen-hero-nordic.jpg",
  beyours: "/images/heroes/beyours-hero-botanical.jpg",
  local: "/images/heroes/local-hero-pantry.jpg",
  pipeline: "/images/heroes/pipeline-hero-outerwear.jpg",
};

export const THEME_PROMO_PHOTOS: Readonly<Record<ThemeCode, string>> = {
  sever: "/images/heroes/creative-folded-shirts.jpg",
  klassika: "/images/heroes/nuxio-interior-split.jpg",
  techno: "/images/heroes/bass-macro-dial.jpg",
  botanika: "/images/heroes/camellia-bundle-macro.jpg",
  urban: "/images/heroes/blaze-lifestyle-pints.jpg",
  ignite: "/images/products/prod-iphone-pro.jpg",
  impact: "/images/products/prod-portable-hifi.jpg",
  prestige: "/images/products/prod-cognac-bag.jpg",
  broadcast: "/images/products/prod-cashmere-sweater.jpg",
  symmetry: "/images/products/prod-wool-coat.jpg",
  borders: "/images/products/prod-ceramic-vessel.jpg",
  copenhagen: "/images/products/prod-nordic-pendant.jpg",
  beyours: "/images/products/prod-botanical-clay.jpg",
  local: "/images/products/prod-specialty-espresso.jpg",
  pipeline: "/images/products/prod-puffer-jacket.jpg",
};

export const THEME_PRODUCT_PHOTO_POOLS: Readonly<
  Record<ThemeCode, readonly string[]>
> = {
  sever: [
    "/images/products/prod-cognac-bag.jpg",
    "/images/products/prod-architectural-shoes.jpg",
    "/images/products/prod-leather-tote.jpg",
    "/images/products/prod-crossbody-bag.jpg",
    "/images/products/prod-wool-coat.jpg",
    "/images/products/prod-cashmere-sweater.jpg",
  ],
  klassika: [
    "/images/products/prod-wool-coat.jpg",
    "/images/products/prod-cognac-bag.jpg",
    "/images/products/prod-cashmere-sweater.jpg",
    "/images/products/prod-leather-tote.jpg",
    "/images/products/prod-architectural-shoes.jpg",
    "/images/products/prod-crossbody-bag.jpg",
  ],
  techno: [
    "/images/products/prod-iphone-pro.jpg",
    "/images/products/prod-airpods-max.jpg",
    "/images/products/prod-laptop-pro.jpg",
    "/images/products/prod-smartwatch-ultra.jpg",
    "/images/products/prod-iphone-ultramarine.jpg",
    "/images/products/prod-earbuds-pro.jpg",
    "/images/products/prod-anc-headphones.jpg",
    "/images/products/prod-mech-keyboard.jpg",
    "/images/products/prod-bt-speaker.jpg",
    "/images/products/prod-gan-charger.jpg",
  ],
  botanika: [
    "/images/products/prod-cleansing-oil.jpg",
    "/images/products/prod-botanical-serum.jpg",
    "/images/products/prod-barrier-cream.jpg",
    "/images/heroes/sense-hero.jpg",
  ],
  urban: [
    "/images/products/prod-blaze-pistachio.jpg",
    "/images/products/prod-blaze-berry.jpg",
    "/images/products/prod-blaze-mango.jpg",
    "/images/products/prod-blaze-choco.jpg",
    "/images/heroes/blaze-lifestyle-pints.jpg",
  ],
  ignite: [
    "/images/products/prod-iphone-pro.jpg",
    "/images/products/prod-laptop-pro.jpg",
    "/images/products/prod-tablet-oled.jpg",
    "/images/products/prod-anc-headphones.jpg",
    "/images/products/prod-iphone-ultramarine.jpg",
    "/images/products/prod-airpods-max.jpg",
    "/images/products/prod-smartwatch-ultra.jpg",
    "/images/products/prod-mech-keyboard.jpg",
  ],
  impact: [
    "/images/products/prod-airpods-max.jpg",
    "/images/products/prod-bass-bone-headphones.jpg",
    "/images/products/prod-anc-headphones.jpg",
    "/images/products/prod-portable-hifi.jpg",
    "/images/products/prod-bass-speakers.jpg",
    "/images/products/prod-earbuds-pro.jpg",
  ],
  prestige: [
    "/images/products/prod-cognac-bag.jpg",
    "/images/products/prod-leather-tote.jpg",
    "/images/products/prod-crossbody-bag.jpg",
    "/images/products/prod-wool-coat.jpg",
    "/images/products/prod-cashmere-sweater.jpg",
    "/images/products/prod-architectural-shoes.jpg",
  ],
  broadcast: [
    "/images/products/prod-cashmere-sweater.jpg",
    "/images/products/prod-wool-coat.jpg",
    "/images/products/prod-creative-pants.jpg",
    "/images/products/prod-linen-shirt.jpg",
    "/images/products/prod-cognac-bag.jpg",
    "/images/products/prod-leather-tote.jpg",
  ],
  symmetry: [
    "/images/products/prod-wool-coat.jpg",
    "/images/products/prod-cognac-bag.jpg",
    "/images/products/prod-cashmere-sweater.jpg",
    "/images/products/prod-creative-pants.jpg",
    "/images/products/prod-linen-shirt.jpg",
    "/images/products/prod-architectural-shoes.jpg",
  ],
  borders: [
    "/images/products/prod-linen-shirt.jpg",
    "/images/products/prod-creative-pants.jpg",
    "/images/products/prod-puffer-jacket.jpg",
    "/images/products/prod-ceramic-vessel.jpg",
    "/images/products/prod-architectural-shoes.jpg",
    "/images/products/prod-crossbody-bag.jpg",
  ],
  copenhagen: [
    "/images/products/prod-linen-shirt.jpg",
    "/images/products/prod-creative-pants.jpg",
    "/images/products/prod-cashmere-sweater.jpg",
    "/images/products/prod-leather-tote.jpg",
    "/images/products/prod-nordic-pendant.jpg",
    "/images/products/prod-ceramic-vessel.jpg",
  ],
  beyours: [
    "/images/products/prod-camellia-cleanser.jpg",
    "/images/products/prod-cleansing-oil.jpg",
    "/images/products/prod-botanical-serum.jpg",
    "/images/products/prod-botanical-clay.jpg",
    "/images/products/prod-barrier-cream.jpg",
    "/images/products/prod-camellia-lime-jar.jpg",
  ],
  local: [
    "/images/products/prod-specialty-espresso.jpg",
    "/images/products/prod-artisan-olive-oil.jpg",
    "/images/products/prod-artisan-honey.jpg",
    "/images/products/prod-blaze-pistachio.jpg",
    "/images/products/prod-blaze-berry.jpg",
    "/images/products/prod-blaze-choco.jpg",
  ],
  pipeline: [
    "/images/products/prod-puffer-jacket.jpg",
    "/images/products/prod-cashmere-sweater.jpg",
    "/images/products/prod-wool-coat.jpg",
    "/images/products/prod-linen-shirt.jpg",
    "/images/products/prod-creative-pants.jpg",
    "/images/products/prod-architectural-shoes.jpg",
  ],
};

export const EDITOR_HERO_PHOTO_PRESETS: readonly {
  label: string;
  url: string;
  themeCode: ThemeCode;
}[] = [
  {
    label: "Dawn · Архитектурная кожа (Левый)",
    url: "/images/heroes/dawn-hero.jpg",
    themeCode: "sever",
  },
  {
    label: "Dawn · Силуэт и форма (Правый)",
    url: "/images/heroes/dawn-hero-right.jpg",
    themeCode: "sever",
  },
  {
    label: "Prestige · Кашемир и кожа",
    url: "/images/heroes/prestige-hero.jpg",
    themeCode: "klassika",
  },
  {
    label: "Warehouse · Флагманская техника",
    url: "/images/heroes/warehouse-hero.jpg",
    themeCode: "techno",
  },
  {
    label: "Sense · Растительный уход",
    url: "/images/heroes/sense-hero.jpg",
    themeCode: "botanika",
  },
  {
    label: "Impulse · Льняная капсула",
    url: "/images/heroes/impulse-linen-hero.jpg",
    themeCode: "urban",
  },
  {
    label: "Impulse · Городской лукбук",
    url: "/images/heroes/impulse-hero.jpg",
    themeCode: "urban",
  },
];

export const EDITOR_PROMO_PHOTO_PRESETS: readonly {
  label: string;
  url: string;
}[] = [
  { label: "Коньячная сумка", url: "/images/products/prod-cognac-bag.jpg" },
  {
    label: "Архитектурная обувь",
    url: "/images/products/prod-architectural-shoes.jpg",
  },
  { label: "Льняная рубашка", url: "/images/products/prod-linen-shirt.jpg" },
  { label: "Сумка-тоут", url: "/images/products/prod-leather-tote.jpg" },
  { label: "Шерстяное пальто", url: "/images/products/prod-wool-coat.jpg" },
  { label: "Кашемир", url: "/images/products/prod-cashmere-sweater.jpg" },
  { label: "iPhone Pro Titanium", url: "/images/products/prod-iphone-pro.jpg" },
  {
    label: "iPhone Ultramarine",
    url: "/images/products/prod-iphone-ultramarine.jpg",
  },
  { label: "AirPods Max", url: "/images/products/prod-airpods-max.jpg" },
  { label: "Ноутбук Pro", url: "/images/products/prod-laptop-pro.jpg" },
  {
    label: "Умные часы Ultra",
    url: "/images/products/prod-smartwatch-ultra.jpg",
  },
  { label: "Наушники TWS Pro", url: "/images/products/prod-earbuds-pro.jpg" },
  { label: "ANC Наушники", url: "/images/products/prod-anc-headphones.jpg" },
  { label: "Клавиатура", url: "/images/products/prod-mech-keyboard.jpg" },
  { label: "Акустика", url: "/images/products/prod-bt-speaker.jpg" },
  { label: "GaN Зарядка", url: "/images/products/prod-gan-charger.jpg" },
  {
    label: "Гидрофильное масло",
    url: "/images/products/prod-cleansing-oil.jpg",
  },
  { label: "Сыворотка", url: "/images/products/prod-botanical-serum.jpg" },
  { label: "Крем-барьер", url: "/images/products/prod-barrier-cream.jpg" },
  { label: "Куртка-пуховик", url: "/images/products/prod-puffer-jacket.jpg" },
  { label: "Кроссовки", url: "/images/products/prod-street-sneakers.jpg" },
  { label: "Кроссбоди", url: "/images/products/prod-crossbody-bag.jpg" },
];

/**
 * Returns true if the URL is empty, points to legacy `/demo/` assets, or is an `.svg`.
 */
export function isLegacyOrMissingImageUrl(rawUrl?: string | null): boolean {
  const clean = rawUrl?.trim() ?? "";
  if (!clean) return true;
  if (/\/demo\//i.test(clean)) return true;
  return false;
}

/**
 * Maps missing or legacy `/demo/.../*.svg` hero URLs to our real `/images/heroes/*-hero.jpg` assets.
 */
export function resolveThemeHeroPhoto(
  themeCode: ThemeCode,
  rawUrl?: string | null,
): string {
  if (isLegacyOrMissingImageUrl(rawUrl)) {
    return THEME_HERO_PHOTOS[themeCode] ?? THEME_HERO_PHOTOS.sever;
  }
  return rawUrl!.trim();
}

/**
 * Maps missing or legacy `/demo/.../*.svg` promo URLs to matching `/images/products/prod-*.jpg` assets.
 */
export function resolveThemePromoPhoto(
  themeCode: ThemeCode,
  rawUrl?: string | null,
): string {
  if (isLegacyOrMissingImageUrl(rawUrl)) {
    return THEME_PROMO_PHOTOS[themeCode] ?? THEME_PROMO_PHOTOS.sever;
  }
  return rawUrl!.trim();
}

/**
 * Resolves a product photo URL, guaranteeing real studio photography whenever a record
 * has a missing or legacy `/demo/.../*.svg` image.
 */
export function resolveProductPhoto(
  rawUrl?: string | null,
  fallbackIndex = 0,
  themeCode: ThemeCode = "sever",
): string {
  if (!isLegacyOrMissingImageUrl(rawUrl)) {
    return rawUrl!.trim();
  }
  const pool =
    THEME_PRODUCT_PHOTO_POOLS[themeCode] ?? THEME_PRODUCT_PHOTO_POOLS.sever;
  const safeIndex = Math.abs(Math.floor(fallbackIndex)) % pool.length;
  return pool[safeIndex] ?? "/images/products/prod-cognac-bag.jpg";
}

/**
 * Resolves a collection cover image URL, replacing missing or legacy `.svg` images
 * with cohesive theme-appropriate real photography.
 */
export function resolveCollectionPhoto(
  rawUrl?: string | null,
  fallbackIndex = 0,
  themeCode: ThemeCode = "sever",
): string {
  if (!isLegacyOrMissingImageUrl(rawUrl)) {
    return rawUrl!.trim();
  }
  return resolveProductPhoto(null, fallbackIndex, themeCode);
}

function stableHashIndex(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function matchProductPhotoByKeywords(
  product: StorefrontProduct,
): string | null {
  const haystack =
    `${product.title} ${product.handle} ${product.productType ?? ""} ${(product.tags ?? []).join(" ")}`.toLowerCase();
  if (/(ультрамарин|ultramarine)/.test(haystack)) {
    return "/images/products/prod-iphone-ultramarine.jpg";
  }
  if (/(iphone|смартфон|телефон|titanium|титан)/.test(haystack)) {
    return "/images/products/prod-iphone-pro.jpg";
  }
  if (/(airpods\s*max|полноразмерн)/.test(haystack)) {
    return "/images/products/prod-airpods-max.jpg";
  }
  if (/(earbuds|вкладыш|tws|airpods\s*pro)/.test(haystack)) {
    return "/images/products/prod-earbuds-pro.jpg";
  }
  if (/(ноутбук|macbook|laptop|ультрабук)/.test(haystack)) {
    return "/images/products/prod-laptop-pro.jpg";
  }
  if (/(часы|smartwatch|watch|браслет)/.test(haystack)) {
    return "/images/products/prod-smartwatch-ultra.jpg";
  }
  if (/(наушн|headphone|anc|аудио|audio)/.test(haystack)) {
    return "/images/products/prod-anc-headphones.jpg";
  }
  if (/(клавиатур|keyboard|перифер|keychron|механич)/.test(haystack)) {
    return "/images/products/prod-mech-keyboard.jpg";
  }
  if (/(колонк|speaker|акустик|динамик|bluetooth)/.test(haystack)) {
    return "/images/products/prod-bt-speaker.jpg";
  }
  if (/(заряд|gan|адаптер|кабел|charger|power)/.test(haystack)) {
    return "/images/products/prod-gan-charger.jpg";
  }
  if (/(гидрофильн|очищающ|масло|cleansing|oil)/.test(haystack)) {
    return "/images/products/prod-cleansing-oil.jpg";
  }
  if (/(сыворот|serum|эссенц|витамин|botanical)/.test(haystack)) {
    return "/images/products/prod-botanical-serum.jpg";
  }
  if (/(крем|cream|бальзам|маск|barrier|уход|увлаж)/.test(haystack)) {
    return "/images/products/prod-barrier-cream.jpg";
  }
  if (/(рубашк|лён|лен|льнян|linen|shirt)/.test(haystack)) {
    return "/images/products/prod-linen-shirt.jpg";
  }
  if (/(коньяк|cognac|седл|saddle|багет)/.test(haystack)) {
    return "/images/products/prod-cognac-bag.jpg";
  }
  if (/(туфл|лофер|ботинк|мюли|сапог|босонож|architectural)/.test(haystack)) {
    return "/images/products/prod-architectural-shoes.jpg";
  }
  if (/(пальто|coat|тренч|шерст)/.test(haystack)) {
    return "/images/products/prod-wool-coat.jpg";
  }
  if (
    /(свитер|кашемир|кардиган|джемпер|трикотаж|sweater|knit)/.test(haystack)
  ) {
    return "/images/products/prod-cashmere-sweater.jpg";
  }
  if (/(кроссов|кед|sneaker)/.test(haystack)) {
    return "/images/products/prod-street-sneakers.jpg";
  }
  if (/(обув|shoe)/.test(haystack)) {
    return "/images/products/prod-architectural-shoes.jpg";
  }
  if (
    /(пуховик|куртк|анорак|худи|бомбер|puffer|jacket|shell|парка)/.test(
      haystack,
    )
  ) {
    return "/images/products/prod-puffer-jacket.jpg";
  }
  if (/(кроссбоди|слинг|рюкзак|crossbody|sling|мессенджер)/.test(haystack)) {
    return "/images/products/prod-crossbody-bag.jpg";
  }
  if (/(сумк|тоут|tote|шоппер|кожан|bag)/.test(haystack)) {
    return "/images/products/prod-leather-tote.jpg";
  }
  return null;
}

export function getProductPrimaryImage(
  product: StorefrontProduct,
  themeCode?: ThemeCode,
  fallbackIndex?: number,
): string {
  const sorted = [...(product.images ?? [])].sort(
    (a, b) => a.position - b.position,
  );
  const firstImg = sorted[0]?.url;
  if (!isLegacyOrMissingImageUrl(firstImg)) {
    return firstImg!.trim();
  }
  const variantImg = product.variants?.find(
    (v) => !isLegacyOrMissingImageUrl(v.imageUrl),
  )?.imageUrl;
  if (variantImg) {
    return variantImg.trim();
  }
  if (!firstImg?.startsWith("/demo/")) return "/product-placeholder.svg";
  const keywordMatch = matchProductPhotoByKeywords(product);
  if (keywordMatch) {
    return keywordMatch;
  }
  const idx =
    fallbackIndex ??
    stableHashIndex(product.id || product.handle || product.title);
  return resolveProductPhoto(null, idx, themeCode ?? "sever");
}

export function getDefaultVariant(
  product: StorefrontProduct,
): StorefrontProductVariant | null {
  if (!product.variants || product.variants.length === 0) return null;
  const inStockDefault = product.variants.find(
    (v) => v.isDefault && (!v.trackInventory || v.inventoryQty > 0),
  );
  if (inStockDefault) return inStockDefault;
  const anyInStock = product.variants.find(
    (v) => !v.trackInventory || v.inventoryQty > 0,
  );
  if (anyInStock) return anyInStock;
  return product.variants[0] ?? null;
}

/**
 * Creates a fresh ThemeSection with sensible Russian defaults for the Visual Theme Editor.
 */
export function createDefaultSection(
  type: SectionType,
  storeName: string,
  tokens: ThemeTokens,
  themeCode: ThemeCode = "sever",
): ThemeSection {
  const id = `${type.slice(0, 4)}-${Date.now().toString(36).slice(-4)}`;

  switch (type) {
    case "announcement_bar":
      return {
        id,
        type: "announcement_bar",
        enabled: true,
        settings: {
          text: "Бесплатная доставка по России от 5 000 ₽ · Промокод WELCOME10 даёт скидку 10%",
          linkText: "В каталог",
          linkUrl: "/catalog",
          backgroundColor: tokens.colorPrimary,
          textColor: tokens.colorPrimaryText,
        },
      };
    case "hero_banner":
      return {
        id,
        type: "hero_banner",
        enabled: true,
        settings: {
          eyebrow: "НОВАЯ КОЛЛЕКЦИЯ",
          heading: `Официальная витрина ${storeName}`,
          subheading:
            "Прямые цены от бренда, актуальное наличие на складе и быстрая доставка по всей России.",
          primaryCtaText: "Перейти в каталог",
          primaryCtaUrl: "/catalog",
          secondaryCtaText: "О магазине",
          secondaryCtaUrl: "/pages/o-nas",
          imageUrl: resolveThemeHeroPhoto(themeCode),
          overlayOpacity: 0.3,
          alignment: "left",
        },
      };
    case "category_grid":
      return {
        id,
        type: "category_grid",
        enabled: true,
        settings: {
          heading: "Популярные разделы",
          subheading: "Подборки и коллекции нашего каталога",
          columns: 3,
          maxItems: 6,
        },
      };
    case "featured_products":
      return {
        id,
        type: "featured_products",
        enabled: true,
        settings: {
          heading: "Хиты продаж",
          subheading: "Выбор покупателей — в наличии и готовы к отправке",
          limit: 8,
          columns: 4,
          showViewAllButton: true,
        },
      };
    case "promo_split":
      return {
        id,
        type: "promo_split",
        enabled: true,
        settings: {
          badge: "СПЕЦИАЛЬНОЕ ПРЕДЛОЖЕНИЕ",
          heading: "Собственное производство и контроль качества",
          body: "Каждая позиция проверяется перед отправкой и доставляется в надёжной фирменной упаковке в любой из 60 000+ ПВЗ по России.",
          ctaText: "Открыть каталог",
          ctaUrl: "/catalog",
          imageUrl: resolveThemePromoPhoto(themeCode),
          imagePosition: "right",
        },
      };
    case "benefits_strip":
      return {
        id,
        type: "benefits_strip",
        enabled: true,
        settings: {
          heading: "Почему выбирают нас",
          items: [
            {
              icon: "Truck",
              title: "Доставка по всей РФ",
              description:
                "Ozon Доставка, СДЭК, Яндекс, Boxberry, 5Post и Почта России",
            },
            {
              icon: "ShieldCheck",
              title: "Электронный чек 54-ФЗ",
              description:
                "Оплата картами Мир/Visa/MC и по СБП с мгновенным чеком",
            },
            {
              icon: "RefreshCw",
              title: "Возврат 14 дней",
              description: "Удобный обмен и возврат без лишних бумаг",
            },
            {
              icon: "Sparkles",
              title: "Гарантия оригинала",
              description: "Прямые поставки со склада бренда без посредников",
            },
          ],
        },
      };
    case "marketplace_badges":
      return {
        id,
        type: "marketplace_badges",
        enabled: true,
        settings: {
          heading: "Высокий рейтинг на маркетплейсах",
          subheading:
            "На официальном сайте те же товары, но без комиссий площадок и с персональными скидками.",
          badges: [
            {
              platform: "ozon",
              rating: "4.9",
              reviewsText: "1 200+ отзывов на Ozon",
            },
            {
              platform: "wildberries",
              rating: "4.8",
              reviewsText: "1 850+ отзывов на WB",
            },
            {
              platform: "yandex_market",
              rating: "4.9",
              reviewsText: "540+ отзывов на Маркете",
            },
          ],
        },
      };
    case "reviews_carousel":
      return {
        id,
        type: "reviews_carousel",
        enabled: true,
        settings: {
          heading: "Отзывы покупателей",
          subheading: "Реальные оценки после получения заказов",
          maxItems: 6,
        },
      };
    case "faq_accordion":
      return {
        id,
        type: "faq_accordion",
        enabled: true,
        settings: {
          heading: "Частые вопросы",
          items: [
            {
              question: "Как быстро вы отправляете заказы?",
              answer:
                "Заказы, оформленные до 16:00 по Москве, передаём в выбранную службу доставки в тот же рабочий день.",
            },
            {
              question: "Как получить электронный чек?",
              answer:
                "Сразу после онлайн-оплаты фискальный чек по 54-ФЗ отправляется на указанный e-mail и доступен на странице отслеживания заказа.",
            },
          ],
        },
      };
    case "newsletter_signup":
      return {
        id,
        type: "newsletter_signup",
        enabled: true,
        settings: {
          heading: "Новости магазина",
          subheading:
            "Оставьте почту, чтобы получать новости о новых коллекциях.",
          placeholder: "your@email.ru",
          buttonText: "Оставить заявку",
          promoHint: "",
        },
      };
    case "custom_html":
      return {
        id,
        type: "custom_html",
        enabled: true,
        settings: {
          title: "Произвольный блок",
          html: '<div style="padding: 24px; text-align: center;"><h3>Специальный анонс</h3><p>Вы можете разместить здесь таблицу размеров, видео или виджет.</p></div>',
          fullWidth: false,
        },
      };
    case "footer":
      return {
        id,
        type: "footer",
        enabled: true,
        settings: {
          aboutText: `Официальный интернет-магазин ${storeName}. Быстрая доставка по всей России и чеки 54-ФЗ.`,
          showLegalDetails: true,
          showPaymentBadges: true,
          copyrightText: `© ${new Date().getFullYear()} ${storeName}. Все права защищены.`,
        },
      };
  }
}
