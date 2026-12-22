"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import {
  BLAZE_STAGE1_DATA,
  type BlazeProductCardItem,
} from "./blazeData";
import {
  BlazeArrowIcon,
  BlazeButtonArrow,
  BlazeFeatureIcon,
  BlazeTrustpilotBadge,
  BlazeUsFlagIcon,
} from "./blazeIcons";

/* ==========================================================================
   3. HERO SLIDESHOW (Full-bleed 3-slide hero with Climate Crisis display H1)
   ========================================================================== */
export function BlazeHero({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const slides = BLAZE_STAGE1_DATA.heroSlides;
  const [activeIdx, setActiveIdx] = useState(0);
  const catalogHref = `/s/${encodeURIComponent(slug)}/catalog`;

  useEffect(() => {
    if (previewMode) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(id);
  }, [previewMode, slides.length]);

  const goPrev = () =>
    setActiveIdx((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveIdx((prev) => (prev + 1) % slides.length);

  return (
    <section className="bz-hero bz-scheme-3" aria-label="Featured promotions">
      {slides.map((slide, idx) => {
        const isActive = idx === activeIdx;
        return (
          <div
            key={slide.id}
            className={`bz-hero__slide${isActive ? " is-active" : ""}`}
            aria-hidden={!isActive}
          >
            <div className="bz-hero__media">
              <img
                src={slide.image}
                alt={slide.heading}
                loading={idx === 0 ? "eager" : "lazy"}
                style={
                  slide.objectPosition
                    ? { objectPosition: slide.objectPosition }
                    : undefined
                }
              />
              <div className="bz-hero__scrim" />
            </div>

            <div className="bz-container bz-hero__content-wrap">
              <div className="bz-hero__flag-badge">
                <BlazeUsFlagIcon size={20} />
                <span className="bz-subheading" style={{ color: "#fbf6e3" }}>
                  {slide.eyebrow}
                </span>
              </div>

              {idx === 0 ? (
                <h1 className="bz-h1 bz-hero__title">{slide.heading}</h1>
              ) : (
                <h2 className="bz-h1 bz-hero__title">{slide.heading}</h2>
              )}

              <div>
                {previewMode ? (
                  <span className="bz-btn bz-btn--primary">
                    <span>{slide.ctaLabel}</span>
                    <BlazeButtonArrow />
                  </span>
                ) : (
                  <Link href={catalogHref} className="bz-btn bz-btn--primary">
                    <span>{slide.ctaLabel}</span>
                    <BlazeButtonArrow />
                  </Link>
                )}
              </div>
            </div>
          </div>
        );
      })}

      <button
        type="button"
        className="bz-hero__nav-btn bz-hero__nav-btn--prev"
        aria-label="Previous slide"
        onClick={goPrev}
      >
        <BlazeArrowIcon size={18} flip />
      </button>

      <button
        type="button"
        className="bz-hero__nav-btn bz-hero__nav-btn--next"
        aria-label="Next slide"
        onClick={goNext}
      >
        <BlazeArrowIcon size={18} />
      </button>

      <div className="bz-hero__dots" role="tablist" aria-label="Hero slides">
        {slides.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={idx === activeIdx}
            aria-label={`Slide ${idx + 1}`}
            className={`bz-hero__dot${idx === activeIdx ? " is-active" : ""}`}
            onClick={() => setActiveIdx(idx)}
          />
        ))}
      </div>
    </section>
  );
}

/* ==========================================================================
   4. BRANDS ("As Featured In" Marquee Strip)
   ========================================================================== */
export function BlazeBrandsMarquee() {
  const { heading, logos } = BLAZE_STAGE1_DATA.brands;
  const repeated = [...logos, ...logos, ...logos, ...logos];

  return (
    <section className="bz-brands bz-scheme-1" aria-label={heading}>
      <div className="bz-container bz-brands__inner">
        <h2 className="bz-subheading bz-brands__heading">{heading}</h2>
        <div className="bz-brands__marquee">
          <div className="bz-brands__track">
            {repeated.map((logo, idx) => (
              <div key={`${logo.id}-${idx}`} className="bz-brands__logo">
                <img src={logo.src} alt={logo.alt} loading="lazy" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   REUSABLE BLAZE PRODUCT CARD
   ========================================================================== */
export function BlazeProductCard({
  slug,
  product,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  product: BlazeProductCardItem;
  previewMode?: boolean;
  onQuickAdd?: (handle: string) => void;
}) {
  const productHref = `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(
    product.handle,
  )}`;

  return (
    <article className="bz-product-card">
      <div className="bz-product-card__top">
        {previewMode ? (
          <div className="bz-product-card__media">
            <img src={product.image} alt={product.title} loading="lazy" />
          </div>
        ) : (
          <Link
            href={productHref}
            className="bz-product-card__media"
            aria-label={product.title}
          >
            <img src={product.image} alt={product.title} loading="lazy" />
          </Link>
        )}

        {product.onSale ? (
          <div className="bz-product-card__badge-wrap">
            <span className="bz-product-card__sale-oval bz-badge-font">Sale</span>
          </div>
        ) : null}
      </div>

      <div className="bz-product-card__info">
        <h3 className="bz-product-name">
          {previewMode ? (
            <span>{product.title}</span>
          ) : (
            <Link href={productHref} className="bz-product-card__title">
              {product.title}
            </Link>
          )}
        </h3>

        <div className="bz-product-card__price-row">
          <span className="bz-price-font">
            {product.fromPrice ? (
              <span className="bz-product-card__from">From</span>
            ) : null}
            {product.price}
          </span>
          {product.compareAtPrice ? (
            <span className="bz-product-card__compare">
              {product.compareAtPrice}
            </span>
          ) : null}
          {product.saveBadge ? (
            <span className="bz-product-card__save-pill">
              {product.saveBadge}
            </span>
          ) : null}
        </div>

        <div className="bz-product-card__features">
          {product.features.map((feat) => (
            <div key={feat.label} className="bz-product-card__feature">
              <span style={{ color: "#0d3f48", display: "inline-flex", flexShrink: 0 }}>
                <BlazeFeatureIcon kind={feat.icon} size={20} />
              </span>
              <span>{feat.label}</span>
            </div>
          ))}
        </div>

        <div className="bz-product-card__actions">
          {previewMode ? (
            <span className="bz-btn bz-btn--primary bz-btn--full">
              <span>View Product</span>
              <BlazeButtonArrow />
            </span>
          ) : (
            <Link href={productHref} className="bz-btn bz-btn--primary bz-btn--full">
              <span>View Product</span>
              <BlazeButtonArrow />
            </Link>
          )}

          <button
            type="button"
            className="bz-product-card__add-icon"
            aria-label={`Quick add ${product.title} to cart`}
            title="Quick add to cart"
            onClick={() => !previewMode && onQuickAdd?.(product.handle)}
          >
            <Plus size={20} strokeWidth={2.4} />
          </button>
        </div>
      </div>
    </article>
  );
}

/* ==========================================================================
   5. POPULAR PRODUCTS ("Crowd-Pleaser" Carousel)
   ========================================================================== */
export function BlazePopularProducts({
  slug,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  previewMode?: boolean;
  onQuickAdd?: (handle: string) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const { heading, items } = BLAZE_STAGE1_DATA.popularProducts;

  function scrollByCard(dir: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(320, el.clientWidth * 0.68);
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  }

  return (
    <section className="bz-section-pad bz-scheme-1">
      <div className="bz-container">
        <div className="bz-heading-group">
          <BlazeTrustpilotBadge />
          <h2 className="bz-h2">{heading}</h2>
        </div>

        <div className="bz-slider-shell">
          <button
            type="button"
            className="bz-slider-arrow bz-slider-arrow--prev"
            aria-label="Previous products"
            onClick={() => scrollByCard(-1)}
          >
            <BlazeArrowIcon size={18} flip />
          </button>

          <div ref={scrollerRef} className="bz-cards-viewport">
            <div className="bz-cards-row">
              {items.map((item) => (
                <BlazeProductCard
                  key={item.handle}
                  slug={slug}
                  product={item}
                  previewMode={previewMode}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            className="bz-slider-arrow bz-slider-arrow--next"
            aria-label="Next products"
            onClick={() => scrollByCard(1)}
          >
            <BlazeArrowIcon size={18} />
          </button>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   6. IMAGE WITH TEXT (3 Vibrant Color-Blocked Collection Story Panels)
   ========================================================================== */
export function BlazeImageWithTextPanels({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const panels = BLAZE_STAGE1_DATA.imageWithTextPanels;
  const circleDecor = BLAZE_STAGE1_DATA.header.circleDecor;

  return (
    <section aria-label="Featured flavor lines">
      {panels.map((panel) => {
        const colHref = `/s/${encodeURIComponent(slug)}/collections/${encodeURIComponent(
          panel.collectionSlug,
        )}`;

        return (
          <div key={panel.id} className={`bz-iwt-panel ${panel.scheme}`}>
            <div className="bz-container bz-iwt-grid">
              {/* Left Text Column */}
              <div className="bz-iwt-content">
                <span className="bz-subheading">{panel.subheading}</span>

                <div className="bz-iwt-heading-wrap">
                  <h2 className="bz-h1">{panel.heading}</h2>

                  {panel.stickers.map((stk) => (
                    <div
                      key={stk.text}
                      className="bz-iwt-sticker-pos"
                      style={
                        {
                          left: stk.x,
                          top: stk.y,
                          "--bz-angle": stk.angle,
                        } as React.CSSProperties
                      }
                    >
                      <span
                        className={`bz-decor-sticker bz-decor-sticker--${stk.shape} bz-decor-sticker--${stk.colorType}`}
                      >
                        <span className="bz-decor-sticker__shape" aria-hidden="true" />
                        <span className="bz-decor-sticker__text bz-badge-font">
                          {stk.text}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>

                <p className="bz-h5" style={{ maxWidth: "460px", marginTop: "12px" }}>
                  {panel.inlineText}
                </p>

                <div style={{ marginTop: "8px" }}>
                  {previewMode ? (
                    <span className="bz-btn bz-btn--primary">
                      <span>{panel.ctaLabel}</span>
                      <BlazeButtonArrow />
                    </span>
                  ) : (
                    <Link href={colHref} className="bz-btn bz-btn--primary">
                      <span>{panel.ctaLabel}</span>
                      <BlazeButtonArrow />
                    </Link>
                  )}
                </div>
              </div>

              {/* Right Shaped Photo + Rotating Circular Seal */}
              <div className="bz-iwt-media">
                <div className={`bz-shaped-image bz-shape--${panel.maskShape}`}>
                  <img src={panel.image} alt={panel.heading} loading="lazy" />
                </div>

                <div
                  className={`bz-iwt-circular-pos bz-iwt-circular-pos--${panel.circularStickerPos}`}
                >
                  <div className="bz-circular-sticker">
                    <img src={circleDecor} alt="" loading="lazy" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
