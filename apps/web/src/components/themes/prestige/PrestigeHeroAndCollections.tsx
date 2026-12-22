"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { PRESTIGE_STAGE1_DATA, type PrestigeProductItem } from "./prestigeData";

export function PrestigeProductCard({
  slug,
  product,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  product: PrestigeProductItem;
  previewMode?: boolean;
  onQuickAdd: (handle: string) => void;
}) {
  const href = `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(product.handle)}`;

  const hasSecondary = Boolean(
    product.secondaryImage &&
      product.secondaryImage.trim().length > 0 &&
      product.secondaryImage !== product.primaryImage,
  );

  return (
    <article className="pr-card">
      <div className="pr-card__fig">
        {product.badge ? <span className="pr-card__badge">{product.badge}</span> : null}

        {previewMode ? (
          <div style={{ display: "block", width: "100%", height: "100%" }}>
            {product.primaryImage ? (
              <img
                src={product.primaryImage}
                alt={product.title}
                className="pr-card__img"
                loading="lazy"
              />
            ) : null}
            {hasSecondary ? (
              <img
                src={product.secondaryImage}
                alt=""
                aria-hidden="true"
                className="pr-card__img pr-card__img--hover"
                loading="lazy"
              />
            ) : null}
          </div>
        ) : (
          <Link href={href} style={{ display: "block", width: "100%", height: "100%" }}>
            {product.primaryImage ? (
              <img
                src={product.primaryImage}
                alt={product.title}
                className="pr-card__img"
                loading="lazy"
              />
            ) : null}
            {hasSecondary ? (
              <img
                src={product.secondaryImage}
                alt=""
                aria-hidden="true"
                className="pr-card__img pr-card__img--hover"
                loading="lazy"
              />
            ) : null}
          </Link>
        )}

        <button
          type="button"
          className="pr-card__quick-add"
          aria-label={`Add ${product.title} to cart`}
          onClick={() => !previewMode && onQuickAdd(product.handle)}
        >
          <Plus size={13} strokeWidth={1.3} />
        </button>
      </div>

      <div className="pr-card__info">
        {previewMode ? (
          <span className="pr-card__title">{product.title}</span>
        ) : (
          <Link href={href} className="pr-card__title">
            {product.title}
          </Link>
        )}
        <span className="pr-card__price">{product.price}</span>
      </div>
    </article>
  );
}

export function PrestigeHero({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const slides = PRESTIGE_STAGE1_DATA.slides;
  const [activeIdx, setActiveIdx] = useState(0);
  const heroRef = useRef<HTMLElement | null>(null);
  const catalogHref = `/s/${encodeURIComponent(slug)}/catalog`;

  useEffect(() => {
    if (previewMode) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, 8500);
    return () => window.clearInterval(timer);
  }, [previewMode, slides.length]);

  function scrollToNextSection() {
    if (!heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    window.scrollBy({ top: rect.bottom, behavior: "smooth" });
  }

  return (
    <section ref={heroRef} className="pr-hero" aria-label="Featured hero slideshow">
      <div className="pr-hero__stage">
        {slides.map((slide, idx) => {
          const isActive = idx === activeIdx;
          return (
            <div
              key={slide.id}
              className={`pr-hero__slide${isActive ? " pr-hero__slide--active" : ""}`}
              aria-hidden={!isActive}
            >
              {slide.mediaType === "video" ? (
                <>
                  <video
                    className="pr-hero__media pr-hero__media--desktop"
                    src={slide.desktopVideo}
                    poster={slide.desktopPoster}
                    autoPlay
                    muted
                    loop
                    playsInline
                  />
                  <video
                    className="pr-hero__media pr-hero__media--mobile"
                    src={slide.mobileVideo}
                    poster={slide.mobilePoster}
                    autoPlay
                    muted
                    loop
                    playsInline
                  />
                </>
              ) : (
                <picture style={{ display: "contents" }}>
                  <source media="(max-width: 699px)" srcSet={slide.mobileImage} />
                  <img
                    src={slide.desktopImage}
                    alt={slide.heading}
                    className="pr-hero__media"
                    loading={idx === 0 ? "eager" : "lazy"}
                  />
                </picture>
              )}

              <div
                className="pr-hero__scrim"
                style={{
                  background:
                    slide.gradient ||
                    "linear-gradient(0deg, rgba(0, 0, 0, 0.2), rgba(0, 0, 0, 0) 50%)",
                }}
              />

              <div className="pr-hero__content">
                {slide.subheading ? (
                  <p className="pr-h6">{slide.subheading}</p>
                ) : null}
                <h1 className="pr-h1">{slide.heading}</h1>
                {slide.buttons.length > 0 ? (
                  <div className="pr-btn-group pr-btn-group--same" style={{ marginTop: "0.4rem" }}>
                    {slide.buttons.map((btn) => {
                      const btnCls = `pr-btn ${btn.dark ? "pr-btn--dark" : "pr-btn--white"}`;
                      const lbl = btn.label.toLowerCase();
                      const btnHref =
                        lbl === "women"
                          ? `/s/${encodeURIComponent(slug)}/collections/women`
                          : lbl === "men"
                            ? `/s/${encodeURIComponent(slug)}/collections/men`
                            : catalogHref;
                      return previewMode ? (
                        <span key={btn.label} className={btnCls}>
                          {btn.label}
                        </span>
                      ) : (
                        <Link key={btn.label} href={btnHref} className={btnCls}>
                          {btn.label}
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}

        <div className="pr-hero__dots" role="tablist" aria-label="Slide navigation">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={idx === activeIdx}
              aria-label={`Go to slide ${idx + 1}`}
              className={`pr-hero__dot${idx === activeIdx ? " pr-hero__dot--active" : ""}`}
              onClick={() => setActiveIdx(idx)}
            />
          ))}
        </div>
      </div>

      <button
        type="button"
        className="pr-hero__scroll-down"
        aria-label="Scroll to next section"
        onClick={scrollToNextSection}
      >
        <ChevronDown size={17} strokeWidth={1.4} />
      </button>
    </section>
  );
}

export function PrestigeFeaturedCollections({
  slug,
  variant,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  variant: "bestSellers" | "weekendBag";
  previewMode?: boolean;
  onQuickAdd: (handle: string) => void;
}) {
  const data =
    variant === "bestSellers"
      ? PRESTIGE_STAGE1_DATA.featuredCollections1
      : PRESTIGE_STAGE1_DATA.featuredCollections2;
  const [activeTab, setActiveTab] = useState(0);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const activePanel = data.tabs[activeTab] ?? data.tabs[0];
  const catalogHref = `/s/${encodeURIComponent(slug)}/catalog`;

  function scrollTrack(dir: -1 | 1) {
    if (!trackRef.current) return;
    trackRef.current.scrollBy({
      left: dir * trackRef.current.clientWidth * 0.78,
      behavior: "smooth",
    });
  }

  return (
    <section
      className={`pr-section pr-scheme-1${variant === "weekendBag" ? " pr-section--bordered" : ""}`}
    >
      <div className="pr-container">
        <div className="pr-stack">
          <div className="pr-sec-header">
            {data.subheading ? <p className="pr-h6">{data.subheading}</p> : null}
            {data.tabs.length > 1 ? (
              <div className="pr-fc-tabs" role="tablist">
                {data.tabs.map((tab, idx) => (
                  <button
                    key={tab.label}
                    type="button"
                    role="tab"
                    aria-selected={idx === activeTab}
                    className={`pr-fc-tab${idx === activeTab ? " pr-fc-tab--active" : ""}`}
                    onClick={() => {
                      setActiveTab(idx);
                      trackRef.current?.scrollTo({ left: 0, behavior: "smooth" });
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            ) : (
              <h2 className="pr-h2">{data.heading}</h2>
            )}
          </div>

          <div className="pr-carousel-wrap">
            <button
              type="button"
              className="pr-carousel-arrow pr-carousel-arrow--prev"
              aria-label="Previous products"
              onClick={() => scrollTrack(-1)}
            >
              <ChevronLeft size={18} strokeWidth={1.35} />
            </button>

            <div ref={trackRef} className="pr-product-track">
              {activePanel.products.map((prod) => (
                <PrestigeProductCard
                  key={prod.handle}
                  slug={slug}
                  product={prod}
                  previewMode={previewMode}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>

            <button
              type="button"
              className="pr-carousel-arrow pr-carousel-arrow--next"
              aria-label="Next products"
              onClick={() => scrollTrack(1)}
            >
              <ChevronRight size={18} strokeWidth={1.35} />
            </button>
          </div>

          {activePanel.cta ? (
            <div style={{ display: "flex", justifyContent: "center" }}>
              {previewMode ? (
                <span className="pr-btn pr-btn--dark">{activePanel.cta}</span>
              ) : (
                <Link
                  href={
                    variant === "weekendBag"
                      ? `/s/${encodeURIComponent(slug)}/collections/weekend`
                      : activeTab === 1
                        ? `/s/${encodeURIComponent(slug)}/collections/men`
                        : `/s/${encodeURIComponent(slug)}/collections/women`
                  }
                  className="pr-btn pr-btn--dark"
                >
                  {activePanel.cta}
                </Link>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
