"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CAMELLIA_DATA,
  type CamelliaProductCardItem,
} from "./camelliaData";
import {
  CamelliaArrowLeft,
  CamelliaArrowRight,
  CamelliaCartIcon,
  CamelliaSparkleIcon,
} from "./CamelliaIcons";

/* ==========================================================================
   HERO BANNER (Section 2)
   ========================================================================== */
export function CamelliaHero({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const hero = CAMELLIA_DATA.hero;
  const items = hero.featuredSlider;
  const [activeIdx, setActiveIdx] = useState(0);
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % items.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [items.length]);

  const current = items[activeIdx] ?? items[0];
  const progressPct = ((activeIdx + 1) / items.length) * 100;

  return (
    <section className="cm-hero cm-scheme-1">
      <div
        className="cm-topo"
        style={
          {
            "--cm-topo-color": "#ffedf9",
            "--cm-topo-url": `url(${hero.topoSvg})`,
          } as React.CSSProperties
        }
        aria-hidden="true"
      />

      <div className="cm-hero__inner">
        {/* Giant Backdrop Display Serif */}
        <div className="cm-hero__backdrop" aria-hidden="true">
          <span className="cm-hero__backdrop-line">{hero.backdropLineA}</span>
          <span className="cm-hero__backdrop-line">{hero.backdropLineB}</span>
        </div>

        {/* Centered Model Cutout with Hover Swap */}
        <div className="cm-hero__stage">
          <div className="cm-hero__portrait">
            <img
              src={hero.portraitDefault}
              alt="Camellia skincare model"
              className="cm-hero__img"
            />
            <img
              src={hero.portraitHover}
              alt=""
              aria-hidden="true"
              className="cm-hero__img cm-hero__img--hover"
            />
          </div>
        </div>

        {/* Bottom-Left Editorial CTA */}
        <div className="cm-hero__cta">
          <strong className="cm-hero__tagline">{hero.tagline}</strong>
          <h1 className="cm-h1">{hero.heading}</h1>
          <div className="cm-hero__btns">
            {previewMode ? (
              <>
                <span className="cm-btn">
                  <span>{hero.primaryCta}</span>
                  <CamelliaSparkleIcon size={13} />
                </span>
                <span className="cm-btn cm-btn--secondary">
                  <span>{hero.secondaryCta}</span>
                </span>
              </>
            ) : (
              <>
                <Link href={`${baseHref}/collections/serums`} className="cm-btn">
                  <span>{hero.primaryCta}</span>
                  <CamelliaSparkleIcon size={13} />
                </Link>
                <Link
                  href={`${baseHref}/catalog`}
                  className="cm-btn cm-btn--secondary"
                >
                  <span>{hero.secondaryCta}</span>
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Bottom-Right Floating Product Mini-Slider */}
        {current ? (
          <div className="cm-hero__slider">
            <div className="cm-hps-card">
              <div className="cm-hps-item">
                {previewMode ? (
                  <span className="cm-hps-img">
                    <img src={current.image} alt={current.title} />
                  </span>
                ) : (
                  <Link
                    href={`${baseHref}/products/${encodeURIComponent(current.handle)}`}
                    className="cm-hps-img"
                  >
                    <img src={current.image} alt={current.title} />
                  </Link>
                )}

                <div className="cm-hps-info">
                  <span className="cm-hps-vendor">{current.vendor}</span>
                  {previewMode ? (
                    <span className="cm-hps-name">{current.title}</span>
                  ) : (
                    <Link
                      href={`${baseHref}/products/${encodeURIComponent(current.handle)}`}
                      className="cm-hps-name"
                    >
                      {current.title}
                    </Link>
                  )}
                  <span className="cm-hps-tags">{current.tags}</span>
                </div>
              </div>
              <div
                className="cm-hps-progress"
                style={{ width: `${progressPct}%` }}
                aria-hidden="true"
              />
            </div>

            <div className="cm-hps-nav">
              <button
                type="button"
                className="cm-hps-arrow"
                aria-label="Previous featured product"
                onClick={() =>
                  setActiveIdx((prev) => (prev - 1 + items.length) % items.length)
                }
              >
                <CamelliaArrowLeft size={14} />
              </button>
              <span className="cm-hps-counter">
                {String(activeIdx + 1).padStart(2, "0")} /{" "}
                {String(items.length).padStart(2, "0")}
              </span>
              <button
                type="button"
                className="cm-hps-arrow"
                aria-label="Next featured product"
                onClick={() => setActiveIdx((prev) => (prev + 1) % items.length)}
              >
                <CamelliaArrowRight size={14} />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/* ==========================================================================
   REUSABLE CAMELLIA PRODUCT CARD
   ========================================================================== */
export function CamelliaProductCard({
  slug,
  product,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  product: CamelliaProductCardItem;
  previewMode?: boolean;
  onQuickAdd: (handle: string) => void;
}) {
  const images =
    product.gallery.length > 0 ? product.gallery : [product.primaryImage];
  const [slideIdx, setSlideIdx] = useState(0);
  const [added, setAdded] = useState(false);

  const activeImg = images[slideIdx] ?? product.primaryImage;
  const hoverImg =
    slideIdx === 0 && product.secondaryImage !== product.primaryImage
      ? product.secondaryImage
      : null;
  const href = `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(product.handle)}`;

  function handleAdd() {
    if (previewMode) return;
    onQuickAdd(product.handle);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1000);
  }

  return (
    <article className="cm-pcard">
      <div className="cm-pcard__media">
        {previewMode ? (
          <div style={{ position: "absolute", inset: 0 }}>
            <img src={activeImg} alt={product.title} className="cm-pcard__img" loading="lazy" />
            {hoverImg ? (
              <img
                src={hoverImg}
                alt=""
                aria-hidden="true"
                className="cm-pcard__img cm-pcard__img--secondary"
                loading="lazy"
              />
            ) : null}
          </div>
        ) : (
          <Link href={href} style={{ position: "absolute", inset: 0, display: "block" }}>
            <img src={activeImg} alt={product.title} className="cm-pcard__img" loading="lazy" />
            {hoverImg ? (
              <img
                src={hoverImg}
                alt=""
                aria-hidden="true"
                className="cm-pcard__img cm-pcard__img--secondary"
                loading="lazy"
              />
            ) : null}
          </Link>
        )}

        {product.badge ? (
          <span className="cm-pcard__badge">{product.badge}</span>
        ) : null}

        {images.length > 1 ? (
          <div className="cm-pcard__dots" role="group" aria-label={`${product.title} photos`}>
            {images.slice(0, 5).map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                aria-label={`Show image ${idx + 1}`}
                aria-pressed={idx === slideIdx}
                className={`cm-pcard__dot${idx === slideIdx ? " cm-pcard__dot--active" : ""}`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setSlideIdx(idx);
                }}
              />
            ))}
          </div>
        ) : null}
      </div>

      <div className="cm-pcard__body">
        <span className="cm-pcard__vendor">{product.vendor}</span>
        {previewMode ? (
          <span className="cm-pcard__title">{product.title}</span>
        ) : (
          <Link href={href} className="cm-pcard__title">
            {product.title}
          </Link>
        )}

        <div className="cm-pcard__bottom">
          <div>
            <div className="cm-pcard__price-row">
              <strong className="cm-pcard__price">{product.price}</strong>
              {product.compareAtPrice ? (
                <s className="cm-pcard__compare">{product.compareAtPrice}</s>
              ) : null}
            </div>
            <span className="cm-pcard__unit">{product.unitPrice}</span>
          </div>

          <button
            type="button"
            className="cm-btn cm-btn--secondary cm-btn--circle"
            aria-label={`Add ${product.title} to cart`}
            title={added ? "Added!" : "Add to cart"}
            onClick={handleAdd}
          >
            <CamelliaCartIcon size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}

/* ==========================================================================
   FEATURED COLLECTION CAROUSEL (Sections 3 & 12)
   ========================================================================== */
export function CamelliaFeaturedCollection({
  slug,
  variant,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  variant: "premium" | "hot";
  previewMode?: boolean;
  onQuickAdd: (handle: string) => void;
}) {
  const data =
    variant === "premium"
      ? CAMELLIA_DATA.featuredCollection1
      : CAMELLIA_DATA.featuredCollection2;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [pageIdx, setPageIdx] = useState(0);
  const totalPages = Math.max(1, Math.ceil(data.products.length / 2));

  function scrollByDir(dir: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(280, el.clientWidth * 0.72);
    el.scrollBy({ left: dir * step, behavior: "smooth" });
    setPageIdx((prev) => (prev + dir + totalPages) % totalPages);
  }

  return (
    <section className="cm-sec cm-scheme-2">
      <div className="cm-container">
        <header className="cm-sec-head">
          <span className="cm-tagline-pill">{data.tagline}</span>
          <h2 className="cm-h4">{data.heading}</h2>
          <p className="cm-sec-head__desc">{data.description}</p>
        </header>

        <div className="cm-slider-controls">
          <button
            type="button"
            className="cm-slider-arrow"
            aria-label="Previous products"
            onClick={() => scrollByDir(-1)}
          >
            <CamelliaArrowLeft size={15} />
          </button>

          <div className="cm-slider-dots" aria-hidden="true">
            {Array.from({ length: totalPages }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                className={`cm-slider-dot${idx === pageIdx ? " cm-slider-dot--active" : ""}`}
                onClick={() => {
                  setPageIdx(idx);
                  const el = trackRef.current;
                  if (el) {
                    el.scrollTo({
                      left: (el.scrollWidth / totalPages) * idx,
                      behavior: "smooth",
                    });
                  }
                }}
              />
            ))}
          </div>

          <button
            type="button"
            className="cm-slider-arrow"
            aria-label="Next products"
            onClick={() => scrollByDir(1)}
          >
            <CamelliaArrowRight size={15} />
          </button>
        </div>

        <div ref={trackRef} className="cm-carousel-track">
          {data.products.map((product) => (
            <CamelliaProductCard
              key={`${variant}-${product.handle}`}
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

/* ==========================================================================
   PRODUCT SEQUENCE — 4-Step Pastel Routine Cards (Section 5)
   ========================================================================== */
export function CamelliaProductSequence({
  slug,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  previewMode?: boolean;
  onQuickAdd: (handle: string) => void;
}) {
  const data = CAMELLIA_DATA.productSequence;
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  return (
    <section className="cm-sec cm-scheme-2">
      <div className="cm-container">
        <header className="cm-sec-head">
          <h2 className="cm-h4">{data.heading}</h2>
          <p className="cm-sec-head__desc">{data.description}</p>
        </header>

        <div className="cm-seq-grid">
          {data.steps.map((step) => {
            const href = `${baseHref}/products/${encodeURIComponent(step.handle)}`;
            return (
              <article
                key={step.step}
                className="cm-seq-card"
                style={{ backgroundColor: step.cardBg }}
              >
                <span className="cm-seq-card__step">{step.step}</span>

                {previewMode ? (
                  <div className="cm-seq-card__media">
                    <img src={step.image} alt={step.title} loading="lazy" />
                  </div>
                ) : (
                  <Link href={href} className="cm-seq-card__media">
                    <img src={step.image} alt={step.title} loading="lazy" />
                  </Link>
                )}

                {previewMode ? (
                  <span className="cm-seq-card__title">{step.title}</span>
                ) : (
                  <Link href={href} className="cm-seq-card__title">
                    {step.title}
                  </Link>
                )}

                <p className="cm-seq-card__desc">{step.description}</p>

                <button
                  type="button"
                  className="cm-btn cm-btn--secondary cm-btn--split"
                  onClick={() => !previewMode && onQuickAdd(step.handle)}
                >
                  <span>{step.btnText}</span>
                  <CamelliaSparkleIcon size={13} />
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
