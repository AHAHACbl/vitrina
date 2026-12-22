"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { CAMELLIA_DATA } from "./camelliaData";
import { CamelliaArrowRight, CamelliaCheckIcon } from "./CamelliaIcons";

/* ==========================================================================
   BUNDLE BUILDER (Section 4 — Interactive 4-Item Package Selector)
   ========================================================================== */
export function CamelliaBundleBuilder({
  slug,
  previewMode = false,
  onAddBundle,
}: {
  slug: string;
  previewMode?: boolean;
  onAddBundle: (handles: string[]) => void;
}) {
  const data = CAMELLIA_DATA.bundleProducts;
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  // Start with first 2 curated pieces selected for immediate interactive richness (user can toggle all 4)
  const [selected, setSelected] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    data.items.forEach((it, idx) => {
      init[it.handle] = idx < 2;
    });
    return init;
  });

  const [variantIdxMap, setVariantIdxMap] = useState<Record<string, number>>(
    () => {
      const init: Record<string, number> = {};
      data.items.forEach((it) => {
        init[it.handle] = 0;
      });
      return init;
    },
  );

  const [errorMsg, setErrorMsg] = useState("");
  const [addedPulse, setAddedPulse] = useState(false);

  const selectedHandles = data.items
    .filter((it) => selected[it.handle])
    .map((it) => it.handle);

  const totalUsd = data.items.reduce((sum, it) => {
    if (!selected[it.handle]) return sum;
    const vIdx = variantIdxMap[it.handle] ?? 0;
    const opt = it.options[vIdx] ?? it.options[0];
    return sum + (opt?.priceNum ?? 0);
  }, 0);

  function toggleItem(handle: string) {
    setErrorMsg("");
    setSelected((prev) => ({ ...prev, [handle]: !prev[handle] }));
  }

  function handleSubmitBundle() {
    if (previewMode) return;
    if (selectedHandles.length === 0) {
      setErrorMsg("Please select at least one item to add to the bundle.");
      return;
    }
    setErrorMsg("");
    onAddBundle(selectedHandles);
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1400);
  }

  return (
    <section className="cm-sec cm-scheme-3 cm-bundle">
      <div
        className="cm-topo"
        style={
          {
            "--cm-topo-color": "#1a1a1a",
            "--cm-topo-url": `url(${data.blobArtwork})`,
          } as React.CSSProperties
        }
        aria-hidden="true"
      />

      <div className="cm-container">
        <div className="cm-bundle__grid">
          {/* Left Column: Checklist + Live Summary */}
          <div className="cm-bundle__content">
            <header className="cm-bundle__head">
              <strong className="cm-bundle__eyebrow">{data.eyebrow}</strong>
              <h2 className="cm-h3">{data.heading}</h2>
              <p className="cm-body-lg" style={{ color: "#989898" }}>
                {data.description}
              </p>
            </header>

            <div className="cm-bundle__list">
              {data.items.map((item) => {
                const isChecked = Boolean(selected[item.handle]);
                const vIdx = variantIdxMap[item.handle] ?? 0;
                const activeOpt = item.options[vIdx] ?? item.options[0];
                const prodHref = `${baseHref}/products/${encodeURIComponent(item.handle)}`;

                return (
                  <article
                    key={item.handle}
                    className={`cm-bundle-row${
                      isChecked ? "" : " cm-bundle-row--unchecked"
                    }`}
                  >
                    <div className="cm-bundle-row__left">
                      {previewMode ? (
                        <span className="cm-bundle-row__thumb">
                          <img src={item.image} alt={item.title} loading="lazy" />
                        </span>
                      ) : (
                        <Link href={prodHref} className="cm-bundle-row__thumb">
                          <img src={item.image} alt={item.title} loading="lazy" />
                        </Link>
                      )}

                      <div className="cm-bundle-row__meta">
                        <span style={{ fontSize: "12px", color: "#989898" }}>
                          {item.vendor}
                        </span>
                        {previewMode ? (
                          <span className="cm-bundle-row__title">{item.title}</span>
                        ) : (
                          <Link href={prodHref} className="cm-bundle-row__title">
                            {item.title}
                          </Link>
                        )}

                        <div className="cm-bundle-row__select-wrap">
                          <select
                            className="vitrina-select cm-bundle-row__select"
                            aria-label={`Select option for ${item.title}`}
                            value={vIdx}
                            onChange={(e) =>
                              setVariantIdxMap((prev) => ({
                                ...prev,
                                [item.handle]: Number(e.target.value),
                              }))
                            }
                          >
                            {item.options.map((opt, idx) => (
                              <option key={opt.label} value={idx}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            size={12}
                            className="cm-bundle-row__select-arrow"
                          />
                        </div>

                        {activeOpt ? (
                          <span style={{ fontSize: "11px", color: "#a6a6a6" }}>
                            {activeOpt.shortLabel} | {activeOpt.unitPrice}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="cm-bundle-row__right">
                      <div className="cm-bundle-row__price">
                        <div>{activeOpt?.priceFormatted ?? "$0.00"}</div>
                        {item.compareAtPrice ? (
                          <s style={{ fontSize: "12px", color: "#777777" }}>
                            {item.compareAtPrice}
                          </s>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isChecked}
                        aria-label={`Select ${item.title} for bundle`}
                        className={`cm-bundle-row__check${
                          isChecked ? " cm-bundle-row__check--active" : ""
                        }`}
                        onClick={() => toggleItem(item.handle)}
                      >
                        {isChecked ? <CamelliaCheckIcon size={10} /> : null}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="cm-bundle__footer">
              <div className="cm-bundle__summary">
                <span>Total Items({selectedHandles.length})</span>
                <strong style={{ fontSize: "18px", fontWeight: 600 }}>
                  ${totalUsd.toFixed(2)}
                </strong>
              </div>

              <button
                type="button"
                className="cm-btn cm-btn--full"
                onClick={handleSubmitBundle}
              >
                <span>
                  {addedPulse
                    ? `Added ${selectedHandles.length} Items to Bag`
                    : data.ctaLabel}
                </span>
              </button>

              {errorMsg ? (
                <p
                  role="alert"
                  style={{
                    fontSize: "12px",
                    color: "#f8527b",
                    textAlign: "center",
                  }}
                >
                  {errorMsg}
                </p>
              ) : null}
            </div>
          </div>

          {/* Right Column: Editorial Lifestyle Photo */}
          <div className="cm-bundle__media">
            <img
              src={data.lifestyleImage}
              alt="Nuvia curated skincare package"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   FEATURE TABS (Section 6 — Hydrate / Brighten / Review / Repair)
   ========================================================================== */
export function CamelliaFeatureTabs() {
  const data = CAMELLIA_DATA.featureTabs;
  const [activeIdx, setActiveIdx] = useState(0);
  const current = data.tabs[activeIdx] ?? data.tabs[0];

  if (!current) return null;

  return (
    <section className="cm-sec cm-scheme-3 cm-ftabs">
      <div className="cm-container">
        <header className="cm-sec-head">
          <span className="cm-tagline-pill">{data.tagline}</span>
          <h2 className="cm-h4">{data.heading}</h2>
          <p className="cm-sec-head__desc">{data.description}</p>
        </header>

        <nav className="cm-ftabs__nav" aria-label="Skincare essentials">
          <div className="cm-ftabs__list" role="tablist">
            {data.tabs.map((tab, idx) => (
              <button
                key={tab.tabLabel}
                type="button"
                role="tab"
                aria-selected={idx === activeIdx}
                className={`cm-ftabs__btn${
                  idx === activeIdx ? " cm-ftabs__btn--active" : ""
                }`}
                onClick={() => setActiveIdx(idx)}
              >
                {tab.tabLabel}
              </button>
            ))}
          </div>
        </nav>

        <div className="cm-ftabs__panel" role="tabpanel">
          {/* Left Column: Active Ingredient Heading & Bio Narrative */}
          <div className="cm-ftabs__col-left">
            <h3 className="cm-h2">
              {current.headingLines[0]}
              <br />
              {current.headingLines[1]}
            </h3>
            <p style={{ fontSize: "15px", color: "#fcfcfc", fontWeight: 500 }}>
              {current.sublabel}
            </p>
            <p className="cm-body-lg" style={{ color: "#989898" }}>
              {current.body}
            </p>
          </div>

          {/* Center Column: Floating Studio Cutout with Magenta Glow */}
          <div className="cm-ftabs__media">
            <div className="cm-ftabs__glow" aria-hidden="true" />
            <img
              key={current.image}
              src={current.image}
              alt={current.tabLabel}
              className="cm-ftabs__img"
              loading="lazy"
            />
          </div>

          {/* Right Column: Role 01-04 & Clinical Specs Table */}
          <div className="cm-ftabs__col-right">
            <p style={{ fontSize: "14px", color: "#a6a6a6" }}>
              {current.roleLabel}
            </p>
            <h4 className="cm-h5">{current.roleTitle}</h4>
            <p style={{ fontSize: "14px", lineHeight: 1.55, color: "#989898" }}>
              {current.roleDesc}
            </p>

            <div className="cm-ftabs__specs">
              {current.specs.map((spec) => (
                <div key={spec.label} className="cm-ftabs__spec-row">
                  <span className="cm-ftabs__spec-label">{spec.label}</span>
                  <span className="cm-ftabs__spec-val">{spec.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   COLLECTION LIST (Section 7 — Explore the collection)
   ========================================================================== */
export function CamelliaCollectionList({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = CAMELLIA_DATA.collectionList;
  const [mobileTabIdx, setMobileTabIdx] = useState(0);
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  return (
    <section className="cm-sec cm-scheme-2">
      <div className="cm-container">
        <header className="cm-sec-head">
          <h2 className="cm-h4">{data.heading}</h2>
          <p className="cm-sec-head__desc">{data.description}</p>
        </header>

        {/* Mobile Tab Strip */}
        <div className="cm-collist__tabs" role="tablist">
          {data.columns.map((col, idx) => (
            <button
              key={col.title}
              type="button"
              role="tab"
              aria-selected={idx === mobileTabIdx}
              className={`cm-collist__tab${
                idx === mobileTabIdx ? " cm-collist__tab--active" : ""
              }`}
              onClick={() => setMobileTabIdx(idx)}
            >
              {col.title}
            </button>
          ))}
        </div>

        <div className="cm-collist__grid">
          {data.columns.map((col, colIdx) => (
            <div
              key={col.title}
              className={
                colIdx === mobileTabIdx
                  ? ""
                  : "cm-collist__col--hidden-mobile"
              }
            >
              {previewMode ? (
                <h3 className="cm-h5 cm-collist__col-title">{col.title}</h3>
              ) : (
                <Link
                  href={`${baseHref}/collections/${encodeURIComponent(col.collectionSlug)}`}
                  className="cm-h5 cm-collist__col-title"
                >
                  {col.title}
                </Link>
              )}

              <div>
                {col.items.map((item) => {
                  const prodHref = `${baseHref}/products/${encodeURIComponent(item.handle)}`;
                  const inner = (
                    <>
                      <div className="cm-collist__row-thumb">
                        <img src={item.image} alt={item.title} loading="lazy" />
                      </div>
                      <div className="cm-collist__row-info">
                        <div className="cm-collist__row-name">{item.title}</div>
                        <div className="cm-collist__row-price">
                          <strong>{item.price}</strong>
                          {item.compareAtPrice ? (
                            <s style={{ opacity: 0.7 }}>{item.compareAtPrice}</s>
                          ) : null}
                          <span>|</span>
                          <span style={{ textTransform: "uppercase" }}>
                            {item.unitPrice}
                          </span>
                        </div>
                      </div>
                      <span className="cm-collist__row-arrow" aria-hidden="true">
                        <CamelliaArrowRight size={15} />
                      </span>
                      <div className="cm-collist__float" aria-hidden="true">
                        <img src={item.image} alt="" loading="lazy" />
                      </div>
                    </>
                  );

                  return previewMode ? (
                    <div key={item.handle} className="cm-collist__row">
                      {inner}
                    </div>
                  ) : (
                    <Link
                      key={item.handle}
                      href={prodHref}
                      className="cm-collist__row"
                    >
                      {inner}
                    </Link>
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
   SHOP BY CONCERN (Section 8 — 5 Tall Portrait Cards with Hover Icon Pills)
   ========================================================================== */
export function CamelliaShopByConcern({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const data = CAMELLIA_DATA.shopByConcern;
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  return (
    <section className="cm-sec cm-scheme-3 cm-concern">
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

      <div className="cm-container" style={{ position: "relative", zIndex: 2 }}>
        <header className="cm-sec-head">
          <h2 className="cm-h4">{data.heading}</h2>
          <p className="cm-sec-head__desc">{data.description}</p>
        </header>

        <div className="cm-concern__track">
          {data.cards.map((card) => {
            const href = `${baseHref}/collections/${encodeURIComponent(card.collectionSlug)}`;
            const body = (
              <>
                <img
                  src={card.image}
                  alt={card.title}
                  className="cm-concern-card__bg"
                  loading="lazy"
                />
                <div className="cm-concern-card__scrim" aria-hidden="true" />
                <div className="cm-concern-card__body">
                  <div>
                    <div className="cm-concern-card__eyebrow">{card.eyebrow}</div>
                    <h3 className="cm-concern-card__title">{card.title}</h3>
                  </div>

                  <div className="cm-concern-card__tips">
                    {card.tips.map((tip) => (
                      <div key={tip.title} className="cm-concern-tip">
                        <span className="cm-concern-tip__icon" aria-hidden="true">
                          <img
                            src={tip.defaultIcon}
                            alt=""
                            className="cm-concern-tip__icon-default"
                            loading="lazy"
                          />
                          <img
                            src={tip.hoverIcon}
                            alt=""
                            className="cm-concern-tip__icon-hover"
                            loading="lazy"
                          />
                        </span>
                        <span>{tip.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            );

            return previewMode ? (
              <div key={card.title} className="cm-concern-card">
                {body}
              </div>
            ) : (
              <Link key={card.title} href={href} className="cm-concern-card">
                {body}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
