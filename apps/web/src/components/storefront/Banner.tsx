"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Loader2,
  Plus,
  ShoppingBag,
  X,
} from "lucide-react";
import {
  DEFAULT_LAYOUTS,
  formatRub,
  type ThemeConfig,
  type ThemeSection,
} from "@vitrina/shared";
import { useOptionalCart } from "./CartProvider";
import {
  getDefaultVariant,
  getProductPrimaryImage,
  resolveFontFamily,
  resolveStorefrontUrl,
  resolveThemeHeroPhoto,
  type StorefrontProduct,
} from "./types";

type BannerSettings = Extract<
  ThemeSection,
  { type: "hero_banner" }
>["settings"];

export function Banner({
  config,
  settings: s,
  slug = "",
  preview = false,
  products = [],
  mini = false,
}: {
  config: ThemeConfig;
  settings: BannerSettings;
  slug?: string;
  preview?: boolean;
  products?: StorefrontProduct[];
  mini?: boolean;
}) {
  const t = config.tokens;
  const layout = s.layout ?? DEFAULT_LAYOUTS[config.themeCode];
  const photo = resolveThemeHeroPhoto(config.themeCode, s.imageUrl);
  const cart = useOptionalCart();

  const [openPinIdx, setOpenPinIdx] = useState<number | null>(null);
  const [addingProductId, setAddingProductId] = useState<string | null>(null);
  const [addedProductId, setAddedProductId] = useState<string | null>(null);
  const bannerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (openPinIdx === null || preview) return;
    function handleOutsideClick(e: MouseEvent) {
      if (
        bannerRef.current &&
        e.target instanceof Node &&
        !bannerRef.current.contains(e.target)
      ) {
        setOpenPinIdx(null);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenPinIdx(null);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [openPinIdx, preview]);

  async function handleHotspotAdd(product: StorefrontProduct) {
    if (preview || !cart) return;
    const variant = getDefaultVariant(product);
    if (!variant || !product.inStock) return;
    setAddingProductId(product.id);
    try {
      const ok = await cart.addItem(variant.id, 1, { openDrawer: true });
      if (ok) {
        setAddedProductId(product.id);
        window.setTimeout(() => {
          setAddedProductId((prev) => (prev === product.id ? null : prev));
        }, 1600);
      }
    } finally {
      setAddingProductId(null);
    }
  }

  function action(label: string, url: string, className: string) {
    return preview ? (
      <span className={className}>{label}</span>
    ) : (
      <Link href={resolveStorefrontUrl(slug, url)} className={className}>
        {label}
      </Link>
    );
  }

  const hotspotProducts = products.slice(0, 3);

  return (
    <div className="sf-banner-wrap">
      <section
        ref={bannerRef}
        data-layout={layout}
        data-mini={mini ? "true" : "false"}
        className={`sf-banner sf-${s.alignment}`}
        style={
          {
            "--sf-dim": s.overlayOpacity,
            "--sf-paper": t.colorBg,
            "--sf-text": t.colorText,
            "--sf-accent": t.colorAccent,
            "--sf-cta": t.colorPrimary,
            "--sf-label": t.colorPrimaryText,
            "--sf-radius": t.radiusButton,
            "--sf-surface": t.colorSurface,
            "--sf-card": t.radiusCard,
          } as React.CSSProperties
        }
      >
        {layout === "split" ? (
          <div className="sf-photo sf-photo-dual">
            <div className="sf-dual-pane">
              <img src={photo} alt="" loading={mini ? "lazy" : "eager"} />
            </div>
            <div className="sf-dual-pane">
              <img
                src="/images/heroes/dawn-hero-right.jpg"
                alt=""
                loading={mini ? "lazy" : "eager"}
              />
            </div>
          </div>
        ) : (
          <div className="sf-photo">
            <img src={photo} alt="" loading={mini ? "lazy" : "eager"} />
            {layout === "poster" &&
              hotspotProducts.map((p, i) => {
                if (preview) {
                  return (
                    <span
                      key={p.id}
                      className={`sf-pin pin${i}`}
                      aria-hidden="true"
                    >
                      <Plus size={mini ? 12 : 16} />
                    </span>
                  );
                }

                const isOpen = openPinIdx === i;
                const defaultVariant = getDefaultVariant(p);
                const priceKopecks =
                  defaultVariant?.priceKopecks ??
                  p.minPriceKopecks ??
                  p.priceKopecks;
                const compareAt =
                  defaultVariant?.compareAtPriceKopecks ??
                  p.compareAtPriceKopecks;
                const productImg = getProductPrimaryImage(
                  p,
                  config.themeCode,
                  i,
                );
                const productHref = resolveStorefrontUrl(
                  slug,
                  `/products/${encodeURIComponent(p.handle)}`,
                );
                const isAdding = addingProductId === p.id;
                const isAdded = addedProductId === p.id;

                return (
                  <div
                    key={p.id}
                    className={`sf-hotspot pin${i}${isOpen ? " is-open" : ""}`}
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-label={`Товар на фото: ${p.title}`}
                      onClick={() => setOpenPinIdx(isOpen ? null : i)}
                      className={`sf-pin${isOpen ? " is-open" : ""}`}
                    >
                      <Plus size={16} />
                    </button>

                    {isOpen ? (
                      <div
                        className={`sf-hotspot-card${i === 1 ? " align-right" : ""}${i === 2 ? " align-up" : ""}`}
                        role="dialog"
                        aria-label={p.title}
                      >
                        <button
                          type="button"
                          aria-label="Закрыть карточку товара"
                          onClick={() => setOpenPinIdx(null)}
                          className="sf-hotspot-close"
                        >
                          <X size={14} />
                        </button>

                        <div className="sf-hotspot-row">
                          <Link
                            href={productHref}
                            className="sf-hotspot-thumb"
                            onClick={() => setOpenPinIdx(null)}
                          >
                            <img src={productImg} alt={p.title} />
                          </Link>
                          <div className="sf-hotspot-meta">
                            <Link
                              href={productHref}
                              className="sf-hotspot-title"
                              onClick={() => setOpenPinIdx(null)}
                            >
                              {p.title}
                            </Link>
                            <div className="sf-hotspot-price">
                              <span>{formatRub(priceKopecks)}</span>
                              {compareAt && compareAt > priceKopecks ? (
                                <del>{formatRub(compareAt)}</del>
                              ) : null}
                            </div>
                            <Link
                              href={productHref}
                              className="sf-hotspot-link"
                              onClick={() => setOpenPinIdx(null)}
                            >
                              Страница товара <ArrowRight size={12} />
                            </Link>
                          </div>
                        </div>

                        {p.inStock && defaultVariant && cart ? (
                          <button
                            type="button"
                            disabled={isAdding}
                            onClick={() => void handleHotspotAdd(p)}
                            className="sf-hotspot-add"
                          >
                            {isAdding ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : isAdded ? (
                              <Check size={14} />
                            ) : (
                              <ShoppingBag size={14} />
                            )}
                            <span>{isAdded ? "Добавлено" : "В корзину"}</span>
                          </button>
                        ) : (
                          <Link
                            href={productHref}
                            onClick={() => setOpenPinIdx(null)}
                            className="sf-hotspot-add"
                          >
                            <span>
                              {p.inStock ? "Выбрать размер" : "Подробнее"}
                            </span>
                          </Link>
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })}
          </div>
        )}

        <div className="sf-words">
          {s.eyebrow ? <small>{s.eyebrow}</small> : null}
          <h1 style={{ fontFamily: resolveFontFamily(t.fontHeading) }}>
            {s.heading}
          </h1>
          {s.subheading ? <p>{s.subheading}</p> : null}
          <div className="sf-buttons">
            {action(s.primaryCtaText, s.primaryCtaUrl, "sf-buy")}
            {s.secondaryCtaText && s.secondaryCtaUrl
              ? action(s.secondaryCtaText, s.secondaryCtaUrl, "sf-more")
              : null}
          </div>
        </div>
      </section>
    </div>
  );
}
