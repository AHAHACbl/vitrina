"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { PRESTIGE_STAGE1_DATA } from "./prestigeData";
import { PrestigeProductCard } from "./PrestigeHeroAndCollections";

export function PrestigeShopTheLook({
  slug,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  previewMode?: boolean;
  onQuickAdd: (handle: string) => void;
}) {
  const data = PRESTIGE_STAGE1_DATA.shopTheLook;
  const [lookIdx, setLookIdx] = useState(0);
  const [prodIdx, setProdIdx] = useState(0);
  const look = data.looks[lookIdx] ?? data.looks[0];
  const activeProd = look.products[prodIdx] ?? look.products[0];

  function selectLook(nextIdx: number) {
    setLookIdx((nextIdx + data.looks.length) % data.looks.length);
    setProdIdx(0);
  }

  return (
    <section className="pr-section pr-section--bordered pr-scheme-1">
      <div className="pr-container pr-container--xl">
        <div className="pr-stack">
          <div className="pr-sec-header">
            <p className="pr-h6">{data.subheading}</p>
            <h2 className="pr-h2">{data.heading}</h2>
          </div>

          <div style={{ position: "relative" }}>
            <button
              type="button"
              className="pr-carousel-arrow pr-carousel-arrow--prev"
              aria-label="Previous look"
              onClick={() => selectLook(lookIdx - 1)}
            >
              <ChevronLeft size={18} strokeWidth={1.35} />
            </button>

            <div className="pr-look-grid">
              <div className="pr-look-photo">
                <img src={look.image} alt={`Look ${lookIdx + 1}`} loading="lazy" />
                {look.hotspots.map((hs, idx) => (
                  <button
                    key={`${look.id}-hs-${idx}`}
                    type="button"
                    className={`pr-hotspot${idx === prodIdx ? " pr-hotspot--active" : ""}`}
                    style={{ top: hs.top, left: hs.left }}
                    aria-label={`View item ${idx + 1}`}
                    aria-current={idx === prodIdx}
                    onClick={() => setProdIdx(idx)}
                  />
                ))}
              </div>

              <div className="pr-look-side">
                {activeProd ? (
                  <div style={{ width: "100%" }}>
                    <PrestigeProductCard
                      slug={slug}
                      product={activeProd}
                      previewMode={previewMode}
                      onQuickAdd={onQuickAdd}
                    />
                  </div>
                ) : null}

                {activeProd ? (
                  previewMode ? (
                    <span className="pr-btn pr-btn--dark pr-btn--full">View product</span>
                  ) : (
                    <Link
                      href={`/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(
                        activeProd.handle,
                      )}`}
                      className="pr-btn pr-btn--dark pr-btn--full"
                    >
                      View product
                    </Link>
                  )
                ) : null}

                <div style={{ display: "flex", gap: "0.6rem" }}>
                  {look.products.map((p, idx) => (
                    <button
                      key={p.handle}
                      type="button"
                      aria-label={`Select product ${idx + 1}`}
                      onClick={() => setProdIdx(idx)}
                      style={{
                        width: "8px",
                        height: "8px",
                        borderRadius: "999px",
                        border: "none",
                        padding: 0,
                        cursor: "pointer",
                        background: idx === prodIdx ? "#1c1c1c" : "rgba(28, 28, 28, 0.25)",
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="pr-carousel-arrow pr-carousel-arrow--next"
              aria-label="Next look"
              onClick={() => selectLook(lookIdx + 1)}
            >
              <ChevronRight size={18} strokeWidth={1.35} />
            </button>
          </div>

          <div style={{ display: "flex", justifyContent: "center", gap: "0.75rem" }}>
            {data.looks.map((l, idx) => (
              <button
                key={l.id}
                type="button"
                aria-label={`Go to look ${idx + 1}`}
                onClick={() => selectLook(idx)}
                style={{
                  width: "9px",
                  height: "9px",
                  borderRadius: "999px",
                  border: "1px solid #1c1c1c",
                  padding: 0,
                  cursor: "pointer",
                  background: idx === lookIdx ? "#1c1c1c" : "transparent",
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function PrestigeBeforeAfter({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const d = PRESTIGE_STAGE1_DATA.beforeAfter;
  const [pos, setPos] = useState(50);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const catalogHref = `/s/${encodeURIComponent(slug)}/catalog`;

  function updateFromClientX(clientX: number) {
    if (!wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.max(4, Math.min(96, pct)));
  }

  return (
    <section className="pr-section pr-section--flush-top pr-scheme-1">
      <div className="pr-container pr-container--lg">
        <div className="pr-stack">
          <div className="pr-sec-header">
            <p className="pr-h6">{d.subheading}</p>
            <h2 className="pr-h2">{d.heading}</h2>
          </div>

          <div
            ref={wrapRef}
            className="pr-ba"
            onPointerDown={(e) => {
              draggingRef.current = true;
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              updateFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              updateFromClientX(e.clientX);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
          >
            {/* Before layer */}
            <div className="pr-ba__layer">
              <img src={d.beforeImage} alt={d.beforeLabel} draggable={false} loading="lazy" />
              <div className="pr-ba__label pr-ba__label--left">
                <p className="pr-h5">{d.beforeLabel}</p>
                {previewMode ? (
                  <span className="pr-link" style={{ fontSize: "0.8125rem" }}>
                    {d.linkLabel}
                  </span>
                ) : (
                  <Link href={catalogHref} className="pr-link" style={{ fontSize: "0.8125rem" }}>
                    {d.linkLabel}
                  </Link>
                )}
              </div>
            </div>

            {/* After layer clipped to right of handle */}
            <div
              className="pr-ba__layer"
              style={{ clipPath: `inset(0 0 0 ${pos}%)`, zIndex: 2 }}
            >
              <img src={d.afterImage} alt={d.afterLabel} draggable={false} loading="lazy" />
              <div className="pr-ba__label pr-ba__label--right">
                <p className="pr-h5">{d.afterLabel}</p>
                {previewMode ? (
                  <span className="pr-link" style={{ fontSize: "0.8125rem" }}>
                    {d.linkLabel}
                  </span>
                ) : (
                  <Link href={catalogHref} className="pr-link" style={{ fontSize: "0.8125rem" }}>
                    {d.linkLabel}
                  </Link>
                )}
              </div>
            </div>

            {/* Vertical divider + draggable handle */}
            <div className="pr-ba__divider" style={{ left: `${pos}%` }}>
              <div
                className="pr-ba__knob"
                role="slider"
                aria-label="Compare before and after"
                aria-valuenow={Math.round(pos)}
                aria-valuemin={4}
                aria-valuemax={96}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight") {
                    e.preventDefault();
                    setPos((p) => Math.min(96, p + 5));
                  } else if (e.key === "ArrowLeft") {
                    e.preventDefault();
                    setPos((p) => Math.max(4, p - 5));
                  }
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M9 18l-6-6 6-6" />
                  <path d="M15 6l6 6-6 6" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PrestigeScrollStory({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const d = PRESTIGE_STAGE1_DATA.scrollStory;
  const [activeIdx, setActiveIdx] = useState(0);
  const aboutHref = `/s/${encodeURIComponent(slug)}/pages/o-nas`;
  const item = d.items[activeIdx] ?? d.items[0];

  return (
    <section className="pr-scroll-story">
      <div className="pr-scroll-story__bg-wrap">
        <picture style={{ display: "contents" }}>
          <source media="(max-width: 699px)" srcSet={d.bgMobile} />
          <img src={d.bgDesktop} alt="" className="pr-scroll-story__bg" loading="lazy" />
        </picture>
      </div>

      <div className="pr-container pr-container--lg pr-scroll-story__inner">
        {/* Desktop: stacked editorial scroll rows matching live Shopify (~1440px) */}
        <div className="pr-scroll-story__desktop">
          {d.items.map((row) => (
            <div key={row.heading} className="pr-scroll-story__row">
              {row.image ? (
                <img
                  src={row.image}
                  alt={row.heading}
                  className="pr-scroll-story__photo"
                  loading="lazy"
                />
              ) : null}

              <div
                style={{
                  display: "grid",
                  justifyItems: "center",
                  textAlign: "center",
                  gap: "1.15rem",
                  maxWidth: "400px",
                }}
              >
                <p className="pr-h6">{row.subheading}</p>
                <h2 className="pr-h1">{row.heading}</h2>
                <p style={{ opacity: 0.9, lineHeight: 1.7 }}>{row.body}</p>
                {previewMode ? (
                  <span className="pr-link">{row.linkLabel}</span>
                ) : (
                  <Link href={aboutHref} className="pr-link">
                    {row.linkLabel}
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Mobile: single card + dot switcher */}
        <div className="pr-scroll-story__mobile">
          {item.image ? (
            <img
              src={item.image}
              alt={item.heading}
              className="pr-scroll-story__photo"
              loading="lazy"
            />
          ) : null}

          <div
            style={{
              display: "grid",
              justifyItems: "center",
              textAlign: "center",
              gap: "1.15rem",
              maxWidth: "360px",
            }}
          >
            <p className="pr-h6">{item.subheading}</p>
            <h2 className="pr-h1">{item.heading}</h2>
            <p style={{ opacity: 0.9, lineHeight: 1.7 }}>{item.body}</p>
            {previewMode ? (
              <span className="pr-link">{item.linkLabel}</span>
            ) : (
              <Link href={aboutHref} className="pr-link">
                {item.linkLabel}
              </Link>
            )}

            <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.5rem" }}>
              {d.items.map((it, idx) => (
                <button
                  key={it.heading}
                  type="button"
                  aria-label={`Story step ${idx + 1}`}
                  onClick={() => setActiveIdx(idx)}
                  style={{
                    width: "8px",
                    height: "8px",
                    borderRadius: "999px",
                    border: "1px solid #ffffff",
                    padding: 0,
                    cursor: "pointer",
                    background: idx === activeIdx ? "#ffffff" : "transparent",
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PrestigeBlogPosts({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const d = PRESTIGE_STAGE1_DATA.blogPosts;
  const pageHref = `/s/${encodeURIComponent(slug)}/pages/blog`;

  return (
    <section className="pr-section pr-section--bordered pr-scheme-1">
      <div className="pr-container pr-container--lg">
        <div className="pr-stack">
          <div className="pr-sec-header">
            <p className="pr-h6">{d.subheading}</p>
            <h2 className="pr-h2">{d.heading}</h2>
          </div>

          <div className="pr-blog-grid">
            {d.posts.map((post) => (
              <article key={post.title} className="pr-blog-card">
                <div className="pr-blog-card__img-wrap">
                  <img src={post.image} alt={post.title} loading="lazy" />
                </div>
                <div style={{ display: "grid", gap: "0.65rem", justifyItems: "start" }}>
                  <span className="pr-h6 pr-subdued">{post.category}</span>
                  <h3 className="pr-h4">{post.title}</h3>
                  {previewMode ? (
                    <span className="pr-link" style={{ fontSize: "0.8125rem" }}>
                      {post.linkLabel}
                    </span>
                  ) : (
                    <Link href={pageHref} className="pr-link" style={{ fontSize: "0.8125rem" }}>
                      {post.linkLabel}
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>

          <div style={{ display: "flex", justifyContent: "center" }}>
            {previewMode ? (
              <span className="pr-btn pr-btn--dark">{d.ctaLabel}</span>
            ) : (
              <Link href={pageHref} className="pr-btn pr-btn--dark">
                {d.ctaLabel}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function PrestigeFeaturedProduct({
  previewMode = false,
  onAddFeatured,
}: {
  previewMode?: boolean;
  onAddFeatured: (handle: string, quantity: number) => void;
}) {
  const d = PRESTIGE_STAGE1_DATA.featuredProduct;
  const [imgIdx, setImgIdx] = useState(0);
  const [qty, setQty] = useState(1);

  return (
    <section className="pr-section pr-section--bordered pr-scheme-1">
      <div className="pr-container pr-container--lg">
        <div className="pr-stack">
          <div className="pr-sec-header">
            <p className="pr-h6">{d.subheading}</p>
            <h2 className="pr-h2">{d.heading}</h2>
          </div>

          <div className="pr-fp-grid">
            <div className="pr-fp-gallery">
              <div className="pr-fp-thumbs">
                {d.images.map((src, idx) => (
                  <button
                    key={src}
                    type="button"
                    className={`pr-fp-thumb${idx === imgIdx ? " pr-fp-thumb--active" : ""}`}
                    aria-label={`View image ${idx + 1}`}
                    onClick={() => setImgIdx(idx)}
                  >
                    <img src={src} alt="" loading="lazy" />
                  </button>
                ))}
              </div>

              <div className="pr-fp-main">
                <img src={d.images[imgIdx] ?? d.images[0]} alt={d.title} loading="lazy" />
              </div>
            </div>

            <div style={{ display: "grid", gap: "1.25rem", alignContent: "start" }}>
              {d.badge ? (
                <span className="pr-h6 pr-subdued" style={{ fontSize: "0.6875rem" }}>
                  {d.badge}
                </span>
              ) : null}
              <h3 className="pr-h2">{d.title}</h3>
              <p className="pr-h4 pr-subdued">{d.price}</p>
              <hr style={{ border: 0, borderTop: "1px solid #d4d4d4", margin: "0.25rem 0" }} />
              <p style={{ color: "rgba(28, 28, 28, 0.78)" }}>{d.description}</p>

              <div style={{ display: "grid", gap: "0.6rem" }}>
                <span style={{ fontSize: "0.8125rem" }}>
                  <span className="pr-subdued">Color: </span>
                  <span>{d.colorLabel}</span>
                </span>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  {d.swatches.map((sw) => (
                    <span
                      key={sw.label}
                      title={sw.label}
                      style={{
                        width: "34px",
                        height: "34px",
                        padding: "2px",
                        border: "1px solid #1c1c1c",
                        display: "inline-block",
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          width: "100%",
                          height: "100%",
                          backgroundImage: sw.image ? `url(${sw.image})` : undefined,
                          backgroundColor: "#a6754f",
                          backgroundSize: "cover",
                        }}
                      />
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginTop: "0.25rem" }}>
                <div className="pr-qty">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                  >
                    <Minus size={14} />
                  </button>
                  <span>{qty}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQty((q) => Math.min(20, q + 1))}
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="pr-btn pr-btn--dark pr-btn--full"
                onClick={() => !previewMode && onAddFeatured(d.handle, qty)}
              >
                Add to cart
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PrestigeTestimonials() {
  const items = PRESTIGE_STAGE1_DATA.testimonials;
  const [activeIdx, setActiveIdx] = useState(0);
  const current = items[activeIdx] ?? items[0];

  return (
    <section className="pr-testimonials-sec pr-scheme-3">
      <div className="pr-container pr-container--md">
        <div className="pr-testimonials">
          <blockquote className="pr-testimonials__quote">{current.quote}</blockquote>

          <div className="pr-testimonials__logos">
            {items.map((t, idx) => (
              <button
                key={t.brand}
                type="button"
                className={`pr-testimonials__logo-btn${
                  idx === activeIdx ? " pr-testimonials__logo-btn--active" : ""
                }`}
                aria-label={t.brand}
                aria-current={idx === activeIdx}
                onClick={() => setActiveIdx(idx)}
              >
                <img src={t.logo} alt={t.brand} loading="lazy" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function PrestigeTimeline() {
  const items = PRESTIGE_STAGE1_DATA.timeline;
  const [activeIdx, setActiveIdx] = useState(0);
  const current = items[activeIdx] ?? items[0];

  return (
    <section className="pr-section pr-scheme-1">
      <div className="pr-container pr-container--md">
        <div className="pr-timeline-card">
          <div className="pr-timeline-card__media">
            <picture>
              <source media="(max-width: 699px)" srcSet={current.mobile} />
              <img src={current.desktop} alt={current.heading} loading="lazy" />
            </picture>
          </div>

          <div className="pr-timeline-card__body">
            <p className="pr-h6">{current.subheading}</p>
            <h2 className="pr-h2">{current.heading}</h2>
            <p style={{ opacity: 0.85 }}>{current.body}</p>
          </div>
        </div>

        <nav className="pr-timeline-nav" aria-label="Brand timeline">
          {items.map((it, idx) => (
            <button
              key={it.year}
              type="button"
              className={`pr-timeline-year${
                idx === activeIdx ? " pr-timeline-year--active" : ""
              }`}
              aria-current={idx === activeIdx}
              onClick={() => setActiveIdx(idx)}
            >
              {it.year}
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}
