"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BASS_STAGE1_DATA } from "./bassData";
import { BassProductCard } from "./BassHeroAndCatalog";

/* ==========================================================================
   8. PRODUCT SLIDES MEDIA (50/50 SPLIT + CENTER SEAM 01–04)
   ========================================================================== */
export function BassProductSlides({
  slug,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  previewMode?: boolean;
  onQuickAdd: (handle: string) => void;
}) {
  const slides = BASS_STAGE1_DATA.productSlides;
  const [slideIdx, setSlideIdx] = useState(0);
  const [swatchMap, setSwatchMap] = useState<Record<number, number>>({});
  const [addedPulse, setAddedPulse] = useState(false);

  const current = slides[slideIdx] ?? slides[0]!;
  const currentSwatchIdx = swatchMap[slideIdx] ?? 0;
  const activeSwatch = current.swatches[currentSwatchIdx] ?? current.swatches[0]!;
  const productHref = `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(current.handle)}`;

  function handleAdd() {
    if (previewMode) return;
    onQuickAdd(current.handle);
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1200);
  }

  return (
    <section className="bs-pslides" aria-label="Product engineering details">
      {/* Left: Dark Macro Detail Photography */}
      <div className="bs-pslides__left">
        <img
          src={current.detailImage}
          alt={current.headingLines.join(" ")}
          className="bs-pslides__left-img"
          loading="lazy"
        />
        <div className="bs-pslides__left-shade" aria-hidden="true" />
        <div className="bs-pslides__claim">
          <h2 className="bs-type-display">
            {current.headingLines.map((line) => (
              <span key={line} style={{ display: "block" }}>
                {line}
              </span>
            ))}
          </h2>
          <p className="bs-pslides__caption bs-type-caption">
            {current.captionTop}
            <br />
            {current.captionBottom}
          </p>
        </div>
      </div>

      {/* Center Seam: 01 / 02 / 03 / 04 Switcher */}
      <div className="bs-pslides__seam" role="tablist" aria-label="Detail slide selector">
        {slides.map((s, idx) => (
          <button
            key={s.index}
            type="button"
            className="bs-pslides__seam-btn"
            aria-label={`Detail ${s.index}: ${s.title}`}
            aria-current={idx === slideIdx ? "true" : undefined}
            onClick={() => setSlideIdx(idx)}
          >
            {s.index}
          </button>
        ))}
      </div>

      {/* Right: Warm Stone Product Showcase + Swatches + Add to Cart */}
      <div className="bs-pslides__right">
        <div className="bs-pslides__shot">
          <img
            src={activeSwatch.image}
            alt={`${current.title} in ${activeSwatch.label}`}
            loading="lazy"
          />
        </div>

        <div className="bs-pslides__info">
          <div className="bs-pslides__top">
            <p className="bs-type-caption" style={{ color: "#636363" }}>
              {current.eyebrow}
            </p>
            <h3 className="bs-type-display" style={{ fontSize: "clamp(28px, 3.2vw, 46px)" }}>
              {previewMode ? (
                <span>{current.title}</span>
              ) : (
                <Link href={productHref} style={{ textDecoration: "none" }}>
                  {current.title}
                </Link>
              )}
            </h3>
            <p className="bs-type-body" style={{ color: "#3d3d42" }}>
              {current.description}
            </p>
          </div>

          <div className="bs-pslides__buy">
            <span className="bs-type-section-heading" style={{ fontSize: "24px" }}>
              {current.price}
            </span>

            <div style={{ display: "grid", gap: "8px" }}>
              <span className="bs-type-caption" style={{ color: "#636363" }}>
                Color <strong style={{ color: "#0b0b0c", fontWeight: 700 }}>{activeSwatch.label}</strong>
              </span>
              <div className="bs-swatches" role="group" aria-label="Select finish">
                {current.swatches.map((sw, idx) => (
                  <button
                    key={`${current.handle}-${sw.label}`}
                    type="button"
                    className={`bs-swatch bs-swatch--lg${idx === currentSwatchIdx ? " is-active" : ""}`}
                    style={{
                      backgroundColor: sw.hex,
                      borderColor: "rgba(11, 11, 12, 0.25)",
                    }}
                    title={sw.label}
                    aria-label={sw.label}
                    aria-pressed={idx === currentSwatchIdx}
                    onClick={() =>
                      setSwatchMap((prev) => ({
                        ...prev,
                        [slideIdx]: idx,
                      }))
                    }
                  />
                ))}
              </div>
            </div>

            <button type="button" className="bs-btn-dark" onClick={handleAdd}>
              {addedPulse ? "Added to cart" : "Add to cart"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   9. BENTO GRID ("WHY BASS — ENGINEERED, NOT DECORATED.")
   ========================================================================== */
export function BassBentoGrid({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = BASS_STAGE1_DATA.bentoGrid;
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  return (
    <section className="bs-bento bs-scheme-1">
      <div className="bs-container">
        <div className="bs-bento__head">
          <p className="bs-type-subheading" style={{ color: "#ff5a1f" }}>
            {data.eyebrow}
          </p>
          <h2 className="bs-type-section-heading">
            {data.headingLines.map((line) => (
              <span key={line} style={{ display: "block" }}>
                {line}
              </span>
            ))}
          </h2>
          <p className="bs-type-body bs-muted">{data.body}</p>
        </div>

        <ul className="bs-bento__grid" role="list">
          {data.tiles.map((tile) => {
            const sizeCls =
              tile.size === "large"
                ? " bs-bento__tile--large"
                : tile.size === "wide"
                  ? " bs-bento__tile--wide"
                  : "";
            const variantCls =
              tile.variant === "accent"
                ? " bs-bento__tile--accent"
                : tile.variant === "outline"
                  ? " bs-bento__tile--outline"
                  : "";

            return (
              <li key={tile.index} className={`bs-bento__tile${sizeCls}${variantCls}`}>
                {tile.image ? (
                  <span className="bs-bento__bg" aria-hidden="true">
                    <img src={tile.image} alt="" loading="lazy" />
                    <span
                      className="bs-bento__bg-shade"
                      style={
                        tile.overlayOpacity
                          ? { opacity: Math.min(1, tile.overlayOpacity + 0.35) }
                          : undefined
                      }
                    />
                  </span>
                ) : null}

                <div className="bs-bento__top">
                  <span className="bs-type-subheading bs-bento__index" aria-hidden="true">
                    {tile.index}
                  </span>
                  <span className="bs-type-subheading bs-bento__label">{tile.label}</span>
                </div>

                <div className="bs-bento__body">
                  {tile.value ? (
                    <p className="bs-type-display bs-bento__value">{tile.value}</p>
                  ) : null}
                  <h3 className="bs-type-secondary-heading">
                    {tile.hrefPage && !previewMode ? (
                      <Link
                        href={`${baseHref}/pages/${encodeURIComponent(tile.hrefPage)}`}
                        style={{ textDecoration: "underline", textUnderlineOffset: "4px" }}
                      >
                        {tile.title}
                      </Link>
                    ) : (
                      tile.title
                    )}
                  </h3>
                  <p className="bs-type-body bs-bento__desc">{tile.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ==========================================================================
   10. FULLSCREEN MEDIA VIDEO + FLOATING BASS ONE PRODUCT CARD
   ========================================================================== */
export function BassFullscreenVideoProduct({
  slug,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  previewMode?: boolean;
  onQuickAdd: (handle: string) => void;
}) {
  const data = BASS_STAGE1_DATA.fullscreenVideoProduct;

  return (
    <section className="bs-fsvid" aria-label={data.heading}>
      <div className="bs-fsvid__bg" aria-hidden="true">
        <video
          className="bs-fsvid__video bs-fsvid__video--desktop"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={data.desktopPoster}
        >
          <source src={data.desktopVideo} type="video/mp4" />
        </video>
        <video
          className="bs-fsvid__video bs-fsvid__video--mobile"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={data.mobilePoster}
        >
          <source src={data.mobileVideo} type="video/mp4" />
        </video>
        <div className="bs-fsvid__scrim" />
      </div>

      <div className="bs-fsvid__fg">
        <div className="bs-fsvid__card-panel">
          <BassProductCard
            slug={slug}
            product={data.product}
            previewMode={previewMode}
            onQuickAdd={onQuickAdd}
          />
        </div>

        <div className="bs-fsvid__copy">
          <p className="bs-type-subheading" style={{ color: "#ff5a1f" }}>
            {data.eyebrow}
          </p>
          <h2 className="bs-type-display bs-type-display--bold">{data.heading}</h2>
          <p className="bs-type-body" style={{ color: "rgba(250, 250, 250, 0.84)", maxWidth: "460px" }}>
            {data.body}
          </p>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   11. LINE-UP HORIZONTAL SCROLL ("EVERY ROOM, COVERED.")
   ========================================================================== */
export function BassLineUpScroll({
  slug,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  previewMode?: boolean;
  onQuickAdd: (handle: string) => void;
}) {
  const data = BASS_STAGE1_DATA.lineUp;
  const trackRef = useRef<HTMLUListElement | null>(null);
  const [progress, setProgress] = useState(14);
  const catalogHref = `/s/${encodeURIComponent(slug)}/catalog`;

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const onScroll = () => {
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) {
        setProgress(100);
        return;
      }
      setProgress(Math.max(12, Math.min(100, (el.scrollLeft / max) * 100)));
    };
    onScroll();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  function scrollByDir(dir: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(300, el.clientWidth * 0.65), behavior: "smooth" });
  }

  return (
    <section className="bs-hscroll bs-scheme-2">
      <div className="bs-container">
        <div className="bs-hscroll__head">
          <div className="bs-hscroll__copy">
            <p className="bs-type-subheading" style={{ color: "#ff5a1f" }}>
              {data.eyebrow}
            </p>
            <h2 className="bs-type-section-heading">{data.heading}</h2>
            <p className="bs-type-body bs-muted">{data.body}</p>
          </div>

          <div className="bs-hero__arrows">
            <button
              type="button"
              className="bs-arrow-btn"
              aria-label="Scroll left"
              onClick={() => scrollByDir(-1)}
            >
              <ArrowLeft size={15} strokeWidth={1.6} />
            </button>
            <button
              type="button"
              className="bs-arrow-btn"
              aria-label="Scroll right"
              onClick={() => scrollByDir(1)}
            >
              <ArrowRight size={15} strokeWidth={1.6} />
            </button>
          </div>
        </div>
      </div>

      <ul ref={trackRef} className="bs-hscroll__track" role="list">
        {data.panels.map((panel, idx) => {
          if (panel.type === "product") {
            return (
              <li key={`prod-${panel.product.handle}-${idx}`} className="bs-hscroll__panel">
                <BassProductCard
                  slug={slug}
                  product={panel.product}
                  previewMode={previewMode}
                  onQuickAdd={onQuickAdd}
                />
              </li>
            );
          }
          if (panel.type === "image") {
            return (
              <li
                key={`img-${panel.caption}-${idx}`}
                className="bs-hscroll__panel bs-hscroll__panel--image"
              >
                <figure className="bs-hscroll__editorial" style={{ margin: 0 }}>
                  <img src={panel.image} alt={panel.caption} loading="lazy" />
                  <figcaption className="bs-hscroll__editorial-cap bs-type-subheading">
                    {panel.caption}
                  </figcaption>
                </figure>
              </li>
            );
          }
          return (
            <li key={`end-${idx}`} className="bs-hscroll__panel bs-hscroll__panel--end">
              <p className="bs-type-display" style={{ fontSize: "clamp(28px, 3vw, 44px)" }}>
                {panel.label}
              </p>
              {previewMode ? (
                <span className="bs-btn-outline">{panel.buttonLabel}</span>
              ) : (
                <Link href={catalogHref} className="bs-btn-outline">
                  {panel.buttonLabel}
                </Link>
              )}
            </li>
          );
        })}
      </ul>

      <div className="bs-container">
        <div className="bs-hscroll__meter" aria-hidden="true">
          <span className="bs-hscroll__meter-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   12. SHOP THE LINE-UP INTERACTIVE HOTSPOTS
   ========================================================================== */
export function BassShopTheLineup({
  slug,
  previewMode = false,
  onQuickAdd,
  onAddMultiple,
}: {
  slug: string;
  previewMode?: boolean;
  onQuickAdd: (handle: string) => void;
  onAddMultiple: (handles: string[]) => void;
}) {
  const data = BASS_STAGE1_DATA.shopTheLineup;
  const [activeId, setActiveId] = useState<string>(data.hotspots[2]?.id ?? data.hotspots[0]!.id);
  const [setAdded, setSetAdded] = useState(false);

  const activeSpot = data.hotspots.find((h) => h.id === activeId) ?? data.hotspots[0]!;
  const productHref = `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(activeSpot.handle)}`;

  return (
    <section className="bs-hotspots" aria-label={data.heading}>
      <img src={data.bgImage} alt={data.heading} className="bs-hotspots__bg" loading="lazy" />
      <div className="bs-hotspots__shade" aria-hidden="true" />

      <div className="bs-hotspots__header">
        <p className="bs-type-subheading" style={{ color: "#ff5a1f" }}>
          {data.eyebrow}
        </p>
        <h2 className="bs-type-section-heading">{data.heading}</h2>
        <p className="bs-type-body" style={{ color: "rgba(250, 250, 250, 0.8)" }}>
          {data.body}
        </p>
      </div>

      {/* Interactive Positioned Hotspot Pins */}
      <div className="bs-hotspots__stage">
        {data.hotspots.map((spot) => {
          const isActive = spot.id === activeSpot.id;
          return (
            <div
              key={spot.id}
              className="bs-hotspot"
              style={{ left: `${spot.xPercent}%`, top: `${spot.yPercent}%` }}
            >
              <button
                type="button"
                className={`bs-hotspot__dot${isActive ? " is-active" : ""}`}
                aria-label={`${spot.title} — ${spot.price}`}
                aria-pressed={isActive}
                onClick={() => setActiveId(spot.id)}
              />
              <span
                className={`bs-hotspot__tag ${
                  spot.labelPlacement === "top" ? "bs-hotspot__tag--top" : "bs-hotspot__tag--bottom"
                }`}
              >
                {spot.title}
              </span>
            </div>
          );
        })}
      </div>

      {/* Active Hotspot Product Card + Add Whole Set */}
      <div className="bs-hotspots__bar">
        <div className="bs-hotspots__active-card">
          <img
            src={activeSpot.image}
            alt={activeSpot.title}
            className="bs-hotspots__active-img"
          />
          <div className="bs-hotspots__active-info">
            <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "baseline" }}>
              <span className="bs-type-secondary-heading" style={{ fontSize: "16px" }}>
                {activeSpot.title}
              </span>
              <span className="bs-type-caption" style={{ color: "#ff5a1f" }}>
                {activeSpot.price}
              </span>
            </div>
            <span className="bs-type-caption bs-muted" style={{ fontSize: "10.5px" }}>
              {activeSpot.shortSpec}
            </span>
            <div className="bs-hotspots__active-actions">
              <button
                type="button"
                className="bs-btn-primary bs-hotspots__mini-btn"
                onClick={() => !previewMode && onQuickAdd(activeSpot.handle)}
              >
                Quick buy
              </button>
              {previewMode ? (
                <span className="bs-btn-outline bs-hotspots__mini-btn">View details</span>
              ) : (
                <Link href={productHref} className="bs-btn-outline bs-hotspots__mini-btn">
                  View details
                </Link>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          className="bs-btn-outline"
          style={{ background: "rgba(11, 11, 12, 0.78)" }}
          onClick={() => {
            if (previewMode) return;
            onAddMultiple(data.hotspots.map((h) => h.handle));
            setSetAdded(true);
            window.setTimeout(() => setSetAdded(false), 1400);
          }}
        >
          {setAdded ? "Line-up added" : "Add the whole set (4)"}
        </button>
      </div>
    </section>
  );
}
