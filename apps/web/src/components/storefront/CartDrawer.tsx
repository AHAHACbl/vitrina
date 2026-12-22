"use client";

import React, { useContext, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Loader2,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import {
  formatCountRu,
  formatRub,
  type ThemeCode,
  type ThemeTokens,
} from "@vitrina/shared";
import { useCart } from "./CartProvider";
import { findPrestigeProductByHandle } from "../themes/prestige/prestigeCatalog";
import {
  CAMELLIA_CART_THEME,
  findCamelliaProductByHandle,
} from "../themes/camellia/camelliaCatalog";
import {
  CREATIVE_CART_THEME,
  findCreativeProductByHandle,
} from "../themes/creative/creativeCatalog";
import {
  BORDERS_CART_THEME,
  findBordersProductByHandle,
} from "../themes/borders/bordersCatalog";
import {
  BASS_CART_THEME,
  findBassProductByHandle,
} from "../themes/bass/bassCatalog";
import {
  BLAZE_CART_THEME,
  findBlazeProductByHandle,
} from "../themes/blaze/blazeCatalog";
import {
  isDarkColor,
  isLegacyOrMissingImageUrl,
  resolveFontFamily,
  StorefrontContext,
} from "./types";

export interface CartDrawerProps {
  tokens: ThemeTokens;
  themeCode?: ThemeCode;
  enablePromoCodes?: boolean;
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

export function CartDrawer({
  tokens,
  themeCode,
  enablePromoCodes = true,
}: CartDrawerProps) {
  const {
    slug,
    items,
    itemCount,
    subtotalKopecks,
    discountKopecks,
    estimatedTotalKopecks,
    freeShipping,
    freeShippingThresholdKopecks,
    promoCode,
    promoValidation,
    warnings,
    mutating,
    isDrawerOpen,
    closeDrawer,
    updateQty,
    removeItem,
    applyPromo,
  } = useCart();

  const [promoInput, setPromoInput] = useState(promoCode ?? "");
  const [promoFeedback, setPromoFeedback] = useState<{
    valid: boolean;
    message: string;
  } | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);

  useEffect(() => {
    setPromoInput(promoCode ?? "");
  }, [promoCode]);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isDrawerOpen, closeDrawer]);

  const storefrontCtx = useContext(StorefrontContext);
  if (!isDrawerOpen) return null;

  interface Stage1CartResolvedItem {
    handle: string;
    title: string;
    subtitle: string;
    image: string;
    priceNum: number;
  }

  interface Stage1CartSkin {
    currencySymbol: string;
    headingFont: string;
    bodyFont: string;
    bg: string;
    surface: string;
    fg: string;
    muted: string;
    accent: string;
    accentFg: string;
    border: string;
    thumbRadius: string;
    buttonRadius: string;
    uppercaseHeading: boolean;
    headingTracking: string;
    shippingBanner: string;
    emptyTitle: string;
    emptyCta: string;
    resolve: (key: string) => Stage1CartResolvedItem;
  }

  const stage1Skin: Stage1CartSkin | null = (() => {
    switch (themeCode) {
      case "prestige":
        return {
          currencySymbol: "$",
          headingFont: '"Prestige Instrument Sans", "Instrument Sans", sans-serif',
          bodyFont: '"Prestige Nunito", "Nunito", sans-serif',
          bg: "#FFFFFF",
          surface: "#EFEFEF",
          fg: "#1C1C1C",
          muted: "#6E6E6E",
          accent: "#1C1C1C",
          accentFg: "#FFFFFF",
          border: "#DDDDDD",
          thumbRadius: "0px",
          buttonRadius: "0px",
          uppercaseHeading: true,
          headingTracking: "0.18em",
          shippingBanner: "You are eligible for complimentary express shipping!",
          emptyTitle: "Your cart is empty",
          emptyCta: "Continue shopping",
          resolve: (key) => {
            const p = findPrestigeProductByHandle(key);
            return {
              handle: p.handle,
              title: p.title,
              subtitle: p.colorName,
              image: p.primaryImage,
              priceNum: p.priceNum,
            };
          },
        };
      case "botanika":
        return {
          currencySymbol: CAMELLIA_CART_THEME.currencySymbol,
          headingFont: CAMELLIA_CART_THEME.headingFont,
          bodyFont: CAMELLIA_CART_THEME.bodyFont,
          bg: CAMELLIA_CART_THEME.bg,
          surface: CAMELLIA_CART_THEME.surface,
          fg: CAMELLIA_CART_THEME.fg,
          muted: "#6C5B66",
          accent: CAMELLIA_CART_THEME.accent,
          accentFg: CAMELLIA_CART_THEME.accentFg,
          border: CAMELLIA_CART_THEME.border,
          thumbRadius: "12px",
          buttonRadius: CAMELLIA_CART_THEME.radius,
          uppercaseHeading: false,
          headingTracking: "0.01em",
          shippingBanner: "Complimentary sample kit & express delivery unlocked.",
          emptyTitle: "Your bag is empty",
          emptyCta: "Continue shopping",
          resolve: (key) => {
            const p = findCamelliaProductByHandle(key);
            return {
              handle: p.handle,
              title: p.title,
              subtitle: p.variants[0] ?? p.vendor,
              image: p.primaryImage,
              priceNum: p.priceNum,
            };
          },
        };
      case "sever":
        return {
          currencySymbol: CREATIVE_CART_THEME.currencySymbol,
          headingFont: CREATIVE_CART_THEME.headingFont,
          bodyFont: CREATIVE_CART_THEME.bodyFont,
          bg: CREATIVE_CART_THEME.bg,
          surface: CREATIVE_CART_THEME.surface,
          fg: CREATIVE_CART_THEME.fg,
          muted: CREATIVE_CART_THEME.muted,
          accent: CREATIVE_CART_THEME.accent,
          accentFg: CREATIVE_CART_THEME.accentFg,
          border: CREATIVE_CART_THEME.border,
          thumbRadius: CREATIVE_CART_THEME.radius,
          buttonRadius: CREATIVE_CART_THEME.buttonRadius,
          uppercaseHeading: false,
          headingTracking: "0.01em",
          shippingBanner: CREATIVE_CART_THEME.freeShippingMessage,
          emptyTitle: CREATIVE_CART_THEME.emptyTitle,
          emptyCta: CREATIVE_CART_THEME.emptyCta,
          resolve: (key) => {
            const p = findCreativeProductByHandle(key);
            return {
              handle: p.handle,
              title: p.title,
              subtitle: p.colorName,
              image: p.primaryImage,
              priceNum: p.priceNum,
            };
          },
        };
      case "borders":
        return {
          currencySymbol: BORDERS_CART_THEME.currencySymbol,
          headingFont: BORDERS_CART_THEME.headingFont,
          bodyFont: BORDERS_CART_THEME.bodyFont,
          bg: BORDERS_CART_THEME.bg,
          surface: "#F2E84B",
          fg: BORDERS_CART_THEME.fg,
          muted: "#423F1A",
          accent: BORDERS_CART_THEME.accent,
          accentFg: BORDERS_CART_THEME.accentFg,
          border: BORDERS_CART_THEME.border,
          thumbRadius: "14px",
          buttonRadius: BORDERS_CART_THEME.buttonRadius,
          uppercaseHeading: true,
          headingTracking: "0.06em",
          shippingBanner: BORDERS_CART_THEME.freeShippingMessage,
          emptyTitle: BORDERS_CART_THEME.emptyTitle,
          emptyCta: BORDERS_CART_THEME.emptyCta,
          resolve: (key) => {
            const p = findBordersProductByHandle(key);
            return {
              handle: p.handle,
              title: p.title,
              subtitle: p.colorName,
              image: p.primaryImage,
              priceNum: p.priceNum,
            };
          },
        };
      case "techno":
        return {
          currencySymbol: BASS_CART_THEME.currencySymbol,
          headingFont: BASS_CART_THEME.headingFont,
          bodyFont: BASS_CART_THEME.bodyFont,
          bg: BASS_CART_THEME.bg,
          surface: BASS_CART_THEME.surface,
          fg: BASS_CART_THEME.fg,
          muted: BASS_CART_THEME.muted,
          accent: BASS_CART_THEME.accent,
          accentFg: BASS_CART_THEME.accentFg,
          border: BASS_CART_THEME.border,
          thumbRadius: BASS_CART_THEME.radius,
          buttonRadius: BASS_CART_THEME.radius,
          uppercaseHeading: true,
          headingTracking: "0.08em",
          shippingBanner: "Free 2-day shipping on orders over $99 · 2-yr warranty.",
          emptyTitle: "Your bag is empty",
          emptyCta: "Explore audio gear",
          resolve: (key) => {
            const p = findBassProductByHandle(key);
            return {
              handle: p.handle,
              title: p.title,
              subtitle: p.swatches[0]?.label ?? p.sku,
              image: p.primaryImage,
              priceNum: p.priceNum,
            };
          },
        };
      case "urban":
        return {
          currencySymbol: BLAZE_CART_THEME.currencySymbol,
          headingFont: BLAZE_CART_THEME.headingFont,
          bodyFont: BLAZE_CART_THEME.bodyFont,
          bg: BLAZE_CART_THEME.bg,
          surface: BLAZE_CART_THEME.surface,
          fg: BLAZE_CART_THEME.fg,
          muted: "#46686F",
          accent: BLAZE_CART_THEME.accent,
          accentFg: BLAZE_CART_THEME.accentFg,
          border: BLAZE_CART_THEME.border,
          thumbRadius: BLAZE_CART_THEME.radius,
          buttonRadius: "999px",
          uppercaseHeading: false,
          headingTracking: "0.01em",
          shippingBanner: "Mix any 3 pints & save 20% — dry-ice delivery included!",
          emptyTitle: "Your cooler is empty",
          emptyCta: "Shop flavors",
          resolve: (key) => {
            const p = findBlazeProductByHandle(key);
            return {
              handle: p.handle,
              title: p.title,
              subtitle: p.tagline,
              image: p.image,
              priceNum: p.priceNum,
            };
          },
        };
      default:
        return null;
    }
  })();

  if (stage1Skin) {
    const resolveItem = (it: { productId: string; title: string }) => {
      const storeProd = storefrontCtx?.data.featuredProducts.find(
        (p) => p.id === it.productId,
      );
      return stage1Skin.resolve(storeProd?.handle ?? it.title);
    };
    const rawTotalAmount = items.reduce((acc, it) => {
      const matched = resolveItem(it);
      return acc + matched.priceNum * it.quantity;
    }, 0);
    const blazeBundleActive = themeCode === "urban" && itemCount >= 3;
    const totalAmount = blazeBundleActive
      ? rawTotalAmount * 0.8
      : rawTotalAmount;
    const fmtMoney = (n: number) =>
      stage1Skin.currencySymbol === "€"
        ? `€${n.toFixed(2).replace(".", ",")}`
        : `${stage1Skin.currencySymbol}${n.toFixed(2)}`;

    return (
      <div
        className="fixed inset-0 z-[220] flex justify-end"
        role="dialog"
        aria-modal="true"
        aria-label="Cart"
        style={{
          fontFamily: stage1Skin.bodyFont,
        }}
      >
        <div
          className="fixed inset-0 bg-black/45 transition-opacity"
          onClick={closeDrawer}
          aria-hidden="true"
        />

        <div
          className="relative z-10 flex h-full max-h-screen w-full max-w-[440px] flex-col shadow-2xl"
          style={{
            height: "100dvh",
            backgroundColor: stage1Skin.bg,
            color: stage1Skin.fg,
            borderLeft: `1px solid ${stage1Skin.border}`,
          }}
        >
          {/* Drawer Header */}
          <div
            className="flex items-center justify-between px-6 py-5"
            style={{ borderBottom: `1px solid ${stage1Skin.border}` }}
          >
            <div className="flex items-baseline gap-3">
              <h2
                style={{
                  fontFamily: stage1Skin.headingFont,
                  fontSize: themeCode === "urban" ? "1.05rem" : "0.95rem",
                  letterSpacing: stage1Skin.headingTracking,
                  textTransform: stage1Skin.uppercaseHeading
                    ? "uppercase"
                    : "none",
                  fontWeight: themeCode === "prestige" ? 400 : 600,
                }}
              >
                Cart
              </h2>
              <span
                style={{
                  fontSize: "0.75rem",
                  color: stage1Skin.muted,
                  letterSpacing: "0.08em",
                }}
              >
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </span>
              {mutating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin opacity-60" />
              ) : null}
            </div>

            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Close cart"
              className="flex h-9 w-9 items-center justify-center hover:opacity-65 transition-opacity"
              style={{ color: stage1Skin.fg }}
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>

          {/* Free Shipping Bar */}
          {items.length > 0 ? (
            <div
              className="px-6 py-3 text-xs space-y-2"
              style={{
                backgroundColor: stage1Skin.surface,
                borderBottom: `1px solid ${stage1Skin.border}`,
              }}
            >
              <p style={{ color: stage1Skin.fg }}>{stage1Skin.shippingBanner}</p>
              <div
                className="h-[2px] w-full overflow-hidden"
                style={{ backgroundColor: stage1Skin.border }}
              >
                <div
                  className="h-full w-full"
                  style={{ backgroundColor: stage1Skin.accent }}
                />
              </div>
            </div>
          ) : null}

          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto px-6 py-5">
            {items.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center gap-4 py-12">
                <p
                  style={{
                    fontFamily: stage1Skin.headingFont,
                    fontSize: "0.95rem",
                    letterSpacing: stage1Skin.headingTracking,
                    textTransform: stage1Skin.uppercaseHeading
                      ? "uppercase"
                      : "none",
                  }}
                >
                  {stage1Skin.emptyTitle}
                </p>
                <Link
                  href={`/s/${encodeURIComponent(slug)}/catalog`}
                  onClick={closeDrawer}
                  className="inline-flex items-center justify-center px-7 py-3 text-xs font-medium hover:opacity-85 transition-opacity"
                  style={{
                    backgroundColor: stage1Skin.accent,
                    color: stage1Skin.accentFg,
                    borderRadius: stage1Skin.buttonRadius,
                    letterSpacing: stage1Skin.uppercaseHeading
                      ? "0.14em"
                      : "0.02em",
                    textTransform: stage1Skin.uppercaseHeading
                      ? "uppercase"
                      : "none",
                  }}
                >
                  {stage1Skin.emptyCta}
                </Link>
              </div>
            ) : (
              <ul className="divide-y" style={{ borderColor: stage1Skin.border }}>
                {items.map((item) => {
                  const pr = resolveItem(item);
                  return (
                    <li
                      key={item.variantId}
                      className="flex gap-4 py-5 first:pt-0 last:pb-0"
                      style={{ borderColor: stage1Skin.border }}
                    >
                      <Link
                        href={`/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(pr.handle)}`}
                        onClick={closeDrawer}
                        className="shrink-0 w-[84px] h-[84px] overflow-hidden block"
                        style={{
                          backgroundColor: stage1Skin.surface,
                          borderRadius: stage1Skin.thumbRadius,
                          border:
                            themeCode === "borders"
                              ? `1px solid ${stage1Skin.border}`
                              : undefined,
                        }}
                      >
                        <img
                          src={pr.image}
                          alt={pr.title}
                          className="h-full w-full object-cover"
                        />
                      </Link>

                      <div className="min-w-0 flex-1 flex flex-col justify-between gap-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              href={`/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(pr.handle)}`}
                              onClick={closeDrawer}
                              style={{
                                fontFamily:
                                  themeCode === "urban"
                                    ? stage1Skin.bodyFont
                                    : stage1Skin.headingFont,
                                fontSize:
                                  themeCode === "prestige" ? "0.72rem" : "0.84rem",
                                letterSpacing: stage1Skin.uppercaseHeading
                                  ? "0.1em"
                                  : "0",
                                textTransform: stage1Skin.uppercaseHeading
                                  ? "uppercase"
                                  : "none",
                                fontWeight: themeCode === "prestige" ? 400 : 600,
                                lineHeight: 1.4,
                                display: "block",
                                color: stage1Skin.fg,
                              }}
                            >
                              {pr.title}
                            </Link>
                            {pr.subtitle ? (
                              <p
                                className="mt-0.5 text-xs truncate"
                                style={{ color: stage1Skin.muted }}
                              >
                                {pr.subtitle}
                              </p>
                            ) : null}
                          </div>
                          <span
                            className="text-xs tabular-nums shrink-0 font-medium"
                            style={{ color: stage1Skin.fg }}
                          >
                            {fmtMoney(pr.priceNum * item.quantity)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <div
                            className="inline-flex h-8 items-center"
                            style={{
                              border: `1px solid ${stage1Skin.border}`,
                              borderRadius:
                                themeCode === "borders" ||
                                themeCode === "botanika" ||
                                themeCode === "urban"
                                  ? "999px"
                                  : stage1Skin.thumbRadius,
                            }}
                          >
                            <button
                              type="button"
                              disabled={mutating}
                              onClick={() =>
                                void updateQty(
                                  item.variantId,
                                  item.quantity - 1,
                                )
                              }
                              aria-label="Decrease quantity"
                              className="flex h-8 w-8 items-center justify-center hover:opacity-65 disabled:opacity-35"
                              style={{ color: stage1Skin.fg }}
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="min-w-[26px] text-center text-xs tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={mutating || item.quantity >= 99}
                              onClick={() =>
                                void updateQty(
                                  item.variantId,
                                  item.quantity + 1,
                                )
                              }
                              aria-label="Increase quantity"
                              className="flex h-8 w-8 items-center justify-center hover:opacity-65 disabled:opacity-35"
                              style={{ color: stage1Skin.fg }}
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          <button
                            type="button"
                            disabled={mutating}
                            onClick={() => void removeItem(item.variantId)}
                            className="text-[11px] uppercase tracking-[0.12em] underline underline-offset-4 hover:opacity-100 opacity-75"
                            style={{ color: stage1Skin.muted }}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Drawer Footer */}
          {items.length > 0 ? (
            <div
              className="px-6 py-5 space-y-4"
              style={{
                backgroundColor: stage1Skin.bg,
                borderTop: `1px solid ${stage1Skin.border}`,
              }}
            >
              {blazeBundleActive ? (
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span style={{ color: stage1Skin.fg }}>
                    Mix &amp; Match 3+ pints (20% off)
                  </span>
                  <span style={{ color: stage1Skin.fg }} className="tabular-nums">
                    −{fmtMoney(rawTotalAmount - totalAmount)}
                  </span>
                </div>
              ) : null}
              <p className="text-xs" style={{ color: stage1Skin.muted }}>
                Taxes and shipping calculated at checkout
              </p>

              <Link
                href={`/s/${encodeURIComponent(slug)}/checkout`}
                onClick={closeDrawer}
                className="flex h-12 w-full items-center justify-center gap-2.5 text-xs font-semibold hover:opacity-90 transition-opacity"
                style={{
                  backgroundColor: stage1Skin.accent,
                  color: stage1Skin.accentFg,
                  borderRadius: stage1Skin.buttonRadius,
                  border: `1px solid ${
                    themeCode === "borders" ? stage1Skin.border : stage1Skin.accent
                  }`,
                  letterSpacing: stage1Skin.uppercaseHeading
                    ? "0.16em"
                    : "0.04em",
                  textTransform: stage1Skin.uppercaseHeading
                    ? "uppercase"
                    : "none",
                }}
              >
                <span>Checkout</span>
                <span>·</span>
                <span className="tabular-nums">{fmtMoney(totalAmount)}</span>
              </Link>

              <button
                type="button"
                onClick={closeDrawer}
                className="flex w-full justify-center text-[11px] uppercase tracking-[0.14em] underline underline-offset-4 hover:opacity-100 opacity-80"
                style={{ color: stage1Skin.muted }}
              >
                Continue shopping
              </button>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  const isDark = isDarkColor(tokens.colorSurface);
  const subtleBg = isDark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.035)";
  const controlBg = isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.06)";
  const innerRadius = getInnerRadius(tokens.radiusCard);
  const primaryFg =
    tokens.colorPrimaryText ||
    (isDarkColor(tokens.colorPrimary) ? "#FFFFFF" : "#111111");
  const successColor = isDark ? "#6EE7B7" : "#15803D";
  const dangerColor = isDark ? "#FDA4AF" : "#BE123C";

  const threshold =
    freeShippingThresholdKopecks && freeShippingThresholdKopecks > 0
      ? freeShippingThresholdKopecks
      : null;
  const remainingForFreeShipping =
    threshold !== null ? Math.max(0, threshold - subtotalKopecks) : 0;
  const freeShippingProgress =
    threshold !== null
      ? Math.min(100, Math.round((subtotalKopecks / threshold) * 100))
      : 0;

  async function handleApplyPromo(e: React.FormEvent) {
    e.preventDefault();
    const code = promoInput.trim();
    if (!code) return;
    setPromoBusy(true);
    try {
      const result = await applyPromo(code);
      setPromoFeedback(result);
    } finally {
      setPromoBusy(false);
    }
  }

  async function handleClearPromo() {
    setPromoBusy(true);
    try {
      await applyPromo(null);
      setPromoInput("");
      setPromoFeedback(null);
    } finally {
      setPromoBusy(false);
    }
  }

  const promoErrorMessage =
    (promoFeedback && !promoFeedback.valid ? promoFeedback.message : null) ??
    (promoValidation && !promoValidation.valid
      ? promoValidation.message
      : null);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Корзина"
      style={{ fontFamily: resolveFontFamily(tokens.fontBody) }}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px] transition-opacity"
        onClick={closeDrawer}
        aria-hidden="true"
      />

      {/* Slide-over Panel */}
      <div
        className="relative z-10 flex h-full max-h-screen w-full max-w-[420px] flex-col shadow-2xl animate-slide-in-right"
        style={{
          height: "100dvh",
          backgroundColor: tokens.colorSurface,
          color: tokens.colorText,
          borderLeft: `1px solid ${tokens.colorBorder}`,
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 px-5 py-4"
          style={{ borderBottom: `1px solid ${tokens.colorBorder}` }}
        >
          <div className="min-w-0 flex items-baseline gap-2.5">
            <h2
              className="text-lg font-semibold tracking-tight leading-tight"
              style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
            >
              Корзина
            </h2>
            <span
              className="text-xs tabular-nums"
              style={{ color: tokens.colorMuted }}
              aria-live="polite"
            >
              {itemCount > 0
                ? formatCountRu(itemCount, ["товар", "товара", "товаров"])
                : "пусто"}
            </span>
            {mutating ? (
              <Loader2
                className="h-3.5 w-3.5 animate-spin self-center"
                style={{ color: tokens.colorMuted }}
                aria-label="Обновление корзины"
              />
            ) : null}
          </div>

          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Закрыть корзину"
            className="flex h-10 w-10 shrink-0 items-center justify-center transition-opacity hover:opacity-80"
            style={{
              borderRadius: tokens.radiusButton,
              backgroundColor: subtleBg,
              color: tokens.colorText,
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Free Shipping Threshold Progress (only when configured in store settings) */}
        {threshold !== null && items.length > 0 ? (
          <div
            className="px-5 py-3 text-xs space-y-2"
            style={{
              backgroundColor: subtleBg,
              borderBottom: `1px solid ${tokens.colorBorder}`,
            }}
          >
            <p className="flex items-center justify-between gap-2">
              {freeShipping || remainingForFreeShipping === 0 ? (
                <span className="font-medium" style={{ color: successColor }}>
                  Бесплатная доставка от {formatRub(threshold)} учтена
                </span>
              ) : (
                <span style={{ color: tokens.colorMuted }}>
                  До бесплатной доставки —{" "}
                  <strong
                    className="font-semibold tabular-nums"
                    style={{ color: tokens.colorText }}
                  >
                    {formatRub(remainingForFreeShipping)}
                  </strong>
                </span>
              )}
            </p>
            <div
              className="h-1 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: tokens.colorBorder }}
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${freeShippingProgress}%`,
                  backgroundColor:
                    freeShipping || remainingForFreeShipping === 0
                      ? successColor
                      : tokens.colorPrimary,
                }}
              />
            </div>
          </div>
        ) : null}

        {/* Reconcile Warnings */}
        {warnings.length > 0 ? (
          <div className="px-5 pt-3 space-y-1.5" role="status">
            {warnings.map((w, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 px-3 py-2.5 text-xs leading-relaxed"
                style={{
                  borderRadius: innerRadius,
                  backgroundColor: isDark
                    ? "rgba(245, 158, 11, 0.14)"
                    : "rgba(245, 158, 11, 0.1)",
                  border: `1px solid ${
                    isDark
                      ? "rgba(251, 191, 36, 0.3)"
                      : "rgba(217, 119, 6, 0.25)"
                  }`,
                  color: isDark ? "#FDE68A" : "#92400E",
                }}
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        ) : null}

        {/* Items Scroll Area */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-3">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div
                className="mb-4 flex h-14 w-14 items-center justify-center rounded-full"
                style={{
                  backgroundColor: subtleBg,
                  border: `1px solid ${tokens.colorBorder}`,
                }}
              >
                <ShoppingBag
                  className="h-6 w-6"
                  style={{ color: tokens.colorMuted }}
                />
              </div>
              <h3
                className="text-lg font-medium tracking-tight"
                style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
              >
                В корзине пока пусто
              </h3>
              <p
                className="mt-1.5 max-w-[260px] text-sm leading-relaxed"
                style={{ color: tokens.colorMuted }}
              >
                Выберите товары в каталоге, чтобы перейти к оформлению заказа.
              </p>
              <Link
                href={`/s/${encodeURIComponent(slug)}/catalog`}
                onClick={closeDrawer}
                className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: tokens.colorPrimary,
                  color: primaryFg,
                  borderRadius: tokens.radiusButton,
                }}
              >
                Перейти в каталог
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <ul
              className="divide-y"
              style={{ borderColor: tokens.colorBorder }}
            >
              {items.map((item) => {
                const safeImageUrl = !isLegacyOrMissingImageUrl(item.imageUrl)
                  ? item.imageUrl!.trim()
                  : null;
                const showVariant = isMeaningfulVariantTitle(item.variantTitle);

                return (
                  <li
                    key={item.variantId}
                    className="flex gap-3.5 py-4 first:pt-1 last:pb-1"
                    style={{ borderColor: tokens.colorBorder }}
                  >
                    <div
                      className="shrink-0 overflow-hidden flex items-center justify-center"
                      style={{
                        width: "70px",
                        height: "86px",
                        borderRadius: innerRadius,
                        backgroundColor: tokens.colorBg,
                        border: `1px solid ${tokens.colorBorder}`,
                      }}
                    >
                      {safeImageUrl ? (
                        <img
                          src={safeImageUrl}
                          alt={item.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Package
                          className="h-5 w-5 opacity-45"
                          style={{ color: tokens.colorMuted }}
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 flex flex-col justify-between gap-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium leading-snug line-clamp-2">
                            {item.title}
                          </p>
                          {showVariant ? (
                            <p
                              className="mt-0.5 text-xs truncate"
                              style={{ color: tokens.colorMuted }}
                            >
                              {item.variantTitle}
                            </p>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          disabled={mutating}
                          onClick={() => void removeItem(item.variantId)}
                          aria-label={`Удалить ${item.title}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center opacity-60 hover:opacity-100 transition-opacity disabled:opacity-30"
                          style={{
                            color: tokens.colorMuted,
                            borderRadius: tokens.radiusButton,
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        {/* Touch-accessible Quantity Stepper */}
                        <div
                          className="inline-flex h-9 items-center"
                          style={{
                            border: `1px solid ${tokens.colorBorder}`,
                            borderRadius: tokens.radiusButton,
                            backgroundColor: tokens.colorBg,
                          }}
                        >
                          <button
                            type="button"
                            disabled={mutating}
                            onClick={() =>
                              void updateQty(item.variantId, item.quantity - 1)
                            }
                            aria-label={`Уменьшить количество: ${item.title}`}
                            className="flex h-9 w-9 items-center justify-center transition-opacity hover:opacity-75 disabled:opacity-35"
                            style={{ color: tokens.colorText }}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[28px] px-1 text-center text-xs font-medium tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={mutating || item.quantity >= 99}
                            onClick={() =>
                              void updateQty(item.variantId, item.quantity + 1)
                            }
                            aria-label={`Увеличить количество: ${item.title}`}
                            className="flex h-9 w-9 items-center justify-center transition-opacity hover:opacity-75 disabled:opacity-35"
                            style={{ color: tokens.colorText }}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Line Total */}
                        <div className="text-right">
                          <p className="text-sm font-semibold tabular-nums">
                            {formatRub(item.unitPriceKopecks * item.quantity)}
                          </p>
                          {item.quantity > 1 ? (
                            <p
                              className="text-[11px] tabular-nums"
                              style={{ color: tokens.colorMuted }}
                            >
                              {formatRub(item.unitPriceKopecks)} ×{" "}
                              {item.quantity}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer Checkout Summary */}
        {items.length > 0 ? (
          <div
            className="px-5 pt-4 space-y-3.5"
            style={{
              paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
              borderTop: `1px solid ${tokens.colorBorder}`,
              backgroundColor: tokens.colorBg,
            }}
          >
            {/* Promo Code */}
            {enablePromoCodes ? (
              <div className="space-y-1.5">
                {promoCode && promoValidation?.valid ? (
                  <div
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    style={{
                      borderRadius: innerRadius,
                      backgroundColor: subtleBg,
                      border: `1px solid ${tokens.colorBorder}`,
                    }}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <Check
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: successColor }}
                      />
                      <span className="truncate">
                        Промокод <strong>{promoCode}</strong>:{" "}
                        {promoValidation.freeShipping
                          ? "бесплатная доставка"
                          : `−${formatRub(promoValidation.discountKopecks)}`}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={promoBusy}
                      onClick={() => void handleClearPromo()}
                      className="shrink-0 underline underline-offset-2 text-xs opacity-75 hover:opacity-100 disabled:opacity-40"
                      style={{ color: tokens.colorMuted }}
                    >
                      Убрать
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyPromo} className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag
                        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
                        style={{ color: tokens.colorMuted }}
                      />
                      <input
                        type="text"
                        aria-label="Промокод"
                        value={promoInput}
                        onChange={(e) => {
                          setPromoInput(e.target.value.toUpperCase());
                          if (promoFeedback) setPromoFeedback(null);
                        }}
                        placeholder="Промокод"
                        className="h-10 w-full pl-8 pr-3 text-xs font-medium uppercase focus:outline-none"
                        style={{
                          backgroundColor: tokens.colorSurface,
                          color: tokens.colorText,
                          border: `1px solid ${tokens.colorBorder}`,
                          borderRadius: tokens.radiusButton,
                        }}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={promoBusy || !promoInput.trim()}
                      className="h-10 px-3.5 text-xs font-medium transition-opacity hover:opacity-90 disabled:opacity-40"
                      style={{
                        backgroundColor: controlBg,
                        color: tokens.colorText,
                        border: `1px solid ${tokens.colorBorder}`,
                        borderRadius: tokens.radiusButton,
                      }}
                    >
                      {promoBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        "Применить"
                      )}
                    </button>
                  </form>
                )}

                {promoErrorMessage ? (
                  <p
                    role="alert"
                    className="text-xs leading-snug"
                    style={{ color: dangerColor }}
                  >
                    {promoErrorMessage}
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* Totals */}
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: tokens.colorMuted }}>Товары</span>
                <span className="tabular-nums font-medium">
                  {formatRub(subtotalKopecks)}
                </span>
              </div>
              {discountKopecks > 0 ? (
                <div
                  className="flex items-center justify-between text-xs"
                  style={{ color: successColor }}
                >
                  <span>Скидка по промокоду</span>
                  <span className="tabular-nums font-medium">
                    −{formatRub(discountKopecks)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: tokens.colorMuted }}>Доставка</span>
                <span
                  style={{
                    color: freeShipping ? successColor : tokens.colorMuted,
                  }}
                >
                  {freeShipping ? "Бесплатно" : "Рассчитывается при оформлении"}
                </span>
              </div>
              <div
                className="flex items-baseline justify-between pt-2.5 text-base font-semibold"
                style={{ borderTop: `1px solid ${tokens.colorBorder}` }}
              >
                <span>Итого</span>
                <span className="tabular-nums text-lg">
                  {formatRub(estimatedTotalKopecks)}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2">
              <Link
                href={`/s/${encodeURIComponent(slug)}/checkout`}
                onClick={closeDrawer}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 px-5 text-sm font-medium transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: tokens.colorPrimary,
                  color: primaryFg,
                  borderRadius: tokens.radiusButton,
                }}
              >
                <span>Перейти к оформлению</span>
                <span className="opacity-70">·</span>
                <span className="tabular-nums font-semibold">
                  {formatRub(estimatedTotalKopecks)}
                </span>
                <ArrowRight className="h-4 w-4 ml-0.5" />
              </Link>

              <button
                type="button"
                onClick={closeDrawer}
                className="flex h-9 w-full items-center justify-center text-xs font-medium transition-opacity opacity-75 hover:opacity-100"
                style={{ color: tokens.colorMuted }}
              >
                Продолжить покупки
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
