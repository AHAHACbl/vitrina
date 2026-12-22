"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { BORDERS_STAGE1_DATA } from "./bordersData";
import { BordersArrowIcon } from "./BordersIcons";
import { BordersProductCard } from "./BordersProductCard";

/* ==========================================================================
   SECTION 5: Vertical Stacked Sticky Hero Slider (3 Slides)
   ========================================================================== */
export function BordersVerticalHero({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  return (
    <section className="bd-section bd-vslider" aria-label="Featured highlights">
      <div className="bd-vslider__stack">
        {BORDERS_STAGE1_DATA.heroSlides.map((slide, idx) => {
          const href = `${baseHref}/collections/${encodeURIComponent(slide.ctaCollection)}`;
          return (
            <div key={slide.id} className="bd-vslider__slide">
              <div className="bd-vslider__card">
                <div className="bd-vslider__media">
                  <img
                    src={slide.image}
                    alt={`${slide.indexLabel} — ${slide.titleLines.join(" ")}`}
                    style={{ objectPosition: slide.objectPosition }}
                    loading={idx === 0 ? "eager" : "lazy"}
                  />
                  <div
                    className="bd-vslider__scrim"
                    aria-hidden="true"
                  />
                </div>

                <div className="bd-vslider__overlay">
                  <div className="bd-vslider__text-stack">
                    <span className="bd-vslider__counter">
                      {slide.indexLabel}
                    </span>

                    {idx === 0 ? (
                      <h1 className="bd-vslider__heading">
                        {slide.titleLines[0]}
                        <br />
                        {slide.titleLines[1]}
                      </h1>
                    ) : (
                      <h2 className="bd-vslider__heading">
                        {slide.titleLines[0]}
                        <br />
                        {slide.titleLines[1]}
                      </h2>
                    )}

                    <div>
                      {previewMode ? (
                        <span className="bd-btn bd-btn--solid-yellow bd-btn--arrow">
                          <span className="bd-btn__text">{slide.ctaLabel}</span>
                          <span className="bd-btn__arrow">
                            <BordersArrowIcon direction="right" />
                          </span>
                        </span>
                      ) : (
                        <Link
                          href={href}
                          className="bd-btn bd-btn--solid-yellow bd-btn--arrow"
                        >
                          <span className="bd-btn__text">{slide.ctaLabel}</span>
                          <span className="bd-btn__arrow">
                            <BordersArrowIcon direction="right" />
                          </span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ==========================================================================
   SECTION 6: Shop by category (6 Shaped Geometric Tiles)
   ========================================================================== */
export function BordersCategoryColumns({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const data = BORDERS_STAGE1_DATA.shopByCategory;
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  function scrollByDir(dir: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(260, el.clientWidth * 0.75), behavior: "smooth" });
  }

  return (
    <section className="bd-section">
      <div className="bd-section-heading">
        <h2 className="bd-section-heading__title">{data.heading}</h2>
      </div>

      <div ref={trackRef} className="bd-slider-track bd-cat-grid">
        {data.items.map((item) => {
          const href =
            item.collectionHandle === "all"
              ? `${baseHref}/catalog`
              : `${baseHref}/collections/${encodeURIComponent(item.collectionHandle)}`;

          const imgEl = (
            <div className={`bd-cat-card__img-wrap bd-shape--${item.shape}`}>
              <img src={item.image} alt={item.label} loading="lazy" />
            </div>
          );

          return (
            <div key={item.id} className="bd-cat-card">
              {previewMode ? (
                <div className="bd-cat-card__inner">
                  {imgEl}
                  <p className="bd-cat-card__label">{item.label}</p>
                </div>
              ) : (
                <Link href={href} className="bd-cat-card__inner">
                  {imgEl}
                  <p className="bd-cat-card__label">
                    <span className="bd-italic-hover">{item.label}</span>
                  </p>
                </Link>
              )}
            </div>
          );
        })}
      </div>

      <div className="bd-section-footer bd-section-footer--nav-only">
        <div className="bd-slider-nav">
          <button
            type="button"
            className="bd-go"
            aria-label="Previous categories"
            onClick={() => scrollByDir(-1)}
          >
            <BordersArrowIcon direction="left" />
          </button>
          <button
            type="button"
            className="bd-go"
            aria-label="Next categories"
            onClick={() => scrollByDir(1)}
          >
            <BordersArrowIcon direction="right" />
          </button>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   SECTIONS 7, 12, 14: Rich Text Statements (Dark / Yellow / Editorial Split)
   ========================================================================== */
export function BordersStatementRichText({
  slug,
  variant,
  previewMode = false,
}: {
  slug: string;
  variant: "dark" | "light" | "split";
  previewMode?: boolean;
}) {
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  if (variant === "dark") {
    const d = BORDERS_STAGE1_DATA.statementDark;
    return (
      <section className="bd-section bd-scheme-dark">
        <div className="bd-statement">
          <p className="bd-statement__display">
            {d.beforeEmphasis}
            <em>
              <strong>{d.emphasis}</strong>
            </em>
            {d.afterEmphasis}
          </p>
        </div>
      </section>
    );
  }

  if (variant === "light") {
    const d = BORDERS_STAGE1_DATA.statementLight;
    return (
      <section className="bd-section">
        <div className="bd-statement">
          <p className="bd-statement__display">
            {d.beforeEmphasis}
            <em>
              <strong>{d.emphasis}</strong>
            </em>
            {d.afterEmphasis}
          </p>
        </div>
      </section>
    );
  }

  const sp = BORDERS_STAGE1_DATA.editorialSplit;
  const aboutHref = `${baseHref}/pages/about-us`;

  return (
    <section className="bd-section bd-section--no-bottom bd-scheme-dark">
      <div className="bd-split-editorial">
        <div className="bd-split-editorial__media">
          <div className="bd-split-editorial__circle">
            <img src={sp.image} alt="By REVOLUTION Fall Collection" loading="lazy" />
          </div>
        </div>

        <div className="bd-split-editorial__content">
          <p className="bd-split-editorial__eyebrow">
            {sp.eyebrowPrefix}
            {previewMode ? (
              <em>
                <strong>{sp.eyebrowBrand}</strong>
              </em>
            ) : (
              <Link href={aboutHref} className="bd-split-editorial__brand-link">
                <em>
                  <strong>{sp.eyebrowBrand}</strong>
                </em>
              </Link>
            )}
          </p>

          <h2 className="bd-split-editorial__headline">{sp.headline}</h2>

          <div>
            {previewMode ? (
              <span className="bd-btn bd-btn--outline bd-btn--arrow">
                <span className="bd-btn__text">{sp.ctaLabel}</span>
                <span className="bd-btn__arrow">
                  <BordersArrowIcon direction="right" />
                </span>
              </span>
            ) : (
              <Link
                href={`${baseHref}/collections/new-arrivals`}
                className="bd-btn bd-btn--outline bd-btn--arrow"
              >
                <span className="bd-btn__text">{sp.ctaLabel}</span>
                <span className="bd-btn__arrow">
                  <BordersArrowIcon direction="right" />
                </span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   SECTION 8: Scrolling Marquee ("FINAL AUTUMN SALE" + "GRAB IT!")
   ========================================================================== */
export function BordersMarquee({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const m = BORDERS_STAGE1_DATA.marquee;
  const saleHref = `/s/${encodeURIComponent(slug)}/collections/${m.ctaCollection}`;
  const repeats = [0, 1, 2, 3];

  const renderGroup = (prefix: string, ariaHidden?: boolean) => (
    <div className="bd-marquee__group" aria-hidden={ariaHidden}>
      {repeats.map((idx) => (
        <React.Fragment key={`${prefix}-${idx}`}>
          <span className="bd-marquee__word">{m.text}</span>
          <span className="bd-marquee__cta-wrap">
            {previewMode || ariaHidden ? (
              <span className="bd-btn bd-btn--outline bd-btn--large">
                <span className="bd-btn__text">{m.ctaLabel}</span>
              </span>
            ) : (
              <Link
                href={saleHref}
                className="bd-btn bd-btn--outline bd-btn--large"
              >
                <span className="bd-btn__text">{m.ctaLabel}</span>
              </Link>
            )}
          </span>
        </React.Fragment>
      ))}
    </div>
  );

  return (
    <section className="bd-section bd-marquee" aria-label={m.text}>
      <div className="bd-marquee__track">
        {renderGroup("a")}
        {renderGroup("b", true)}
      </div>
    </section>
  );
}

/* ==========================================================================
   SECTIONS 9 & 13: Featured Products (Grid) & On Sale! (Slider)
   ========================================================================== */
export function BordersFeaturedCollection({
  slug,
  variant,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  variant: "featured" | "sale";
  previewMode?: boolean;
  onQuickAdd?: (handle: string, quantity?: number) => void;
}) {
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const data =
    variant === "featured"
      ? BORDERS_STAGE1_DATA.featuredProducts
      : BORDERS_STAGE1_DATA.onSaleProducts;

  const baseHref = `/s/${encodeURIComponent(slug)}`;
  const ctaHref =
    data.ctaCollection === "all"
      ? `${baseHref}/catalog`
      : `${baseHref}/collections/${encodeURIComponent(data.ctaCollection)}`;

  function scrollSlider(dir: -1 | 1) {
    const el = sliderRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(300, el.clientWidth * 0.8), behavior: "smooth" });
  }

  return (
    <section className="bd-section">
      <div className="bd-section-heading">
        <h2 className="bd-section-heading__title">{data.heading}</h2>
      </div>

      {variant === "featured" ? (
        <div className="bd-product-grid bd-product-grid--4">
          {data.products.map((product) => (
            <BordersProductCard
              key={product.handle}
              slug={slug}
              product={product}
              previewMode={previewMode}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      ) : (
        <div ref={sliderRef} className="bd-slider-track bd-product-slider">
          {data.products.map((product) => (
            <BordersProductCard
              key={product.handle}
              slug={slug}
              product={product}
              previewMode={previewMode}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      )}

      <div
        className={`bd-section-footer${
          variant === "sale" ? " bd-section-footer--cta-nav" : " bd-section-footer--cta-only"
        }`}
      >
        <div className="bd-section-footer__cta">
          {previewMode ? (
            <span className="bd-btn bd-btn--outline">
              <span className="bd-btn__text">{data.ctaLabel}</span>
            </span>
          ) : (
            <Link href={ctaHref} className="bd-btn bd-btn--outline">
              <span className="bd-btn__text">{data.ctaLabel}</span>
            </Link>
          )}
        </div>

        {variant === "sale" ? (
          <div className="bd-slider-nav">
            <button
              type="button"
              className="bd-go"
              aria-label="Previous sale items"
              onClick={() => scrollSlider(-1)}
            >
              <BordersArrowIcon direction="left" />
            </button>
            <button
              type="button"
              className="bd-go"
              aria-label="Next sale items"
              onClick={() => scrollSlider(1)}
            >
              <BordersArrowIcon direction="right" />
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/* ==========================================================================
   SECTION 15: Goes Well Together — Shop The Look (Sticky Arch + 2-Col Grid)
   ========================================================================== */
export function BordersShopTheLook({
  slug,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  previewMode?: boolean;
  onQuickAdd?: (handle: string, quantity?: number) => void;
}) {
  const data = BORDERS_STAGE1_DATA.shopTheLook;
  const catalogHref = `/s/${encodeURIComponent(slug)}/catalog`;

  return (
    <section className="bd-section">
      <div className="bd-section-heading">
        <h2 className="bd-section-heading__title">{data.heading}</h2>
      </div>

      <div className="bd-stl">
        {/* Left Sticky Arched Photo */}
        <div className="bd-stl__media-col">
          <div className="bd-stl__sticky">
            <div className="bd-stl__img-box bd-shape--arch-top">
              <img src={data.image} alt={data.overlayHeading} loading="lazy" />
              <div className="bd-stl__overlay">
                <span className="bd-stl__overlay-text">
                  {data.overlayHeading}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right 2-Col Product Grid */}
        <div className="bd-stl__products-col">
          <div className="bd-product-grid bd-product-grid--2">
            {data.products.map((product) => (
              <BordersProductCard
                key={`stl-${product.handle}`}
                slug={slug}
                product={product}
                previewMode={previewMode}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="bd-section-footer bd-section-footer--cta-only">
        <div className="bd-section-footer__cta">
          {previewMode ? (
            <span className="bd-btn bd-btn--outline">
              <span className="bd-btn__text">{data.ctaLabel}</span>
            </span>
          ) : (
            <Link href={catalogHref} className="bd-btn bd-btn--outline">
              <span className="bd-btn__text">{data.ctaLabel}</span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
