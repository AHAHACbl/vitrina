"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  CREATIVE_STAGE1_DATA,
  type CreativeBadge,
  type CreativeSwatch,
} from "./creativeData";

/* ==========================================================================
   3. FULL-BLEED HERO SLIDESHOW (3 Slides with Desktop + Mobile Pictures)
   ========================================================================== */
export function CreativeHero({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const slides = CREATIVE_STAGE1_DATA.heroSlides;
  const [active, setActive] = useState(0);
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  useEffect(() => {
    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % slides.length);
    }, 8000);
    return () => window.clearInterval(id);
  }, [slides.length]);

  const toHref = (p: string) =>
    p.startsWith("/") ? `${baseHref}${p}` : `${baseHref}/catalog`;

  return (
    <section className="cr-hero" aria-label="Featured collection slideshow">
      {slides.map((slide, idx) => {
        const isCurrent = idx === active;
        const alignCls =
          slide.align === "bottom-right"
            ? "cr-hero__inner--bottom-right"
            : slide.align === "center"
              ? "cr-hero__inner--center"
              : "cr-hero__inner--bottom-left";
        return (
          <div
            key={slide.id}
            className={`cr-hero__slide${isCurrent ? " cr-hero__slide--active" : ""}`}
            aria-hidden={!isCurrent}
          >
            <div className="cr-hero__media">
              <picture>
                <source media="(max-width: 980px)" srcSet={slide.mobileImage} />
                <img
                  src={slide.desktopImage}
                  alt={slide.title}
                  loading={idx === 0 ? "eager" : "lazy"}
                  style={
                    {
                      "--cr-hero-pos-desk": slide.desktopPosition,
                      "--cr-hero-pos-mob": slide.mobilePosition,
                    } as React.CSSProperties
                  }
                />
              </picture>
              <div className="cr-hero__scrim" />
            </div>

            <div className={`cr-hero__inner ${alignCls}`}>
              <div className="cr-hero__content">
                {idx === 0 ? (
                  <h1 className="cr-hero__title">{slide.title}</h1>
                ) : (
                  <h2 className="cr-hero__title">{slide.title}</h2>
                )}
                <p className="cr-hero__text">{slide.body}</p>
                <div className="cr-hero__actions">
                  {previewMode ? (
                    <>
                      <span className="cr-btn cr-btn--primary">
                        {slide.primaryCta.label}
                      </span>
                      <span className="cr-btn cr-btn--hollow-white">
                        {slide.secondaryCta.label}
                      </span>
                    </>
                  ) : (
                    <>
                      <Link
                        href={toHref(slide.primaryCta.href)}
                        className="cr-btn cr-btn--primary"
                      >
                        {slide.primaryCta.label}
                      </Link>
                      <Link
                        href={toHref(slide.secondaryCta.href)}
                        className="cr-btn cr-btn--hollow-white"
                      >
                        {slide.secondaryCta.label}
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}

      <button
        type="button"
        className="cr-hero__arrow cr-hero__arrow--prev"
        aria-label="Previous slide"
        onClick={() => setActive((i) => (i - 1 + slides.length) % slides.length)}
      >
        <ChevronLeft size={20} strokeWidth={1.6} />
      </button>

      <button
        type="button"
        className="cr-hero__arrow cr-hero__arrow--next"
        aria-label="Next slide"
        onClick={() => setActive((i) => (i + 1) % slides.length)}
      >
        <ChevronRight size={20} strokeWidth={1.6} />
      </button>

      <div className="cr-hero__bars" role="tablist" aria-label="Slide pagination">
        {slides.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            className="cr-hero__bar-btn"
            aria-label={`Go to slide ${idx + 1}: ${s.title}`}
            aria-current={idx === active ? "true" : undefined}
            onClick={() => setActive(idx)}
          >
            <span className="cr-hero__bar-line" />
          </button>
        ))}
      </div>
    </section>
  );
}

/* ==========================================================================
   4. DEMONSTRATION STORE RICH-TEXT BANNER
   ========================================================================== */
export function CreativeDemoBanner({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const b = CREATIVE_STAGE1_DATA.demoBanner;
  const aboutHref = `/s/${encodeURIComponent(slug)}/pages/about`;

  return (
    <section className="cr-demo-banner">
      <div className="cr-container">
        <div className="cr-demo-banner__box">
          <p className="cr-demo-banner__text">
            {b.prefix}
            {previewMode ? (
              <span className="cr-demo-banner__link">{b.linkLabel}</span>
            ) : (
              <Link href={aboutHref} className="cr-demo-banner__link">
                {b.linkLabel}
              </Link>
            )}
            {b.suffix}
          </p>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   REUSABLE CHALK PRODUCT CARD (2:3, Hover Swap, Swatches, Quick-Add Bag+)
   ========================================================================== */
export interface CreativeCardInput {
  handle: string;
  title: string;
  price: string;
  badges: readonly CreativeBadge[];
  primaryImage: string;
  secondaryImage: string;
  swatches: readonly CreativeSwatch[];
  moreCount?: string;
}

export function CreativeProductCard({
  slug,
  product,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  product: CreativeCardInput;
  previewMode?: boolean;
  onQuickAdd?: (handle: string) => void;
}) {
  const [activeSwatch, setActiveSwatch] = useState(0);
  const currentSwatch = product.swatches[activeSwatch];
  const displayPrimary = currentSwatch?.image || product.primaryImage;
  const displayHover =
    product.secondaryImage && product.secondaryImage !== displayPrimary
      ? product.secondaryImage
      : "";
  const pdpHref = `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(product.handle)}`;

  return (
    <article className="cr-card">
      <div className="cr-card__top">
        {product.badges.length > 0 ? (
          <div className="cr-card__labels">
            {product.badges.map((badge) => (
              <span
                key={`${product.handle}-${badge.text}`}
                className={`cr-card__label${
                  badge.kind === "sold_out"
                    ? " cr-card__label--sold_out"
                    : badge.kind === "discount"
                      ? " cr-card__label--discount"
                      : ""
                }`}
              >
                {badge.text}
              </span>
            ))}
          </div>
        ) : null}

        {previewMode ? (
          <div className="cr-card__media-link">
            <img
              src={displayPrimary}
              alt={product.title}
              className="cr-card__img"
              loading="lazy"
            />
            {displayHover ? (
              <img
                src={displayHover}
                alt=""
                aria-hidden="true"
                className="cr-card__img cr-card__img--hover"
                loading="lazy"
              />
            ) : null}
          </div>
        ) : (
          <Link
            href={pdpHref}
            className="cr-card__media-link"
            aria-label={product.title}
          >
            <img
              src={displayPrimary}
              alt={product.title}
              className="cr-card__img"
              loading="lazy"
            />
            {displayHover ? (
              <img
                src={displayHover}
                alt=""
                aria-hidden="true"
                className="cr-card__img cr-card__img--hover"
                loading="lazy"
              />
            ) : null}
          </Link>
        )}

        <button
          type="button"
          className="cr-card__quick-add"
          aria-label={`Quick add ${product.title}`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!previewMode) onQuickAdd?.(product.handle);
          }}
        >
          <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M18.3431 4.34315C19.8434 2.84285 21.8783 2 24 2C26.1217 2 28.1566 2.84285 29.6569 4.34315C31.1571 5.84344 32 7.87827 32 10V13C32 13.5523 32.4477 14 33 14C33.5523 14 34 13.5523 34 13V10C34 7.34784 32.9464 4.8043 31.0711 2.92893C29.1957 1.05357 26.6522 0 24 0C21.3478 0 18.8043 1.05357 16.9289 2.92893C15.0536 4.8043 14 7.34784 14 10V13C14 13.5523 14.4477 14 15 14C15.5523 14 16 13.5523 16 13V10C16 7.87827 16.8429 5.84344 18.3431 4.34315ZM6 19C6 18.4477 6.44772 18 7 18H41C41.5523 18 42 18.4477 42 19V28.625C42 29.1773 42.4477 29.625 43 29.625C43.5523 29.625 44 29.1773 44 28.625V19C44 17.3431 42.6569 16 41 16H7C5.34315 16 4 17.3431 4 19V45C4 46.6569 5.34315 48 7 48H25C25.5523 48 26 47.5523 26 47C26 46.4477 25.5523 46 25 46H7C6.44772 46 6 45.5523 6 45V19ZM36.5 33C37.0523 33 37.5 33.4477 37.5 34V39.5H43C43.5523 39.5 44 39.9477 44 40.5C44 41.0523 43.5523 41.5 43 41.5H37.5V47C37.5 47.5523 37.0523 48 36.5 48C35.9477 48 35.5 47.5523 35.5 47V41.5H30C29.4477 41.5 29 41.0523 29 40.5C29 39.9477 29.4477 39.5 30 39.5H35.5V34C35.5 33.4477 35.9477 33 36.5 33Z"
              fill="currentColor"
            />
          </svg>
        </button>
      </div>

      <div className="cr-card__details">
        {previewMode ? (
          <span className="cr-card__title">{product.title}</span>
        ) : (
          <Link href={pdpHref} className="cr-card__title">
            {product.title}
          </Link>
        )}

        <span className="cr-card__price">{product.price}</span>

        {product.swatches.length > 0 ? (
          <div className="cr-card__swatches" aria-label="Color options">
            {product.swatches.map((sw, idx) => (
              <button
                key={`${product.handle}-${sw.id}-${idx}`}
                type="button"
                title={sw.label}
                aria-label={`Color: ${sw.label}`}
                className={`cr-card__swatch-btn${
                  idx === activeSwatch ? " cr-card__swatch-btn--active" : ""
                }`}
                style={{ background: sw.color }}
                onClick={() => setActiveSwatch(idx)}
              />
            ))}
            {product.moreCount ? (
              <span className="cr-card__swatch-more">{product.moreCount}</span>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

/* ==========================================================================
   5. TABBED FEATURED COLLECTION #1 ("Get the goods" — 4-col Carousel)
   ========================================================================== */
export function CreativeGetTheGoods({
  slug,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  previewMode?: boolean;
  onQuickAdd?: (handle: string) => void;
}) {
  const sec = CREATIVE_STAGE1_DATA.featuredCollections1;
  const [tabIdx, setTabIdx] = useState(0);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const activeTab = sec.tabs[tabIdx] ?? sec.tabs[0];

  function scrollByDir(dir: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(300, el.clientWidth * 0.78), behavior: "smooth" });
  }

  return (
    <section className="cr-section">
      <div className="cr-container">
        <div className="cr-sec-title">
          <h2>{sec.heading}</h2>
        </div>

        <div className="cr-tabs" role="tablist" aria-label={sec.heading}>
          {sec.tabs.map((tab, idx) => {
            const isActive = idx === tabIdx;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`cr-tab${isActive ? " cr-tab--active" : ""}`}
                style={tab.accentColor ? { color: tab.accentColor } : undefined}
                onClick={() => {
                  setTabIdx(idx);
                  trackRef.current?.scrollTo({ left: 0, behavior: "smooth" });
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="cr-carousel-shell">
          <button
            type="button"
            className="cr-carousel-arrow cr-carousel-arrow--prev"
            aria-label="Scroll products left"
            onClick={() => scrollByDir(-1)}
          >
            <ChevronLeft size={18} strokeWidth={1.6} />
          </button>

          <div
            ref={trackRef}
            className="cr-carousel-track cr-carousel-track--4"
          >
            {activeTab.products.map((product) => (
              <CreativeProductCard
                key={`${activeTab.id}-${product.handle}`}
                slug={slug}
                product={product}
                previewMode={previewMode}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>

          <button
            type="button"
            className="cr-carousel-arrow cr-carousel-arrow--next"
            aria-label="Scroll products right"
            onClick={() => scrollByDir(1)}
          >
            <ChevronRight size={18} strokeWidth={1.6} />
          </button>
        </div>

        <div className="cr-carousel-progress" aria-hidden="true">
          <span className="cr-carousel-progress__bar" />
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   9. FEATURED COLLECTION #2 ("Perfect pants" — 3-col Carousel)
   ========================================================================== */
export function CreativePerfectPants({
  slug,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  previewMode?: boolean;
  onQuickAdd?: (handle: string) => void;
}) {
  const sec = CREATIVE_STAGE1_DATA.featuredCollections2;
  const trackRef = useRef<HTMLDivElement | null>(null);

  function scrollByDir(dir: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(320, el.clientWidth * 0.72), behavior: "smooth" });
  }

  return (
    <section className="cr-section">
      <div className="cr-container">
        <div className="cr-sec-title">
          <h2>{sec.heading}</h2>
        </div>

        <div className="cr-carousel-shell">
          <button
            type="button"
            className="cr-carousel-arrow cr-carousel-arrow--prev"
            aria-label="Scroll pants left"
            onClick={() => scrollByDir(-1)}
          >
            <ChevronLeft size={18} strokeWidth={1.6} />
          </button>

          <div
            ref={trackRef}
            className="cr-carousel-track cr-carousel-track--3"
          >
            {sec.products.map((product) => (
              <CreativeProductCard
                key={product.handle}
                slug={slug}
                product={product}
                previewMode={previewMode}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>

          <button
            type="button"
            className="cr-carousel-arrow cr-carousel-arrow--next"
            aria-label="Scroll pants right"
            onClick={() => scrollByDir(1)}
          >
            <ChevronRight size={18} strokeWidth={1.6} />
          </button>
        </div>

        <div className="cr-carousel-progress" aria-hidden="true">
          <span className="cr-carousel-progress__bar" />
        </div>
      </div>
    </section>
  );
}
