"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BASS_STAGE1_DATA, type BassProductCardItem } from "./bassData";

/* ==========================================================================
   SHARED BASS PRODUCT CARD (HOVER SWAP + SWATCHES + QUICK ADD)
   ========================================================================== */
export function BassProductCard({
  slug,
  product,
  previewMode = false,
  onQuickAdd,
  showQuickAdd = true,
}: {
  slug: string;
  product: BassProductCardItem;
  previewMode?: boolean;
  onQuickAdd?: (handle: string) => void;
  showQuickAdd?: boolean;
}) {
  const [swatchIdx, setSwatchIdx] = useState(0);
  const [addedPulse, setAddedPulse] = useState(false);

  const activeSwatch = product.swatches[swatchIdx] ?? product.swatches[0];
  const displayPrimary = activeSwatch?.image ?? product.primaryImage;
  const displayHover =
    swatchIdx === 0 && product.hoverImage && product.hoverImage !== displayPrimary
      ? product.hoverImage
      : "";
  const productHref = `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(product.handle)}`;

  function handleAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (previewMode || !onQuickAdd) return;
    onQuickAdd(product.handle);
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1200);
  }

  return (
    <article className="bs-pcard">
      <div className="bs-pcard__media">
        {product.badge ? <span className="bs-pcard__badge">{product.badge}</span> : null}

        {previewMode ? (
          <div className="bs-pcard__link">
            <img
              src={displayPrimary}
              alt={product.title}
              className="bs-pcard__img bs-pcard__img--primary"
              loading="lazy"
            />
            {displayHover ? (
              <img
                src={displayHover}
                alt=""
                aria-hidden="true"
                className="bs-pcard__img bs-pcard__img--hover"
                loading="lazy"
              />
            ) : null}
          </div>
        ) : (
          <Link href={productHref} className="bs-pcard__link" aria-label={product.title}>
            <img
              src={displayPrimary}
              alt={product.title}
              className="bs-pcard__img bs-pcard__img--primary"
              loading="lazy"
            />
            {displayHover ? (
              <img
                src={displayHover}
                alt=""
                aria-hidden="true"
                className="bs-pcard__img bs-pcard__img--hover"
                loading="lazy"
              />
            ) : null}
          </Link>
        )}

        {showQuickAdd && onQuickAdd ? (
          <button
            type="button"
            className="bs-pcard__quick-bar"
            onClick={handleAdd}
            aria-label={`Add to cart: ${product.title}`}
          >
            {addedPulse ? "Added" : product.badge === "Pre-order" ? "Pre-order" : "Add to cart"}
          </button>
        ) : null}
      </div>

      <div className="bs-pcard__meta">
        <div className="bs-pcard__row">
          {previewMode ? (
            <span className="bs-pcard__title bs-type-caption">{product.title}</span>
          ) : (
            <Link href={productHref} className="bs-pcard__title bs-type-caption">
              {product.title}
            </Link>
          )}
          <span className="bs-pcard__price">{product.price}</span>
        </div>

        {product.swatches.length > 1 ? (
          <div className="bs-swatches" role="group" aria-label={`${product.title} finishes`}>
            {product.swatches.map((sw, idx) => (
              <button
                key={`${product.handle}-${sw.label}`}
                type="button"
                className={`bs-swatch${idx === swatchIdx ? " is-active" : ""}`}
                style={{ backgroundColor: sw.hex }}
                title={sw.label}
                aria-label={`${product.title} in ${sw.label}`}
                aria-pressed={idx === swatchIdx}
                onClick={() => setSwatchIdx(idx)}
              />
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}

/* ==========================================================================
   3. ADVANCED HERO SLIDESHOW
   ========================================================================== */
export function BassHero({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const slides = BASS_STAGE1_DATA.heroSlides;
  const [activeIdx, setActiveIdx] = useState(0);
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  useEffect(() => {
    if (previewMode) return;
    const timer = window.setInterval(() => {
      setActiveIdx((i) => (i + 1) % slides.length);
    }, 6200);
    return () => window.clearInterval(timer);
  }, [previewMode, slides.length]);

  const go = (next: number) => {
    setActiveIdx((next + slides.length) % slides.length);
  };

  return (
    <section
      className="bs-hero"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured audio launches"
    >
      {slides.map((slide, idx) => {
        const isActive = idx === activeIdx;
        const primaryHref = `${baseHref}/products/${encodeURIComponent(slide.primaryCta.handle)}`;
        const secondaryHref = slide.secondaryCta
          ? `${baseHref}/products/${encodeURIComponent(slide.secondaryCta.handle)}`
          : "";

        return (
          <div
            key={slide.id}
            className={`bs-hero__slide${isActive ? " is-active" : ""}`}
            aria-hidden={!isActive}
          >
            <div className="bs-hero__media">
              <picture>
                <source media="(max-width: 767px)" srcSet={slide.mobileImage} />
                <img
                  src={slide.desktopImage}
                  alt={slide.alt}
                  loading={idx === 0 ? "eager" : "lazy"}
                />
              </picture>
              <div
                className={`bs-hero__shade${slide.layout === "top" ? " bs-hero__shade--top" : ""}`}
              />
            </div>

            {slide.layout === "split" ? (
              <div className="bs-hero__copy bs-hero__copy--split">
                <h1 className="bs-type-display">
                  {(slide.headingLines ?? []).map((line) => (
                    <span key={line} style={{ display: "block" }}>
                      {line}
                    </span>
                  ))}
                </h1>

                <div className="bs-hero__side">
                  {slide.body ? <p className="bs-hero__body">{slide.body}</p> : null}
                  <div className="bs-hero__actions">
                    {previewMode ? (
                      <span className="bs-btn-primary">
                        <span>{slide.primaryCta.label}</span>
                        {slide.primaryCta.price ? (
                          <span className="bs-btn-price-sep">{slide.primaryCta.price}</span>
                        ) : null}
                      </span>
                    ) : (
                      <Link href={primaryHref} className="bs-btn-primary">
                        <span>{slide.primaryCta.label}</span>
                        {slide.primaryCta.price ? (
                          <span className="bs-btn-price-sep">{slide.primaryCta.price}</span>
                        ) : null}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ) : null}

            {slide.layout === "statement" ? (
              <div className="bs-hero__copy bs-hero__copy--statement">
                <p className="bs-hero__statement">
                  {slide.statementParts?.plain}
                  <em>{slide.statementParts?.em}</em>
                </p>

                <div className="bs-hero__actions">
                  {previewMode ? (
                    <>
                      <span className="bs-btn-primary">{slide.primaryCta.label}</span>
                      {slide.secondaryCta ? (
                        <span className="bs-btn-outline">{slide.secondaryCta.label}</span>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <Link href={primaryHref} className="bs-btn-primary">
                        {slide.primaryCta.label}
                      </Link>
                      {slide.secondaryCta ? (
                        <Link href={secondaryHref} className="bs-btn-outline">
                          {slide.secondaryCta.label}
                        </Link>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            ) : null}

            {slide.layout === "top" ? (
              <div className="bs-hero__copy bs-hero__copy--top">
                <div className="bs-hero__zone-top">
                  <h2 className="bs-type-display">
                    {(slide.headingLines ?? []).map((line) => (
                      <span key={line} style={{ display: "block" }}>
                        {line}
                      </span>
                    ))}
                  </h2>
                </div>

                {slide.specs ? (
                  <dl className="bs-hero__specs">
                    {slide.specs.map((spec) => (
                      <div key={spec.label} className="bs-hero__spec">
                        <dt>{spec.label}</dt>
                        <dd>{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}

                <div className="bs-hero__actions">
                  {previewMode ? (
                    <span className="bs-btn-primary">
                      <span>{slide.primaryCta.label}</span>
                      {slide.primaryCta.price ? (
                        <span className="bs-btn-price-sep">{slide.primaryCta.price}</span>
                      ) : null}
                    </span>
                  ) : (
                    <Link href={primaryHref} className="bs-btn-primary">
                      <span>{slide.primaryCta.label}</span>
                      {slide.primaryCta.price ? (
                        <span className="bs-btn-price-sep">{slide.primaryCta.price}</span>
                      ) : null}
                    </Link>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        );
      })}

      {/* Bottom Slide Counter + Progress Bar + Thumbnails + Prev/Next */}
      <div className="bs-hero__nav">
        <span className="bs-hero__count" aria-live="polite">
          <span className="bs-type-secondary-heading">
            {String(activeIdx + 1).padStart(2, "0")}
          </span>
          <span className="bs-type-caption bs-muted">
            / {String(slides.length).padStart(2, "0")}
          </span>
        </span>

        <span className="bs-hero__line" aria-hidden="true">
          <span
            className="bs-hero__line-fill"
            style={{ width: `${((activeIdx + 1) / slides.length) * 100}%` }}
          />
        </span>

        <div className="bs-hero__thumbs" role="group" aria-label="Slide selector">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              className="bs-hero__thumb"
              aria-label={`Go to slide ${idx + 1}`}
              aria-current={idx === activeIdx ? "true" : undefined}
              onClick={() => go(idx)}
            >
              <img src={s.thumbImage} alt="" />
            </button>
          ))}
        </div>

        <div className="bs-hero__arrows">
          <button
            type="button"
            className="bs-arrow-btn"
            aria-label="Previous slide"
            onClick={() => go(activeIdx - 1)}
          >
            <ArrowLeft size={15} strokeWidth={1.6} />
          </button>
          <button
            type="button"
            className="bs-arrow-btn"
            aria-label="Next slide"
            onClick={() => go(activeIdx + 1)}
          >
            <ArrowRight size={15} strokeWidth={1.6} />
          </button>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   4. TECHNICAL SPEC MARQUEE
   ========================================================================== */
export function BassMarquee({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  return (
    <section className="bs-marquee" aria-label="Key acoustic specifications">
      <div className="bs-marquee__track">
        {[0, 1].map((rep) => (
          <div className="bs-marquee__group" key={rep} aria-hidden={rep > 0}>
            {BASS_STAGE1_DATA.marqueeItems.map((item) => {
              const href =
                item.hrefType === "product"
                  ? `${baseHref}/products/${encodeURIComponent(item.target)}`
                  : `${baseHref}/collections/${encodeURIComponent(item.target)}`;

              return previewMode ? (
                <span key={`${rep}-${item.label}`} className="bs-marquee__item">
                  {item.label}
                </span>
              ) : (
                <Link key={`${rep}-${item.label}`} href={href} className="bs-marquee__item">
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ==========================================================================
   5. WAVE BAND (INTERACTIVE AUDIO SPECTRUM CANVAS)
   ========================================================================== */
export function BassWaveBand({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = BASS_STAGE1_DATA.waveBand;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerXRef = useRef<number | null>(null);
  const ctaHref = `/s/${encodeURIComponent(slug)}/collections/${encodeURIComponent(data.ctaCollection)}`;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const barW = 3;
      const barGap = 5;
      const step = barW + barGap;
      const count = Math.floor(w / step);
      const midY = h / 2;
      const px = pointerXRef.current;

      for (let i = 0; i < count; i++) {
        const x = i * step + 2;
        const norm = i / Math.max(1, count - 1);
        const envelope = Math.sin(norm * Math.PI);
        const lowWave = Math.sin(norm * 10 + phase) * 0.45;
        const midWave = Math.sin(norm * 24 - phase * 1.4) * 0.28;
        const hiWave = Math.cos(norm * 46 + phase * 2.1) * 0.14;

        let boost = 0;
        if (px !== null) {
          const dist = Math.abs(x - px) / 140;
          if (dist < 1) boost = (1 - dist) * 0.48;
        }

        const amp = Math.max(0.08, Math.min(0.95, (0.28 + Math.abs(lowWave + midWave + hiWave)) * (0.35 + 0.65 * envelope) + boost));
        const barH = Math.max(8, amp * (h * 0.82));

        ctx.fillStyle = boost > 0.08 || Math.abs(norm - 0.5) < 0.22 ? "#FF5A1F" : "rgba(255, 90, 31, 0.52)";
        ctx.fillRect(x, midY - barH / 2, barW, barH);
      }

      phase += 0.025;
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <section className="bs-wave bs-scheme-1">
      <div className="bs-container bs-wave__inner">
        <div className="bs-wave__copy">
          <p className="bs-type-subheading bs-wave__eyebrow">{data.eyebrow}</p>
          <h2 className="bs-type-display">
            {data.headingLines.map((line) => (
              <span key={line} style={{ display: "block" }}>
                {line}
              </span>
            ))}
          </h2>
          <p className="bs-type-body bs-muted" style={{ maxWidth: "560px" }}>
            {data.body}
          </p>
        </div>

        <div
          className="bs-wave__stage"
          aria-hidden="true"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            pointerXRef.current = e.clientX - rect.left;
          }}
          onPointerLeave={() => {
            pointerXRef.current = null;
          }}
        >
          <canvas ref={canvasRef} className="bs-wave__canvas" />
        </div>

        <div className="bs-wave__foot">
          <dl className="bs-wave__readouts">
            {data.readouts.map((r) => (
              <div key={r.label} className="bs-wave__readout">
                <dt className="bs-type-subheading">{r.label}</dt>
                <dd className="bs-type-secondary-heading">{r.value}</dd>
              </div>
            ))}
          </dl>

          {previewMode ? (
            <span className="bs-btn-primary">{data.ctaLabel}</span>
          ) : (
            <Link href={ctaHref} className="bs-btn-primary">
              {data.ctaLabel}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   6. 5-COLUMN CATEGORY IMAGE GALLERY
   ========================================================================== */
export function BassCategoryGallery({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  return (
    <section className="bs-cat-gallery bs-scheme-1" aria-label="Shop by category">
      <div className="bs-container">
        <div className="bs-cat-grid">
          {BASS_STAGE1_DATA.categoryGallery.map((cat) => {
            const href = `${baseHref}/collections/${encodeURIComponent(cat.collection)}`;
            const inner = (
              <>
                <div className="bs-cat-card__media">
                  <img src={cat.image} alt={cat.label} loading="lazy" />
                </div>
                <h3 className="bs-cat-card__title bs-type-subheading">{cat.label}</h3>
              </>
            );

            return previewMode ? (
              <div key={cat.collection} className="bs-cat-card">
                {inner}
              </div>
            ) : (
              <Link key={cat.collection} href={href} className="bs-cat-card">
                {inner}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   7. COLLECTION TABS (BEST SELLERS / WIRELESS / HI-FI)
   ========================================================================== */
export function BassCollectionTabs({
  slug,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  previewMode?: boolean;
  onQuickAdd: (handle: string) => void;
}) {
  const tabs = BASS_STAGE1_DATA.collectionTabs;
  const [tabIdx, setTabIdx] = useState(0);
  const railRef = useRef<HTMLDivElement | null>(null);
  const currentTab = tabs[tabIdx] ?? tabs[0]!;

  function scrollRail(dir: -1 | 1) {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(280, el.clientWidth * 0.7), behavior: "smooth" });
  }

  return (
    <section className="bs-col-tabs-sec bs-scheme-1" aria-label="Product collections">
      <div className="bs-container">
        <div className="bs-col-tabs__top">
          <div className="bs-col-tabs__list" role="tablist" aria-label="Featured collections">
            {tabs.map((tab, idx) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={idx === tabIdx}
                className={`bs-col-tabs__btn bs-type-section-heading${idx === tabIdx ? " is-active" : ""}`}
                onClick={() => {
                  setTabIdx(idx);
                  railRef.current?.scrollTo({ left: 0, behavior: "smooth" });
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="bs-hero__arrows">
            <button
              type="button"
              className="bs-arrow-btn"
              aria-label="Previous products"
              onClick={() => scrollRail(-1)}
            >
              <ArrowLeft size={15} strokeWidth={1.6} />
            </button>
            <button
              type="button"
              className="bs-arrow-btn"
              aria-label="Next products"
              onClick={() => scrollRail(1)}
            >
              <ArrowRight size={15} strokeWidth={1.6} />
            </button>
          </div>
        </div>

        <div ref={railRef} className="bs-col-tabs__rail" role="tabpanel">
          {currentTab.products.map((product) => (
            <BassProductCard
              key={`${currentTab.id}-${product.handle}`}
              slug={slug}
              product={product}
              previewMode={previewMode}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
