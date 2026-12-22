"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ChevronDown, MoveHorizontal, Plus, X } from "lucide-react";
import { BASS_STAGE1_DATA } from "./bassData";
import { BassProductCard } from "./BassHeroAndCatalog";

/* ==========================================================================
   13. STATS SECTION (CRISP WHITE — "BY THE NUMBERS")
   ========================================================================== */
export function BassStatsSection() {
  const data = BASS_STAGE1_DATA.stats;

  return (
    <section className="bs-stats bs-scheme-3">
      <div className="bs-container">
        <div className="bs-stats__head">
          <p className="bs-type-subheading" style={{ color: "#d9480f" }}>
            {data.eyebrow}
          </p>
          <h2 className="bs-type-section-heading">{data.heading}</h2>
        </div>

        <ul className="bs-stats__list" role="list">
          {data.items.map((item) => (
            <li key={item.label} className="bs-stats__item">
              <p className="bs-type-display bs-stats__value">
                <span>{item.value}</span>
                {item.affix ? <span className="bs-stats__affix">{item.affix}</span> : null}
              </p>
              <p className="bs-type-body bs-stats__label">{item.label}</p>
              <p className="bs-type-caption bs-stats__desc">{item.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ==========================================================================
   14. WORKS WITH PARTNER LOGO MARQUEE
   ========================================================================== */
export function BassWorksWith() {
  const data = BASS_STAGE1_DATA.worksWith;

  return (
    <section className="bs-logos bs-scheme-1" aria-label={data.heading}>
      <div className="bs-container">
        <p className="bs-type-subheading bs-logos__heading">{data.heading}</p>
      </div>

      <div className="bs-logos__marquee">
        <div className="bs-logos__track">
          {[0, 1].map((rep) => (
            <div className="bs-logos__cycle" key={rep} aria-hidden={rep > 0}>
              {data.brands.map((brand) => (
                <div key={`${rep}-${brand.name}`} className="bs-logos__card">
                  <img src={brand.image} alt={brand.name} loading="lazy" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   15. COMPARISON TABLE ("WHICH BASS IS YOURS?")
   ========================================================================== */
export function BassComparisonTable({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = BASS_STAGE1_DATA.comparison;
  const ctaHref = `/s/${encodeURIComponent(slug)}/collections/${encodeURIComponent(data.ctaCollection)}`;

  return (
    <section className="bs-compare bs-scheme-2">
      <div className="bs-container">
        <div className="bs-compare__head">
          <p className="bs-type-subheading" style={{ color: "#ff5a1f" }}>
            {data.eyebrow}
          </p>
          <h2 className="bs-type-section-heading">{data.heading}</h2>
        </div>

        <div className="bs-compare__scroller">
          <table className="bs-compare__table">
            <thead>
              <tr>
                <th scope="col" className="bs-compare__corner">
                  <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>
                    Spec
                  </span>
                </th>
                {data.columns.map((col) => (
                  <th
                    key={col.handle}
                    scope="col"
                    className={`bs-compare__th${col.highlight ? " is-highlight" : ""}`}
                  >
                    {previewMode ? (
                      <span>{col.title}</span>
                    ) : (
                      <Link
                        href={`/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(col.handle)}`}
                        style={{ textDecoration: "none" }}
                      >
                        {col.title}
                      </Link>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.feature}>
                  <th scope="row" className="bs-compare__feature">
                    <span>{row.feature}</span>
                    {"detail" in row && row.detail ? (
                      <span className="bs-compare__detail">{row.detail}</span>
                    ) : null}
                  </th>
                  {row.values.map((val, colIdx) => {
                    const isHl = Boolean(data.columns[colIdx]?.highlight);
                    return (
                      <td
                        key={`${row.feature}-${colIdx}`}
                        className={`bs-compare__cell${isHl ? " is-highlight" : ""}`}
                      >
                        {typeof val === "boolean" ? (
                          val ? (
                            <span
                              aria-label="Yes"
                              style={{
                                display: "inline-grid",
                                placeItems: "center",
                                width: "22px",
                                height: "22px",
                                borderRadius: "999px",
                                background: "#fafafa",
                                color: "#0b0b0c",
                              }}
                            >
                              <Check size={13} strokeWidth={2.5} />
                            </span>
                          ) : (
                            <span
                              aria-label="No"
                              style={{
                                display: "inline-grid",
                                placeItems: "center",
                                width: "22px",
                                height: "22px",
                                borderRadius: "999px",
                                border: "1px solid rgba(250, 250, 250, 0.36)",
                                color: "rgba(250, 250, 250, 0.5)",
                              }}
                            >
                              <X size={12} strokeWidth={2} />
                            </span>
                          )
                        ) : (
                          val
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bs-compare__actions">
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
   16. PRE-ORDER SPOTLIGHT ("THE LOW END IS ALMOST HERE" — BASS SUB)
   ========================================================================== */
export function BassPreorderSpotlight({
  slug,
  previewMode = false,
  onQuickAdd,
}: {
  slug: string;
  previewMode?: boolean;
  onQuickAdd: (handle: string) => void;
}) {
  const data = BASS_STAGE1_DATA.preorderSpotlight;
  const subHref = `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(data.product.handle)}`;

  return (
    <section className="bs-spotlight bs-scheme-1">
      <div className="bs-spotlight__content">
        <h2 className="bs-type-display bs-spotlight__heading">
          <span style={{ display: "block" }}>{data.headingLine1}</span>
          <span style={{ display: "block", marginTop: "6px" }}>
            {data.headingLine2Plain}
            <em className="bs-spotlight__ribbon">{data.headingLine2Highlight}</em>
          </span>
        </h2>

        <p className="bs-type-body bs-spotlight__body">{data.body}</p>

        <div>
          {previewMode ? (
            <span className="bs-btn-primary">{data.ctaLabel}</span>
          ) : (
            <Link href={subHref} className="bs-btn-primary">
              {data.ctaLabel}
            </Link>
          )}
        </div>
      </div>

      <div className="bs-spotlight__stage">
        <img src={data.bgImage} alt="" aria-hidden="true" className="bs-spotlight__stage-bg" loading="lazy" />
        <div className="bs-spotlight__stage-scrim" aria-hidden="true" />
        <div className="bs-spotlight__card-wrap">
          <BassProductCard
            slug={slug}
            product={data.product}
            previewMode={previewMode}
            onQuickAdd={onQuickAdd}
          />
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   17. INTERACTIVE AUDIO BUNDLE BUILDER ("BETTER TOGETHER")
   ========================================================================== */
export function BassBundleBuilder({
  slug,
  previewMode = false,
  onAddBundle,
}: {
  slug: string;
  previewMode?: boolean;
  onAddBundle: (handles: string[]) => void;
}) {
  const data = BASS_STAGE1_DATA.bundleBuilder;
  const [included, setIncluded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(data.items.map((it) => [it.handle, it.defaultIncluded])),
  );
  const [selectedOpt, setSelectedOpt] = useState<Record<string, number>>(() =>
    Object.fromEntries(data.items.map((it) => [it.handle, 0])),
  );
  const [bundleAdded, setBundleAdded] = useState(false);

  const calc = useMemo(() => {
    const activeItems = data.items.filter((it) => included[it.handle]);
    const originalTotal = activeItems.reduce((sum, it) => sum + it.priceNum, 0);
    const qualifies = activeItems.length >= 2;
    const savings = qualifies ? originalTotal * (data.discountPercent / 100) : 0;
    const finalTotal = originalTotal - savings;
    return {
      activeItems,
      count: activeItems.length,
      totalSlots: data.items.length,
      originalTotal,
      savings,
      finalTotal,
      qualifies,
    };
  }, [data.items, data.discountPercent, included]);

  const leftItems = data.items.slice(0, 2);
  const rightItems = data.items.slice(2, 4);

  function renderBundleItem(item: (typeof data.items)[number]) {
    const isOn = Boolean(included[item.handle]);
    const optIdx = selectedOpt[item.handle] ?? 0;
    const opt = item.options[optIdx] ?? item.options[0]!;
    const prodHref = `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(item.handle)}`;

    return (
      <div key={item.handle} className={`bs-bundle__card${isOn ? "" : " is-excluded"}`}>
        <div className="bs-bundle__card-img">
          <img src={opt.image} alt={`${item.title} in ${opt.label}`} loading="lazy" />
        </div>

        <div className="bs-bundle__card-body">
          <div className="bs-bundle__card-head">
            <div>
              {previewMode ? (
                <p className="bs-type-secondary-heading" style={{ fontSize: "16px" }}>
                  {item.title}
                </p>
              ) : (
                <Link
                  href={prodHref}
                  className="bs-type-secondary-heading"
                  style={{ fontSize: "16px", textDecoration: "none" }}
                >
                  {item.title}
                </Link>
              )}
              <p className="bs-type-caption bs-muted">{item.price}</p>
            </div>

            <button
              type="button"
              className={`bs-bundle__toggle${isOn ? " is-on" : ""}`}
              aria-pressed={isOn}
              onClick={() =>
                setIncluded((prev) => ({
                  ...prev,
                  [item.handle]: !prev[item.handle],
                }))
              }
            >
              {isOn ? <Check size={11} strokeWidth={2.5} /> : <Plus size={11} strokeWidth={2.5} />}
              <span>{isOn ? "Included" : "Removed"}</span>
            </button>
          </div>

          <div style={{ display: "grid", gap: "5px" }}>
            <span className="bs-type-subheading bs-muted" style={{ fontSize: "10px" }}>
              Color
            </span>
            {item.options.length > 1 ? (
              <div className="bs-bundle__select-wrap">
                <select
                  className="vitrina-select bs-bundle__select"
                  aria-label={`${item.title} color`}
                  value={optIdx}
                  onChange={(e) =>
                    setSelectedOpt((prev) => ({
                      ...prev,
                      [item.handle]: Number(e.target.value),
                    }))
                  }
                >
                  {item.options.map((o, idx) => (
                    <option key={o.label} value={idx}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="bs-bundle__select-icon" />
              </div>
            ) : (
              <span className="bs-type-caption" style={{ color: "#d4d4d8" }}>
                {opt.label}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  function handleAddBundle() {
    if (previewMode || calc.count === 0) return;
    onAddBundle(calc.activeItems.map((it) => it.handle));
    setBundleAdded(true);
    window.setTimeout(() => setBundleAdded(false), 1500);
  }

  return (
    <section className="bs-bundle bs-scheme-2">
      <div className="bs-container">
        <div className="bs-bundle__intro">
          <h2 className="bs-type-section-heading">{data.heading}</h2>
          <p className="bs-type-body bs-muted">{data.body}</p>
        </div>

        <div className="bs-bundle__grid">
          <div className="bs-bundle__col">{leftItems.map(renderBundleItem)}</div>

          {/* Center Sticky Summary Card */}
          <aside className="bs-bundle__summary" aria-label="Bundle summary">
            <span className="bs-bundle__summary-badge">
              Save {data.discountPercent}% on 2+ pieces
            </span>
            <h3 className="bs-type-secondary-heading">{data.summaryTitle}</h3>

            <div className="bs-bundle__rows">
              <div className="bs-bundle__row">
                <span className="bs-muted">Pieces selected</span>
                <span className="bs-type-caption">
                  {calc.count} / {calc.totalSlots}
                </span>
              </div>
              <div className="bs-bundle__row">
                <span className="bs-muted">Original price</span>
                <span className="bs-type-caption">${calc.originalTotal.toFixed(2)}</span>
              </div>
              <div className="bs-bundle__row bs-bundle__row--save">
                <span>You save</span>
                <span>
                  {calc.qualifies ? `-$${calc.savings.toFixed(2)} (${data.discountPercent}%)` : "—"}
                </span>
              </div>
            </div>

            <div className="bs-bundle__row bs-bundle__row--total">
              <span>Your total</span>
              <span>${calc.finalTotal.toFixed(2)}</span>
            </div>

            <button
              type="button"
              className="bs-btn-primary bs-btn--full"
              disabled={calc.count === 0}
              onClick={handleAddBundle}
            >
              {bundleAdded
                ? `Added ${calc.count} pieces to cart`
                : calc.count === 0
                  ? "Select at least 1 piece"
                  : data.ctaLabel}
            </button>
          </aside>

          <div className="bs-bundle__col">{rightItems.map(renderBundleItem)}</div>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   18. BEFORE / AFTER FINISH COMPARATOR ("CARBON OR BONE")
   ========================================================================== */
export function BassBeforeAfter({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = BASS_STAGE1_DATA.beforeAfter;
  const [pct, setPct] = useState(50);
  const ctaHref = `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(data.ctaHandle)}`;

  return (
    <section className="bs-ba bs-scheme-1">
      <div className="bs-container bs-ba__inner">
        <div className="bs-ba__frame">
          <img
            src={data.afterImage}
            alt={data.afterLabel}
            className="bs-ba__img"
            loading="lazy"
          />

          <div
            className="bs-ba__before-layer"
            style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}
          >
            <img
              src={data.beforeImage}
              alt={data.beforeLabel}
              className="bs-ba__img"
              loading="lazy"
            />
          </div>

          <span className="bs-ba__label bs-ba__label--before">{data.beforeLabel}</span>
          <span className="bs-ba__label bs-ba__label--after">{data.afterLabel}</span>

          <div className="bs-ba__divider" style={{ left: `${pct}%` }} aria-hidden="true">
            <span className="bs-ba__handle">
              <MoveHorizontal size={18} strokeWidth={1.8} />
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            value={pct}
            aria-label={`${data.beforeLabel} vs ${data.afterLabel}`}
            className="bs-ba__range"
            onChange={(e) => setPct(Number(e.target.value))}
          />
        </div>

        <div className="bs-ba__content">
          <h2 className="bs-type-display bs-type-display--bold">{data.heading}</h2>
          <p className="bs-type-body bs-muted" style={{ maxWidth: "420px" }}>
            {data.body}
          </p>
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
   19. TESTIMONIALS SLIDER (CRISP WHITE — "RATED BY THE PEOPLE WHO LISTEN")
   ========================================================================== */
export function BassReviewsSlider({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = BASS_STAGE1_DATA.reviews;
  const railRef = useRef<HTMLOListElement | null>(null);
  const [pct, setPct] = useState(50);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    const onScroll = () => {
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) {
        setPct(100);
        return;
      }
      setPct(Math.max(25, Math.min(100, 25 + (el.scrollLeft / max) * 75)));
    };
    onScroll();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  function step(dir: -1 | 1) {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(300, el.clientWidth * 0.6), behavior: "smooth" });
  }

  return (
    <section className="bs-reviews bs-scheme-3">
      <div className="bs-container">
        <div className="bs-reviews__head">
          <h2 className="bs-type-subheading">{data.heading}</h2>
          <p className="bs-reviews__score bs-type-caption">
            <span className="bs-reviews__score-val">{data.score}</span>
            <span>{data.subtitle}</span>
          </p>
        </div>

        <ol ref={railRef} className="bs-reviews__rail" role="list">
          {data.items.map((rev) => {
            const href = `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(rev.productHandle)}`;
            return (
              <li key={rev.author} className="bs-review-card">
                <span className="bs-review-card__stars" aria-label={`${rev.stars} out of 5 stars`}>
                  {"★".repeat(rev.stars)}
                  {"☆".repeat(5 - rev.stars)}
                </span>
                <h3 className="bs-type-secondary-heading">{rev.title}</h3>
                <blockquote className="bs-review-card__quote">{rev.quote}</blockquote>

                <footer className="bs-review-card__author">
                  <span className="bs-review-card__thumb">
                    <img src={rev.productImage} alt={rev.productTitle} loading="lazy" />
                  </span>
                  <span className="bs-type-body" style={{ fontWeight: 500 }}>
                    {rev.author}
                  </span>
                  <span className="bs-type-caption bs-muted">{rev.meta}</span>
                  {previewMode ? (
                    <span className="bs-type-caption bs-review-card__prod-link">
                      {rev.productTitle}
                    </span>
                  ) : (
                    <Link href={href} className="bs-type-caption bs-review-card__prod-link">
                      {rev.productTitle}
                    </Link>
                  )}
                </footer>
              </li>
            );
          })}
        </ol>

        <div className="bs-reviews__controls">
          <button
            type="button"
            className="bs-arrow-btn"
            aria-label="Previous reviews"
            onClick={() => step(-1)}
          >
            <ArrowLeft size={15} strokeWidth={1.6} />
          </button>
          <span className="bs-reviews__progress" aria-hidden="true">
            <span className="bs-reviews__progress-fill" style={{ width: `${pct}%` }} />
          </span>
          <button
            type="button"
            className="bs-arrow-btn"
            aria-label="Next reviews"
            onClick={() => step(1)}
          >
            <ArrowRight size={15} strokeWidth={1.6} />
          </button>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   20. SUPPORT FAQ SECTION ("QUESTIONS, ANSWERED.")
   ========================================================================== */
export function BassFaqSection() {
  const data = BASS_STAGE1_DATA.faq;
  const [openKey, setOpenKey] = useState<string | null>("Sound and setup-0");

  return (
    <section className="bs-faq bs-scheme-1">
      <div className="bs-container bs-container--content">
        <div className="bs-faq__head">
          <p className="bs-type-subheading" style={{ color: "#ff5a1f" }}>
            {data.eyebrow}
          </p>
          <h2 className="bs-type-section-heading">{data.heading}</h2>
        </div>

        <div className="bs-faq__groups">
          {data.groups.map((group) => (
            <div key={group.title} className="bs-faq__group">
              <h3 className="bs-type-subheading bs-faq__topic">{group.title}</h3>

              <div>
                {group.items.map((item, idx) => {
                  const key = `${group.title}-${idx}`;
                  const isOpen = openKey === key;
                  return (
                    <div key={item.q} className={`bs-faq__item${isOpen ? " is-open" : ""}`}>
                      <button
                        type="button"
                        className="bs-faq__trigger"
                        aria-expanded={isOpen}
                        onClick={() => setOpenKey(isOpen ? null : key)}
                      >
                        <span className="bs-type-caption">{item.q}</span>
                        <Plus size={16} strokeWidth={1.6} className="bs-faq__plus" />
                      </button>
                      {isOpen ? (
                        <div className="bs-faq__answer bs-type-body">
                          <p>{item.a}</p>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   21. BLOG POSTS (STICKY SPLIT + TUCKED 32px BOTTOM RADIUS OVER FOOTER)
   ========================================================================== */
export function BassBlogPosts({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const posts = BASS_STAGE1_DATA.blogPosts;
  const featured = posts[0]!;
  const secondary = posts.slice(1);
  const journalHref = `/s/${encodeURIComponent(slug)}/pages/journal`;

  return (
    <section className="bs-blog-wrap bs-scheme-1" aria-label="Bass Journal">
      <div className="bs-container">
        <div className="bs-blog__split">
          {/* Left Sticky Featured Article */}
          <article className="bs-blog__featured">
            {previewMode ? (
              <div className="bs-blog__media">
                <img src={featured.image} alt={featured.imageAlt} loading="lazy" />
              </div>
            ) : (
              <Link href={journalHref} className="bs-blog__media" aria-label={featured.title}>
                <img src={featured.image} alt={featured.imageAlt} loading="lazy" />
              </Link>
            )}

            <div className="bs-blog__meta">
              <time dateTime={featured.isoDate} className="bs-type-caption bs-muted">
                {featured.date}
              </time>
              <h3 className="bs-type-page-title">
                {previewMode ? (
                  <span>{featured.title}</span>
                ) : (
                  <Link href={journalHref} className="bs-blog__title-link">
                    {featured.title}
                  </Link>
                )}
              </h3>
              <p className="bs-type-body bs-muted">{featured.excerpt}</p>
              {previewMode ? (
                <span className="bs-blog__read-more">Read more</span>
              ) : (
                <Link href={journalHref} className="bs-blog__read-more">
                  Read more
                </Link>
              )}
            </div>
          </article>

          {/* Right Stacked Journal Cards */}
          <div className="bs-blog__list">
            {secondary.map((post) => (
              <article key={post.slug} className="bs-blog__card">
                {previewMode ? (
                  <div className="bs-blog__media">
                    <img src={post.image} alt={post.imageAlt} loading="lazy" />
                  </div>
                ) : (
                  <Link href={journalHref} className="bs-blog__media" aria-label={post.title}>
                    <img src={post.image} alt={post.imageAlt} loading="lazy" />
                  </Link>
                )}

                <div className="bs-blog__meta">
                  <time dateTime={post.isoDate} className="bs-type-caption bs-muted">
                    {post.date}
                  </time>
                  <h3 className="bs-type-page-title">
                    {previewMode ? (
                      <span>{post.title}</span>
                    ) : (
                      <Link href={journalHref} className="bs-blog__title-link">
                        {post.title}
                      </Link>
                    )}
                  </h3>
                  <p className="bs-type-body bs-muted">{post.excerpt}</p>
                  {previewMode ? (
                    <span className="bs-blog__read-more">Read more</span>
                  ) : (
                    <Link href={journalHref} className="bs-blog__read-more">
                      Read more
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
