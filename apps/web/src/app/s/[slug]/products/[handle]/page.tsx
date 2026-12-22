"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  MessageSquarePlus,
  Minus,
  Package,
  Plus,
  RotateCcw,
  ShoppingBag,
  Star,
  Truck,
} from "lucide-react";
import {
  DELIVERY_MODE_LABELS_RU,
  formatCountRu,
  formatDateRu,
  formatRub,
  RUSSIAN_CITIES,
  type DeliveryTariff,
  type ThemeTokens,
} from "@vitrina/shared";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import { useToast } from "@/components/ui";
import { useCart } from "@/components/storefront/CartProvider";
import { StorefrontProductCard } from "@/components/storefront/StorefrontShell";
import { PrestigeProductView } from "@/components/themes/prestige/PrestigeSubpages";
import { CamelliaProductView } from "@/components/themes/camellia";
import { CreativeProductView } from "@/components/themes/creative";
import { BordersProductView } from "@/components/themes/borders";
import { BassProductView } from "@/components/themes/bass";
import { BlazeProductView } from "@/components/themes/blaze";
import {
  getAspectClass,
  getDefaultVariant,
  getDiscountPercent,
  getProductPrimaryImage,
  isDarkColor,
  isLegacyOrMissingImageUrl,
  resolveFontFamily,
  useStorefront,
  type StorefrontProductDetailResponse,
  type StorefrontProductVariant,
  type StorefrontReview,
} from "@/components/storefront/types";

interface DeliveryQuoteResponse {
  fromCity: string;
  toCity: string;
  weightGrams: number;
  tariffs: DeliveryTariff[];
}

interface CreateReviewResponse {
  review: StorefrontReview;
  productRating: {
    ratingAvg: number;
    reviewsCount: number;
  };
}

function getInnerRadius(cardRadius: ThemeTokens["radiusCard"]): string {
  switch (cardRadius) {
    case "0px":
      return "0px";
    case "4px":
      return "4px";
    case "24px":
      return "14px";
    case "16px":
      return "10px";
    default:
      return "8px";
  }
}

function isMeaningfulVariantTitle(title?: string | null): boolean {
  if (!title) return false;
  const norm = title.trim().toLowerCase();
  return (
    norm.length > 0 &&
    norm !== "базовый" &&
    norm !== "по умолчанию" &&
    norm !== "default" &&
    norm !== "default title"
  );
}

function formatEtaLabel(minDays: number, maxDays: number): string {
  if (minDays <= 0 && maxDays <= 0) return "сегодня";
  if (minDays === maxDays) return `${minDays} дн.`;
  return `${minDays}–${maxDays} дн.`;
}

export default function StorefrontProductPage() {
  const params = useParams<{ handle: string }>();
  const handle = typeof params?.handle === "string" ? params.handle : "";
  const { slug, data } = useStorefront();

  const nativeProps = {
    slug,
    handle,
    storeProducts: data.featuredProducts,
  };

  switch (data.theme.config.themeCode) {
    case "prestige":
      return <PrestigeProductView {...nativeProps} />;
    case "botanika":
      return <CamelliaProductView {...nativeProps} />;
    case "sever":
      return <CreativeProductView {...nativeProps} />;
    case "borders":
      return <BordersProductView {...nativeProps} />;
    case "techno":
      return <BassProductView {...nativeProps} />;
    case "urban":
      return <BlazeProductView {...nativeProps} />;
    default:
      return <GenericStorefrontProductPage />;
  }
}

function GenericStorefrontProductPage() {
  const params = useParams<{ handle: string }>();
  const handle = typeof params?.handle === "string" ? params.handle : "";
  const { slug, data, tokens } = useStorefront();
  const cart = useCart();
  const toast = useToast();
  const themeCode = data.theme.config.themeCode;

  const [detail, setDetail] = useState<StorefrontProductDetailResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null,
  );
  const [activeImageUrl, setActiveImageUrl] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);

  // Delivery estimator state
  const [estimatorCity, setEstimatorCity] = useState(
    data.store.city || "Москва",
  );
  const [quotes, setQuotes] = useState<DeliveryTariff[]>([]);
  const [quotesLoading, setQuotesLoading] = useState(false);
  const [showAllTariffs, setShowAllTariffs] = useState(false);

  // Review form state
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewAuthorName, setReviewAuthorName] = useState("");
  const [reviewAuthorCity, setReviewAuthorCity] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewBody, setReviewBody] = useState("");
  const [reviewOrderNumber, setReviewOrderNumber] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = useCallback(
    async (signal?: AbortSignal) => {
      if (!handle) return;
      setLoading(true);
      setError(null);
      setIsNotFound(false);
      try {
        const res = await apiGet<StorefrontProductDetailResponse>(
          `/api/storefront/${encodeURIComponent(slug)}/products/${encodeURIComponent(handle)}`,
          { skipAuthRefresh: true, signal },
        );
        if (signal?.aborted) return;
        setDetail(res);
        const defVar = getDefaultVariant(res.product);
        setSelectedVariantId(defVar?.id ?? null);

        const sortedImgs = [...(res.product.images ?? [])].sort(
          (a, b) => a.position - b.position,
        );
        const validVariantImg = !isLegacyOrMissingImageUrl(defVar?.imageUrl)
          ? defVar!.imageUrl!.trim()
          : null;
        const validProductImg = sortedImgs.find(
          (img) => !isLegacyOrMissingImageUrl(img.url),
        )?.url;
        const fallbackImg = getProductPrimaryImage(res.product, themeCode);

        setActiveImageUrl(
          validVariantImg ?? validProductImg?.trim() ?? fallbackImg,
        );
        setQty(1);
      } catch (err) {
        if (signal?.aborted) return;
        if (err instanceof ApiError && err.status === 404) {
          setIsNotFound(true);
        }
        setError(
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить карточку товара.",
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [slug, handle, themeCode],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    void loadProduct(ctrl.signal);
    return () => ctrl.abort();
  }, [loadProduct]);

  const product = detail?.product ?? null;

  const activeVariant: StorefrontProductVariant | null = useMemo(() => {
    if (!product) return null;
    return (
      product.variants.find((v) => v.id === selectedVariantId) ??
      getDefaultVariant(product)
    );
  }, [product, selectedVariantId]);

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const list: Array<{ url: string; alt: string }> = [];
    const seen = new Set<string>();
    const sorted = [...(product.images ?? [])].sort(
      (a, b) => a.position - b.position,
    );
    for (const img of sorted) {
      if (!isLegacyOrMissingImageUrl(img.url)) {
        const cleanUrl = img.url.trim();
        if (!seen.has(cleanUrl)) {
          seen.add(cleanUrl);
          list.push({ url: cleanUrl, alt: img.alt || product.title });
        }
      }
    }
    for (const v of product.variants) {
      if (!isLegacyOrMissingImageUrl(v.imageUrl)) {
        const cleanUrl = v.imageUrl!.trim();
        if (!seen.has(cleanUrl)) {
          seen.add(cleanUrl);
          list.push({
            url: cleanUrl,
            alt: isMeaningfulVariantTitle(v.title)
              ? `${product.title} — ${v.title}`
              : product.title,
          });
        }
      }
    }
    if (list.length === 0) {
      const fallback = getProductPrimaryImage(product, themeCode);
      if (fallback) {
        list.push({ url: fallback, alt: product.title });
      }
    }
    return list;
  }, [product, themeCode]);

  const estimatorCities = useMemo(() => {
    const base = [...RUSSIAN_CITIES];
    const storeCity = data.store.city?.trim();
    if (
      storeCity &&
      !base.some((c) => c.name.toLowerCase() === storeCity.toLowerCase())
    ) {
      return [
        {
          code: "store-city",
          name: storeCity,
          region: "",
          lat: 55.75,
          lng: 37.61,
        },
        ...base,
      ];
    }
    return base;
  }, [data.store.city]);

  // Live Delivery Estimator effect
  useEffect(() => {
    if (!product || !activeVariant || !estimatorCity) return;
    const ctrl = new AbortController();
    async function fetchQuotes() {
      setQuotesLoading(true);
      try {
        const res = await apiPost<DeliveryQuoteResponse>(
          `/api/storefront/${encodeURIComponent(slug)}/delivery/quote`,
          {
            city: estimatorCity,
            weightGrams: Math.max(50, activeVariant!.weightGrams * qty),
            subtotalKopecks: activeVariant!.priceKopecks * qty,
          },
          { skipAuthRefresh: true, signal: ctrl.signal },
        );
        if (!ctrl.signal.aborted) {
          setQuotes(res.tariffs ?? []);
        }
      } catch {
        if (!ctrl.signal.aborted) setQuotes([]);
      } finally {
        if (!ctrl.signal.aborted) setQuotesLoading(false);
      }
    }
    void fetchQuotes();
    return () => ctrl.abort();
  }, [slug, product, activeVariant, estimatorCity, qty]);

  function selectVariantAndClamp(nextVariant: StorefrontProductVariant) {
    setSelectedVariantId(nextVariant.id);
    if (!isLegacyOrMissingImageUrl(nextVariant.imageUrl)) {
      setActiveImageUrl(nextVariant.imageUrl!.trim());
    }
    if (nextVariant.trackInventory) {
      const cap = Math.max(1, Math.min(99, nextVariant.inventoryQty));
      setQty((prev) => Math.min(prev, cap));
    }
  }

  function handleSelectOption(optionName: string, optionValue: string) {
    if (!product || !activeVariant) return;
    const nextOptionValues = {
      ...activeVariant.optionValues,
      [optionName]: optionValue,
    };
    // 1. Exact combination match
    let match = product.variants.find((v) =>
      Object.entries(nextOptionValues).every(
        ([k, val]) => v.optionValues[k] === val,
      ),
    );
    // 2. Fallback: in-stock variant with chosen option value
    if (!match) {
      match = product.variants.find(
        (v) =>
          v.optionValues[optionName] === optionValue &&
          (!v.trackInventory || v.inventoryQty > 0),
      );
    }
    // 3. Fallback: any variant with chosen option value
    if (!match) {
      match = product.variants.find(
        (v) => v.optionValues[optionName] === optionValue,
      );
    }
    if (match) {
      selectVariantAndClamp(match);
    }
  }

  async function handleAddToCart() {
    if (!activeVariant) return;
    setAddingToCart(true);
    try {
      await cart.addItem(activeVariant.id, qty, { openDrawer: true });
    } finally {
      setAddingToCart(false);
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setSubmittingReview(true);
    try {
      const res = await apiPost<CreateReviewResponse>(
        `/api/storefront/${encodeURIComponent(slug)}/products/${encodeURIComponent(product.handle)}/reviews`,
        {
          authorName: reviewAuthorName.trim(),
          authorCity: reviewAuthorCity.trim() || undefined,
          rating: reviewRating,
          title: reviewTitle.trim() || undefined,
          body: reviewBody.trim(),
          orderNumber: reviewOrderNumber.trim() || undefined,
        },
        { skipAuthRefresh: true },
      );

      setDetail((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          product: {
            ...prev.product,
            ratingAvg: res.productRating.ratingAvg,
            reviewsCount: res.productRating.reviewsCount,
          },
          reviews: [res.review, ...prev.reviews],
        };
      });

      setReviewAuthorName("");
      setReviewAuthorCity("");
      setReviewRating(5);
      setReviewTitle("");
      setReviewBody("");
      setReviewOrderNumber("");
      setReviewFormOpen(false);
      toast.success(
        "Спасибо за отзыв",
        "Ваш отзыв опубликован на странице товара.",
      );
    } catch (err) {
      toast.error(
        "Не удалось отправить отзыв",
        err instanceof ApiError ? err.message : "Проверьте заполненные поля.",
      );
    } finally {
      setSubmittingReview(false);
    }
  }

  const isDarkSurface = isDarkColor(tokens.colorSurface);
  const subtleBg = isDarkSurface
    ? "rgba(255,255,255,0.05)"
    : "rgba(15,23,42,0.035)";
  const innerRadius = getInnerRadius(tokens.radiusCard);
  const primaryFg =
    tokens.colorPrimaryText ||
    (isDarkColor(tokens.colorPrimary) ? "#FFFFFF" : "#111111");
  const successColor = isDarkSurface ? "#6EE7B7" : "#15803D";
  const dangerColor = isDarkSurface ? "#FDA4AF" : "#BE123C";

  if (loading) {
    return (
      <main className="flex-1 flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-3">
          <Loader2
            className="h-7 w-7 animate-spin"
            style={{ color: tokens.colorPrimary }}
          />
          <span className="text-sm" style={{ color: tokens.colorMuted }}>
            Загружаем карточку товара...
          </span>
        </div>
      </main>
    );
  }

  if (error || !detail || !product) {
    return (
      <main className="flex-1 py-20 px-4">
        <div
          className="mx-auto max-w-md p-8 text-center space-y-4"
          style={{
            backgroundColor: tokens.colorSurface,
            border: `1px solid ${tokens.colorBorder}`,
            borderRadius: tokens.radiusCard,
          }}
        >
          <h1
            className="text-xl font-semibold tracking-tight"
            style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
          >
            {isNotFound ? "Товар не найден" : "Не удалось загрузить товар"}
          </h1>
          <p
            className="text-sm leading-relaxed"
            style={{ color: tokens.colorMuted }}
          >
            {error || "Возможно, товар снят с продажи или ссылка устарела."}
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
            {!isNotFound ? (
              <button
                type="button"
                onClick={() => void loadProduct()}
                className="inline-flex min-h-[44px] items-center gap-2 px-4 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: tokens.colorBg,
                  color: tokens.colorText,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusButton,
                }}
              >
                <RotateCcw className="h-4 w-4" />
                Повторить
              </button>
            ) : null}
            <Link
              href={`/s/${encodeURIComponent(slug)}/catalog`}
              className="inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
              style={{
                backgroundColor: tokens.colorPrimary,
                color: primaryFg,
                borderRadius: tokens.radiusButton,
              }}
            >
              <ArrowLeft className="h-4 w-4" />
              Перейти в каталог
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const priceKopecks = activeVariant?.priceKopecks ?? product.priceKopecks;
  const compareAt =
    activeVariant?.compareAtPriceKopecks ?? product.compareAtPriceKopecks;
  const discountPct = getDiscountPercent(priceKopecks, compareAt);
  const variantInStock = activeVariant
    ? !activeVariant.trackInventory || activeVariant.inventoryQty > 0
    : false;
  const maxQty = activeVariant?.trackInventory
    ? Math.max(1, Math.min(99, activeVariant.inventoryQty))
    : 99;

  const existingCartItem = activeVariant
    ? cart.items.find((i) => i.variantId === activeVariant.id)
    : undefined;

  // Filter out trivial single-value default option
  const visibleOptions = product.options.filter((opt) => {
    if (
      product.options.length === 1 &&
      product.variants.length <= 1 &&
      opt.values.length <= 1 &&
      !isMeaningfulVariantTitle(opt.values[0])
    ) {
      return false;
    }
    return opt.values.length > 0;
  });

  // Active gallery index for prev/next navigation
  const activeImageIndex = Math.max(
    0,
    galleryImages.findIndex((img) => img.url === activeImageUrl),
  );
  const displayedImageUrl =
    activeImageUrl ?? galleryImages[0]?.url ?? null;

  function stepGalleryImage(delta: number) {
    if (galleryImages.length <= 1) return;
    const nextIdx =
      (activeImageIndex + delta + galleryImages.length) % galleryImages.length;
    const target = galleryImages[nextIdx];
    if (target) {
      setActiveImageUrl(target.url);
    }
  }

  // Delivery estimator summary
  const sortedQuotes = [...quotes].sort(
    (a, b) => a.priceKopecks - b.priceKopecks,
  );
  const nonPickupQuotes = sortedQuotes.filter((q) => q.mode !== "pickup");
  const bestQuote = nonPickupQuotes[0] ?? sortedQuotes[0] ?? null;

  // Specifications
  const specRows: Array<{ label: string; value: string; mono?: boolean }> = [];
  const seenSpecLabels = new Set<string>();
  const pushUniqueSpec = (label: string, value: string, mono = false) => {
    const cleanLabel = label.trim();
    const cleanValue = value.trim();
    if (!cleanLabel || !cleanValue) return;
    const norm = cleanLabel.toLowerCase();
    if (seenSpecLabels.has(norm)) return;
    seenSpecLabels.add(norm);
    specRows.push({ label: cleanLabel, value: cleanValue, mono });
  };

  if (product.vendor) {
    pushUniqueSpec("Бренд", product.vendor);
  }
  if (activeVariant?.sku) {
    pushUniqueSpec("Артикул", activeVariant.sku, true);
  }
  for (const [key, val] of Object.entries(product.attributes ?? {})) {
    if (!val || !val.trim()) continue;
    const normKey = key.trim().toLowerCase();
    if (
      (normKey === "артикул" || normKey === "sku" || normKey === "артикул (sku)") &&
      seenSpecLabels.has("артикул")
    ) {
      continue;
    }
    pushUniqueSpec(key, val);
  }
  if (activeVariant && activeVariant.weightGrams > 0) {
    pushUniqueSpec(
      "Вес с упаковкой",
      activeVariant.weightGrams >= 1000
        ? `${(activeVariant.weightGrams / 1000).toFixed(2)} кг`
        : `${activeVariant.weightGrams} г`,
    );
  }
  if (
    activeVariant &&
    activeVariant.lengthMm > 0 &&
    activeVariant.widthMm > 0 &&
    activeVariant.heightMm > 0
  ) {
    pushUniqueSpec(
      "Габариты",
      `${Math.round(activeVariant.lengthMm / 10)} × ${Math.round(activeVariant.widthMm / 10)} × ${Math.round(activeVariant.heightMm / 10)} см`,
    );
  }

  const reviewsEnabled = data.store.settings?.enableReviews !== false;

  return (
    <main className="flex-1 pt-6 pb-28 sm:py-10">
      <div
        className="mx-auto px-4 sm:px-6 space-y-12 sm:space-y-16"
        style={{ maxWidth: tokens.containerMaxWidth }}
      >
        {/* Breadcrumbs */}
        <nav
          aria-label="Навигация"
          className="flex flex-wrap items-center gap-2 text-xs"
          style={{ color: tokens.colorMuted }}
        >
          <Link
            href={`/s/${encodeURIComponent(slug)}`}
            className="hover:underline underline-offset-4"
          >
            Главная
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            href={`/s/${encodeURIComponent(slug)}/catalog`}
            className="hover:underline underline-offset-4"
          >
            Каталог
          </Link>
          {detail.collections[0] ? (
            <>
              <span aria-hidden="true">/</span>
              <Link
                href={`/s/${encodeURIComponent(slug)}/collections/${encodeURIComponent(detail.collections[0].handle)}`}
                className="hover:underline underline-offset-4"
              >
                {detail.collections[0].title}
              </Link>
            </>
          ) : null}
          <span aria-hidden="true">/</span>
          <span className="truncate max-w-[240px] sm:max-w-none" style={{ color: tokens.colorText }}>
            {product.title}
          </span>
        </nav>

        {/* Product Top Grid: Gallery + Buy Column */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12 items-start">
          {/* Left: Gallery */}
          <div className="lg:col-span-7 space-y-3">
            <div
              className={`relative overflow-hidden ${getAspectClass(tokens.cardAspectRatio)} max-h-[680px] w-full flex items-center justify-center`}
              style={{
                backgroundColor: tokens.colorSurface,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusCard,
              }}
            >
              {displayedImageUrl ? (
                <img
                  src={displayedImageUrl}
                  alt={
                    galleryImages[activeImageIndex]?.alt || product.title
                  }
                  className={`h-full w-full ${
                    themeCode === "techno" ? "object-contain p-4 bg-white" : "object-cover"
                  }`}
                />
              ) : (
                <Package className="h-14 w-14 opacity-25" />
              )}

              {discountPct ? (
                <span
                  className="absolute left-3.5 top-3.5 px-2.5 py-1 text-xs font-medium tabular-nums"
                  style={{
                    backgroundColor: tokens.colorText,
                    color: tokens.colorBg,
                    borderRadius: innerRadius,
                  }}
                >
                  −{discountPct}%
                </span>
              ) : null}

              {galleryImages.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => stepGalleryImage(-1)}
                    aria-label="Предыдущее фото"
                    className="absolute left-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center backdrop-blur-sm transition-opacity hover:opacity-95"
                    style={{
                      backgroundColor: isDarkColor(tokens.colorBg)
                        ? "rgba(15,23,42,0.75)"
                        : "rgba(255,255,255,0.86)",
                      color: tokens.colorText,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: tokens.radiusButton,
                    }}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepGalleryImage(1)}
                    aria-label="Следующее фото"
                    className="absolute right-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center backdrop-blur-sm transition-opacity hover:opacity-95"
                    style={{
                      backgroundColor: isDarkColor(tokens.colorBg)
                        ? "rgba(15,23,42,0.75)"
                        : "rgba(255,255,255,0.86)",
                      color: tokens.colorText,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: tokens.radiusButton,
                    }}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              ) : null}
            </div>

            {galleryImages.length > 1 ? (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {galleryImages.map((img, idx) => {
                  const selected = img.url === displayedImageUrl;
                  return (
                    <button
                      key={img.url}
                      type="button"
                      aria-label={`Фото ${idx + 1} из ${galleryImages.length}`}
                      aria-pressed={selected}
                      onClick={() => setActiveImageUrl(img.url)}
                      className="h-18 w-18 sm:h-20 sm:w-20 shrink-0 overflow-hidden transition-opacity"
                      style={{
                        width: "74px",
                        height: "84px",
                        borderRadius: innerRadius,
                        border: selected
                          ? `2px solid ${tokens.colorPrimary}`
                          : `1px solid ${tokens.colorBorder}`,
                        opacity: selected ? 1 : 0.65,
                        backgroundColor: tokens.colorSurface,
                      }}
                    >
                      <img
                        src={img.url}
                        alt={img.alt}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* Right: Calm Buy Box & Delivery Calculation */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
            {/* Title, Meta & Price Header */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span
                  className="font-medium uppercase tracking-[0.08em]"
                  style={{ color: tokens.colorMuted }}
                >
                  {product.vendor ||
                    detail.collections[0]?.title ||
                    product.productType ||
                    data.store.name}
                </span>
                {activeVariant?.sku ? (
                  <span
                    className="font-mono text-[11px]"
                    style={{ color: tokens.colorMuted }}
                  >
                    Арт. {activeVariant.sku}
                  </span>
                ) : null}
              </div>

              <h1
                className={
                  themeCode === "urban"
                    ? "text-2xl sm:text-4xl font-extrabold uppercase tracking-tight leading-tight"
                    : "text-2xl sm:text-3xl font-semibold tracking-tight leading-tight"
                }
                style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
              >
                {product.title}
              </h1>

              {product.subtitle ? (
                <p
                  className="text-sm leading-relaxed"
                  style={{ color: tokens.colorMuted }}
                >
                  {product.subtitle}
                </p>
              ) : null}

              {reviewsEnabled ? (
                <div className="pt-0.5">
                  {product.reviewsCount > 0 ? (
                    <a
                      href="#reviews"
                      className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline underline-offset-4"
                    >
                      <Star
                        className="h-3.5 w-3.5"
                        style={{
                          fill: tokens.colorText,
                          color: tokens.colorText,
                        }}
                      />
                      <span className="tabular-nums">
                        {product.ratingAvg.toFixed(1)}
                      </span>
                      <span style={{ color: tokens.colorMuted }}>
                        ·{" "}
                        {formatCountRu(product.reviewsCount, [
                          "отзыв",
                          "отзыва",
                          "отзывов",
                        ])}
                      </span>
                    </a>
                  ) : (
                    <a
                      href="#reviews"
                      className="text-xs hover:underline underline-offset-4"
                      style={{ color: tokens.colorMuted }}
                    >
                      Оставить первый отзыв
                    </a>
                  )}
                </div>
              ) : null}
            </div>

            {/* Price, Options & Purchase Panel */}
            <div
              className="p-5 sm:p-6 space-y-5"
              style={{
                backgroundColor: tokens.colorSurface,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusCard,
              }}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-2xl sm:text-3xl font-semibold tabular-nums tracking-tight">
                    {formatRub(priceKopecks)}
                  </span>
                  {compareAt && compareAt > priceKopecks ? (
                    <span
                      className="text-sm line-through tabular-nums"
                      style={{ color: tokens.colorMuted }}
                    >
                      {formatRub(compareAt)}
                    </span>
                  ) : null}
                </div>

                <span
                  className="inline-flex items-center gap-1.5 text-xs font-medium"
                  style={{
                    color: variantInStock ? successColor : dangerColor,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: variantInStock
                        ? successColor
                        : dangerColor,
                    }}
                  />
                  {variantInStock
                    ? activeVariant?.trackInventory &&
                      activeVariant.inventoryQty <= 5
                      ? `Осталось ${activeVariant.inventoryQty} шт.`
                      : "В наличии"
                    : "Нет в наличии"}
                </span>
              </div>

              {/* Variant Selectors */}
              {visibleOptions.length > 0 ? (
                <div className="space-y-4">
                  {visibleOptions.map((opt) => {
                    const currentVal = activeVariant?.optionValues[opt.name];
                    return (
                      <div key={opt.name} className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span style={{ color: tokens.colorMuted }}>
                            {opt.name}:{" "}
                            <strong
                              className="font-medium"
                              style={{ color: tokens.colorText }}
                            >
                              {currentVal || "Выберите"}
                            </strong>
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {opt.values.map((val) => {
                            const selected = currentVal === val;
                            const candidateValues = {
                              ...(activeVariant?.optionValues ?? {}),
                              [opt.name]: val,
                            };
                            const exactMatch = product.variants.find((v) =>
                              Object.entries(candidateValues).every(
                                ([k, vOpt]) => v.optionValues[k] === vOpt,
                              ),
                            );
                            const anyInStockWithVal = product.variants.some(
                              (v) =>
                                v.optionValues[opt.name] === val &&
                                (!v.trackInventory || v.inventoryQty > 0),
                            );
                            const isAvailable = exactMatch
                              ? !exactMatch.trackInventory ||
                                exactMatch.inventoryQty > 0
                              : anyInStockWithVal;

                            return (
                              <button
                                key={val}
                                type="button"
                                aria-pressed={selected}
                                onClick={() =>
                                  handleSelectOption(opt.name, val)
                                }
                                className={`min-h-[40px] px-3.5 py-2 text-xs font-medium transition-all ${
                                  !isAvailable && !selected
                                    ? "line-through opacity-55"
                                    : ""
                                }`}
                                style={{
                                  backgroundColor: selected
                                    ? tokens.colorPrimary
                                    : tokens.colorBg,
                                  color: selected
                                    ? primaryFg
                                    : tokens.colorText,
                                  border: selected
                                    ? `1.5px solid ${tokens.colorPrimary}`
                                    : `1px ${isAvailable ? "solid" : "dashed"} ${tokens.colorBorder}`,
                                  borderRadius: tokens.radiusButton,
                                }}
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : product.variants.length > 1 ? (
                <div className="space-y-2">
                  <p className="text-xs" style={{ color: tokens.colorMuted }}>
                    Вариант:{" "}
                    {activeVariant ? (
                      <strong
                        className="font-medium"
                        style={{ color: tokens.colorText }}
                      >
                        {activeVariant.title}
                      </strong>
                    ) : null}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {product.variants.map((v) => {
                      const selected = v.id === activeVariant?.id;
                      const vInStock = !v.trackInventory || v.inventoryQty > 0;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => selectVariantAndClamp(v)}
                          className={`min-h-[40px] px-3.5 py-2 text-xs font-medium transition-all ${
                            !vInStock && !selected
                              ? "line-through opacity-55"
                              : ""
                          }`}
                          style={{
                            backgroundColor: selected
                              ? tokens.colorPrimary
                              : tokens.colorBg,
                            color: selected ? primaryFg : tokens.colorText,
                            border: selected
                              ? `1.5px solid ${tokens.colorPrimary}`
                              : `1px ${vInStock ? "solid" : "dashed"} ${tokens.colorBorder}`,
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

              {/* Quantity + Add To Cart */}
              <div className="flex items-stretch gap-2.5">
                <div
                  className="inline-flex h-12 items-center shrink-0"
                  style={{
                    backgroundColor: tokens.colorBg,
                    border: `1px solid ${tokens.colorBorder}`,
                    borderRadius: tokens.radiusButton,
                  }}
                >
                  <button
                    type="button"
                    disabled={qty <= 1 || !variantInStock}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Уменьшить количество"
                    className="flex h-full w-11 items-center justify-center transition-opacity hover:opacity-75 disabled:opacity-35"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-[32px] text-center text-sm font-medium tabular-nums">
                    {qty}
                  </span>
                  <button
                    type="button"
                    disabled={qty >= maxQty || !variantInStock}
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    aria-label="Увеличить количество"
                    className="flex h-full w-11 items-center justify-center transition-opacity hover:opacity-75 disabled:opacity-35"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!variantInStock || addingToCart}
                  onClick={() => void handleAddToCart()}
                  className={`flex-1 min-h-[48px] px-5 flex items-center justify-center gap-2 text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-45 ${
                    themeCode === "urban" ? "uppercase tracking-[0.08em]" : ""
                  }`}
                  style={{
                    backgroundColor: tokens.colorPrimary,
                    color: primaryFg,
                    borderRadius: tokens.radiusButton,
                  }}
                >
                  {addingToCart ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShoppingBag className="h-4 w-4" />
                  )}
                  <span>
                    {!variantInStock
                      ? "Нет в наличии"
                      : qty > 1
                        ? `В корзину · ${formatRub(priceKopecks * qty)}`
                        : "Добавить в корзину"}
                  </span>
                </button>
              </div>

              {/* Cart Continuation Strip (shown when buyer already has items in cart) */}
              {cart.itemCount > 0 ? (
                <div
                  className="pt-4 flex flex-wrap items-center justify-between gap-2 text-xs"
                  style={{ borderTop: `1px solid ${tokens.colorBorder}` }}
                >
                  <span
                    className="inline-flex items-center gap-1.5"
                    style={{ color: tokens.colorMuted }}
                  >
                    {existingCartItem ? (
                      <>
                        <Check
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: successColor }}
                        />
                        <span>
                          В корзине {existingCartItem.quantity} шт. · всего{" "}
                          <strong
                            className="font-medium tabular-nums"
                            style={{ color: tokens.colorText }}
                          >
                            {formatRub(cart.estimatedTotalKopecks)}
                          </strong>
                        </span>
                      </>
                    ) : (
                      <span>
                        В корзине{" "}
                        {formatCountRu(cart.itemCount, [
                          "товар",
                          "товара",
                          "товаров",
                        ])}{" "}
                        на{" "}
                        <strong
                          className="font-medium tabular-nums"
                          style={{ color: tokens.colorText }}
                        >
                          {formatRub(cart.estimatedTotalKopecks)}
                        </strong>
                      </span>
                    )}
                  </span>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={cart.openDrawer}
                      className="font-medium underline underline-offset-4 hover:opacity-80"
                    >
                      Корзина
                    </button>
                    <Link
                      href={`/s/${encodeURIComponent(slug)}/checkout`}
                      className="inline-flex items-center gap-1 font-medium hover:opacity-80"
                      style={{ color: tokens.colorPrimary }}
                    >
                      Оформить
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Calm Delivery Estimator */}
            <div
              className="p-5 space-y-3.5"
              style={{
                backgroundColor: tokens.colorSurface,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusCard,
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Truck
                    className="h-4 w-4 shrink-0"
                    style={{ color: tokens.colorMuted }}
                  />
                  <span>Доставка</span>
                </div>

                <div className="inline-flex items-center gap-1.5">
                  <MapPin
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: tokens.colorMuted }}
                  />
                  <select
                    value={estimatorCity}
                    onChange={(e) => setEstimatorCity(e.target.value)}
                    aria-label="Город доставки"
                    className="h-8 px-2.5 text-xs font-medium focus:outline-none"
                    style={{
                      backgroundColor: tokens.colorBg,
                      color: tokens.colorText,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: tokens.radiusButton,
                    }}
                  >
                    {estimatorCities.map((city) => (
                      <option key={city.code} value={city.name}>
                        {city.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {quotesLoading ? (
                <div
                  className="flex items-center gap-2 text-xs py-1.5"
                  style={{ color: tokens.colorMuted }}
                >
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Рассчитываем тарифы для г. {estimatorCity}...</span>
                </div>
              ) : bestQuote ? (
                <div className="space-y-3">
                  <div
                    className="px-3.5 py-2.5 text-xs flex flex-wrap items-baseline justify-between gap-2"
                    style={{
                      backgroundColor: tokens.colorBg,
                      borderRadius: innerRadius,
                      border: `1px solid ${tokens.colorBorder}`,
                    }}
                  >
                    <span style={{ color: tokens.colorMuted }}>
                      Ближайший тариф
                    </span>
                    <span className="font-medium tabular-nums">
                      {bestQuote.priceKopecks === 0
                        ? "Бесплатно"
                        : `от ${formatRub(bestQuote.priceKopecks)}`}{" "}
                      · {formatEtaLabel(bestQuote.etaMinDays, bestQuote.etaMaxDays)}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {(showAllTariffs
                      ? sortedQuotes
                      : sortedQuotes.slice(0, 3)
                    ).map((tariff) => (
                      <div
                        key={`${tariff.providerCode}-${tariff.tariffCode}`}
                        className="flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-medium">
                            {tariff.providerName}
                          </span>
                          <span style={{ color: tokens.colorMuted }}>
                            {" "}
                            · {DELIVERY_MODE_LABELS_RU[tariff.mode]}
                          </span>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <span className="font-medium">
                            {tariff.priceKopecks === 0
                              ? "Бесплатно"
                              : formatRub(tariff.priceKopecks)}
                          </span>
                          <span
                            className="ml-2 text-[11px]"
                            style={{ color: tokens.colorMuted }}
                          >
                            {formatEtaLabel(tariff.etaMinDays, tariff.etaMaxDays)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {sortedQuotes.length > 3 ? (
                    <button
                      type="button"
                      onClick={() => setShowAllTariffs((v) => !v)}
                      className="text-xs font-medium underline underline-offset-4 hover:opacity-80"
                      style={{ color: tokens.colorMuted }}
                    >
                      {showAllTariffs
                        ? "Скрыть остальные тарифы"
                        : `Ещё ${formatCountRu(sortedQuotes.length - 3, ["тариф", "тарифа", "тарифов"])}`}
                    </button>
                  ) : null}
                </div>
              ) : (
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: tokens.colorMuted }}
                >
                  Способы и стоимость доставки уточняются на шаге оформления
                  заказа.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Description & Specifications */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-10">
          <section
            className={`${specRows.length > 0 ? "lg:col-span-7" : "lg:col-span-12"} p-6 sm:p-8 space-y-4`}
            style={{
              backgroundColor: tokens.colorSurface,
              border: `1px solid ${tokens.colorBorder}`,
              borderRadius: tokens.radiusCard,
            }}
          >
            <h2
              className="text-xl font-semibold tracking-tight"
              style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
            >
              О товаре
            </h2>
            <div
              className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-line"
              style={{ color: tokens.colorMuted }}
            >
              {product.description || "Описание для этого товара пока не добавлено."}
            </div>
            {product.tags.length > 0 ? (
              <div className="pt-2 flex flex-wrap gap-1.5">
                {product.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 text-xs"
                    style={{
                      backgroundColor: subtleBg,
                      border: `1px solid ${tokens.colorBorder}`,
                      color: tokens.colorMuted,
                      borderRadius: tokens.radiusButton,
                    }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </section>

          {specRows.length > 0 ? (
            <section
              className="lg:col-span-5 p-6 sm:p-8 space-y-4"
              style={{
                backgroundColor: tokens.colorSurface,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusCard,
              }}
            >
              <h2
                className="text-xl font-semibold tracking-tight"
                style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
              >
                Характеристики
              </h2>
              <dl
                className="divide-y text-sm"
                style={{ borderColor: tokens.colorBorder }}
              >
                {specRows.map((row) => (
                  <div
                    key={row.label}
                    className="py-2.5 flex items-baseline justify-between gap-4"
                    style={{ borderColor: tokens.colorBorder }}
                  >
                    <dt className="text-xs sm:text-sm" style={{ color: tokens.colorMuted }}>
                      {row.label}
                    </dt>
                    <dd
                      className={
                        row.mono
                          ? "font-mono text-xs font-medium text-right"
                          : "font-medium text-right tabular-nums"
                      }
                    >
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
        </div>

        {/* Customer Reviews Section */}
        {reviewsEnabled ? (
          <section id="reviews" className="space-y-6 scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2
                  className="text-2xl font-semibold tracking-tight"
                  style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
                >
                  Отзывы покупателей
                </h2>
                <p className="mt-1 text-sm" style={{ color: tokens.colorMuted }}>
                  {product.reviewsCount > 0
                    ? `Средняя оценка ${product.ratingAvg.toFixed(1)} · ${formatCountRu(product.reviewsCount, ["отзыв", "отзыва", "отзывов"])}`
                    : "Поделитесь впечатлением, если уже приобрели этот товар"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setReviewFormOpen((v) => !v)}
                aria-expanded={reviewFormOpen}
                className="inline-flex min-h-[42px] items-center gap-2 px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: reviewFormOpen
                    ? tokens.colorSurface
                    : tokens.colorBg,
                  color: tokens.colorText,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusButton,
                }}
              >
                <MessageSquarePlus className="h-4 w-4" />
                {reviewFormOpen ? "Скрыть форму" : "Написать отзыв"}
              </button>
            </div>

            {reviewFormOpen ? (
              <form
                onSubmit={handleSubmitReview}
                className="p-5 sm:p-6 space-y-4 animate-fade-in"
                style={{
                  backgroundColor: tokens.colorSurface,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusCard,
                }}
              >
                <h3 className="text-base font-semibold">Новый отзыв</h3>

                <div className="space-y-1.5">
                  <span
                    className="block text-xs font-medium"
                    style={{ color: tokens.colorMuted }}
                  >
                    Оценка *
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        aria-label={`Оценка ${star} из 5`}
                        aria-pressed={reviewRating === star}
                        className="p-1.5 transition-opacity hover:opacity-85"
                      >
                        <Star
                          className="h-6 w-6"
                          style={{
                            fill:
                              star <= reviewRating
                                ? tokens.colorText
                                : "transparent",
                            color:
                              star <= reviewRating
                                ? tokens.colorText
                                : tokens.colorBorder,
                          }}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="reviewAuthorName"
                      className="block text-xs font-medium"
                    >
                      Имя *
                    </label>
                    <input
                      id="reviewAuthorName"
                      type="text"
                      required
                      minLength={2}
                      value={reviewAuthorName}
                      onChange={(e) => setReviewAuthorName(e.target.value)}
                      placeholder="Анна"
                      className="h-11 w-full px-3.5 text-sm focus:outline-none"
                      style={{
                        backgroundColor: tokens.colorBg,
                        color: tokens.colorText,
                        border: `1px solid ${tokens.colorBorder}`,
                        borderRadius: tokens.radiusButton,
                      }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="reviewAuthorCity"
                      className="block text-xs font-medium"
                    >
                      Город
                    </label>
                    <input
                      id="reviewAuthorCity"
                      type="text"
                      value={reviewAuthorCity}
                      onChange={(e) => setReviewAuthorCity(e.target.value)}
                      placeholder="Москва"
                      className="h-11 w-full px-3.5 text-sm focus:outline-none"
                      style={{
                        backgroundColor: tokens.colorBg,
                        color: tokens.colorText,
                        border: `1px solid ${tokens.colorBorder}`,
                        borderRadius: tokens.radiusButton,
                      }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="reviewOrderNumber"
                      className="block text-xs font-medium"
                    >
                      Номер заказа (необязательно)
                    </label>
                    <input
                      id="reviewOrderNumber"
                      type="text"
                      value={reviewOrderNumber}
                      onChange={(e) => setReviewOrderNumber(e.target.value)}
                      placeholder="SF-1001"
                      className="h-11 w-full px-3.5 text-sm font-mono focus:outline-none"
                      style={{
                        backgroundColor: tokens.colorBg,
                        color: tokens.colorText,
                        border: `1px solid ${tokens.colorBorder}`,
                        borderRadius: tokens.radiusButton,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reviewTitle"
                    className="block text-xs font-medium"
                  >
                    Заголовок (необязательно)
                  </label>
                  <input
                    id="reviewTitle"
                    type="text"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="Коротко о впечатлении"
                    className="h-11 w-full px-3.5 text-sm focus:outline-none"
                    style={{
                      backgroundColor: tokens.colorBg,
                      color: tokens.colorText,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: tokens.radiusButton,
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reviewBody"
                    className="block text-xs font-medium"
                  >
                    Отзыв *
                  </label>
                  <textarea
                    id="reviewBody"
                    required
                    minLength={5}
                    rows={4}
                    value={reviewBody}
                    onChange={(e) => setReviewBody(e.target.value)}
                    placeholder="Расскажите о качестве, посадке или удобстве использования"
                    className="w-full p-3.5 text-sm focus:outline-none"
                    style={{
                      backgroundColor: tokens.colorBg,
                      color: tokens.colorText,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: innerRadius,
                    }}
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="inline-flex min-h-[44px] items-center gap-2 px-6 py-2.5 text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-45"
                    style={{
                      backgroundColor: tokens.colorPrimary,
                      color: primaryFg,
                      borderRadius: tokens.radiusButton,
                    }}
                  >
                    {submittingReview ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : null}
                    Отправить отзыв
                  </button>
                </div>
              </form>
            ) : null}

            {detail.reviews.length === 0 ? (
              <div
                className="p-8 text-center text-sm"
                style={{
                  backgroundColor: tokens.colorSurface,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusCard,
                  color: tokens.colorMuted,
                }}
              >
                Отзывов пока нет.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {detail.reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="p-5 space-y-3"
                    style={{
                      backgroundColor: tokens.colorSurface,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: tokens.radiusCard,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className="flex items-center gap-0.5"
                        aria-label={`Оценка ${rev.rating} из 5`}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className="h-3.5 w-3.5"
                            style={{
                              fill:
                                star <= rev.rating
                                  ? tokens.colorText
                                  : "transparent",
                              color:
                                star <= rev.rating
                                  ? tokens.colorText
                                  : tokens.colorBorder,
                            }}
                          />
                        ))}
                      </div>
                      {rev.isVerifiedPurchase ? (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-medium"
                          style={{ color: tokens.colorMuted }}
                        >
                          <Check className="h-3 w-3" />
                          Покупка по заказу
                        </span>
                      ) : null}
                    </div>

                    {rev.title ? (
                      <h3 className="text-sm font-semibold">{rev.title}</h3>
                    ) : null}
                    <p
                      className="text-sm leading-relaxed"
                      style={{ color: tokens.colorMuted }}
                    >
                      {rev.body}
                    </p>

                    {rev.merchantReply ? (
                      <div
                        className="p-3 text-xs space-y-1"
                        style={{
                          backgroundColor: tokens.colorBg,
                          borderLeft: `2px solid ${tokens.colorPrimary}`,
                          borderRadius: innerRadius,
                        }}
                      >
                        <p className="font-medium">
                          Ответ магазина {data.store.name}
                        </p>
                        <p style={{ color: tokens.colorMuted }}>
                          {rev.merchantReply}
                        </p>
                      </div>
                    ) : null}

                    <p className="text-xs" style={{ color: tokens.colorMuted }}>
                      <span
                        className="font-medium"
                        style={{ color: tokens.colorText }}
                      >
                        {rev.authorName}
                      </span>
                      {rev.authorCity ? ` · ${rev.authorCity}` : ""} ·{" "}
                      {formatDateRu(rev.createdAt)}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* Related Products */}
        {detail.relatedProducts.length > 0 ? (
          <section className="space-y-6">
            <h2
              className="text-2xl font-semibold tracking-tight"
              style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
            >
              Похожие товары
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
              {detail.relatedProducts.map((rel) => (
                <StorefrontProductCard
                  key={rel.id}
                  slug={slug}
                  product={rel}
                  themeCode={themeCode}
                  tokens={tokens}
                />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      {/* Mobile Sticky Purchase Bar */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 sm:hidden px-4 pt-3 shadow-lg"
        style={{
          paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))",
          backgroundColor: tokens.colorSurface,
          borderTop: `1px solid ${tokens.colorBorder}`,
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-base font-semibold tabular-nums leading-tight">
              {formatRub(priceKopecks * qty)}
            </p>
            <p
              className="text-[11px] truncate"
              style={{ color: tokens.colorMuted }}
            >
              {activeVariant && isMeaningfulVariantTitle(activeVariant.title)
                ? activeVariant.title
                : variantInStock
                  ? "В наличии"
                  : "Нет в наличии"}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {cart.itemCount > 0 ? (
              <Link
                href={`/s/${encodeURIComponent(slug)}/checkout`}
                className="inline-flex h-11 items-center justify-center px-3.5 text-xs font-medium"
                style={{
                  backgroundColor: tokens.colorBg,
                  color: tokens.colorText,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusButton,
                }}
              >
                Оформить ({cart.itemCount})
              </Link>
            ) : null}
            <button
              type="button"
              disabled={!variantInStock || addingToCart}
              onClick={() => void handleAddToCart()}
              className="inline-flex h-11 items-center justify-center gap-1.5 px-4 text-xs font-medium disabled:opacity-45"
              style={{
                backgroundColor: tokens.colorPrimary,
                color: primaryFg,
                borderRadius: tokens.radiusButton,
              }}
            >
              {addingToCart ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShoppingBag className="h-3.5 w-3.5" />
              )}
              <span>{variantInStock ? "В корзину" : "Нет в наличии"}</span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
