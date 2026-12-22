"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { apiPost } from "@/lib/api";
import { CAMELLIA_DATA } from "./camelliaData";
import {
  CamelliaArrowLeft,
  CamelliaArrowRight,
  CamelliaPlayIcon,
  CamelliaSparkleIcon,
} from "./CamelliaIcons";

/* ==========================================================================
   9. STORY SLIDER ("why does skincare that works feel so joyless?")
   ========================================================================== */
export function CamelliaStorySlider({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = CAMELLIA_DATA.storySlider;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  function scrollTrack(dir: -1 | 1) {
    trackRef.current?.scrollBy({ left: dir * 420, behavior: "smooth" });
  }

  return (
    <section className="cm-sec cm-scheme-2 cm-story">
      <div
        className="cm-topo"
        style={
          {
            "--cm-topo-color": "#f4f4f4",
            "--cm-topo-url": `url(${data.topoSvg})`,
          } as React.CSSProperties
        }
        aria-hidden="true"
      />

      <div className="cm-container" style={{ position: "relative", zIndex: 2 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "10px",
            marginBottom: "8px",
          }}
        >
          <button
            type="button"
            className="cm-slider-arrow"
            aria-label="Scroll stories left"
            onClick={() => scrollTrack(-1)}
          >
            <CamelliaArrowLeft size={14} />
          </button>
          <button
            type="button"
            className="cm-slider-arrow"
            aria-label="Scroll stories right"
            onClick={() => scrollTrack(1)}
          >
            <CamelliaArrowRight size={14} />
          </button>
        </div>

        <div ref={trackRef} className="cm-story__track">
          {/* Intro Panel */}
          <div className="cm-story__intro">
            <img
              src={data.icon}
              alt=""
              width={40}
              height={40}
              style={{ width: "40px", height: "40px", objectFit: "contain" }}
              loading="lazy"
            />
            <strong
              style={{
                fontSize: "14px",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: "#000000",
                fontWeight: 500,
              }}
            >
              {data.tagline}
            </strong>
            <h2 className="cm-h3" style={{ textTransform: "capitalize" }}>
              {data.heading}
            </h2>
            <p className="cm-body-lg" style={{ color: "#555555" }}>
              {data.description}
            </p>
            <div className="cm-story__drag-hint" aria-hidden="true">
              <span>Drag</span>
              <CamelliaArrowRight size={16} />
            </div>
          </div>

          {/* Story / Product / Video / Editorial Cards */}
          {data.cards.map((card, cardIdx) => {
            const cardStyle = {
              "--story-w": `${card.widthDesktop}px`,
              "--story-h": `${card.heightDesktop}px`,
              "--story-offset": `${card.offsetTopDesktop}px`,
              position: "relative" as const,
            } as React.CSSProperties;

            if (card.kind === "editorial") {
              return (
                <article
                  key={card.id}
                  className="cm-story__card"
                  style={cardStyle}
                >
                  {card.icon ? (
                    <img
                      src={card.icon}
                      alt=""
                      width={72}
                      height={72}
                      style={{
                        width: "72px",
                        height: "72px",
                        objectFit: "contain",
                        marginBottom: "6px",
                      }}
                      loading="lazy"
                    />
                  ) : null}
                  {card.eyebrow ? (
                    <span
                      style={{
                        fontSize: "14px",
                        fontWeight: 500,
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                        color: "#000000",
                      }}
                    >
                      {card.eyebrow}
                    </span>
                  ) : null}
                  <h3 className="cm-h3">{card.title}</h3>
                  <p className="cm-body-lg" style={{ color: "#555555" }}>
                    {card.subtitle}
                  </p>
                </article>
              );
            }

            if (card.kind === "video") {
              const isPlaying = playingVideoId === card.id;
              return (
                <article
                  key={card.id}
                  className="cm-story__card"
                  style={cardStyle}
                >
                  <div>
                    <h3
                      style={{
                        fontFamily: "var(--cm-font-body)",
                        fontSize: "16px",
                        fontWeight: 600,
                        color: "#000000",
                      }}
                    >
                      {card.title}
                    </h3>
                    {card.subtitle ? (
                      <p className="cm-body-sm" style={{ color: "#707070", marginTop: "4px" }}>
                        {card.subtitle}
                      </p>
                    ) : null}
                  </div>
                  <div className="cm-story__media">
                    {isPlaying && card.videoSrc ? (
                      <video
                        src={card.videoSrc}
                        poster={card.videoPoster}
                        controls
                        autoPlay
                        playsInline
                      />
                    ) : (
                      <>
                        <img
                          src={card.videoPoster}
                          alt={card.title}
                          loading="lazy"
                        />
                        <button
                          type="button"
                          className="cm-play-btn"
                          aria-label={`Play ${card.title}`}
                          onClick={() => setPlayingVideoId(card.id)}
                        >
                          <CamelliaPlayIcon size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            }

            if (card.kind === "product") {
              const href = `${baseHref}/products/${encodeURIComponent(card.handle ?? "depuffing-eye-cream-copy")}`;
              return (
                <article
                  key={card.id}
                  className="cm-story__card"
                  style={cardStyle}
                >
                  <div>
                    {card.tag ? (
                      <span className="cm-story__pill-tag">{card.tag}</span>
                    ) : null}
                    <h3
                      style={{
                        fontFamily: "var(--cm-font-body)",
                        fontSize: "16px",
                        fontWeight: 600,
                        color: "#000000",
                      }}
                    >
                      {previewMode ? (
                        card.title
                      ) : (
                        <Link href={href} style={{ textDecoration: "none" }}>
                          {card.title}
                        </Link>
                      )}
                    </h3>
                    <div
                      style={{
                        display: "flex",
                        gap: "8px",
                        alignItems: "baseline",
                        marginTop: "4px",
                      }}
                    >
                      <strong style={{ fontSize: "16px", color: "#000000" }}>
                        {card.price}
                      </strong>
                      {card.compareAtPrice ? (
                        <s style={{ fontSize: "13px", color: "#707070" }}>
                          {card.compareAtPrice}
                        </s>
                      ) : null}
                    </div>
                  </div>
                  <div className="cm-story__media">
                    {previewMode ? (
                      <img src={card.image} alt={card.title} loading="lazy" />
                    ) : (
                      <Link
                        href={href}
                        style={{ display: "block", width: "100%", height: "100%" }}
                      >
                        <img src={card.image} alt={card.title} loading="lazy" />
                      </Link>
                    )}
                  </div>
                </article>
              );
            }

            // Standard story card
            const storyHref = card.handle
              ? `${baseHref}/products/${encodeURIComponent(card.handle)}`
              : null;
            return (
              <article
                key={card.id}
                className="cm-story__card"
                style={cardStyle}
              >
                <div>
                  <h3
                    style={{
                      fontFamily: "var(--cm-font-head)",
                      fontSize: "16px",
                      textTransform: "uppercase",
                      color: "#000000",
                    }}
                  >
                    {card.title}
                  </h3>
                  {card.subtitle ? (
                    <p
                      className="cm-body-sm"
                      style={{ color: "#707070", marginTop: "6px" }}
                    >
                      {card.subtitle}
                    </p>
                  ) : null}
                </div>
                <div className="cm-story__media">
                  {storyHref && !previewMode ? (
                    <Link
                      href={storyHref}
                      style={{ display: "block", width: "100%", height: "100%" }}
                    >
                      <img src={card.image} alt={card.title} loading="lazy" />
                    </Link>
                  ) : (
                    <img src={card.image} alt={card.title} loading="lazy" />
                  )}
                </div>
                {cardIdx === 0 ? (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 110 58"
                    fill="none"
                    style={{
                      position: "absolute",
                      right: "-58px",
                      top: "38%",
                      width: "84px",
                      height: "44px",
                      pointerEvents: "none",
                      zIndex: 6,
                    }}
                  >
                    <path
                      d="M4 34 C 34 6, 70 8, 98 28"
                      stroke="#f6c945"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M86 18 L 101 29 L 84 36"
                      stroke="#f6c945"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   10. FULL-BLEED MANIFESTO MEDIA BANNER
   ========================================================================== */
export function CamelliaManifestoBanner() {
  const data = CAMELLIA_DATA.mediaBanner;

  return (
    <section className="cm-manifesto cm-scheme-2">
      <video
        className="cm-manifesto__media"
        src={data.videoSrc}
        poster={data.posterImage}
        autoPlay
        loop
        muted
        playsInline
        aria-hidden="true"
      />
      <div className="cm-manifesto__veil" aria-hidden="true" />
      <div className="cm-manifesto__content">
        <h2 className="cm-manifesto__quote">{data.quote}</h2>
      </div>
    </section>
  );
}

/* ==========================================================================
   11. MEDIA WITH CONTENT — Stacked Interactive Journal Deck (Dark Scheme 3)
   ========================================================================== */
export function CamelliaMediaWithContent({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = CAMELLIA_DATA.mediaWithContent;
  const [activeIdx, setActiveIdx] = useState(0);
  const baseHref = `/s/${encodeURIComponent(slug)}`;
  const count = data.stories.length;

  function cycleNext() {
    setActiveIdx((prev) => (prev + 1) % count);
  }

  return (
    <section className="cm-sec cm-scheme-3 cm-mwc">
      <div
        className="cm-topo"
        style={
          {
            "--cm-topo-color": "#262626",
            "--cm-topo-url": `url(${data.topoSvg})`,
          } as React.CSSProperties
        }
        aria-hidden="true"
      />

      <div className="cm-container">
        <div className="cm-mwc__grid">
          {/* Left Copy Column */}
          <div className="cm-mwc__content">
            <span className="cm-tagline-pill">{data.tagline}</span>
            <h2 className="cm-h4">{data.heading}</h2>
            <p className="cm-body-lg" style={{ color: "#989898" }}>
              {data.description}
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: "14px", marginTop: "12px", flexWrap: "wrap" }}>
              {previewMode ? (
                <span className="cm-btn">
                  <span>{data.ctaLabel}</span>
                  <CamelliaSparkleIcon size={13} />
                </span>
              ) : (
                <Link href={`${baseHref}/pages/blog`} className="cm-btn">
                  <span>{data.ctaLabel}</span>
                  <CamelliaSparkleIcon size={13} />
                </Link>
              )}

              <div style={{ display: "inline-flex", gap: "8px" }}>
                <button
                  type="button"
                  className="cm-slider-arrow"
                  aria-label="Previous story"
                  onClick={() => setActiveIdx((prev) => (prev - 1 + count) % count)}
                >
                  <CamelliaArrowLeft size={14} />
                </button>
                <button
                  type="button"
                  className="cm-slider-arrow"
                  aria-label="Next story"
                  onClick={cycleNext}
                >
                  <CamelliaArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Right Stacked Card Deck */}
          <div className="cm-mwc__deck-wrap">
            <div className="cm-mwc__glow" aria-hidden="true" />
            <div className="cm-mwc__stage">
              {data.stories.map((story, idx) => {
                const rel = (idx - activeIdx + count) % count;
                const translateY = rel * 16;
                const scale = 1 - rel * 0.05;
                const zIndex = count - rel;
                const opacity = rel === 0 ? 1 : rel === 1 ? 0.8 : 0.55;

                return (
                  <div
                    key={story.slug}
                    role="button"
                    tabIndex={0}
                    aria-label={`${story.title} — click for next story`}
                    className="cm-mwc__card"
                    style={{
                      transform: `translateY(${translateY}px) scale(${scale})`,
                      zIndex,
                      opacity,
                    }}
                    onClick={cycleNext}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        cycleNext();
                      }
                    }}
                  >
                    <picture>
                      <source
                        media="(max-width: 767px)"
                        srcSet={story.mobileImage}
                      />
                      <img
                        src={story.desktopImage}
                        alt={story.title}
                        loading="lazy"
                      />
                    </picture>
                    <div className="cm-mwc__card-grad" />
                    {rel === 0 ? (
                      <div className="cm-mwc__card-meta">
                        <span style={{ fontSize: "12px", opacity: 0.9 }}>
                          {story.tagline}
                        </span>
                        <h3 className="cm-h6">{story.title}</h3>
                        <p style={{ fontSize: "12px", opacity: 0.85 }}>
                          {story.meta}
                        </p>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   13. NEWSLETTER & 80% OFF SALE BENTO
   ========================================================================== */
export function CamelliaNewsletterBento({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = CAMELLIA_DATA.newsletter;
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = email.trim();
    if (previewMode || !cleaned || submitting) return;
    setSubmitting(true);
    await apiPost(
      `/api/storefront/${encodeURIComponent(slug)}/newsletter`,
      { email: cleaned, consent: true },
      { skipAuthRefresh: true },
    ).catch(() => undefined);
    setSubmitting(false);
    setSubmitted(true);
    setEmail("");
  }

  return (
    <section className="cm-sec cm-scheme-2" style={{ paddingBlock: "20px" }}>
      <div className="cm-container">
        <div className="cm-nl-grid">
          {/* Left Dark Card: Newsletter */}
          <div className="cm-scheme-3 cm-nl-card cm-nl-card--form">
            <h3 className="cm-h4">{data.heading}</h3>
            <p
              style={{
                fontSize: "15px",
                fontWeight: 600,
                color: "#fcfcfc",
                marginTop: "8px",
              }}
            >
              {data.description}
            </p>

            {submitted ? (
              <p
                style={{
                  marginTop: "22px",
                  padding: "14px 18px",
                  borderRadius: "10px",
                  background: "rgba(56, 238, 168, 0.14)",
                  color: "#38eea8",
                  fontSize: "14px",
                }}
              >
                Thanks for subscribing! Welcome to the Nuvia community.
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="cm-nl-form">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={data.placeholder}
                  aria-label={data.placeholder}
                  className="cm-nl-input"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="cm-btn cm-nl-submit"
                >
                  <span>{submitting ? "Subscribing..." : data.buttonLabel}</span>
                  <CamelliaSparkleIcon size={13} />
                </button>
              </form>
            )}
          </div>

          {/* Right Dark Card: Sales 80% OFF Promo */}
          <div className="cm-scheme-3 cm-nl-card cm-nl-card--sale">
            <div className="cm-nl-sale__body">
              <h3 className="cm-h1">
                {data.saleHeadingLines[0]}
                <br />
                {data.saleHeadingLines[1]}
              </h3>
              {previewMode ? (
                <span className="cm-btn cm-btn--secondary">
                  <span>{data.saleCta}</span>
                </span>
              ) : (
                <Link
                  href={`${baseHref}/collections/sale`}
                  className="cm-btn cm-btn--secondary"
                >
                  <span>{data.saleCta}</span>
                </Link>
              )}
            </div>

            <div className="cm-nl-sale__media">
              <img
                src={data.saleImage}
                alt="Seasonal skincare sale"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   14. SOCIAL VIDEO REELS
   ========================================================================== */
export function CamelliaVideoReels({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = CAMELLIA_DATA.videoReels;
  const [playingId, setPlayingId] = useState<string | null>(null);
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  return (
    <section className="cm-sec cm-scheme-2">
      <div className="cm-container">
        <header className="cm-sec-head">
          <h2 className="cm-h4">{data.heading}</h2>
          <div className="cm-reels__socials">
            {data.socials.map((soc, idx) =>
              previewMode ? (
                <span key={`${soc.handle}-${idx}`} className="cm-reels__social-link">
                  <span className="cm-reels__social-icon">
                    <img src={soc.icon} alt="" loading="lazy" />
                  </span>
                  <span>{soc.handle}</span>
                </span>
              ) : (
                <Link
                  key={`${soc.handle}-${idx}`}
                  href={`${baseHref}/pages/blog`}
                  className="cm-reels__social-link"
                >
                  <span className="cm-reels__social-icon">
                    <img src={soc.icon} alt="" loading="lazy" />
                  </span>
                  <span>{soc.handle}</span>
                </Link>
              ),
            )}
          </div>
        </header>

        <div className="cm-reels__track">
          {data.reels.map((reel) => {
            const isPlaying = playingId === reel.id;
            return (
              <div key={reel.id} className="cm-reel-card">
                {isPlaying ? (
                  <video
                    src={reel.videoSrc}
                    poster={reel.videoPoster}
                    controls
                    autoPlay
                    playsInline
                  />
                ) : (
                  <>
                    <img
                      src={reel.poster}
                      alt={reel.caption}
                      loading="lazy"
                    />
                    <button
                      type="button"
                      className="cm-play-btn"
                      aria-label={`Play ${reel.caption}`}
                      onClick={() => setPlayingId(reel.id)}
                    >
                      <CamelliaPlayIcon size={14} />
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   15. SCROLLING CONTACT BANNER
   ========================================================================== */
export function CamelliaScrollingBanner() {
  const items = CAMELLIA_DATA.scrollingBanner.items;
  const repeated = [...items, ...items, ...items, ...items, ...items, ...items];

  return (
    <div className="cm-scheme-2 cm-marquee" aria-label="Store contact information">
      <div className="cm-marquee__track">
        {repeated.map((txt, idx) => (
          <span key={`${txt}-${idx}`} className="cm-marquee__item">
            {txt}
          </span>
        ))}
      </div>
    </div>
  );
}
