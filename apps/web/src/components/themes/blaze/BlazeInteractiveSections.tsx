"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { Check, Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import {
  BLAZE_STAGE1_DATA,
  type BlazeTestimonialSlide,
} from "./blazeData";
import {
  BlazeArrowIcon,
  BlazeButtonArrow,
  BlazeFeatureIcon,
  BlazeLaurelIcon,
  BlazeSocialIconsRow,
  BlazeStarIcon,
  BlazeVerifiedIcon,
  BlazeWaveSpacer,
} from "./blazeIcons";

/* ==========================================================================
   7. COMPARISON TABLE ("See the difference")
   ========================================================================== */
export function BlazeComparisonTable() {
  const data = BLAZE_STAGE1_DATA.comparison;

  return (
    <section className="bz-section-pad bz-scheme-1">
      <div className="bz-container">
        <div className="bz-heading-group">
          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <BlazeFeatureIcon kind="cone" size={24} />
            <span className="bz-subheading">{data.subheading}</span>
          </div>
          <h2 className="bz-h2">{data.heading}</h2>
        </div>

        <div className="bz-comparison-scroller" role="region" aria-label="Comparison table">
          <div className="bz-comparison-grid">
            {/* Labels column */}
            <div className="bz-comparison-col">
              <div className="bz-comparison-cell bz-comparison-cell--head" />
              {data.rows.map((row) => (
                <div key={row} className="bz-comparison-cell bz-comparison-cell--label">
                  <span className="bz-h5">{row}</span>
                </div>
              ))}
            </div>

            {/* Data columns */}
            {data.columns.map((col) => (
              <div
                key={col.name}
                className={`bz-comparison-col${
                  col.featured ? " bz-comparison-col--active" : ""
                }`}
              >
                {col.featured && col.badge ? (
                  <div className="bz-comparison-best-sticker">
                    <span className="bz-decor-sticker bz-decor-sticker--ellipse bz-decor-sticker--type-1">
                      <span className="bz-decor-sticker__shape" aria-hidden="true" />
                      <span className="bz-decor-sticker__text bz-badge-font">
                        {col.badge}
                      </span>
                    </span>
                  </div>
                ) : null}

                <div className="bz-comparison-cell bz-comparison-cell--head">
                  {col.featured ? (
                    <img
                      src={data.blazeLogo}
                      alt="Blaze"
                      style={{ width: "min(176px, 85%)", height: "auto", display: "block" }}
                    />
                  ) : (
                    <h3 className="bz-h5">{col.name}</h3>
                  )}
                </div>

                {col.values.map((val, rIdx) => (
                  <div key={`${col.name}-${rIdx}`} className="bz-comparison-cell">
                    {typeof val === "boolean" ? (
                      val ? (
                        <span
                          className="bz-comparison-mark bz-comparison-mark--true"
                          aria-label="Yes"
                        >
                          <Check size={22} strokeWidth={2.6} />
                        </span>
                      ) : (
                        <span
                          className="bz-comparison-mark bz-comparison-mark--false"
                          aria-label="No"
                        >
                          <X size={22} strokeWidth={2.6} />
                        </span>
                      )
                    ) : (
                      <span className="bz-body-base" style={{ fontWeight: 600 }}>
                        {val}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   8. BENEFITS (Pink Wavy Band + Stacked-Ovals Photo + 3 Yellow Stat Cards)
   ========================================================================== */
export function BlazeBenefitsSection() {
  const data = BLAZE_STAGE1_DATA.benefits;

  return (
    <section className="bz-wave-section" aria-label="Nutritional benefits">
      <BlazeWaveSpacer fill="#ffc1ea" bg="#fbf6e3" position="top" />

      <div className="bz-scheme-4 bz-benefits-inner">
        <div className="bz-container">
          <div className="bz-benefits-stage">
            <div className="bz-benefits-sticker">
              <div className="bz-circular-sticker">
                <img src={data.sticker} alt="" loading="lazy" />
              </div>
            </div>

            <div className="bz-shaped-image bz-shape--stacked-ovals">
              <img src={data.image} alt="Blaze pint nutritional highlights" loading="lazy" />
            </div>

            <div className="bz-benefits-cards">
              {data.stats.map((stat, idx) => (
                <div
                  key={stat.label}
                  className={`bz-benefit-card bz-benefit-card--${idx + 1}`}
                >
                  <div className="bz-h2">{stat.value}</div>
                  <div className="bz-h4">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <BlazeWaveSpacer fill="#ffc1ea" bg="#fbf6e3" position="bottom" />
    </section>
  );
}

/* ==========================================================================
   9. MEDIA TESTIMONIALS ("Love at First Scoop" Video Cards + Linked Products)
   ========================================================================== */
function BlazeVideoTestimonialCard({
  slide,
  slug,
  previewMode = false,
}: {
  slide: BlazeTestimonialSlide;
  slug: string;
  previewMode?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const prodHref = `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(
    slide.productHandle,
  )}`;

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play().catch(() => undefined);
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  }

  function toggleMute() {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  }

  return (
    <article className="bz-testimonial-card">
      <div className="bz-testimonial-card__video-box">
        <video
          ref={videoRef}
          src={slide.video}
          poster={slide.poster}
          playsInline
          loop
          muted={muted}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
        <div className="bz-video-controls">
          <button
            type="button"
            className="bz-video-btn"
            aria-label={playing ? "Pause video" : "Play video"}
            onClick={togglePlay}
          >
            {playing ? <Pause size={20} /> : <Play size={20} />}
          </button>
          <button
            type="button"
            className="bz-video-btn"
            aria-label={muted ? "Unmute video" : "Mute video"}
            onClick={toggleMute}
          >
            {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
        </div>
      </div>

      <div className="bz-testimonial-card__body">
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span className="bz-body-sm" style={{ fontWeight: 700, color: "#0d3f48" }}>
                {slide.authorHandle}
              </span>
              <BlazeVerifiedIcon size={20} />
            </div>
            <p className="bz-body-xs bz-subdued">{slide.followers}</p>
          </div>

          <p className="bz-body-base" style={{ color: "#0d3f48" }}>
            {slide.quote}
          </p>
        </div>

        {previewMode ? (
          <div className="bz-horiz-product">
            <img
              src={slide.productImage}
              alt={slide.productTitle}
              className="bz-horiz-product__img"
              loading="lazy"
            />
            <div style={{ minWidth: 0 }}>
              <p className="bz-product-name" style={{ fontSize: "17px" }}>
                {slide.productTitle}
              </p>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                <span className="bz-price-font" style={{ fontSize: "17px" }}>
                  {slide.productFrom ? "From " : ""}
                  {slide.productPrice}
                </span>
                {slide.productCompareAt ? (
                  <span className="bz-product-card__compare" style={{ fontSize: "14px" }}>
                    {slide.productCompareAt}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        ) : (
          <Link href={prodHref} className="bz-horiz-product">
            <img
              src={slide.productImage}
              alt={slide.productTitle}
              className="bz-horiz-product__img"
              loading="lazy"
            />
            <div style={{ minWidth: 0 }}>
              <p className="bz-product-name" style={{ fontSize: "17px" }}>
                {slide.productTitle}
              </p>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                <span className="bz-price-font" style={{ fontSize: "17px" }}>
                  {slide.productFrom ? "From " : ""}
                  {slide.productPrice}
                </span>
                {slide.productCompareAt ? (
                  <span className="bz-product-card__compare" style={{ fontSize: "14px" }}>
                    {slide.productCompareAt}
                  </span>
                ) : null}
              </div>
            </div>
          </Link>
        )}
      </div>
    </article>
  );
}

export function BlazeMediaTestimonials({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const data = BLAZE_STAGE1_DATA.mediaTestimonials;

  function scrollBySlide(dir: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(320, el.clientWidth * 0.55);
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  }

  return (
    <section className="bz-section-pad bz-scheme-1">
      <div className="bz-container">
        <div className="bz-heading-group">
          <div className="bz-avatars-badge">
            <div className="bz-avatars-stack">
              {data.avatars.map((src, i) => (
                <img key={src} src={src} alt={`Happy customer ${i + 1}`} loading="lazy" />
              ))}
            </div>
            <span className="bz-subheading">{data.badgeText}</span>
          </div>

          <h2 className="bz-h2" style={{ maxWidth: "820px" }}>
            <span className="bz-heading-accent">{data.headingAccent}</span>{" "}
            {data.headingRest}
          </h2>

          <p className="bz-h4" style={{ maxWidth: "620px" }}>
            {data.subtitle}
          </p>
        </div>

        <div className="bz-slider-shell">
          <button
            type="button"
            className="bz-slider-arrow bz-slider-arrow--prev"
            aria-label="Previous testimonial"
            onClick={() => scrollBySlide(-1)}
          >
            <BlazeArrowIcon size={18} flip />
          </button>

          <div ref={scrollerRef} className="bz-cards-viewport" style={{ paddingTop: 0, marginTop: 0 }}>
            <div className="bz-testimonials-row">
              {data.slides.map((slide) => (
                <BlazeVideoTestimonialCard
                  key={slide.id}
                  slide={slide}
                  slug={slug}
                  previewMode={previewMode}
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            className="bz-slider-arrow bz-slider-arrow--next"
            aria-label="Next testimonial"
            onClick={() => scrollBySlide(1)}
          >
            <BlazeArrowIcon size={18} />
          </button>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   10. MEDIA TABS (Deep Forest Teal Wavy Band — 4 Interactive Feature Tabs)
   ========================================================================== */
export function BlazeMediaTabs() {
  const data = BLAZE_STAGE1_DATA.mediaTabs;
  const [activeIdx, setActiveIdx] = useState(0);

  return (
    <section className="bz-wave-section" aria-label="Why Blaze tastes better">
      <BlazeWaveSpacer fill="#0d3f48" bg="#fbf6e3" position="top" />

      <div className="bz-section-pad bz-scheme-3">
        <div className="bz-container">
          <div className="bz-heading-group">
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "10px",
                flexWrap: "wrap",
                justifyContent: "center",
              }}
            >
              <BlazeStarIcon size={24} color="#ffaa00" />
              <span className="bz-subheading" style={{ color: "#fbf6e3" }}>
                {data.ratingValue}
              </span>
              <span
                aria-hidden="true"
                style={{
                  width: "1px",
                  height: "14px",
                  backgroundColor: "rgba(251, 246, 227, 0.28)",
                }}
              />
              <span className="bz-subheading" style={{ color: "#fbf6e3" }}>
                {data.ratingText}
              </span>
            </div>
          </div>

          <div className="bz-media-tabs-grid">
            {/* Center Morphing Shaped Image */}
            <div className="bz-media-tabs-stage">
              {data.tabs.map((tab, idx) => (
                <div
                  key={tab.id}
                  className={`bz-media-tabs-layer${idx === activeIdx ? " is-active" : ""}`}
                >
                  <div className={`bz-shaped-image bz-shape--${tab.maskShape}`}>
                    <img src={tab.image} alt={tab.title} loading="lazy" />
                  </div>
                </div>
              ))}
            </div>

            {/* 4 Interactive Feature Tabs */}
            {data.tabs.map((tab, idx) => (
              <button
                key={tab.id}
                type="button"
                className={`bz-media-tab-item bz-media-tab-item--${idx + 1}${
                  idx === activeIdx ? " is-active" : ""
                }`}
                onClick={() => setActiveIdx(idx)}
                onMouseEnter={() => setActiveIdx(idx)}
              >
                <span style={{ color: "#fbf6e3" }}>
                  <BlazeFeatureIcon kind={tab.icon} size={64} />
                </span>
                <h3 className="bz-h4" style={{ color: "#fbf6e3" }}>
                  {tab.title}
                </h3>
                <p
                  className="bz-body-sm"
                  style={{ color: "#daddce", maxWidth: "330px" }}
                >
                  {tab.description}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   11. FEATURE HOTSPOTS (Sunny Yellow "Sweetest Crush" + 4 Interactive Pins)
   ========================================================================== */
export function BlazeFeatureHotspots({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = BLAZE_STAGE1_DATA.hotspots;
  const [activeId, setActiveId] = useState<string>(data.items[0]?.id ?? "hs-1");
  const activeItem = data.items.find((i) => i.id === activeId) ?? data.items[0];

  const productHref = (handle: string) =>
    `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(handle)}`;

  return (
    <section className="bz-scheme-5" style={{ paddingTop: "80px" }}>
      <div className="bz-container">
        <div className="bz-heading-group">
          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <BlazeLaurelIcon side="left" size={24} />
            <span className="bz-subheading">{data.laurelText}</span>
            <BlazeLaurelIcon side="right" size={24} />
          </div>
          <h2 className="bz-h1">{data.heading}</h2>
        </div>
      </div>

      <div className="bz-hotspots-stage">
        <img src={data.image} alt={data.heading} loading="lazy" />

        {data.items.map((hs) => {
          const isActive = hs.id === activeId;
          return (
            <div
              key={hs.id}
              className={`bz-hotspot-pin${isActive ? " is-active" : ""}`}
              style={{ left: hs.x, top: hs.y }}
            >
              <button
                type="button"
                className="bz-hotspot-btn"
                aria-expanded={isActive}
                aria-label={`Inspect ${hs.title}`}
                onClick={() => setActiveId(hs.id)}
              >
                <span className="bz-hotspot-dot" />
              </button>

              {isActive ? (
                <div
                  className={`bz-hotspot-card${
                    hs.cardSide === "left" ? " bz-hotspot-card--left" : ""
                  }`}
                >
                  <BlazeFeatureIcon kind={hs.icon} size={52} />
                  <h3 className="bz-h4">{hs.title}</h3>
                  <p className="bz-body-sm" style={{ color: "#2e595d" }}>
                    {hs.description}
                  </p>
                  {previewMode ? (
                    <span className="bz-btn bz-btn--primary">
                      <span>View Product</span>
                      <BlazeButtonArrow />
                    </span>
                  ) : (
                    <Link href={productHref(hs.productHandle)} className="bz-btn bz-btn--primary">
                      <span>View Product</span>
                      <BlazeButtonArrow />
                    </Link>
                  )}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Mobile Active Hotspot Detail Card */}
      {activeItem ? (
        <div className="bz-hotspot-mobile-drawer">
          <div
            style={{
              background: "#fbf6e3",
              borderRadius: "20px",
              padding: "24px",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "12px",
            }}
          >
            <BlazeFeatureIcon kind={activeItem.icon} size={44} />
            <h3 className="bz-h4">{activeItem.title}</h3>
            <p className="bz-body-sm bz-subdued">{activeItem.description}</p>
            {previewMode ? (
              <span className="bz-btn bz-btn--primary">
                <span>View Product</span>
                <BlazeButtonArrow />
              </span>
            ) : (
              <Link
                href={productHref(activeItem.productHandle)}
                className="bz-btn bz-btn--primary"
              >
                <span>View Product</span>
                <BlazeButtonArrow />
              </Link>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}

/* ==========================================================================
   12. FEATURED BLOG ("Bite Me, I'm Delicious" 3-Column Carousel)
   ========================================================================== */
export function BlazeFeaturedBlog({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const data = BLAZE_STAGE1_DATA.blog;
  const blogHref = `/s/${encodeURIComponent(slug)}/pages/blog`;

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
          <h2 className="bz-h2">{data.heading}</h2>
        </div>

        <div className="bz-slider-shell">
          <button
            type="button"
            className="bz-slider-arrow bz-slider-arrow--prev"
            aria-label="Previous articles"
            onClick={() => scrollByCard(-1)}
          >
            <BlazeArrowIcon size={18} flip />
          </button>

          <div ref={scrollerRef} className="bz-cards-viewport" style={{ paddingTop: 0, marginTop: 0 }}>
            <div className="bz-cards-row">
              {data.posts.map((post) => {
                const content = (
                  <>
                    <div className="bz-article-card__media">
                      <img src={post.image} alt={post.title} loading="lazy" />
                      <span className="bz-article-card__tag bz-badge-font">
                        {post.tag}
                      </span>
                    </div>
                    <div className="bz-article-card__content">
                      <h3 className="bz-h5">{post.title}</h3>
                      <p className="bz-body-sm bz-subdued">{post.excerpt}</p>
                    </div>
                  </>
                );

                return previewMode ? (
                  <article key={post.slug} className="bz-article-card">
                    {content}
                  </article>
                ) : (
                  <Link
                    key={post.slug}
                    href={`${blogHref}?article=${encodeURIComponent(post.slug)}`}
                    className="bz-article-card"
                  >
                    {content}
                  </Link>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            className="bz-slider-arrow bz-slider-arrow--next"
            aria-label="Next articles"
            onClick={() => scrollByCard(1)}
          >
            <BlazeArrowIcon size={18} />
          </button>
        </div>

        <div style={{ display: "flex", justifyContent: "center", marginTop: "48px" }}>
          {previewMode ? (
            <span className="bz-btn bz-btn--primary">
              <span>{data.ctaLabel}</span>
              <BlazeButtonArrow />
            </span>
          ) : (
            <Link href={blogHref} className="bz-btn bz-btn--primary">
              <span>{data.ctaLabel}</span>
              <BlazeButtonArrow />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   13. SOCIAL MEDIA ("Share your #Blaze" Pink Wavy Band + 3D Flip Marquee)
   ========================================================================== */
export function BlazeSocialMedia() {
  const data = BLAZE_STAGE1_DATA.socialMedia;
  const doubled = [...data.posts, ...data.posts];

  return (
    <section className="bz-wave-section" aria-label="Share your Blaze community">
      <BlazeWaveSpacer fill="#ffc1ea" bg="#fbf6e3" position="top" />

      <div className="bz-scheme-4 bz-social-stage">
        <div className="bz-container bz-social-center">
          <h2 className="bz-h1" style={{ maxWidth: "1000px" }}>
            {data.headingPrefix}{" "}
            <span className="bz-heading-accent">{data.headingAccent}</span>
          </h2>

          <p className="bz-h5" style={{ maxWidth: "600px" }}>
            {data.subtitle}
          </p>

          <BlazeSocialIconsRow size={34} />
        </div>

        <div className="bz-social-strip-wrap">
          <div className="bz-social-strip-track">
            {doubled.map((post, idx) => (
              <div key={`${post.id}-${idx}`} className="bz-social-flip-card">
                <div className="bz-social-flip-card__inner">
                  <div className="bz-social-flip-face">
                    <img src={post.image} alt={post.caption} loading="lazy" />
                  </div>
                  <div className="bz-social-flip-face bz-social-flip-face--back">
                    <p className="bz-body-sm" style={{ color: "#fbf6e3" }}>
                      {post.caption}
                    </p>
                    <div>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                        <span className="bz-body-sm" style={{ fontWeight: 700, color: "#fbf6e3" }}>
                          {post.handle}
                        </span>
                        <BlazeVerifiedIcon size={18} />
                      </div>
                      <p className="bz-body-xs" style={{ color: "#daddce" }}>
                        {post.followers}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <BlazeWaveSpacer fill="#ffc1ea" bg="#fbf6e3" position="bottom" />
    </section>
  );
}
