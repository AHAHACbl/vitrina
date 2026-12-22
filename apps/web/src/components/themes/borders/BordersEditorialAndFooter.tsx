"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiPost } from "@/lib/api";
import {
  BORDERS_STAGE1_DATA,
  type BordersTestimonialItem,
} from "./bordersData";
import {
  BordersArrowIcon,
  BordersCloseIcon,
  BordersPaymentIcons,
  BordersValuePropIcon,
} from "./BordersIcons";

/* ==========================================================================
   SECTION 10: Explore — Interactive Collection List with Floating Circle Preview
   ========================================================================== */
export function BordersExploreList({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = BORDERS_STAGE1_DATA.explore;
  const baseHref = `/s/${encodeURIComponent(slug)}`;
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  function handleMouseMove(e: React.MouseEvent) {
    setCursorPos({ x: e.clientX, y: e.clientY });
  }

  return (
    <section className="bd-section">
      <div className="bd-section-heading">
        <h2 className="bd-section-heading__title">{data.heading}</h2>
      </div>

      <div className="bd-explore-list">
        {data.rows.map((row) => {
          const href = `${baseHref}/collections/${encodeURIComponent(row.collectionHandle)}`;
          const isHovered = hoveredId === row.id;

          const inner = (
            <>
              <div className="bd-explore-row__hover-bg" aria-hidden="true" />
              <span className="bd-explore-row__title-wrap">
                <span className="bd-explore-row__arrow">
                  <BordersArrowIcon direction="right" />
                </span>
                <span className="bd-explore-row__label">
                  <span className="bd-italic-hover">{row.title}</span>
                  <sup className="bd-explore-row__count">{row.count}</sup>
                </span>
              </span>

              {/* Mobile inline 82px circular thumbnail */}
              <span className="bd-explore-row__thumb-mobile">
                <img src={row.image} alt={row.title} loading="lazy" />
              </span>

              {/* Desktop pointer-tracking 260px circular preview */}
              <span
                className={`bd-explore-row__thumb-float${isHovered ? " is-visible" : ""}`}
                style={{
                  left: `${Math.min(cursorPos.x + 36, typeof window !== "undefined" ? window.innerWidth - 280 : cursorPos.x + 36)}px`,
                  top: `${cursorPos.y}px`,
                }}
                aria-hidden="true"
              >
                <img src={row.image} alt="" loading="lazy" />
              </span>
            </>
          );

          return previewMode ? (
            <div key={row.id} className="bd-explore-row">
              {inner}
            </div>
          ) : (
            <Link
              key={row.id}
              href={href}
              className="bd-explore-row"
              onMouseEnter={(e) => {
                setHoveredId(row.id);
                setCursorPos({ x: e.clientX, y: e.clientY });
              }}
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setHoveredId(null)}
            >
              {inner}
            </Link>
          );
        })}
      </div>

      <div className="bd-section-footer bd-section-footer--cta-only">
        <div className="bd-section-footer__cta">
          {previewMode ? (
            <span className="bd-btn bd-btn--outline">
              <span className="bd-btn__text">{data.ctaLabel}</span>
            </span>
          ) : (
            <Link
              href={`${baseHref}/catalog`}
              className="bd-btn bd-btn--outline"
            >
              <span className="bd-btn__text">{data.ctaLabel}</span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   SECTION 11: Popular Categories (3 Dark-Scheme Shaped Promo Cards)
   ========================================================================== */
export function BordersPopularCategories({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = BORDERS_STAGE1_DATA.popularCategories;
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  return (
    <section className="bd-section">
      <div className="bd-section-heading">
        <h2 className="bd-section-heading__title">{data.heading}</h2>
      </div>

      <div className="bd-pop-grid">
        {data.cards.map((card, idx) => {
          const href = `${baseHref}/collections/${encodeURIComponent(card.collectionHandle)}`;
          const cardCls = `bd-pop-card${idx === 2 ? " bd-pop-card--dark" : ""}`;
          const content = (
            <div className={`bd-pop-card__inner bd-shape--${card.shape}`}>
              <img
                src={card.image}
                alt={card.title}
                style={{ objectPosition: card.objectPosition }}
                className="bd-pop-card__img"
                loading="lazy"
              />
              <div
                className="bd-pop-card__scrim"
                style={{ opacity: card.overlayOpacity }}
                aria-hidden="true"
              />
              <div className="bd-pop-card__text">
                <h3 className="bd-pop-card__title bd-italic-hover">
                  {card.title}
                </h3>
              </div>
            </div>
          );

          return previewMode ? (
            <div key={card.id} className={cardCls}>
              {content}
            </div>
          ) : (
            <Link key={card.id} href={href} className={cardCls}>
              {content}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ==========================================================================
   SECTION 16: What They Say — Testimonials Slider + Read More Modal
   ========================================================================== */
export function BordersTestimonials() {
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const [activeModal, setActiveModal] =
    useState<BordersTestimonialItem | null>(null);
  const data = BORDERS_STAGE1_DATA.testimonials;

  function scrollByDir(dir: -1 | 1) {
    const el = sliderRef.current;
    if (!el) return;
    el.scrollBy({
      left: dir * Math.max(300, el.clientWidth * 0.7),
      behavior: "smooth",
    });
  }

  return (
    <section className="bd-section bd-section--no-bottom">
      <div className="bd-section-heading">
        <h2 className="bd-section-heading__title">{data.heading}</h2>
      </div>

      <div ref={sliderRef} className="bd-slider-track bd-testimonials-grid">
        {data.items.map((item) => {
          const needsTruncate = Boolean(item.hasReadMore) || item.quote.length > 155;
          const previewQuote = needsTruncate && item.quote.length > 155
            ? `${item.quote.slice(0, 148).trimEnd()}…`
            : item.quote;
          return (
            <article key={item.id} className="bd-testimonial-card">
              <div>
                <blockquote className="bd-testimonial-card__quote">
                  <p>{previewQuote}</p>
                </blockquote>
                {needsTruncate ? (
                  <button
                    type="button"
                    className="bd-btn bd-btn--outline bd-btn--small bd-testimonial-card__more"
                    onClick={() => setActiveModal(item)}
                  >
                    <span className="bd-btn__text">Read more</span>
                  </button>
                ) : null}
              </div>

              <div className="bd-testimonial-card__meta">
                <span className="bd-testimonial-card__author">{item.author}</span>
                <span className="bd-testimonial-card__role">{item.role}</span>
              </div>
            </article>
          );
        })}
      </div>

      <div className="bd-section-footer bd-section-footer--nav-only">
        <div className="bd-slider-nav">
          <button
            type="button"
            className="bd-go"
            aria-label="Previous testimonials"
            onClick={() => scrollByDir(-1)}
          >
            <BordersArrowIcon direction="left" />
          </button>
          <button
            type="button"
            className="bd-go"
            aria-label="Next testimonials"
            onClick={() => scrollByDir(1)}
          >
            <BordersArrowIcon direction="right" />
          </button>
        </div>
      </div>

      {activeModal ? (
        <div
          className="bd-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Testimonial by ${activeModal.author}`}
          onClick={() => setActiveModal(null)}
        >
          <div className="bd-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="bd-modal__close"
              aria-label="Close modal"
              onClick={() => setActiveModal(null)}
            >
              <BordersCloseIcon />
            </button>
            <blockquote className="bd-testimonial-card__quote">
              <p>{activeModal.fullQuote ?? activeModal.quote}</p>
            </blockquote>
            <div className="bd-testimonial-card__meta">
              <span className="bd-testimonial-card__author">
                {activeModal.author}
              </span>
              <span className="bd-testimonial-card__role">
                {activeModal.role}
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/* ==========================================================================
   SECTION 17: Full-Bleed RAW Graphic Banner
   ========================================================================== */
export function BordersRawGraphic() {
  const data = BORDERS_STAGE1_DATA.rawBanner;
  return (
    <section className="bd-section bd-section--no-bottom bd-raw-banner">
      <div className="bd-raw-banner__frame">
        <img src={data.image} alt={data.alt} loading="lazy" />
      </div>
    </section>
  );
}

/* ==========================================================================
   SECTION 18: Newsletter Banner (Dark Black + Acid Yellow)
   ========================================================================== */
export function BordersNewsletter({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const data = BORDERS_STAGE1_DATA.newsletter;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (previewMode || !email.trim() || submitting) return;
    setSubmitting(true);
    try {
      await apiPost(
        `/api/storefront/${encodeURIComponent(slug)}/newsletter`,
        { email: email.trim(), consent: true },
        { skipAuthRefresh: true },
      ).catch(() => undefined);
      setSubmitted(true);
      setEmail("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="bd-section bd-scheme-dark">
      <div className="bd-newsletter">
        <h3 className="bd-newsletter__heading">{data.heading}</h3>

        {submitted ? (
          <p className="bd-newsletter__done">
            YOU&apos;RE IN — WATCH YOUR INBOX FOR EXCLUSIVE DROPS.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="bd-newsletter__form">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={data.placeholder}
              aria-label={data.placeholder}
              className="bd-newsletter__input"
              disabled={submitting}
            />
            <button
              type="submit"
              className="bd-go bd-go--dark-arrow"
              aria-label="Submit"
              disabled={submitting}
            >
              <BordersArrowIcon direction="right" />
            </button>
          </form>
        )}

        <p className="bd-newsletter__helper">{data.helper}</p>
      </div>
    </section>
  );
}

/* ==========================================================================
   SECTION 19: 4-Column Text With Icons Value Props (Dark Black)
   ========================================================================== */
export function BordersValueProps() {
  return (
    <section className="bd-section bd-scheme-dark">
      <div className="bd-vp-grid">
        {BORDERS_STAGE1_DATA.valueProps.map((item) => (
          <div key={item.id} className="bd-vp-card">
            <div className="bd-vp-card__icon">
              <BordersValuePropIcon kind={item.icon} />
            </div>
            <h3 className="bd-vp-card__title">{item.title}</h3>
            <p className="bd-vp-card__body">{item.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ==========================================================================
   SECTION 20: Rotating Lookbook Images (8-Photo Rapid Rotator)
   ========================================================================== */
export function BordersRotatingImages() {
  const images = BORDERS_STAGE1_DATA.rotatingImages;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % images.length);
    }, 550);
    return () => window.clearInterval(id);
  }, [images.length, paused]);

  const currentSrc = images[index] ?? images[0] ?? "";

  return (
    <section
      className="bd-section bd-section--no-bottom bd-rotating"
      aria-label="Lookbook reel"
    >
      <button
        type="button"
        className="bd-rotating__stage"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? "Resume lookbook reel" : "Pause lookbook reel"}
      >
        <img
          src={currentSrc}
          alt={`Revolution Lookbook ${index + 1} of ${images.length}`}
          className="bd-rotating__img"
          loading="lazy"
        />
      </button>
    </section>
  );
}

/* ==========================================================================
   SECTION 21: Huge Social Pill Buttons Strip (Dark Black)
   ========================================================================== */
export function BordersSocialButtons({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const contactHref = `/s/${encodeURIComponent(slug)}/pages/contact`;
  return (
    <section className="bd-section bd-scheme-dark">
      <div className="bd-social-pills">
        {BORDERS_STAGE1_DATA.socialButtons.map((name) =>
          previewMode ? (
            <span
              key={name}
              className="bd-btn bd-btn--outline bd-btn--huge bd-btn--invert"
            >
              <span className="bd-btn__text">{name}</span>
            </span>
          ) : (
            <Link
              key={name}
              href={contactHref}
              className="bd-btn bd-btn--outline bd-btn--huge bd-btn--invert"
            >
              <span className="bd-btn__text">{name}</span>
            </Link>
          ),
        )}
      </div>
    </section>
  );
}

/* ==========================================================================
   SECTIONS 22 & 23: 4-Column Bordered Footer + Copyright Bar (Dark Black)
   ========================================================================== */
export function BordersFooter({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = BORDERS_STAGE1_DATA.footer;
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  return (
    <footer className="bd-footer bd-scheme-dark">
      <div className="bd-footer__top">
        {/* Col 1: Information */}
        <div className="bd-footer__col">
          <h2 className="bd-footer__heading">{data.infoHeading}</h2>
          <p className="bd-footer__info-copy">
            Big thank you to{" "}
            {previewMode ? (
              <strong className="bd-footer__info-link">Revolution</strong>
            ) : (
              <Link
                href={`${baseHref}/pages/about-us`}
                className="bd-footer__info-link"
              >
                <strong>Revolution</strong>
              </Link>
            )}
            <strong>! </strong>
            Go get the real stuff!
          </p>
        </div>

        {/* Col 2: Quick Links */}
        <div className="bd-footer__col">
          <h2 className="bd-footer__heading">{data.quickLinksHeading}</h2>
          <nav className="bd-footer__menu" aria-label="Quick links">
            {data.quickLinks.map((lnk) => {
              const href = `${baseHref}/collections/${encodeURIComponent(lnk.collection)}`;
              return previewMode ? (
                <span key={lnk.label} className="bd-footer__link bd-arrow-link">
                  <span className="bd-arrow-link__icon">
                    <BordersArrowIcon direction="right" />
                  </span>
                  <span className="bd-arrow-link__text bd-italic-hover">
                    {lnk.label}
                  </span>
                </span>
              ) : (
                <Link
                  key={lnk.label}
                  href={href}
                  className="bd-footer__link bd-arrow-link"
                >
                  <span className="bd-arrow-link__icon">
                    <BordersArrowIcon direction="right" />
                  </span>
                  <span className="bd-arrow-link__text bd-italic-hover">
                    {lnk.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Col 3: Follow us on social media */}
        <div className="bd-footer__col">
          <h2 className="bd-footer__heading">{data.socialHeading}</h2>
          <div className="bd-footer__menu">
            {data.socialLinks.map((net) =>
              previewMode ? (
                <span key={net} className="bd-footer__link bd-arrow-link">
                  <span className="bd-arrow-link__icon">
                    <BordersArrowIcon direction="right" />
                  </span>
                  <span className="bd-arrow-link__text bd-italic-hover">
                    {net}
                  </span>
                </span>
              ) : (
                <Link
                  key={net}
                  href={`${baseHref}/pages/contact`}
                  className="bd-footer__link bd-arrow-link"
                >
                  <span className="bd-arrow-link__icon">
                    <BordersArrowIcon direction="right" />
                  </span>
                  <span className="bd-arrow-link__text bd-italic-hover">
                    {net}
                  </span>
                </Link>
              ),
            )}
          </div>
        </div>

        {/* Col 4: Supported payment methods */}
        <div className="bd-footer__col">
          <h2 className="bd-footer__heading">{data.paymentHeading}</h2>
          <BordersPaymentIcons />
        </div>
      </div>

      {/* Footer Bottom Copyright Bar */}
      <div className="bd-footer__bottom">
        <span>
          Copyright &copy; 2026{" "}
          {previewMode ? (
            <span>Borders Theme Raw</span>
          ) : (
            <Link href={baseHref} className="bd-footer__bottom-link">
              Borders Theme Raw
            </Link>
          )}
          .{" "}
        </span>
        <span className="bd-footer__powered">{data.poweredBy}</span>
      </div>
    </footer>
  );
}
