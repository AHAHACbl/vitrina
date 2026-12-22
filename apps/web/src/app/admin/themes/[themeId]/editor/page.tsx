"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ShopStyles } from "@/components/storefront/ShopContent";
import { BANNER_LAYOUTS, DEFAULT_LAYOUTS } from "@vitrina/shared";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Columns2,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  Mail,
  Megaphone,
  MessageSquareQuote,
  Monitor,
  Package,
  Palette,
  PanelBottom,
  PanelTop,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Tablet,
  Trash2,
  Truck,
  Undo2,
  X,
} from "lucide-react";
import {
  formatCountRu,
  formatRub,
  SECTION_TYPE_LABELS_RU,
  SECTION_TYPES,
  THEME_CATALOG,
  themeConfigSchema,
  type SectionType,
  type ThemeConfig,
  type ThemeSection,
  type ThemeTokens,
} from "@vitrina/shared";
import { ApiError, apiGet, apiPost, apiPut } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Button, EmptyState, PageLoader, useToast } from "@/components/ui";
import {
  AnnouncementBarView,
  StorefrontFooter,
  StorefrontHeader,
  StorefrontProductCard,
} from "@/components/storefront/StorefrontShell";
import { ThemeRenderer } from "@/components/storefront/ThemeRenderer";
import {
  createDefaultSection,
  EDITOR_HERO_PHOTO_PRESETS,
  EDITOR_PROMO_PHOTO_PRESETS,
  getDefaultVariant,
  getDiscountPercent,
  getEffectiveTokens,
  getProductPrimaryImage,
  isLegacyOrMissingImageUrl,
  resolveFontFamily,
  resolveThemeHeroPhoto,
  resolveThemePromoPhoto,
  type StorefrontBootstrapData,
  type StorefrontProduct,
  type StorefrontProductsResponse,
  type StoreThemeRecord,
} from "@/components/storefront/types";

type EditorTab = "sections" | "design" | "seo" | "css";
type ViewportMode = "desktop" | "tablet" | "mobile";
type PageTemplate = "home" | "catalog" | "product";

const HEADER_DRILL_ID = "__header__";

interface SingleThemeApiResponse {
  theme: StoreThemeRecord;
}

interface EditorHistoryEntry {
  config: ThemeConfig;
  customCss: string;
}

const HEADING_FONT_OPTIONS = [
  {
    value: "'Manrope', 'Inter', system-ui, sans-serif",
    label: "Manrope (Современный Sans)",
  },
  {
    value: "'Cormorant Garamond', Georgia, serif",
    label: "Cormorant Garamond (Редакционный Serif)",
  },
  {
    value: "'Playfair Display', Georgia, serif",
    label: "Playfair Display (Элегантный Serif)",
  },
  {
    value: "'Space Grotesk', 'Inter', system-ui, sans-serif",
    label: "Space Grotesk (Геометрический)",
  },
  {
    value: "'Inter', system-ui, sans-serif",
    label: "Inter (Универсальный Sans)",
  },
];

const BODY_FONT_OPTIONS = [
  { value: "'Inter', system-ui, sans-serif", label: "Inter" },
  { value: "'Manrope', 'Inter', system-ui, sans-serif", label: "Manrope" },
  {
    value: "'Cormorant Garamond', Georgia, serif",
    label: "Cormorant Garamond",
  },
  { value: "'JetBrains Mono', monospace", label: "JetBrains Mono" },
];

const BENEFIT_ICON_OPTIONS = [
  { value: "Truck", label: "Грузовик (Доставка)" },
  { value: "ShieldCheck", label: "Щит (Гарантия / 54-ФЗ)" },
  { value: "RefreshCw", label: "Возврат (14 дней)" },
  { value: "Sparkles", label: "Искры (Премиум / Примерка)" },
  { value: "Zap", label: "Молния (Экспресс)" },
  { value: "Flame", label: "Огонь (Дроп / Хит)" },
  { value: "Cpu", label: "Чип (Техника)" },
  { value: "CreditCard", label: "Карта (Оплата)" },
  { value: "Headphones", label: "Наушники (Поддержка)" },
  { value: "Leaf", label: "Лист (Органика)" },
  { value: "Gift", label: "Подарок (Упаковка)" },
  { value: "Award", label: "Медаль (Качество)" },
  { value: "Heart", label: "Сердце (Забота)" },
];

const COLOR_FIELDS: readonly { key: keyof ThemeTokens; label: string }[] = [
  { key: "colorBg", label: "Фон страницы" },
  { key: "colorSurface", label: "Поверхность карточек" },
  { key: "colorText", label: "Основной текст" },
  { key: "colorMuted", label: "Вторичный текст" },
  { key: "colorPrimary", label: "Основной цвет (CTA)" },
  { key: "colorPrimaryText", label: "Текст на CTA" },
  { key: "colorAccent", label: "Акцент / Бейджи" },
  { key: "colorBorder", label: "Линии и границы" },
];

const SECTION_SHORT_LABELS: Readonly<Record<SectionType, string>> = {
  announcement_bar: "Полоса анонса",
  hero_banner: "Главный баннер",
  category_grid: "Сетка коллекций",
  featured_products: "Избранные товары",
  promo_split: "Промо-блок",
  benefits_strip: "Преимущества",
  marketplace_badges: "Бейджи Ozon / WB",
  reviews_carousel: "Отзывы покупателей",
  faq_accordion: "Частые вопросы",
  newsletter_signup: "Подписка на рассылку",
  custom_html: "HTML-блок",
  footer: "Подвал сайта",
};

const SECTION_ICONS: Readonly<
  Record<SectionType, React.ComponentType<{ className?: string }>>
> = {
  announcement_bar: Megaphone,
  hero_banner: ImageIcon,
  category_grid: LayoutGrid,
  featured_products: ShoppingBag,
  promo_split: Columns2,
  benefits_strip: Sparkles,
  marketplace_badges: Award,
  reviews_carousel: MessageSquareQuote,
  faq_accordion: HelpCircle,
  newsletter_signup: Mail,
  custom_html: Code2,
  footer: PanelBottom,
};

// ============================================================================
// Live Catalog Template Preview
// ============================================================================

function CatalogTemplatePreview({
  storefrontData,
  products,
  config,
  tokens,
  viewport,
  selectedHeader,
  onSelectHeader,
}: {
  storefrontData: StorefrontBootstrapData;
  products: StorefrontProduct[];
  config: ThemeConfig;
  tokens: ThemeTokens;
  viewport: ViewportMode;
  selectedHeader: boolean;
  onSelectHeader: () => void;
}) {
  const [activeCollection, setActiveCollection] = useState<string>("all");
  const isMobileVp = viewport === "mobile";
  const isTabletVp = viewport === "tablet";
  const themeCode = config.themeCode;

  const announcementSec = config.sections.find(
    (s): s is Extract<ThemeSection, { type: "announcement_bar" }> =>
      s.type === "announcement_bar" && s.enabled,
  );
  const footerSec = config.sections.find(
    (s): s is Extract<ThemeSection, { type: "footer" }> =>
      s.type === "footer" && s.enabled,
  );

  const filteredProducts = useMemo(() => {
    if (activeCollection === "all") return products;
    return products.filter((p) =>
      p.collectionHandles?.includes(activeCollection),
    );
  }, [products, activeCollection]);

  const gridColsClass = isMobileVp
    ? "grid-cols-1"
    : isTabletVp
      ? "grid-cols-2"
      : themeCode === "klassika" || themeCode === "botanika"
        ? "grid-cols-2 lg:grid-cols-3"
        : "grid-cols-2 md:grid-cols-3 lg:grid-cols-4";

  return (
    <div
      className="min-h-[680px] flex flex-col"
      style={{
        backgroundColor: tokens.colorBg,

        color: tokens.colorText,
        fontFamily: resolveFontFamily(tokens.fontBody),
      }}
    >
      {announcementSec ? (
        <AnnouncementBarView
          slug={storefrontData.store.slug}
          themeCode={themeCode}
          tokens={tokens}
          settings={announcementSec.settings}
          previewMode
          previewViewport={viewport}
        />
      ) : null}

      <StorefrontHeader
        store={storefrontData.store}
        config={config}
        tokens={tokens}
        menusByLocation={storefrontData.menusByLocation}
        previewMode
        previewViewport={viewport}
        selectedHeader={selectedHeader}
        onSelectHeader={onSelectHeader}
      />

      <div
        className={`mx-auto w-full flex-1 ${
          isMobileVp ? "px-4 py-6" : "px-4 sm:px-6 py-8 sm:py-10"
        }`}
        style={{ maxWidth: tokens.containerMaxWidth }}
      >
        {/* Catalog Header */}
        <div
          className={`flex flex-col gap-3 pb-5 mb-6 ${
            themeCode === "klassika" || themeCode === "botanika"
              ? "text-center items-center"
              : isMobileVp
                ? ""
                : "sm:flex-row sm:items-end sm:justify-between"
          }`}
          style={{ borderBottom: `1px solid ${tokens.colorBorder}` }}
        >
          <div>
            <h1
              className={
                themeCode === "urban"
                  ? `${isMobileVp ? "text-2xl" : "text-2xl sm:text-4xl"} font-black uppercase tracking-tight`
                  : themeCode === "klassika"
                    ? `${isMobileVp ? "text-3xl" : "text-3xl sm:text-4xl"} font-normal tracking-[0.04em]`
                    : `${isMobileVp ? "text-2xl" : "text-2xl sm:text-3xl"} font-semibold tracking-tight`
              }
              style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
            >
              Каталог товаров
            </h1>
            <p
              className="mt-1 text-xs sm:text-sm"
              style={{ color: tokens.colorMuted }}
            >
              {formatCountRu(filteredProducts.length, [
                "товар",
                "товара",
                "товаров",
              ])}{" "}
              в наличии
            </p>
          </div>

          {/* Collection Filter Chips */}
          {storefrontData.collections.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveCollection("all")}
                className="px-3 py-1.5 text-xs font-medium transition-colors"
                style={{
                  backgroundColor:
                    activeCollection === "all"
                      ? tokens.colorPrimary
                      : tokens.colorSurface,
                  color:
                    activeCollection === "all"
                      ? tokens.colorPrimaryText
                      : tokens.colorText,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusButton,
                }}
              >
                Все
              </button>
              {storefrontData.collections.slice(0, 5).map((col) => {
                const active = activeCollection === col.handle;
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => setActiveCollection(col.handle)}
                    className="px-3 py-1.5 text-xs font-medium transition-colors"
                    style={{
                      backgroundColor: active
                        ? tokens.colorPrimary
                        : tokens.colorSurface,
                      color: active
                        ? tokens.colorPrimaryText
                        : tokens.colorText,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: tokens.radiusButton,
                    }}
                  >
                    {col.title}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div
            className="p-10 text-center text-sm"
            style={{
              border: `1px dashed ${tokens.colorBorder}`,
              borderRadius: tokens.radiusCard,
              color: tokens.colorMuted,
            }}
          >
            В выбранной коллекции пока нет активных товаров.
          </div>
        ) : (
          <div
            className={`grid ${
              themeCode === "techno"
                ? "gap-3"
                : themeCode === "sever"
                  ? "gap-x-4 gap-y-8"
                  : "gap-5"
            } ${gridColsClass}`}
          >
            {filteredProducts.map((product, idx) => (
              <StorefrontProductCard
                key={product.id}
                slug={storefrontData.store.slug}
                product={product}
                themeCode={themeCode}
                tokens={tokens}
                previewMode
                fallbackIndex={idx}
              />
            ))}
          </div>
        )}
      </div>

      <StorefrontFooter
        store={storefrontData.store}
        themeCode={themeCode}
        tokens={tokens}
        menusByLocation={storefrontData.menusByLocation}
        pages={storefrontData.pages}
        settings={footerSec?.settings}
        previewMode
        previewViewport={viewport}
      />
    </div>
  );
}

// ============================================================================
// Live Product Detail Template Preview
// ============================================================================

function ProductTemplatePreview({
  storefrontData,
  products,
  config,
  tokens,
  viewport,
  selectedHeader,
  onSelectHeader,
}: {
  storefrontData: StorefrontBootstrapData;
  products: StorefrontProduct[];
  config: ThemeConfig;
  tokens: ThemeTokens;
  viewport: ViewportMode;
  selectedHeader: boolean;
  onSelectHeader: () => void;
}) {
  const [productIdx, setProductIdx] = useState(0);
  const product = products[productIdx] ?? products[0] ?? null;
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null,
  );
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const isMobileVp = viewport === "mobile";
  const isCompactVp = viewport === "mobile" || viewport === "tablet";
  const themeCode = config.themeCode;

  const announcementSec = config.sections.find(
    (s): s is Extract<ThemeSection, { type: "announcement_bar" }> =>
      s.type === "announcement_bar" && s.enabled,
  );
  const footerSec = config.sections.find(
    (s): s is Extract<ThemeSection, { type: "footer" }> =>
      s.type === "footer" && s.enabled,
  );

  const activeVariant = useMemo(() => {
    if (!product) return null;
    if (selectedVariantId) {
      const found = product.variants.find((v) => v.id === selectedVariantId);
      if (found) return found;
    }
    return getDefaultVariant(product);
  }, [product, selectedVariantId]);

  const gallery = useMemo(() => {
    if (!product) return [];
    const imgs = [...(product.images ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((i) => i.url)
      .filter((u) => !isLegacyOrMissingImageUrl(u));
    if (imgs.length > 0) return imgs;
    const primary = getProductPrimaryImage(product, themeCode, productIdx);
    return primary ? [primary] : [];
  }, [product, themeCode, productIdx]);

  const currentImg = gallery[activeImageIdx] ?? gallery[0] ?? null;
  const priceKopecks =
    activeVariant?.priceKopecks ??
    product?.minPriceKopecks ??
    product?.priceKopecks ??
    0;
  const compareAt =
    activeVariant?.compareAtPriceKopecks ??
    product?.compareAtPriceKopecks ??
    null;
  const discountPct = getDiscountPercent(priceKopecks, compareAt);
  const attrEntries = Object.entries(product?.attributes ?? {}).slice(0, 6);

  return (
    <div
      className="min-h-[680px] flex flex-col"
      style={{
        backgroundColor: tokens.colorBg,

        color: tokens.colorText,
        fontFamily: resolveFontFamily(tokens.fontBody),
      }}
    >
      {announcementSec ? (
        <AnnouncementBarView
          slug={storefrontData.store.slug}
          themeCode={themeCode}
          tokens={tokens}
          settings={announcementSec.settings}
          previewMode
          previewViewport={viewport}
        />
      ) : null}

      <StorefrontHeader
        store={storefrontData.store}
        config={config}
        tokens={tokens}
        menusByLocation={storefrontData.menusByLocation}
        previewMode
        previewViewport={viewport}
        selectedHeader={selectedHeader}
        onSelectHeader={onSelectHeader}
      />

      <div
        className={`mx-auto w-full flex-1 ${
          isMobileVp ? "px-4 py-6" : "px-4 sm:px-6 py-8 sm:py-10"
        }`}
        style={{ maxWidth: tokens.containerMaxWidth }}
      >
        {!product ? (
          <div
            className="p-10 text-center text-sm"
            style={{
              border: `1px dashed ${tokens.colorBorder}`,
              borderRadius: tokens.radiusCard,
              color: tokens.colorMuted,
            }}
          >
            Добавьте хотя бы один товар, чтобы просмотреть шаблон карточки
            товара.
          </div>
        ) : (
          <>
            {/* Mini product switcher in preview when multiple products exist */}
            {products.length > 1 ? (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span style={{ color: tokens.colorMuted }}>
                  Главная / Каталог / {product.title}
                </span>
                <div className="flex items-center gap-1.5">
                  <span style={{ color: tokens.colorMuted }}>Товар:</span>
                  <div className="relative">
                    <select
                      value={productIdx}
                      onChange={(e) => {
                        setProductIdx(Number(e.target.value));
                        setSelectedVariantId(null);
                        setActiveImageIdx(0);
                      }}
                      className="vitrina-select rounded border pl-2.5 pr-7 py-1 text-xs cursor-pointer"
                      style={{
                        backgroundColor: tokens.colorSurface,
                        borderColor: tokens.colorBorder,
                        color: tokens.colorText,
                      }}
                    >
                      {products.slice(0, 8).map((p, idx) => (
                        <option key={p.id} value={idx}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2"
                      style={{ color: tokens.colorMuted }}
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {/* Split Product Detail Layout */}
            <div
              className={`grid grid-cols-1 gap-8 ${
                isCompactVp ? "" : "lg:grid-cols-12"
              }`}
            >
              {/* Left: Gallery */}
              <div className={isCompactVp ? "" : "lg:col-span-6 space-y-3"}>
                <div
                  className={`relative overflow-hidden ${
                    themeCode === "klassika" || themeCode === "urban"
                      ? "aspect-[3/4]"
                      : themeCode === "botanika"
                        ? "aspect-[4/5]"
                        : "aspect-square"
                  }`}
                  style={{
                    backgroundColor: tokens.colorSurface,
                    border:
                      themeCode === "sever"
                        ? "none"
                        : `1px solid ${tokens.colorBorder}`,
                    borderRadius:
                      themeCode === "botanika" ? "24px" : tokens.radiusCard,
                  }}
                >
                  {currentImg ? (
                    <img
                      src={currentImg}
                      alt={product.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center opacity-20">
                      <Package className="h-14 w-14" />
                    </div>
                  )}
                  {discountPct ? (
                    <span
                      className="absolute left-3 top-3 px-2.5 py-1 text-xs font-bold tabular-nums"
                      style={{
                        backgroundColor:
                          themeCode === "techno" || themeCode === "urban"
                            ? "#E11D48"
                            : tokens.colorPrimary,
                        color: "#FFFFFF",
                        borderRadius:
                          themeCode === "botanika"
                            ? "9999px"
                            : tokens.radiusButton,
                      }}
                    >
                      −{discountPct}%
                    </span>
                  ) : null}
                </div>

                {gallery.length > 1 ? (
                  <div className="flex gap-2 overflow-x-auto pt-2">
                    {gallery.slice(0, 5).map((imgUrl, idx) => (
                      <button
                        key={`${imgUrl}-${idx}`}
                        type="button"
                        onClick={() => setActiveImageIdx(idx)}
                        className="h-16 w-16 shrink-0 overflow-hidden transition-opacity"
                        style={{
                          border:
                            idx === activeImageIdx
                              ? `2px solid ${tokens.colorPrimary}`
                              : `1px solid ${tokens.colorBorder}`,
                          borderRadius:
                            themeCode === "botanika"
                              ? "12px"
                              : tokens.radiusCard,
                        }}
                      >
                        <img
                          src={imgUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Right: Buy Box & Attributes */}
              <div
                className={`${isCompactVp ? "" : "lg:col-span-6"} space-y-5`}
              >
                <div className="space-y-2">
                  {product.vendor || product.productType ? (
                    <p
                      className="text-[11px] font-semibold uppercase tracking-[0.16em]"
                      style={{ color: tokens.colorMuted }}
                    >
                      {product.vendor || product.productType}
                    </p>
                  ) : null}

                  <h1
                    className={
                      themeCode === "urban"
                        ? `${isMobileVp ? "text-2xl" : "text-2xl sm:text-3xl"} font-black uppercase tracking-tight`
                        : themeCode === "klassika"
                          ? `${isMobileVp ? "text-3xl" : "text-3xl sm:text-4xl"} font-normal leading-tight`
                          : `${isMobileVp ? "text-2xl" : "text-2xl sm:text-3xl"} font-semibold tracking-tight leading-tight`
                    }
                    style={{
                      fontFamily: resolveFontFamily(tokens.fontHeading),
                    }}
                  >
                    {product.title}
                  </h1>

                  {/* Rating & SKU */}
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {product.ratingAvg > 0 ? (
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {product.ratingAvg.toFixed(1)}
                        {product.reviewsCount > 0
                          ? ` (${product.reviewsCount})`
                          : ""}
                      </span>
                    ) : null}
                    {activeVariant?.sku ? (
                      <span
                        className="font-mono text-[11px]"
                        style={{ color: tokens.colorMuted }}
                      >
                        SKU: {activeVariant.sku}
                      </span>
                    ) : null}
                    <span
                      className="inline-flex items-center gap-1 font-medium"
                      style={{
                        color: product.inStock ? "#059669" : "#E11D48",
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: product.inStock
                            ? "#10B981"
                            : "#E11D48",
                        }}
                      />
                      {product.inStock ? "В наличии" : "Нет в наличии"}
                    </span>
                  </div>
                </div>

                {/* Price */}
                <div className="flex items-baseline gap-3">
                  <span
                    className="text-2xl sm:text-3xl font-bold tabular-nums"
                    style={{
                      color:
                        themeCode === "techno"
                          ? tokens.colorAccent
                          : tokens.colorText,
                    }}
                  >
                    {formatRub(priceKopecks)}
                  </span>
                  {compareAt && compareAt > priceKopecks ? (
                    <span
                      className="text-base line-through tabular-nums"
                      style={{ color: tokens.colorMuted }}
                    >
                      {formatRub(compareAt)}
                    </span>
                  ) : null}
                </div>

                {/* Interactive Variant Selector Pills */}
                {product.variants.length > 1 ? (
                  <div className="space-y-2">
                    <p
                      className="text-xs font-semibold uppercase tracking-wider"
                      style={{ color: tokens.colorMuted }}
                    >
                      Вариант (
                      {formatCountRu(product.variants.length, [
                        "вариант",
                        "варианта",
                        "вариантов",
                      ])}
                      )
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {product.variants.map((v) => {
                        const selected = v.id === activeVariant?.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setSelectedVariantId(v.id)}
                            className="px-3.5 py-2 text-xs font-medium transition-all"
                            style={{
                              backgroundColor: selected
                                ? tokens.colorPrimary
                                : tokens.colorSurface,
                              color: selected
                                ? tokens.colorPrimaryText
                                : tokens.colorText,
                              border: `1px solid ${
                                selected
                                  ? tokens.colorPrimary
                                  : tokens.colorBorder
                              }`,
                              borderRadius: tokens.radiusButton,
                            }}
                          >
                            {v.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {/* Add to Cart CTA */}
                <div className="pt-1 space-y-2.5">
                  <button
                    type="button"
                    className={`h-12 w-full flex items-center justify-center gap-2 text-sm font-semibold transition-opacity hover:opacity-90 ${
                      themeCode === "urban" || themeCode === "klassika"
                        ? "uppercase tracking-[0.14em] text-xs"
                        : ""
                    }`}
                    style={{
                      backgroundColor:
                        themeCode === "techno"
                          ? tokens.colorAccent
                          : tokens.colorPrimary,
                      color:
                        themeCode === "techno"
                          ? "#FFFFFF"
                          : tokens.colorPrimaryText,
                      borderRadius:
                        themeCode === "botanika" || themeCode === "urban"
                          ? "9999px"
                          : tokens.radiusButton,
                    }}
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Добавить в корзину · {formatRub(priceKopecks)}
                  </button>

                  {/* Trust Badges */}
                  <div
                    className={`grid ${isMobileVp ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"} gap-2 pt-2 text-[11px]`}
                    style={{ color: tokens.colorMuted }}
                  >
                    <div
                      className="flex items-center gap-2 p-2.5"
                      style={{
                        backgroundColor: tokens.colorSurface,
                        border: `1px solid ${tokens.colorBorder}`,
                        borderRadius: tokens.radiusCard,
                      }}
                    >
                      <Truck
                        className="h-4 w-4 shrink-0"
                        style={{ color: tokens.colorAccent }}
                      />
                      <span>СДЭК, Ozon, Boxberry, Почта РФ</span>
                    </div>
                    <div
                      className="flex items-center gap-2 p-2.5"
                      style={{
                        backgroundColor: tokens.colorSurface,
                        border: `1px solid ${tokens.colorBorder}`,
                        borderRadius: tokens.radiusCard,
                      }}
                    >
                      <ShieldCheck
                        className="h-4 w-4 shrink-0"
                        style={{ color: tokens.colorAccent }}
                      />
                      <span>Чек 54-ФЗ · Возврат 14 дней</span>
                    </div>
                  </div>
                </div>

                {/* Description */}
                {product.description ? (
                  <p
                    className="text-sm leading-relaxed pt-2"
                    style={{
                      color: tokens.colorMuted,
                      borderTop: `1px solid ${tokens.colorBorder}`,
                    }}
                  >
                    {product.description}
                  </p>
                ) : null}

                {/* Attributes */}
                {attrEntries.length > 0 ? (
                  <div
                    className="pt-4 space-y-2"
                    style={{ borderTop: `1px solid ${tokens.colorBorder}` }}
                  >
                    <p
                      className="text-xs font-bold uppercase tracking-wider"
                      style={{ color: tokens.colorMuted }}
                    >
                      Характеристики
                    </p>
                    <dl
                      className="divide-y text-xs"
                      style={{ borderColor: tokens.colorBorder }}
                    >
                      {attrEntries.map(([k, v]) => (
                        <div
                          key={k}
                          className="flex items-center justify-between gap-4 py-2"
                          style={{ borderColor: tokens.colorBorder }}
                        >
                          <dt style={{ color: tokens.colorMuted }}>{k}</dt>
                          <dd className="font-medium text-right">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ) : null}
              </div>
            </div>
          </>
        )}
      </div>

      <StorefrontFooter
        store={storefrontData.store}
        themeCode={themeCode}
        tokens={tokens}
        menusByLocation={storefrontData.menusByLocation}
        pages={storefrontData.pages}
        settings={footerSec?.settings}
        previewMode
        previewViewport={viewport}
      />
    </div>
  );
}

// ============================================================================
// Authentic Shopify Online Store 2.0 Theme Editor
// ============================================================================

export default function VisualThemeEditorPage() {
  const params = useParams<{ themeId: string }>();
  const router = useRouter();
  const themeId = typeof params?.themeId === "string" ? params.themeId : "";
  const { activeStore, loading: authLoading } = useAuth();
  const toast = useToast();

  const storeId = activeStore?.id ?? "";
  const storeSlug = activeStore?.slug ?? "";

  const [themeRow, setThemeRow] = useState<StoreThemeRecord | null>(null);
  const [storefrontData, setStorefrontData] =
    useState<StorefrontBootstrapData | null>(null);
  const [catalogProducts, setCatalogProducts] = useState<StorefrontProduct[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Live editable state + Undo history (covers both config and customCss)
  const [config, setConfig] = useState<ThemeConfig | null>(null);
  const [historyStack, setHistoryStack] = useState<EditorHistoryEntry[]>([]);
  const [customCss, setCustomCss] = useState("");
  const [dirty, setDirty] = useState(false);
  const [panel, setPanel] = useState<"tree" | "preview" | "settings">(
    "preview",
  );

  // Shopify OS 2.0 UI Controls
  const [activeTab, setActiveTab] = useState<EditorTab>("sections");
  const [pageTemplate, setPageTemplate] = useState<PageTemplate>("home");
  const [viewport, setViewport] = useState<ViewportMode>("desktop");
  const [userPickedViewport, setUserPickedViewport] = useState(false);
  const [drilledSectionId, setDrilledSectionId] = useState<string | null>(null);
  const [addPickerOpen, setAddPickerOpen] = useState(false);
  const [savingMode, setSavingMode] = useState<
    "draft" | "publish" | "reset" | null
  >(null);

  // Synchronous refs for concurrency, delayed API safety, and navigation guards
  const mountedRef = useRef(true);
  const storeIdRef = useRef(storeId);
  const themeIdRef = useRef(themeId);
  storeIdRef.current = storeId;
  themeIdRef.current = themeId;

  const latestConfigRef = useRef<ThemeConfig | null>(null);
  const latestCssRef = useRef("");
  const historyRef = useRef<EditorHistoryEntry[]>([]);
  const savedSnapshotRef = useRef<{ configJson: string; css: string }>({
    configJson: "",
    css: "",
  });
  const editVersionRef = useRef(0);
  const dirtyRef = useRef(false);
  const savingModeRef = useRef<"draft" | "publish" | "reset" | null>(null);
  const loadedTargetRef = useRef<{ storeId: string; themeId: string } | null>(
    null,
  );
  const loadSeqRef = useRef(0);
  const loadAbortRef = useRef<AbortController | null>(null);
  const confirmedLeaveAtRef = useRef(0);
  const historyGuardPushedRef = useRef(false);

  const syncDirty = useCallback((next: boolean) => {
    dirtyRef.current = next;
    setDirty(next);
  }, []);

  const computeDirty = useCallback((cfg: ThemeConfig | null, css: string) => {
    if (!cfg) return false;
    return (
      css !== savedSnapshotRef.current.css ||
      JSON.stringify(cfg) !== savedSnapshotRef.current.configJson
    );
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      loadAbortRef.current?.abort();
    };
  }, []);

  // Automatically adapt preview viewport to mobile on narrow screens unless manually chosen
  useEffect(() => {
    if (
      userPickedViewport ||
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => setViewport(mq.matches ? "mobile" : "desktop");
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [userPickedViewport]);

  const shouldGuardLeave =
    dirty || savingMode === "draft" || savingMode === "publish";

  useEffect(() => {
    if (!shouldGuardLeave) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [shouldGuardLeave]);

  // Guard internal & same-tab link navigation when draft has unsaved changes or save is in-flight
  useEffect(() => {
    if (!shouldGuardLeave) return;
    const onDocumentClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const el =
        e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!(el instanceof HTMLAnchorElement)) return;
      if (el.target && el.target !== "_self") return;
      if (el.hasAttribute("download")) return;
      const rawHref = el.getAttribute("href");
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        rawHref.startsWith("javascript:")
      ) {
        return;
      }
      let dest: URL;
      try {
        dest = new URL(el.href, window.location.href);
      } catch {
        return;
      }
      if (
        dest.origin === window.location.origin &&
        dest.pathname === window.location.pathname &&
        dest.search === window.location.search
      ) {
        return;
      }
      const promptText = dirtyRef.current
        ? "В черновике темы есть несохранённые изменения. Покинуть редактор без сохранения?"
        : "Сохранение темы ещё не завершено. Покинуть редактор?";
      if (!window.confirm(promptText)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      confirmedLeaveAtRef.current = Date.now();
    };
    document.addEventListener("click", onDocumentClick, true);
    return () => document.removeEventListener("click", onDocumentClick, true);
  }, [shouldGuardLeave]);

  // Guard browser Back navigation when draft has unsaved changes or save is in-flight
  useEffect(() => {
    if (!shouldGuardLeave || typeof window === "undefined") return;
    if (!historyGuardPushedRef.current) {
      try {
        History.prototype.pushState.call(
          window.history,
          window.history.state,
          "",
          window.location.href,
        );
        historyGuardPushedRef.current = true;
      } catch {
        // Ignore in non-standard history environments
      }
    }
  }, [shouldGuardLeave]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      if (!historyGuardPushedRef.current) return;
      historyGuardPushedRef.current = false;

      const mustConfirm =
        (dirtyRef.current ||
          savingModeRef.current === "draft" ||
          savingModeRef.current === "publish") &&
        Date.now() - confirmedLeaveAtRef.current > 1500;

      if (!mustConfirm) {
        window.history.back();
        return;
      }

      const promptText = dirtyRef.current
        ? "В черновике темы есть несохранённые изменения. Покинуть редактор без сохранения?"
        : "Сохранение темы ещё не завершено. Покинуть редактор?";
      if (!window.confirm(promptText)) {
        try {
          History.prototype.pushState.call(
            window.history,
            window.history.state,
            "",
            window.location.href,
          );
          historyGuardPushedRef.current = true;
        } catch {
          // Ignore in non-standard history environments
        }
        return;
      }
      confirmedLeaveAtRef.current = Date.now();
      syncDirty(false);
      window.history.back();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [syncDirty]);

  const loadEditorData = useCallback(
    async (
      targetStoreId: string,
      targetSlug: string,
      targetThemeId: string,
    ) => {
      if (!targetStoreId || !targetSlug || !targetThemeId) return;
      loadAbortRef.current?.abort();
      const controller = new AbortController();
      loadAbortRef.current = controller;
      const seq = ++loadSeqRef.current;

      setLoading(true);
      setLoadError(null);
      try {
        const fetchSf = () =>
          apiGet<StorefrontBootstrapData>(
            `/api/storefront/${encodeURIComponent(targetSlug)}`,
            { skipAuthRefresh: true, signal: controller.signal },
          );
        const fetchProds = () =>
          apiGet<StorefrontProductsResponse>(
            `/api/storefront/${encodeURIComponent(targetSlug)}/products?limit=24`,
            { skipAuthRefresh: true, signal: controller.signal },
          ).catch(() => null);

        const themePromise = apiGet<SingleThemeApiResponse>(
          `/api/stores/${encodeURIComponent(targetStoreId)}/themes/${encodeURIComponent(targetThemeId)}`,
          { signal: controller.signal },
        );
        const [themeRes, initialSf, initialProds] = await Promise.all([
          themePromise,
          fetchSf().catch(() => null),
          fetchProds(),
        ]);
        const sfRes = initialSf ?? (await fetchSf());
        const productsRes = initialSf ? initialProds : await fetchProds();
        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          seq !== loadSeqRef.current
        ) {
          return;
        }
        if (
          loadedTargetRef.current?.storeId === targetStoreId &&
          loadedTargetRef.current?.themeId === targetThemeId &&
          dirtyRef.current
        ) {
          return;
        }

        const initialConfig = structuredClone(themeRes.theme.draftConfig);
        const initialCss = themeRes.theme.customCss ?? "";
        savedSnapshotRef.current = {
          configJson: JSON.stringify(initialConfig),
          css: initialCss,
        };
        latestConfigRef.current = initialConfig;
        latestCssRef.current = initialCss;
        editVersionRef.current = 0;
        loadedTargetRef.current = {
          storeId: targetStoreId,
          themeId: targetThemeId,
        };

        setThemeRow(themeRes.theme);
        setStorefrontData(sfRes);
        setCatalogProducts(
          productsRes?.products && productsRes.products.length > 0
            ? productsRes.products
            : sfRes.featuredProducts,
        );
        setConfig(initialConfig);
        historyRef.current = [];
        setHistoryStack([]);
        setCustomCss(initialCss);
        historyGuardPushedRef.current = false;
        const defaultHero =
          initialConfig.sections.find((s) => s.type === "hero_banner") ??
          initialConfig.sections[0] ??
          null;
        setDrilledSectionId(defaultHero?.id ?? null);
        syncDirty(false);
      } catch (err) {
        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          seq !== loadSeqRef.current
        ) {
          return;
        }
        setLoadError(
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить редактор темы.",
        );
      } finally {
        if (
          mountedRef.current &&
          !controller.signal.aborted &&
          seq === loadSeqRef.current
        ) {
          setLoading(false);
        }
      }
    },
    [syncDirty],
  );

  useEffect(() => {
    if (!storeId || !storeSlug || !themeId) {
      if (!authLoading) setLoading(false);
      return;
    }
    const loaded = loadedTargetRef.current;
    if (loaded && loaded.storeId === storeId && loaded.themeId === themeId) {
      return;
    }
    if (
      loaded &&
      (dirtyRef.current ||
        savingModeRef.current === "draft" ||
        savingModeRef.current === "publish") &&
      Date.now() - confirmedLeaveAtRef.current > 1500
    ) {
      const ok = window.confirm(
        "В текущей теме есть несохранённые изменения. Переключиться на другую тему без сохранения черновика?",
      );
      if (!ok) {
        if (loaded.storeId === storeId) {
          router.replace(
            `/admin/themes/${encodeURIComponent(loaded.themeId)}/editor`,
          );
        }
        return;
      }
    }
    syncDirty(false);
    void loadEditorData(storeId, storeSlug, themeId);
  }, [
    storeId,
    storeSlug,
    themeId,
    authLoading,
    loadEditorData,
    router,
    syncDirty,
  ]);

  const effectiveTokens = useMemo(
    () => (config ? getEffectiveTokens(config) : null),
    [config],
  );

  const drilledSection = useMemo(
    () =>
      drilledSectionId && drilledSectionId !== HEADER_DRILL_ID
        ? (config?.sections.find((s) => s.id === drilledSectionId) ?? null)
        : null,
    [config, drilledSectionId],
  );

  // Grouped OS 2.0 section buckets
  const headerAnnouncements = useMemo(
    () => (config?.sections ?? []).filter((s) => s.type === "announcement_bar"),
    [config?.sections],
  );
  const bodySections = useMemo(
    () =>
      (config?.sections ?? []).filter(
        (s) => s.type !== "announcement_bar" && s.type !== "footer",
      ),
    [config?.sections],
  );
  const footerSections = useMemo(
    () => (config?.sections ?? []).filter((s) => s.type === "footer"),
    [config?.sections],
  );

  // ============================================================================
  // State Mutators (instant live preview updates)
  // ============================================================================

  function updateConfig(updater: (prev: ThemeConfig) => ThemeConfig) {
    const currentConfig = latestConfigRef.current;
    if (!currentConfig) return;
    const currentCss = latestCssRef.current;
    const nextConfig = updater(currentConfig);
    if (nextConfig === currentConfig) return;
    editVersionRef.current += 1;
    latestConfigRef.current = nextConfig;
    const nextHistory = [
      ...historyRef.current.slice(-49),
      { config: currentConfig, customCss: currentCss },
    ];
    historyRef.current = nextHistory;
    setHistoryStack(nextHistory);
    setConfig(nextConfig);
    syncDirty(
      savingModeRef.current !== null || computeDirty(nextConfig, currentCss),
    );
  }

  function updateCustomCss(nextCss: string) {
    const currentConfig = latestConfigRef.current;
    const currentCss = latestCssRef.current;
    if (!currentConfig || nextCss === currentCss) return;
    editVersionRef.current += 1;
    latestCssRef.current = nextCss;
    const nextHistory = [
      ...historyRef.current.slice(-49),
      { config: currentConfig, customCss: currentCss },
    ];
    historyRef.current = nextHistory;
    setHistoryStack(nextHistory);
    setCustomCss(nextCss);
    syncDirty(
      savingModeRef.current !== null || computeDirty(currentConfig, nextCss),
    );
  }

  function handleUndo() {
    if (historyRef.current.length === 0) return;
    const previous = historyRef.current[historyRef.current.length - 1];
    if (!previous) return;
    editVersionRef.current += 1;
    latestConfigRef.current = previous.config;
    latestCssRef.current = previous.customCss;
    const nextHistory = historyRef.current.slice(0, -1);
    historyRef.current = nextHistory;
    setHistoryStack(nextHistory);
    setConfig(previous.config);
    setCustomCss(previous.customCss);
    syncDirty(
      savingModeRef.current !== null ||
        computeDirty(previous.config, previous.customCss),
    );
  }

  function updateToken<K extends keyof ThemeTokens>(
    key: K,
    value: ThemeTokens[K],
  ) {
    updateConfig((prev) => {
      const baseTokens = getEffectiveTokens(prev);
      return {
        ...prev,
        tokens: {
          ...baseTokens,
          [key]: value,
        },
      };
    });
  }

  function updateHeader<K extends keyof ThemeConfig["header"]>(
    key: K,
    value: ThemeConfig["header"][K],
  ) {
    updateConfig((prev) => ({
      ...prev,
      header: {
        ...prev.header,
        [key]: value,
      },
    }));
  }

  function updateSeo<K extends keyof ThemeConfig["seo"]>(
    key: K,
    value: ThemeConfig["seo"][K],
  ) {
    updateConfig((prev) => ({
      ...prev,
      seo: {
        ...prev.seo,
        [key]: value,
      },
    }));
  }

  function updateSectionById(
    id: string,
    updater: (sec: ThemeSection) => ThemeSection,
  ) {
    updateConfig((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.id === id ? updater(s) : s)),
    }));
  }

  function moveSectionInGroup(sectionId: string, direction: -1 | 1) {
    updateConfig((prev) => {
      const bodyIds = prev.sections
        .filter((s) => s.type !== "announcement_bar" && s.type !== "footer")
        .map((s) => s.id);
      const posInBody = bodyIds.indexOf(sectionId);
      if (posInBody === -1) return prev;
      const targetPos = posInBody + direction;
      if (targetPos < 0 || targetPos >= bodyIds.length) return prev;
      const swapWithId = bodyIds[targetPos];
      if (!swapWithId) return prev;

      const idxA = prev.sections.findIndex((s) => s.id === sectionId);
      const idxB = prev.sections.findIndex((s) => s.id === swapWithId);
      if (idxA === -1 || idxB === -1) return prev;

      const next = [...prev.sections];
      const temp = next[idxA]!;
      next[idxA] = next[idxB]!;
      next[idxB] = temp;
      return { ...prev, sections: next };
    });
  }

  function toggleSectionEnabled(id: string) {
    updateSectionById(id, (s) => ({ ...s, enabled: !s.enabled }));
  }

  function deleteSection(id: string) {
    const currentConfig = latestConfigRef.current;
    if (!currentConfig || currentConfig.sections.length <= 1) {
      toast.info("Нельзя удалить последнюю секцию витрины.");
      return;
    }
    updateConfig((prev) => ({
      ...prev,
      sections: prev.sections.filter((s) => s.id !== id),
    }));
    if (drilledSectionId === id) {
      setDrilledSectionId(null);
    }
  }

  function addSection(type: SectionType) {
    const currentConfig = latestConfigRef.current;
    if (!currentConfig || !storefrontData) return;
    const newSec = createDefaultSection(
      type,
      storefrontData.store.name,
      getEffectiveTokens(currentConfig),
      currentConfig.themeCode,
    );
    updateConfig((prev) => {
      if (type === "announcement_bar") {
        return { ...prev, sections: [newSec, ...prev.sections] };
      }
      const last = prev.sections[prev.sections.length - 1];
      if (type !== "footer" && last?.type === "footer") {
        const before = prev.sections.slice(0, -1);
        return { ...prev, sections: [...before, newSec, last] };
      }
      return { ...prev, sections: [...prev.sections, newSec] };
    });
    setDrilledSectionId(newSec.id);
    setPanel("settings");
    setAddPickerOpen(false);
    toast.info(`Секция «${SECTION_SHORT_LABELS[type]}» добавлена`);
  }

  // ============================================================================
  // API Save / Publish / Reset
  // ============================================================================

  async function handleSave(publish: boolean) {
    const currentConfig = latestConfigRef.current;
    if (
      !storeId ||
      !themeId ||
      !currentConfig ||
      !themeRow ||
      themeRow.id !== themeId ||
      savingModeRef.current !== null
    ) {
      return;
    }
    const validation = themeConfigSchema.safeParse(currentConfig);
    if (!validation.success) {
      const firstIssue = validation.error.issues[0];
      if (
        firstIssue?.path[0] === "sections" &&
        typeof firstIssue.path[1] === "number"
      ) {
        const badSec = currentConfig.sections[firstIssue.path[1]];
        if (badSec) {
          setActiveTab("sections");
          setDrilledSectionId(badSec.id);
          setPanel("settings");
          toast.error(
            `Проверьте секцию «${SECTION_TYPE_LABELS_RU[badSec.type]}»`,
            "Заполните обязательные текстовые поля перед сохранением.",
          );
          return;
        }
      }
      toast.error(
        "Проверьте настройки темы",
        firstIssue?.message || "Некоторые обязательные поля не заполнены.",
      );
      return;
    }

    const targetStoreId = storeId;
    const targetThemeId = themeRow.id;
    const versionAtStart = editVersionRef.current;
    const configToSave = structuredClone(currentConfig);
    const cssToSave = latestCssRef.current;
    const cssChanged = cssToSave !== savedSnapshotRef.current.css;
    const normalizedCssPayload = cssToSave.trim() ? cssToSave : null;
    const isPrivateAtStart = activeStore
      ? activeStore.privateStore
      : Boolean(storefrontData?.store.settings.privateStore);

    const mode = publish ? "publish" : "draft";
    savingModeRef.current = mode;
    setSavingMode(mode);
    try {
      const payload: {
        themeCode: ThemeConfig["themeCode"];
        name?: string;
        config: ThemeConfig;
        customCss?: string | null;
        publish: boolean;
      } = {
        themeCode: configToSave.themeCode,
        name: themeRow.name,
        config: configToSave,
        publish,
      };
      if (cssChanged) {
        payload.customCss = normalizedCssPayload;
      }

      const res = await apiPut<SingleThemeApiResponse>(
        `/api/stores/${encodeURIComponent(targetStoreId)}/themes/${encodeURIComponent(targetThemeId)}`,
        payload,
      );
      if (
        !mountedRef.current ||
        storeIdRef.current !== targetStoreId ||
        themeIdRef.current !== targetThemeId
      ) {
        return;
      }

      const persistedCss =
        res.theme.customCss !== undefined
          ? (res.theme.customCss ?? "")
          : cssChanged
            ? (normalizedCssPayload ?? "")
            : savedSnapshotRef.current.css;

      savedSnapshotRef.current = {
        configJson: JSON.stringify(configToSave),
        css: persistedCss,
      };
      setThemeRow(res.theme);

      const hasNewEdits = editVersionRef.current !== versionAtStart;
      if (
        !hasNewEdits &&
        cssChanged &&
        !normalizedCssPayload &&
        latestCssRef.current !== ""
      ) {
        latestCssRef.current = "";
        setCustomCss("");
      }
      const nextDirty = computeDirty(
        latestConfigRef.current,
        latestCssRef.current,
      );
      syncDirty(nextDirty);

      const currentIsPrivate = activeStore
        ? activeStore.privateStore
        : isPrivateAtStart;

      if (publish) {
        if (currentIsPrivate) {
          toast.success(
            "Тема назначена основной (магазин закрыт)",
            nextDirty
              ? "Сохранённый снимок стал основным, новые правки остались в черновике. Магазин закрыт и виден только команде — открыть его можно в кабинете в разделе «Главная»."
              : "Магазин пока закрыт — дизайн виден только команде в предпросмотре. Открыть магазин для покупателей можно в кабинете в разделе «Главная».",
          );
        } else {
          toast.success(
            "Тема опубликована",
            nextDirty
              ? "Магазин открыт — опубликованная версия уже видна покупателям, а новые правки сохранены в локальном черновике."
              : "Магазин открыт — новый дизайн уже виден покупателям на витрине.",
          );
        }
      } else {
        toast.success(
          "Черновик сохранён",
          currentIsPrivate
            ? "Изменения записаны в черновик темы. Магазин сейчас закрыт (виден только команде; открыть можно в кабинете в разделе «Главная»)."
            : res.theme.isPublished
              ? "Изменения сохранены в черновике. Покупатели видят прежнюю опубликованную версию до нажатия «Опубликовать»."
              : "Изменения сохранены в черновике темы и пока не опубликованы на витрине.",
        );
      }
    } catch (err) {
      if (!mountedRef.current) return;
      toast.error(
        "Ошибка сохранения",
        err instanceof ApiError
          ? err.message
          : "Проверьте, что все обязательные поля секций заполнены.",
      );
    } finally {
      if (mountedRef.current) {
        savingModeRef.current = null;
        setSavingMode(null);
        syncDirty(computeDirty(latestConfigRef.current, latestCssRef.current));
      }
    }
  }

  async function handleResetDraft() {
    if (
      !storeId ||
      !themeId ||
      !themeRow ||
      themeRow.id !== themeId ||
      savingModeRef.current !== null
    ) {
      return;
    }
    const confirmMsg = themeRow.publishedConfig
      ? "Сбросить черновик к последней опубликованной версии темы? Неопубликованные изменения и правки CSS в черновике будут отменены."
      : "Сбросить черновик к базовым настройкам шаблона? Все изменения и правки CSS в черновике будут отменены.";
    if (!window.confirm(confirmMsg)) return;

    const targetStoreId = storeId;
    const targetThemeId = themeRow.id;
    const versionAtStart = editVersionRef.current;

    savingModeRef.current = "reset";
    setSavingMode("reset");
    try {
      const res = await apiPost<SingleThemeApiResponse>(
        `/api/stores/${encodeURIComponent(targetStoreId)}/themes/${encodeURIComponent(targetThemeId)}/reset`,
        {},
      );
      if (
        !mountedRef.current ||
        storeIdRef.current !== targetStoreId ||
        themeIdRef.current !== targetThemeId
      ) {
        return;
      }

      const resetConfig = structuredClone(res.theme.draftConfig);
      const resetCss = res.theme.customCss ?? "";
      savedSnapshotRef.current = {
        configJson: JSON.stringify(resetConfig),
        css: resetCss,
      };
      setThemeRow(res.theme);

      const hasNewEdits = editVersionRef.current !== versionAtStart;
      if (!hasNewEdits) {
        latestConfigRef.current = resetConfig;
        latestCssRef.current = resetCss;
        setConfig(resetConfig);
        historyRef.current = [];
        setHistoryStack([]);
        setCustomCss(resetCss);
        const defaultHero =
          resetConfig.sections.find((s) => s.type === "hero_banner") ??
          resetConfig.sections[0] ??
          null;
        setDrilledSectionId((prevId) =>
          prevId === HEADER_DRILL_ID ||
          resetConfig.sections.some((s) => s.id === prevId)
            ? prevId
            : (defaultHero?.id ?? null),
        );
        syncDirty(false);
        toast.info(
          "Черновик сброшен",
          res.theme.publishedConfig
            ? "Восстановлена последняя опубликованная версия темы."
            : "Восстановлена базовая конфигурация шаблона.",
        );
      } else {
        syncDirty(computeDirty(latestConfigRef.current, latestCssRef.current));
        toast.info(
          "База черновика сброшена",
          "Новые изменения, внесённые во время сброса, сохранены в редакторе — нажмите «В черновик», чтобы записать их.",
        );
      }
    } catch (err) {
      if (!mountedRef.current) return;
      toast.error(
        "Не удалось сбросить черновик",
        err instanceof ApiError ? err.message : "Попробуйте позже.",
      );
    } finally {
      if (mountedRef.current) {
        savingModeRef.current = null;
        setSavingMode(null);
        syncDirty(computeDirty(latestConfigRef.current, latestCssRef.current));
      }
    }
  }

  // ============================================================================
  // Polaris Compact Form Styling
  // ============================================================================
  const fieldCls =
    "w-full rounded-lg border border-[#C9CCCF] bg-white px-2.5 py-1.5 text-xs text-[#1A1A1A] placeholder:text-[#8A8A8A] focus:border-[#005BD3] focus:outline-none focus:ring-2 focus:ring-[#005BD3]/15 transition-shadow";
  const selectCls =
    "vitrina-select w-full rounded-lg border border-[#C9CCCF] bg-white pl-2.5 pr-7 py-1.5 text-xs text-[#1A1A1A] focus:border-[#005BD3] focus:outline-none focus:ring-2 focus:ring-[#005BD3]/15";
  const labelCls = "block text-[11px] font-semibold text-[#303030] mb-1";

  function renderSelectWrapper(children: React.ReactNode) {
    return (
      <div className="relative">
        {children}
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#616161]" />
      </div>
    );
  }

  // ============================================================================
  // Header Inspector (Drilled from "Шапка сайта")
  // ============================================================================
  function renderHeaderInspector() {
    if (!config || !effectiveTokens) return null;
    return (
      <div className="space-y-3.5">
        <div>
          <label className={labelCls}>Название / Логотип текстом *</label>
          <input
            type="text"
            value={config.header.logoText}
            onChange={(e) => updateHeader("logoText", e.target.value)}
            className={fieldCls}
          />
        </div>
        <div>
          <label className={labelCls}>URL логотипа (изображение)</label>
          <input
            type="text"
            value={config.header.logoUrl ?? ""}
            onChange={(e) =>
              updateHeader("logoUrl", e.target.value || undefined)
            }
            placeholder="https://..."
            className={`${fieldCls} font-mono`}
          />
        </div>
        <div>
          <label className={labelCls}>Стиль шапки</label>
          {renderSelectWrapper(
            <select
              value={effectiveTokens.headerStyle}
              onChange={(e) =>
                updateToken(
                  "headerStyle",
                  e.target.value as ThemeTokens["headerStyle"],
                )
              }
              className={selectCls}
            >
              <option value="minimal">Минималистичная</option>
              <option value="centered">Центрированная</option>
              <option value="split">С поиском</option>
              <option value="bold">Контрастная (Bold)</option>
            </select>,
          )}
        </div>
        <div className="space-y-2 pt-1 border-t border-[#EBEBEB]">
          <label className="flex items-center gap-2 text-xs font-medium text-[#303030] cursor-pointer">
            <input
              type="checkbox"
              checked={config.header.showSearch}
              onChange={(e) => updateHeader("showSearch", e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#008060]"
            />
            Показывать поиск по каталогу
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-[#303030] cursor-pointer">
            <input
              type="checkbox"
              checked={config.header.showCart}
              onChange={(e) => updateHeader("showCart", e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#008060]"
            />
            Показывать кнопку корзины
          </label>
        </div>
      </div>
    );
  }

  // ============================================================================
  // Section Inspector Renderer (All 12 Typed Section Settings)
  // ============================================================================
  function renderSectionInspector(sec: ThemeSection) {
    switch (sec.type) {
      case "announcement_bar": {
        const s = sec.settings;
        const patch = (next: Partial<typeof s>) =>
          updateSectionById(sec.id, () => ({
            ...sec,
            settings: { ...s, ...next },
          }));
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Текст анонса *</label>
              <textarea
                rows={2}
                value={s.text}
                onChange={(e) => patch({ text: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Текст ссылки</label>
                <input
                  type="text"
                  value={s.linkText ?? ""}
                  onChange={(e) =>
                    patch({ linkText: e.target.value || undefined })
                  }
                  placeholder="В каталог"
                  className={fieldCls}
                />
              </div>
              <div>
                <label className={labelCls}>URL ссылки</label>
                <input
                  type="text"
                  value={s.linkUrl ?? ""}
                  onChange={(e) =>
                    patch({ linkUrl: e.target.value || undefined })
                  }
                  placeholder="/catalog"
                  className={fieldCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Цвет фона</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={
                      s.backgroundColor ||
                      effectiveTokens?.colorPrimary ||
                      "#121212"
                    }
                    onChange={(e) => patch({ backgroundColor: e.target.value })}
                    className="h-7 w-7 rounded border border-[#C9CCCF] cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={s.backgroundColor ?? ""}
                    onChange={(e) => patch({ backgroundColor: e.target.value })}
                    className={`${fieldCls} font-mono`}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Цвет текста</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={
                      s.textColor ||
                      effectiveTokens?.colorPrimaryText ||
                      "#FFFFFF"
                    }
                    onChange={(e) => patch({ textColor: e.target.value })}
                    className="h-7 w-7 rounded border border-[#C9CCCF] cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={s.textColor ?? ""}
                    onChange={(e) => patch({ textColor: e.target.value })}
                    className={`${fieldCls} font-mono`}
                  />
                </div>
              </div>
            </div>
          </div>
        );
      }

      case "hero_banner": {
        const s = sec.settings;
        const patch = (next: Partial<typeof s>) =>
          updateSectionById(sec.id, () => ({
            ...sec,
            settings: { ...s, ...next },
          }));
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>
                Композиция обложки
                <select
                  className={fieldCls}
                  value={s.layout ?? DEFAULT_LAYOUTS[config!.themeCode]}
                  onChange={(e) =>
                    patch({ layout: e.target.value as typeof s.layout })
                  }
                >
                  {Object.entries(BANNER_LAYOUTS).map(([key, name]) => (
                    <option key={key} value={key}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div>
              <label className={labelCls}>Текст над заголовком</label>
              <input
                type="text"
                value={s.eyebrow ?? ""}
                onChange={(e) =>
                  patch({ eyebrow: e.target.value || undefined })
                }
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Заголовок *</label>
              <input
                type="text"
                value={s.heading}
                onChange={(e) => patch({ heading: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Подзаголовок</label>
              <textarea
                rows={3}
                value={s.subheading}
                onChange={(e) => patch({ subheading: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Основная кнопка *</label>
                <input
                  type="text"
                  value={s.primaryCtaText}
                  onChange={(e) => patch({ primaryCtaText: e.target.value })}
                  className={fieldCls}
                />
              </div>
              <div>
                <label className={labelCls}>Ссылка *</label>
                <input
                  type="text"
                  value={s.primaryCtaUrl}
                  onChange={(e) => patch({ primaryCtaUrl: e.target.value })}
                  className={fieldCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Вторая кнопка</label>
                <input
                  type="text"
                  value={s.secondaryCtaText ?? ""}
                  onChange={(e) =>
                    patch({ secondaryCtaText: e.target.value || undefined })
                  }
                  className={fieldCls}
                />
              </div>
              <div>
                <label className={labelCls}>Ссылка второй</label>
                <input
                  type="text"
                  value={s.secondaryCtaUrl ?? ""}
                  onChange={(e) =>
                    patch({ secondaryCtaUrl: e.target.value || undefined })
                  }
                  className={fieldCls}
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className={labelCls}>Изображение баннера</label>
              <div className="relative h-24 w-full overflow-hidden rounded-lg border border-[#E3E3E3] bg-[#F6F6F7]">
                <img
                  src={resolveThemeHeroPhoto(
                    config?.themeCode ?? "sever",
                    s.imageUrl,
                  )}
                  alt="Превью баннера"
                  className="h-full w-full object-cover"
                />
              </div>
              <input
                type="text"
                value={s.imageUrl}
                onChange={(e) => patch({ imageUrl: e.target.value })}
                placeholder="/images/heroes/dawn-hero.jpg"
                className={`${fieldCls} font-mono`}
              />
              <div className="space-y-1.5 pt-0.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#616161]">
                  Готовые фото кампаний
                </p>
                <div className="grid grid-cols-5 gap-1.5">
                  {EDITOR_HERO_PHOTO_PRESETS.map((preset) => {
                    const active =
                      resolveThemeHeroPhoto(
                        config?.themeCode ?? "sever",
                        s.imageUrl,
                      ) === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        title={preset.label}
                        onClick={() => patch({ imageUrl: preset.url })}
                        className={`relative aspect-[16/10] overflow-hidden rounded border transition-all ${
                          active
                            ? "border-[#005BD3] ring-2 ring-[#005BD3]/30"
                            : "border-[#D1D1D1] hover:border-[#616161]"
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#616161] pt-1">
                  Студийные кадры каталога
                </p>
                <div className="grid grid-cols-6 gap-1">
                  {EDITOR_PROMO_PHOTO_PRESETS.slice(0, 6).map((preset) => {
                    const active = s.imageUrl === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        title={preset.label}
                        onClick={() => patch({ imageUrl: preset.url })}
                        className={`relative aspect-square overflow-hidden rounded border transition-all ${
                          active
                            ? "border-[#005BD3] ring-2 ring-[#005BD3]/30"
                            : "border-[#D1D1D1] hover:border-[#616161]"
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Выравнивание</label>
                {renderSelectWrapper(
                  <select
                    value={s.alignment}
                    onChange={(e) =>
                      patch({ alignment: e.target.value as "left" | "center" })
                    }
                    className={selectCls}
                  >
                    <option value="left">По левому краю</option>
                    <option value="center">По центру</option>
                  </select>,
                )}
              </div>
              <div>
                <label className={labelCls}>
                  Затемнение ({Math.round(s.overlayOpacity * 100)}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.05}
                  value={s.overlayOpacity}
                  onChange={(e) =>
                    patch({ overlayOpacity: Number(e.target.value) })
                  }
                  className="w-full accent-[#008060] mt-2"
                />
              </div>
            </div>
          </div>
        );
      }

      case "category_grid": {
        const s = sec.settings;
        const patch = (next: Partial<typeof s>) =>
          updateSectionById(sec.id, () => ({
            ...sec,
            settings: { ...s, ...next },
          }));
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Заголовок *</label>
              <input
                type="text"
                value={s.heading}
                onChange={(e) => patch({ heading: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Подзаголовок</label>
              <input
                type="text"
                value={s.subheading ?? ""}
                onChange={(e) =>
                  patch({ subheading: e.target.value || undefined })
                }
                className={fieldCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Колонок в ряду</label>
                {renderSelectWrapper(
                  <select
                    value={s.columns}
                    onChange={(e) =>
                      patch({ columns: Number(e.target.value) as 2 | 3 | 4 })
                    }
                    className={selectCls}
                  >
                    <option value={2}>2 колонки</option>
                    <option value={3}>3 колонки</option>
                    <option value={4}>4 колонки</option>
                  </select>,
                )}
              </div>
              <div>
                <label className={labelCls}>Максимум</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={s.maxItems}
                  onChange={(e) =>
                    patch({
                      maxItems: Math.max(
                        1,
                        Math.min(12, Number(e.target.value) || 6),
                      ),
                    })
                  }
                  className={fieldCls}
                />
              </div>
            </div>
          </div>
        );
      }

      case "featured_products": {
        const s = sec.settings;
        const patch = (next: Partial<typeof s>) =>
          updateSectionById(sec.id, () => ({
            ...sec,
            settings: { ...s, ...next },
          }));
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Заголовок *</label>
              <input
                type="text"
                value={s.heading}
                onChange={(e) => patch({ heading: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Подзаголовок</label>
              <input
                type="text"
                value={s.subheading ?? ""}
                onChange={(e) =>
                  patch({ subheading: e.target.value || undefined })
                }
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Коллекция</label>
              {renderSelectWrapper(
                <select
                  value={s.collectionHandle ?? ""}
                  onChange={(e) =>
                    patch({ collectionHandle: e.target.value || undefined })
                  }
                  className={selectCls}
                >
                  <option value="">Все популярные товары</option>
                  {(storefrontData?.collections ?? []).map((col) => (
                    <option key={col.id} value={col.handle}>
                      {col.title}
                    </option>
                  ))}
                </select>,
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Колонок</label>
                {renderSelectWrapper(
                  <select
                    value={s.columns}
                    onChange={(e) =>
                      patch({ columns: Number(e.target.value) as 2 | 3 | 4 })
                    }
                    className={selectCls}
                  >
                    <option value={2}>2 колонки</option>
                    <option value={3}>3 колонки</option>
                    <option value={4}>4 колонки</option>
                  </select>,
                )}
              </div>
              <div>
                <label className={labelCls}>Кол-во товаров</label>
                <input
                  type="number"
                  min={2}
                  max={24}
                  value={s.limit}
                  onChange={(e) =>
                    patch({
                      limit: Math.max(
                        2,
                        Math.min(24, Number(e.target.value) || 8),
                      ),
                    })
                  }
                  className={fieldCls}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-[#303030] cursor-pointer">
              <input
                type="checkbox"
                checked={s.showViewAllButton}
                onChange={(e) => patch({ showViewAllButton: e.target.checked })}
                className="h-3.5 w-3.5 rounded accent-[#008060]"
              />
              Показывать ссылку «Все товары»
            </label>
          </div>
        );
      }

      case "promo_split": {
        const s = sec.settings;
        const patch = (next: Partial<typeof s>) =>
          updateSectionById(sec.id, () => ({
            ...sec,
            settings: { ...s, ...next },
          }));
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Бейдж</label>
              <input
                type="text"
                value={s.badge ?? ""}
                onChange={(e) => patch({ badge: e.target.value || undefined })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Заголовок *</label>
              <input
                type="text"
                value={s.heading}
                onChange={(e) => patch({ heading: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Описание *</label>
              <textarea
                rows={4}
                value={s.body}
                onChange={(e) => patch({ body: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Текст кнопки *</label>
                <input
                  type="text"
                  value={s.ctaText}
                  onChange={(e) => patch({ ctaText: e.target.value })}
                  className={fieldCls}
                />
              </div>
              <div>
                <label className={labelCls}>Ссылка *</label>
                <input
                  type="text"
                  value={s.ctaUrl}
                  onChange={(e) => patch({ ctaUrl: e.target.value })}
                  className={fieldCls}
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className={labelCls}>Фото промо-блока</label>
              <div className="relative h-24 w-full overflow-hidden rounded-lg border border-[#E3E3E3] bg-[#F6F6F7]">
                <img
                  src={resolveThemePromoPhoto(
                    config?.themeCode ?? "sever",
                    s.imageUrl,
                  )}
                  alt="Превью промо-блока"
                  className="h-full w-full object-cover"
                />
              </div>
              <input
                type="text"
                value={s.imageUrl}
                onChange={(e) => patch({ imageUrl: e.target.value })}
                placeholder="/images/products/prod-leather-tote.jpg"
                className={`${fieldCls} font-mono`}
              />
              <div className="space-y-1.5 pt-0.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#616161]">
                  Выбрать фото из библиотеки
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  {EDITOR_PROMO_PHOTO_PRESETS.map((preset) => {
                    const active =
                      resolveThemePromoPhoto(
                        config?.themeCode ?? "sever",
                        s.imageUrl,
                      ) === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        title={preset.label}
                        onClick={() => patch({ imageUrl: preset.url })}
                        className={`relative aspect-square overflow-hidden rounded border transition-all ${
                          active
                            ? "border-[#005BD3] ring-2 ring-[#005BD3]/30"
                            : "border-[#D1D1D1] hover:border-[#616161]"
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div>
              <label className={labelCls}>Расположение фото</label>
              {renderSelectWrapper(
                <select
                  value={s.imagePosition}
                  onChange={(e) =>
                    patch({
                      imagePosition: e.target.value as "left" | "right",
                    })
                  }
                  className={selectCls}
                >
                  <option value="right">Справа</option>
                  <option value="left">Слева</option>
                </select>,
              )}
            </div>
          </div>
        );
      }

      case "benefits_strip": {
        const s = sec.settings;
        const patchItems = (items: typeof s.items) =>
          updateSectionById(sec.id, () => ({
            ...sec,
            settings: { ...s, items },
          }));
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Заголовок (необязательно)</label>
              <input
                type="text"
                value={s.heading ?? ""}
                onChange={(e) =>
                  updateSectionById(sec.id, () => ({
                    ...sec,
                    settings: { ...s, heading: e.target.value || undefined },
                  }))
                }
                className={fieldCls}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#616161]">
                  Пункты ({s.items.length}/6)
                </span>
                {s.items.length < 6 ? (
                  <button
                    type="button"
                    onClick={() =>
                      patchItems([
                        ...s.items,
                        {
                          icon: "ShieldCheck",
                          title: "Новое преимущество",
                          description: "Краткое описание выгоды для покупателя",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#005BD3] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" /> Добавить
                  </button>
                ) : null}
              </div>

              {s.items.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-[#E3E3E3] bg-[#FAFAFA] p-2.5 space-y-2"
                >
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1">
                      {renderSelectWrapper(
                        <select
                          value={item.icon}
                          onChange={(e) =>
                            patchItems(
                              s.items.map((it, i) =>
                                i === idx
                                  ? { ...it, icon: e.target.value }
                                  : it,
                              ),
                            )
                          }
                          className={selectCls}
                        >
                          {BENEFIT_ICON_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>,
                      )}
                    </div>
                    {s.items.length > 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          patchItems(s.items.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-[#616161] hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) =>
                      patchItems(
                        s.items.map((it, i) =>
                          i === idx ? { ...it, title: e.target.value } : it,
                        ),
                      )
                    }
                    placeholder="Заголовок"
                    className={fieldCls}
                  />
                  <textarea
                    rows={2}
                    value={item.description}
                    onChange={(e) =>
                      patchItems(
                        s.items.map((it, i) =>
                          i === idx
                            ? { ...it, description: e.target.value }
                            : it,
                        ),
                      )
                    }
                    placeholder="Описание"
                    className={fieldCls}
                  />
                </div>
              ))}
            </div>
          </div>
        );
      }

      case "marketplace_badges": {
        const s = sec.settings;
        const patchBadges = (badges: typeof s.badges) =>
          updateSectionById(sec.id, () => ({
            ...sec,
            settings: { ...s, badges },
          }));
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Заголовок *</label>
              <input
                type="text"
                value={s.heading}
                onChange={(e) =>
                  updateSectionById(sec.id, () => ({
                    ...sec,
                    settings: { ...s, heading: e.target.value },
                  }))
                }
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Подзаголовок</label>
              <textarea
                rows={2}
                value={s.subheading ?? ""}
                onChange={(e) =>
                  updateSectionById(sec.id, () => ({
                    ...sec,
                    settings: { ...s, subheading: e.target.value || undefined },
                  }))
                }
                className={fieldCls}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#616161]">
                  Площадки ({s.badges.length}/3)
                </span>
                {s.badges.length < 3 ? (
                  <button
                    type="button"
                    onClick={() =>
                      patchBadges([
                        ...s.badges,
                        {
                          platform: "ozon",
                          rating: "4.9",
                          reviewsText: "1 000+ отзывов",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#005BD3]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Добавить
                  </button>
                ) : null}
              </div>

              {s.badges.map((b, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-[#E3E3E3] bg-[#FAFAFA] p-2.5 space-y-2"
                >
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1">
                      {renderSelectWrapper(
                        <select
                          value={b.platform}
                          onChange={(e) =>
                            patchBadges(
                              s.badges.map((it, i) =>
                                i === idx
                                  ? {
                                      ...it,
                                      platform: e.target.value as
                                        | "ozon"
                                        | "wildberries"
                                        | "yandex_market",
                                    }
                                  : it,
                              ),
                            )
                          }
                          className={selectCls}
                        >
                          <option value="ozon">Ozon</option>
                          <option value="wildberries">Wildberries</option>
                          <option value="yandex_market">Яндекс Маркет</option>
                        </select>,
                      )}
                    </div>
                    <input
                      type="text"
                      value={b.rating}
                      onChange={(e) =>
                        patchBadges(
                          s.badges.map((it, i) =>
                            i === idx ? { ...it, rating: e.target.value } : it,
                          ),
                        )
                      }
                      placeholder="4.9"
                      className={`${fieldCls} w-14 text-center font-mono`}
                    />
                    {s.badges.length > 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          patchBadges(s.badges.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-[#616161] hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <input
                    type="text"
                    value={b.reviewsText}
                    onChange={(e) =>
                      patchBadges(
                        s.badges.map((it, i) =>
                          i === idx
                            ? { ...it, reviewsText: e.target.value }
                            : it,
                        ),
                      )
                    }
                    placeholder="1 420+ отзывов на Ozon"
                    className={fieldCls}
                  />
                  <input
                    type="text"
                    value={b.url ?? ""}
                    onChange={(e) =>
                      patchBadges(
                        s.badges.map((it, i) =>
                          i === idx
                            ? { ...it, url: e.target.value || undefined }
                            : it,
                        ),
                      )
                    }
                    placeholder="Ссылка на магазин (необязательно)"
                    className={fieldCls}
                  />
                </div>
              ))}
            </div>
          </div>
        );
      }

      case "reviews_carousel": {
        const s = sec.settings;
        const patch = (next: Partial<typeof s>) =>
          updateSectionById(sec.id, () => ({
            ...sec,
            settings: { ...s, ...next },
          }));
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Заголовок *</label>
              <input
                type="text"
                value={s.heading}
                onChange={(e) => patch({ heading: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Подзаголовок</label>
              <input
                type="text"
                value={s.subheading ?? ""}
                onChange={(e) =>
                  patch({ subheading: e.target.value || undefined })
                }
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Максимум отзывов</label>
              <input
                type="number"
                min={1}
                max={12}
                value={s.maxItems}
                onChange={(e) =>
                  patch({
                    maxItems: Math.max(
                      1,
                      Math.min(12, Number(e.target.value) || 6),
                    ),
                  })
                }
                className={fieldCls}
              />
            </div>
          </div>
        );
      }

      case "faq_accordion": {
        const s = sec.settings;
        const patchItems = (items: typeof s.items) =>
          updateSectionById(sec.id, () => ({
            ...sec,
            settings: { ...s, items },
          }));
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Заголовок *</label>
              <input
                type="text"
                value={s.heading}
                onChange={(e) =>
                  updateSectionById(sec.id, () => ({
                    ...sec,
                    settings: { ...s, heading: e.target.value },
                  }))
                }
                className={fieldCls}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#616161]">
                  Вопросы ({s.items.length}/12)
                </span>
                {s.items.length < 12 ? (
                  <button
                    type="button"
                    onClick={() =>
                      patchItems([
                        ...s.items,
                        {
                          question: "Новый вопрос покупателя?",
                          answer: "Подробный и понятный ответ магазина.",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#005BD3]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Добавить
                  </button>
                ) : null}
              </div>

              {s.items.map((qa, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-[#E3E3E3] bg-[#FAFAFA] p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#616161]">
                      Вопрос #{idx + 1}
                    </span>
                    {s.items.length > 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          patchItems(s.items.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-[#616161] hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <input
                    type="text"
                    value={qa.question}
                    onChange={(e) =>
                      patchItems(
                        s.items.map((it, i) =>
                          i === idx ? { ...it, question: e.target.value } : it,
                        ),
                      )
                    }
                    className={fieldCls}
                  />
                  <textarea
                    rows={3}
                    value={qa.answer}
                    onChange={(e) =>
                      patchItems(
                        s.items.map((it, i) =>
                          i === idx ? { ...it, answer: e.target.value } : it,
                        ),
                      )
                    }
                    className={fieldCls}
                  />
                </div>
              ))}
            </div>
          </div>
        );
      }

      case "newsletter_signup": {
        const s = sec.settings;
        const patch = (next: Partial<typeof s>) =>
          updateSectionById(sec.id, () => ({
            ...sec,
            settings: { ...s, ...next },
          }));
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Заголовок *</label>
              <input
                type="text"
                value={s.heading}
                onChange={(e) => patch({ heading: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Описание</label>
              <textarea
                rows={2}
                value={s.subheading}
                onChange={(e) => patch({ subheading: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Плейсхолдер</label>
                <input
                  type="text"
                  value={s.placeholder}
                  onChange={(e) => patch({ placeholder: e.target.value })}
                  className={fieldCls}
                />
              </div>
              <div>
                <label className={labelCls}>Кнопка</label>
                <input
                  type="text"
                  value={s.buttonText}
                  onChange={(e) => patch({ buttonText: e.target.value })}
                  className={fieldCls}
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>Подсказка под формой</label>
              <input
                type="text"
                value={s.promoHint ?? ""}
                onChange={(e) =>
                  patch({ promoHint: e.target.value || undefined })
                }
                className={fieldCls}
              />
            </div>
          </div>
        );
      }

      case "custom_html": {
        const s = sec.settings;
        const patch = (next: Partial<typeof s>) =>
          updateSectionById(sec.id, () => ({
            ...sec,
            settings: { ...s, ...next },
          }));
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Заголовок блока</label>
              <input
                type="text"
                value={s.title ?? ""}
                onChange={(e) => patch({ title: e.target.value || undefined })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>HTML-разметка</label>
              <textarea
                rows={7}
                value={s.html}
                onChange={(e) => patch({ html: e.target.value })}
                className={`${fieldCls} font-mono text-[11px]`}
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-[#303030] cursor-pointer">
              <input
                type="checkbox"
                checked={s.fullWidth}
                onChange={(e) => patch({ fullWidth: e.target.checked })}
                className="h-3.5 w-3.5 rounded accent-[#008060]"
              />
              На всю ширину экрана
            </label>
          </div>
        );
      }

      case "footer": {
        const s = sec.settings;
        const patch = (next: Partial<typeof s>) =>
          updateSectionById(sec.id, () => ({
            ...sec,
            settings: { ...s, ...next },
          }));
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Текст о магазине</label>
              <textarea
                rows={3}
                value={s.aboutText}
                onChange={(e) => patch({ aboutText: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div>
              <label className={labelCls}>Строка копирайта</label>
              <input
                type="text"
                value={s.copyrightText}
                onChange={(e) => patch({ copyrightText: e.target.value })}
                className={fieldCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Telegram URL</label>
                <input
                  type="text"
                  value={s.telegramUrl ?? ""}
                  onChange={(e) =>
                    patch({ telegramUrl: e.target.value || undefined })
                  }
                  placeholder="https://t.me/..."
                  className={fieldCls}
                />
              </div>
              <div>
                <label className={labelCls}>ВКонтакте URL</label>
                <input
                  type="text"
                  value={s.vkUrl ?? ""}
                  onChange={(e) =>
                    patch({ vkUrl: e.target.value || undefined })
                  }
                  placeholder="https://vk.com/..."
                  className={fieldCls}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-[#303030] cursor-pointer">
              <input
                type="checkbox"
                checked={s.showLegalDetails}
                onChange={(e) => patch({ showLegalDetails: e.target.checked })}
                className="h-3.5 w-3.5 rounded accent-[#008060]"
              />
              Реквизиты продавца (ИНН, ОГРН)
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-[#303030] cursor-pointer">
              <input
                type="checkbox"
                checked={s.showPaymentBadges}
                onChange={(e) => patch({ showPaymentBadges: e.target.checked })}
                className="h-3.5 w-3.5 rounded accent-[#008060]"
              />
              Бейджи оплаты (Мир, СБП, 54-ФЗ)
            </label>
          </div>
        );
      }
    }
  }

  // Compact 36px Tree Row Helper
  function renderTreeRow(
    sec: ThemeSection,
    opts: { canReorder?: boolean; isFirst?: boolean; isLast?: boolean } = {},
  ) {
    const Icon = SECTION_ICONS[sec.type] ?? Layers;
    const isSelected = activeTab === "sections" && drilledSectionId === sec.id;
    return (
      <div
        key={sec.id}
        className={`group flex h-9 items-center gap-2 rounded-lg px-2 transition-colors ${
          isSelected
            ? "bg-[#EDF4FF] text-[#005BD3] ring-1 ring-inset ring-[#005BD3]/25"
            : "hover:bg-[#F1F1F1]"
        } ${!sec.enabled ? "opacity-50" : ""}`}
      >
        <button
          type="button"
          onClick={() => {
            setActiveTab("sections");
            setDrilledSectionId(sec.id);
            setPanel("settings");
            if (
              sec.type !== "announcement_bar" &&
              sec.type !== "footer" &&
              pageTemplate !== "home"
            ) {
              setPageTemplate("home");
            }
          }}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <Icon
            className={`h-3.5 w-3.5 shrink-0 ${
              isSelected ? "text-[#005BD3]" : "text-[#616161]"
            }`}
          />
          <span
            className={`truncate text-[12.5px] font-medium ${
              isSelected ? "text-[#005BD3]" : "text-[#1A1A1A]"
            }`}
          >
            {SECTION_SHORT_LABELS[sec.type]}
          </span>
        </button>

        <div className="flex items-center gap-0.5 shrink-0 opacity-85 group-hover:opacity-100">
          {opts.canReorder ? (
            <>
              <button
                type="button"
                disabled={opts.isFirst}
                onClick={(e) => {
                  e.stopPropagation();
                  moveSectionInGroup(sec.id, -1);
                }}
                title="Переместить выше"
                aria-label="Переместить выше"
                className={`${
                  isSelected
                    ? "inline-flex"
                    : "inline-flex min-[1171px]:hidden min-[1171px]:group-hover:inline-flex min-[1171px]:group-focus-within:inline-flex"
                } h-7 w-7 min-[1171px]:h-6 min-[1171px]:w-6 items-center justify-center rounded text-[#616161] hover:bg-[#E3E3E3] hover:text-[#1A1A1A] disabled:opacity-25`}
              >
                <ArrowUp className="h-3.5 w-3.5 min-[1171px]:h-3 min-[1171px]:w-3" />
              </button>
              <button
                type="button"
                disabled={opts.isLast}
                onClick={(e) => {
                  e.stopPropagation();
                  moveSectionInGroup(sec.id, 1);
                }}
                title="Переместить ниже"
                aria-label="Переместить ниже"
                className={`${
                  isSelected
                    ? "inline-flex"
                    : "inline-flex min-[1171px]:hidden min-[1171px]:group-hover:inline-flex min-[1171px]:group-focus-within:inline-flex"
                } h-7 w-7 min-[1171px]:h-6 min-[1171px]:w-6 items-center justify-center rounded text-[#616161] hover:bg-[#E3E3E3] hover:text-[#1A1A1A] disabled:opacity-25`}
              >
                <ArrowDown className="h-3.5 w-3.5 min-[1171px]:h-3 min-[1171px]:w-3" />
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleSectionEnabled(sec.id);
            }}
            title={sec.enabled ? "Скрыть секцию" : "Показать секцию"}
            aria-label={sec.enabled ? "Скрыть секцию" : "Показать секцию"}
            className="inline-flex h-7 w-7 min-[1171px]:h-6 min-[1171px]:w-6 items-center justify-center rounded text-[#616161] hover:bg-[#E3E3E3] hover:text-[#1A1A1A]"
          >
            {sec.enabled ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 text-amber-600" />
            )}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              deleteSection(sec.id);
            }}
            title="Удалить секцию"
            aria-label="Удалить секцию"
            className={`${
              isSelected
                ? "inline-flex"
                : "inline-flex min-[1171px]:hidden min-[1171px]:group-hover:inline-flex min-[1171px]:group-focus-within:inline-flex"
            } h-7 w-7 min-[1171px]:h-6 min-[1171px]:w-6 items-center justify-center rounded text-[#616161] hover:bg-rose-50 hover:text-rose-600`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // Loading / Error Views
  // ============================================================================

  if (authLoading || loading) {
    return (
      <div className="fixed inset-0 z-40 bg-[#F1F1F1] flex items-center justify-center">
        <PageLoader label="Открываем редактор Online Store 2.0..." />
      </div>
    );
  }

  if (
    loadError ||
    !themeRow ||
    !config ||
    !storefrontData ||
    !effectiveTokens
  ) {
    return (
      <div className="fixed inset-0 z-40 bg-[#F1F1F1] flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <EmptyState
            icon={<Palette className="h-6 w-6" />}
            title="Не удалось открыть редактор темы"
            description={
              loadError || "Тема не найдена или нет доступа к магазину."
            }
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                {storeId && storeSlug && themeId ? (
                  <Button
                    variant="outline"
                    onClick={() =>
                      void loadEditorData(storeId, storeSlug, themeId)
                    }
                  >
                    Повторить
                  </Button>
                ) : null}
                <Link href="/admin/themes">
                  <Button leftIcon={<ArrowLeft className="h-4 w-4" />}>
                    Вернуться к темам
                  </Button>
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const isPrivateStore = activeStore
    ? activeStore.privateStore
    : Boolean(storefrontData.store.settings.privateStore);

  const themeDisplayName =
    THEME_CATALOG[config.themeCode]?.name ?? themeRow.name;

  const previewWidthClass =
    viewport === "desktop"
      ? "w-full"
      : viewport === "tablet"
        ? "w-[768px]"
        : "w-[390px]";

  const forceScrollableCanvas =
    userPickedViewport && viewport !== "mobile"
      ? viewport === "tablet"
        ? "min-w-[768px] shrink-0"
        : "min-w-[1024px] lg:min-w-0 shrink-0"
      : "max-w-full";

  const TemplateIcon =
    pageTemplate === "home"
      ? Home
      : pageTemplate === "catalog"
        ? LayoutGrid
        : Package;

  const templateTitle =
    pageTemplate === "home"
      ? "Главная страница"
      : pageTemplate === "catalog"
        ? "Каталог товаров"
        : "Карточка товара";

  return (
    <div
      className="theme-workshop fixed inset-0 z-40 flex flex-col bg-[#F1F1F1] overflow-hidden"
      data-panel={panel}
    >
      {/* ===================================================================== */}
      {/* SHOPIFY ONLINE STORE 2.0 TOP #1A1A1A BAR (h-14)                       */}
      {/* ===================================================================== */}
      <header className="h-14 bg-[#1A1A1A] text-white border-b border-white/10 px-3 flex items-center justify-between gap-2 shrink-0">
        {/* Left: ← Выйти + Theme Display Name + Status Dot Badge */}
        <div className="flex items-center gap-2 min-w-0 shrink">
          <Link
            href="/admin/themes"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-white/85 hover:bg-white/10 hover:text-white transition-colors shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Выйти</span>
          </Link>

          <span className="h-4 w-px bg-white/15 shrink-0" />

          <span className="text-[13px] font-bold text-white truncate max-w-[140px]">
            {themeDisplayName}
          </span>

          {dirty ? (
            <div className="hidden min-[420px]:inline-flex items-center gap-1.5 rounded-full bg-[#3B2E12] border border-[#E5A500]/35 px-2 py-0.5 text-[11px] font-semibold text-[#FDE68A] shrink-0 whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
              Не сохранено
            </div>
          ) : themeRow.isPublished ? (
            <div className="hidden min-[420px]:inline-flex items-center gap-1.5 rounded-full bg-[#0C3B28] border border-[#008060]/40 px-2 py-0.5 text-[11px] font-semibold text-[#86EFAC] shrink-0 whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
              {isPrivateStore ? "Тема активна · закрыто" : "Тема опубликована"}
            </div>
          ) : (
            <div className="hidden min-[420px]:inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white/75 shrink-0 whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full bg-white/60" />
              Черновик темы
            </div>
          )}
        </div>

        {/* Center: Page Template Switcher + Desktop/Tablet/Mobile Switcher + Live Link */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="relative flex items-center min-w-0">
            <TemplateIcon className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-white/65" />
            <select
              aria-label="Шаблон страницы"
              value={pageTemplate}
              onChange={(e) => setPageTemplate(e.target.value as PageTemplate)}
              className="vitrina-select h-8 rounded-lg border border-white/15 bg-[#2A2A2A] hover:bg-[#333333] pl-7 pr-6 text-xs font-semibold text-white focus:border-[#008060] focus:outline-none cursor-pointer"
            >
              <option value="home" className="bg-[#1A1A1A] text-white">
                Главная страница
              </option>
              <option value="catalog" className="bg-[#1A1A1A] text-white">
                Каталог товаров
              </option>
              <option value="product" className="bg-[#1A1A1A] text-white">
                Карточка товара
              </option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-white/65" />
          </div>

          <div className="flex items-center gap-0.5 rounded-lg bg-[#2A2A2A] p-0.5 border border-white/10">
            {[
              { id: "desktop" as const, title: "Десктоп", icon: Monitor },
              { id: "tablet" as const, title: "Планшет 768px", icon: Tablet },
              {
                id: "mobile" as const,
                title: "Смартфон 390px",
                icon: Smartphone,
              },
            ].map((vp) => {
              const Icon = vp.icon;
              const active = viewport === vp.id;
              return (
                <button
                  key={vp.id}
                  type="button"
                  title={vp.title}
                  aria-label={vp.title}
                  onClick={() => {
                    setUserPickedViewport(true);
                    setViewport(vp.id);
                    setPanel("preview");
                  }}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-all ${
                    active
                      ? "bg-white text-[#1A1A1A] shadow-xs"
                      : "text-white/65 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>

          <a
            href={`/s/${encodeURIComponent(storeSlug)}`}
            target="_blank"
            rel="noopener noreferrer"
            title={
              isPrivateStore
                ? "Предпросмотр магазина (виден только команде)"
                : "Открыть магазин"
            }
            aria-label={
              isPrivateStore
                ? "Предпросмотр магазина (виден только команде)"
                : "Открыть магазин"
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-white/75 hover:bg-white/10 hover:text-white transition-colors shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* Right: Undo + Reset + Save Draft + Publish */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            disabled={historyStack.length === 0}
            onClick={handleUndo}
            title="Отменить последнее изменение"
            aria-label="Отменить последнее изменение"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white disabled:opacity-30 transition-colors"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={savingMode !== null}
            onClick={() => void handleResetDraft()}
            title="Сбросить черновик"
            aria-label="Сбросить черновик"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-white/75 hover:bg-white/10 hover:text-white disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            {savingMode === "reset" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            <span className="hidden xl:inline">Сбросить</span>
          </button>

          <button
            type="button"
            disabled={savingMode !== null}
            onClick={() => void handleSave(false)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            {savingMode === "draft" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : null}
            <span>В черновик</span>
          </button>

          <button
            type="button"
            disabled={savingMode !== null}
            onClick={() => {
              const confirmMsg = isPrivateStore
                ? "Назначить эту тему основной? Магазин сейчас закрыт — новый дизайн будет виден только команде в предпросмотре, а не покупателям. Открыть магазин для покупателей можно в кабинете в разделе «Главная»."
                : "Опубликовать изменения темы? Магазин открыт — новый дизайн сразу увидят покупатели на витрине.";
              if (window.confirm(confirmMsg)) void handleSave(true);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#008060] hover:bg-[#006E52] px-3.5 text-xs font-semibold text-white shadow-xs disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            {savingMode === "publish" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : null}
            <span>Опубликовать</span>
          </button>
        </div>
      </header>

      {/* Explicit Store Visibility vs Theme Status Bar (always visible on desktop & mobile) */}
      {isPrivateStore ? (
        <div
          role="status"
          className="bg-[#FFFBEB] border-b border-[#FDE68A] px-3 py-1.5 text-[11.5px] text-[#78350F] flex flex-wrap items-center justify-between gap-x-3 gap-y-1 shrink-0"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <Lock className="h-3.5 w-3.5 text-[#D97706] shrink-0" />
            <span>
              <strong>Магазин закрыт</strong> — витрина видна только команде.{" "}
              {themeRow.isPublished
                ? "Эта тема выбрана основной для предпросмотра."
                : "Эта тема пока в черновике."}
              {dirty ? " Есть несохранённые правки." : ""}
            </span>
          </span>
          <Link
            href="/admin"
            className="font-semibold text-[#92400E] underline underline-offset-2 hover:text-[#451A03] shrink-0"
          >
            Открыть магазин: Кабинет → Главная
          </Link>
        </div>
      ) : (
        <div
          role="status"
          className="bg-[#F8FAFC] border-b border-[#E3E3E3] px-3 py-1 text-[11.5px] text-[#334155] flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 shrink-0"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <Globe className="h-3.5 w-3.5 text-[#008060] shrink-0" />
            <span>
              <strong>Магазин открыт для покупателей</strong> ·{" "}
              {themeRow.isPublished
                ? dirty
                  ? "На витрине показана прошлая опубликованная версия (в редакторе есть несохранённые правки)."
                  : "Эта тема опубликована и сейчас видна покупателям."
                : "Эта тема пока в черновике и не видна покупателям до публикации."}
            </span>
          </span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 3-PANE OS 2.0 WORKSPACE:                                              */}
      {/* [Icon Rail 48px + Left Outline Tree] | [Center Live Preview] | [Right Inspector] */}
      {/* ===================================================================== */}
      <div className="workshop-tabs">
        {(["tree", "preview", "settings"] as const).map((p, i) => (
          <button
            key={p}
            type="button"
            aria-pressed={panel === p}
            onClick={() => {
              setPanel(p);
              if (p === "tree") setActiveTab("sections");
            }}
          >
            {["Секции", "Просмотр", "Настройки"][i]}
          </button>
        ))}
      </div>
      <div className="workshop-body min-h-0 flex-1 flex bg-[#F1F1F1] overflow-hidden">
        {/* Far-Left Narrow Icon Rail (48px) */}
        <nav
          aria-label="Разделы редактора"
          className="w-12 bg-white border-r border-[#E3E3E3] flex flex-col items-center py-3 gap-1.5 shrink-0"
        >
          {[
            { id: "sections" as const, title: "Секции страницы", icon: Layers },
            {
              id: "design" as const,
              title: "Цвета и типографика",
              icon: Palette,
            },
            { id: "seo" as const, title: "SEO и Open Graph", icon: Globe },
            { id: "css" as const, title: "Свой CSS", icon: Code2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.title}
                aria-label={item.title}
                onClick={() => {
                  setActiveTab(item.id);
                  setPanel(item.id === "sections" ? "tree" : "settings");
                }}
                className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                  active
                    ? "bg-[#1A1A1A] text-white"
                    : "text-[#616161] hover:bg-[#F5F5F5] hover:text-[#1A1A1A]"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </button>
            );
          })}
        </nav>

        {/* PANE 1: Left #FFFFFF Section Outline Tree (always visible on desktop) */}
        <aside className="w-[240px] xl:w-[256px] bg-white border-r border-[#E3E3E3] flex flex-col shrink-0 overflow-hidden">
          <div className="px-3.5 py-3 border-b border-[#EBEBEB] flex items-center justify-between shrink-0">
            <h2 className="text-[13px] font-bold text-[#1A1A1A] truncate">
              {templateTitle}
            </h2>
            <span className="text-[11px] text-[#616161] tabular-nums">
              {config.sections.length} секц.
            </span>
          </div>

          <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
            {/* GROUP 1: ШАПКА */}
            <div className="space-y-0.5">
              <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[#616161]">
                Шапка
              </p>
              {headerAnnouncements.map((sec) => renderTreeRow(sec))}
              <button
                type="button"
                onClick={() => {
                  setActiveTab("sections");
                  setDrilledSectionId(HEADER_DRILL_ID);
                  setPanel("settings");
                }}
                className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg px-2 text-left transition-colors ${
                  activeTab === "sections" &&
                  drilledSectionId === HEADER_DRILL_ID
                    ? "bg-[#EDF4FF] text-[#005BD3] ring-1 ring-inset ring-[#005BD3]/25"
                    : "hover:bg-[#F1F1F1] text-[#1A1A1A]"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <PanelTop
                    className={`h-3.5 w-3.5 shrink-0 ${
                      activeTab === "sections" &&
                      drilledSectionId === HEADER_DRILL_ID
                        ? "text-[#005BD3]"
                        : "text-[#616161]"
                    }`}
                  />
                  <span className="truncate text-[12.5px] font-medium">
                    Шапка сайта
                  </span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 opacity-60 shrink-0" />
              </button>
            </div>

            {/* GROUP 2: ШАБЛОН */}
            <div className="space-y-0.5 pt-2 border-t border-[#EBEBEB]">
              <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[#616161]">
                Шаблон
              </p>
              {bodySections.map((sec, idx) =>
                renderTreeRow(sec, {
                  canReorder: true,
                  isFirst: idx === 0,
                  isLast: idx === bodySections.length - 1,
                }),
              )}

              {/* Add Section Dashed Button */}
              <div className="pt-1.5 px-1">
                <button
                  type="button"
                  onClick={() => setAddPickerOpen((v) => !v)}
                  className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#C9CCCF] text-xs font-semibold text-[#005BD3] transition-colors hover:border-[#005BD3] hover:bg-[#F4F8FF]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Добавить секцию
                </button>
              </div>

              {/* Inline Section Picker */}
              {addPickerOpen ? (
                <div className="mt-2 rounded-xl border border-[#D1D1D1] bg-[#FAFAFA] p-2.5 space-y-2 animate-fade-in">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-bold text-[#1A1A1A]">
                      Выберите секцию (12)
                    </span>
                    <button
                      type="button"
                      onClick={() => setAddPickerOpen(false)}
                      className="text-[#616161] hover:text-[#1A1A1A]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-1 max-h-56 overflow-y-auto pr-0.5">
                    {SECTION_TYPES.map((type) => {
                      const Icon = SECTION_ICONS[type] ?? Layers;
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => addSection(type)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-transparent bg-white px-2.5 py-1.5 text-left text-xs font-medium text-[#1A1A1A] hover:border-[#005BD3] hover:bg-[#F4F8FF] transition-colors"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Icon className="h-3.5 w-3.5 text-[#616161] shrink-0" />
                            <span className="truncate">
                              {SECTION_SHORT_LABELS[type]}
                            </span>
                          </span>
                          <Plus className="h-3 w-3 text-[#005BD3] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            {/* GROUP 3: ПОДВАЛ */}
            <div className="space-y-0.5 pt-2 border-t border-[#EBEBEB]">
              <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[#616161]">
                Подвал
              </p>
              {footerSections.length > 0 ? (
                footerSections.map((sec) => renderTreeRow(sec))
              ) : (
                <button
                  type="button"
                  onClick={() => addSection("footer")}
                  className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-xs font-medium text-[#005BD3] hover:bg-[#F4F8FF]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Добавить подвал
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* PANE 2: Center Live Interactive Preview Canvas on #F1F1F1 */}
        <main
          className={`flex-1 min-w-0 p-2 sm:p-4 overflow-auto flex ${
            userPickedViewport && viewport !== "mobile"
              ? "justify-start lg:justify-center"
              : "justify-center"
          } items-start bg-[#F1F1F1]`}
        >
          <div
            className={`shop-style-scope ${previewWidthClass} ${forceScrollableCanvas} transition-all duration-300 bg-white rounded-xl shadow-md border border-black/[0.08] overflow-hidden`}
          >
            {pageTemplate === "home" ? (
              <ThemeRenderer
                store={storefrontData.store}
                config={config}
                customCss={customCss}
                injectCustomCss
                menusByLocation={storefrontData.menusByLocation}
                pages={storefrontData.pages}
                collections={storefrontData.collections}
                products={storefrontData.featuredProducts}
                reviews={storefrontData.reviews}
                previewMode
                previewViewport={viewport}
                selectedSectionId={
                  drilledSectionId && drilledSectionId !== HEADER_DRILL_ID
                    ? drilledSectionId
                    : null
                }
                onSelectSection={(id) => {
                  setActiveTab("sections");
                  setDrilledSectionId(id);
                  setPanel("settings");
                }}
                selectedHeader={drilledSectionId === HEADER_DRILL_ID}
                onSelectHeader={() => {
                  setActiveTab("sections");
                  setDrilledSectionId(HEADER_DRILL_ID);
                  setPanel("settings");
                }}
              />
            ) : pageTemplate === "catalog" ? (
              <>
                {customCss.trim().length > 0 ? (
                  <ShopStyles css={customCss} />
                ) : null}
                <CatalogTemplatePreview
                  storefrontData={storefrontData}
                  products={catalogProducts}
                  config={config}
                  tokens={effectiveTokens}
                  viewport={viewport}
                  selectedHeader={drilledSectionId === HEADER_DRILL_ID}
                  onSelectHeader={() => {
                    setActiveTab("sections");
                    setDrilledSectionId(HEADER_DRILL_ID);
                    setPanel("settings");
                  }}
                />
              </>
            ) : (
              <>
                {customCss.trim().length > 0 ? (
                  <ShopStyles css={customCss} />
                ) : null}
                <ProductTemplatePreview
                  storefrontData={storefrontData}
                  products={catalogProducts}
                  config={config}
                  tokens={effectiveTokens}
                  viewport={viewport}
                  selectedHeader={drilledSectionId === HEADER_DRILL_ID}
                  onSelectHeader={() => {
                    setActiveTab("sections");
                    setDrilledSectionId(HEADER_DRILL_ID);
                    setPanel("settings");
                  }}
                />
              </>
            )}
          </div>
        </main>

        {/* PANE 3: Right #FFFFFF Contextual Inspector Panel */}
        <aside className="flex w-[296px] xl:w-[320px] bg-white border-l border-[#E3E3E3] flex-col shrink-0 overflow-hidden">
          <div className="min-[1171px]:hidden border-b border-[#EBEBEB] bg-[#FAFAFA] px-2.5 py-1.5 flex items-center gap-1 overflow-x-auto shrink-0">
            {(
              [
                { id: "sections", label: "Секция" },
                { id: "design", label: "Дизайн" },
                { id: "seo", label: "SEO" },
                { id: "css", label: "CSS" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? "bg-[#1A1A1A] text-white"
                    : "text-[#4A4A4A] hover:bg-[#EBEBEB]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {activeTab === "sections" ? (
            <>
              <div className="px-3.5 py-3 border-b border-[#EBEBEB] flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#616161]">
                    Инспектор секции
                  </p>
                  <h2 className="text-[13px] font-bold text-[#1A1A1A] truncate">
                    {drilledSectionId === HEADER_DRILL_ID
                      ? "Шапка сайта"
                      : drilledSection
                        ? SECTION_SHORT_LABELS[drilledSection.type]
                        : "Выберите секцию"}
                  </h2>
                </div>

                {drilledSection ? (
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleSectionEnabled(drilledSection.id)}
                      title={
                        drilledSection.enabled
                          ? "Скрыть секцию"
                          : "Показать секцию"
                      }
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#616161] hover:bg-[#F1F1F1] hover:text-[#1A1A1A]"
                    >
                      {drilledSection.enabled ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSection(drilledSection.id)}
                      title="Удалить секцию"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#616161] hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
                {drilledSectionId === HEADER_DRILL_ID ? (
                  renderHeaderInspector()
                ) : drilledSection ? (
                  renderSectionInspector(drilledSection)
                ) : (
                  <div className="rounded-xl border border-dashed border-[#D1D1D1] bg-[#FAFAFA] p-4 text-center space-y-2">
                    <p className="text-xs font-semibold text-[#1A1A1A]">
                      Кликните по любой секции слева или прямо на витрине
                    </p>
                    <p className="text-[11px] text-[#616161] leading-relaxed">
                      Здесь мгновенно откроются её настройки текстов,
                      фотографий, кнопок и расположения.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab("design")}
                      className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D1D1D1] bg-white px-3 text-xs font-semibold text-[#1A1A1A] hover:bg-[#F7F7F7]"
                    >
                      <Palette className="h-3.5 w-3.5" />
                      Цвета и шрифты темы
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : null}

          {activeTab === "design" ? (
            <>
              <div className="px-3.5 py-3 border-b border-[#EBEBEB] shrink-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#616161]">
                  Оформление витрины
                </p>
                <h2 className="text-[13px] font-bold text-[#1A1A1A]">
                  Цвета, шрифты и сетка
                </h2>
              </div>
              <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
                {/* Colors */}
                <div className="space-y-2.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#616161]">
                    Палитра цветов
                  </h3>
                  <div className="space-y-2">
                    {COLOR_FIELDS.map(({ key, label }) => {
                      const val = String(effectiveTokens[key]);
                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#EBEBEB] bg-[#FAFAFA] px-2.5 py-1.5"
                        >
                          <span className="text-xs text-[#303030] truncate">
                            {label}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <input
                              type="color"
                              value={
                                /^#[0-9a-fA-F]{6}$/.test(val) ? val : "#121212"
                              }
                              onChange={(e) =>
                                updateToken(key, e.target.value as never)
                              }
                              className="h-6 w-6 rounded border border-[#C9CCCF] cursor-pointer bg-white"
                            />
                            <input
                              type="text"
                              value={val}
                              onChange={(e) =>
                                updateToken(key, e.target.value as never)
                              }
                              className="w-[88px] rounded border border-[#C9CCCF] bg-white px-1.5 py-0.5 text-[11px] font-mono text-[#1A1A1A]"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Typography */}
                <div className="space-y-2.5 border-t border-[#EBEBEB] pt-4">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#616161]">
                    Типографика
                  </h3>
                  <div>
                    <label className={labelCls}>Шрифт заголовков</label>
                    {renderSelectWrapper(
                      <select
                        value={effectiveTokens.fontHeading}
                        onChange={(e) =>
                          updateToken("fontHeading", e.target.value)
                        }
                        className={selectCls}
                      >
                        {HEADING_FONT_OPTIONS.map((f) => (
                          <option key={f.value} value={f.value}>
                            {f.label}
                          </option>
                        ))}
                      </select>,
                    )}
                  </div>
                  <div>
                    <label className={labelCls}>Основной шрифт</label>
                    {renderSelectWrapper(
                      <select
                        value={effectiveTokens.fontBody}
                        onChange={(e) =>
                          updateToken("fontBody", e.target.value)
                        }
                        className={selectCls}
                      >
                        {BODY_FONT_OPTIONS.map((f) => (
                          <option key={f.value} value={f.value}>
                            {f.label}
                          </option>
                        ))}
                      </select>,
                    )}
                  </div>
                </div>

                {/* Geometry & Radii */}
                <div className="space-y-2.5 border-t border-[#EBEBEB] pt-4">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#616161]">
                    Сетка и скругления
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={labelCls}>Карточки</label>
                      {renderSelectWrapper(
                        <select
                          value={effectiveTokens.radiusCard}
                          onChange={(e) =>
                            updateToken(
                              "radiusCard",
                              e.target.value as ThemeTokens["radiusCard"],
                            )
                          }
                          className={selectCls}
                        >
                          {(
                            [
                              "0px",
                              "4px",
                              "8px",
                              "12px",
                              "16px",
                              "24px",
                            ] as const
                          ).map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>,
                      )}
                    </div>
                    <div>
                      <label className={labelCls}>Кнопки</label>
                      {renderSelectWrapper(
                        <select
                          value={effectiveTokens.radiusButton}
                          onChange={(e) =>
                            updateToken(
                              "radiusButton",
                              e.target.value as ThemeTokens["radiusButton"],
                            )
                          }
                          className={selectCls}
                        >
                          <option value="0px">0px (Острые)</option>
                          <option value="4px">4px</option>
                          <option value="8px">8px</option>
                          <option value="12px">12px</option>
                          <option value="9999px">9999px (Капсула)</option>
                        </select>,
                      )}
                    </div>
                    <div>
                      <label className={labelCls}>Пропорция фото</label>
                      {renderSelectWrapper(
                        <select
                          value={effectiveTokens.cardAspectRatio}
                          onChange={(e) =>
                            updateToken(
                              "cardAspectRatio",
                              e.target.value as ThemeTokens["cardAspectRatio"],
                            )
                          }
                          className={selectCls}
                        >
                          <option value="portrait">Портрет (4:5)</option>
                          <option value="square">Квадрат (1:1)</option>
                          <option value="landscape">Альбом (4:3)</option>
                        </select>,
                      )}
                    </div>
                    <div>
                      <label className={labelCls}>Контейнер</label>
                      {renderSelectWrapper(
                        <select
                          value={effectiveTokens.containerMaxWidth}
                          onChange={(e) =>
                            updateToken(
                              "containerMaxWidth",
                              e.target
                                .value as ThemeTokens["containerMaxWidth"],
                            )
                          }
                          className={selectCls}
                        >
                          {(
                            ["1140px", "1240px", "1320px", "1440px"] as const
                          ).map((w) => (
                            <option key={w} value={w}>
                              {w}
                            </option>
                          ))}
                        </select>,
                      )}
                    </div>
                  </div>
                </div>

                {/* Header quick settings */}
                <div className="space-y-2.5 border-t border-[#EBEBEB] pt-4">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#616161]">
                    Шапка сайта
                  </h3>
                  {renderHeaderInspector()}
                </div>
              </div>
            </>
          ) : null}

          {activeTab === "seo" ? (
            <>
              <div className="px-3.5 py-3 border-b border-[#EBEBEB] shrink-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#616161]">
                  Продвижение
                </p>
                <h2 className="text-[13px] font-bold text-[#1A1A1A]">
                  SEO и Open Graph
                </h2>
              </div>
              <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
                <div>
                  <label className={labelCls}>Шаблон Title *</label>
                  <input
                    type="text"
                    value={config.seo.titleTemplate}
                    onChange={(e) => updateSeo("titleTemplate", e.target.value)}
                    placeholder="%s — Мой магазин"
                    className={fieldCls}
                  />
                  <p className="mt-1 text-[11px] text-[#616161]">
                    <code className="font-mono">%s</code> заменяется на название
                    страницы или товара.
                  </p>
                </div>
                <div>
                  <label className={labelCls}>Meta Description</label>
                  <textarea
                    rows={4}
                    value={config.seo.defaultDescription}
                    onChange={(e) =>
                      updateSeo("defaultDescription", e.target.value)
                    }
                    className={fieldCls}
                  />
                </div>
                <div className="space-y-2">
                  <label className={labelCls}>OG Image URL</label>
                  <input
                    type="text"
                    value={config.seo.ogImageUrl ?? ""}
                    onChange={(e) =>
                      updateSeo("ogImageUrl", e.target.value || undefined)
                    }
                    placeholder="/images/heroes/dawn-hero.jpg"
                    className={`${fieldCls} font-mono`}
                  />
                  <div className="grid grid-cols-5 gap-1">
                    {EDITOR_HERO_PHOTO_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        title={preset.label}
                        onClick={() => updateSeo("ogImageUrl", preset.url)}
                        className={`aspect-[16/10] overflow-hidden rounded border ${
                          config.seo.ogImageUrl === preset.url
                            ? "border-[#005BD3] ring-2 ring-[#005BD3]/30"
                            : "border-[#D1D1D1] hover:border-[#616161]"
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mini Search Snippet Preview */}
                <div className="rounded-xl border border-[#E3E3E3] bg-[#FAFAFA] p-3 space-y-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#616161]">
                    Предпросмотр в поиске
                  </p>
                  <p className="text-xs font-semibold text-[#1A0DAB] truncate">
                    {config.seo.titleTemplate.replace(
                      "%s",
                      storefrontData.store.name,
                    )}
                  </p>
                  <p className="text-[11px] text-[#006621] font-mono truncate">
                    https://{storeSlug}.vitrina.ru
                  </p>
                  <p className="text-[11px] text-[#545454] line-clamp-2 leading-snug">
                    {config.seo.defaultDescription ||
                      "Описание вашего интернет-магазина в результатах поиска."}
                  </p>
                </div>
              </div>
            </>
          ) : null}

          {activeTab === "css" ? (
            <>
              <div className="px-3.5 py-3 border-b border-[#EBEBEB] shrink-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#616161]">
                  Код
                </p>
                <h2 className="text-[13px] font-bold text-[#1A1A1A]">
                  Пользовательский CSS
                </h2>
              </div>
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                <p className="text-xs text-[#616161] leading-relaxed">
                  Стили применяются к витрине мгновенно в предпросмотре и
                  сохраняются вместе с темой.
                </p>
                <textarea
                  rows={18}
                  value={customCss}
                  onChange={(e) => updateCustomCss(e.target.value)}
                  placeholder={`.vitrina-theme-canvas h1 {\n  letter-spacing: -0.02em;\n}`}
                  spellCheck={false}
                  className="w-full rounded-xl border border-[#303030] bg-[#1A1A1A] p-3 font-mono text-[11px] leading-relaxed text-[#A7F3D0] placeholder:text-[#6B7280] focus:border-[#008060] focus:outline-none"
                />
                <div className="flex items-center gap-1.5 text-[11px] text-[#616161]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#008060] shrink-0" />
                  <span>Безопасная изоляция стилей активна</span>
                </div>
              </div>
            </>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
