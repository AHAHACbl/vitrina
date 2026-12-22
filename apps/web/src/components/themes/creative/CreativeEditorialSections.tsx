"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { CREATIVE_STAGE1_DATA } from "./creativeData";

/* ==========================================================================
   6. SALE PROMO IMAGE BANNER ("Up to 40% off")
   ========================================================================== */
export function CreativeSaleBanner({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const b = CREATIVE_STAGE1_DATA.saleBanner;
  const href = `/s/${encodeURIComponent(slug)}${b.ctaHref}`;

  return (
    <section className="cr-sale-banner-wrap">
      <div className="cr-container">
        <div className="cr-sale-banner">
          <img
            src={b.image}
            alt={b.heading}
            className="cr-sale-banner__bg"
            loading="lazy"
          />
          <div className="cr-sale-banner__scrim" />
          <div className="cr-sale-banner__content">
            <p className="cr-sale-banner__heading">{b.heading}</p>
            <p className="cr-sale-banner__sub">{b.subheading}</p>
            <div style={{ marginTop: "6px" }}>
              {previewMode ? (
                <span className="cr-btn cr-btn--hollow-white">{b.ctaLabel}</span>
              ) : (
                <Link href={href} className="cr-btn cr-btn--hollow-white">
                  {b.ctaLabel}
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   7. MULTI-COLUMN ICONS (4 USP Items: 2x2 Desktop / Dot Carousel Mobile)
   ========================================================================== */
function UspSvg({ kind }: { kind: string }) {
  if (kind === "heart") {
    return (
      <svg viewBox="0 0 25 25" fill="none" aria-hidden="true">
        <path
          d="M12,21.932,2.2,11.84A5.667,5.667,0,0,1,1.113,5.233h0A5.839,5.839,0,0,1,10.4,3.746L12,5.205l1.6-1.459a5.84,5.84,0,0,1,9.287,1.487h0A5.669,5.669,0,0,1,21.8,11.84Z"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === "ship") {
    return (
      <svg viewBox="0 0 25 25" fill="none" aria-hidden="true">
        <path
          d="M.5,23.43c2.45.52,4.5-2,4.5-2a4.28,4.28,0,0,0,3.49,2,4.11,4.11,0,0,0,3.51-2,4.08,4.08,0,0,0,3.49,2,4.32,4.32,0,0,0,3.51-2s2.05,2.52,4.5,2"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="12.49" y1="18.5" x2="12.49" y2="9.39" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="22.99 11.39 12.49 9.39 1.99 11.39" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="21.98" y1="11.2" x2="19.76" y2="20.07" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="3" y1="11.2" x2="5.01" y2="19.33" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M18.49,10.54v-3a2,2,0,0,0-2-2h-8a2,2,0,0,0-2,2v3" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="14.99" y1="7.5" x2="9.99" y2="7.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M14.49,5.5V1A.5.5,0,0,0,14,.5H11a.5.5,0,0,0-.5.5V5.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="21.18 14.47 12.49 12.39 3.81 14.45" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "chat") {
    return (
      <svg viewBox="0 0 25 25" fill="none" aria-hidden="true">
        <path
          d="M9.42,17.58,7.5,19.5v-4h-6a1,1,0,0,1-1-1V1.5a1,1,0,0,1,1-1h18a1,1,0,0,1,1,1v7"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11.5,18.5a1,1,0,0,0,1,1h4l4,4v-4h2a1,1,0,0,0,1-1v-7a1,1,0,0,0-1-1h-10a1,1,0,0,0-1,1Z"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="4.5" y1="4" x2="16.5" y2="4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="4.5" y1="7" x2="16.5" y2="7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="14.5" y1="13.5" x2="20.5" y2="13.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="14.5" y1="16.5" x2="20.5" y2="16.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="4.5" y1="10" x2="9" y2="10" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 25 25" fill="none" aria-hidden="true">
      <path
        d="M7,.489a4.5,4.5,0,0,0-4.5,4.5v5a.5.5,0,0,0,.5.5H8a.5.5,0,0,0,.5-.5v-2a2,2,0,0,1,2-2h4a2,2,0,0,1,2,2v9.5a1,1,0,0,1-1,1H2.5a2,2,0,0,0-2,2v1a2,2,0,0,0,2,2h20a1,1,0,0,0,1-1V1.989A1.5,1.5,0,0,0,22,.489Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="5.499" y1="10.489" x2="5.499" y2="15.989" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="5.499" y1="14.489" x2="6.499" y2="14.489" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="19.999" cy="17.989" r="1.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="12.999" y1="3.489" x2="23.499" y2="3.489" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="0.499" y1="20.489" x2="15.499" y2="20.489" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CreativeMultiColumnIcons() {
  const items = CREATIVE_STAGE1_DATA.multiColumnIcons;
  const [mobIdx, setMobIdx] = useState(0);

  return (
    <section className="cr-usp">
      <div className="cr-container cr-container--small">
        {/* Desktop 2x2 Grid */}
        <div className="cr-usp__desktop">
          <div className="cr-usp__grid">
            {items.map((item) => (
              <div key={item.id} className="cr-usp__item">
                <span className="cr-usp__icon">
                  <UspSvg kind={item.icon} />
                </span>
                <h3 className="cr-usp__title">{item.title}</h3>
                <p className="cr-usp__body">{item.body}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Mobile Horizontal Peek Carousel (matches Live Creative 225px) */}
        <div className="cr-usp__mobile">
          <div className="cr-usp__mobile-track">
            {items.map((item) => (
              <div key={item.id} className="cr-usp__item cr-usp__mobile-card">
                <span className="cr-usp__icon">
                  <UspSvg kind={item.icon} />
                </span>
                <h3 className="cr-usp__title">{item.title}</h3>
                <p className="cr-usp__body">{item.body}</p>
              </div>
            ))}
          </div>
          <div className="cr-usp__dots" role="tablist" aria-label="Service highlights">
            {items.map((it, idx) => (
              <button
                key={it.id}
                type="button"
                role="tab"
                aria-selected={idx === mobIdx}
                aria-label={it.title}
                className={`cr-usp__dot${idx === mobIdx ? " cr-usp__dot--active" : ""}`}
                onClick={() => setMobIdx(idx)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   8. ALTERNATING IMAGE WITH TEXT EDITORIAL ("Favourite shirts" / "For all occasions")
   ========================================================================== */
export function CreativeEditorialRows({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const rows = CREATIVE_STAGE1_DATA.editorialRows;
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  return (
    <section className="cr-editorial">
      {rows.map((row, idx) => {
        const isReversed = idx % 2 === 1;
        const href = `${baseHref}${row.ctaHref}`;
        return (
          <div key={row.id} className="cr-container">
            <div
              className={`cr-editorial__row${isReversed ? " cr-editorial__row--reverse" : ""}`}
            >
              <div className="cr-editorial__media">
                <img src={row.image} alt={row.title} loading="lazy" />
              </div>

              <div className="cr-editorial__box">
                <h2 className="cr-editorial__title">{row.title}</h2>
                <p className="cr-editorial__body">{row.body}</p>
                <div style={{ marginTop: "6px" }}>
                  {previewMode ? (
                    <span className="cr-btn cr-btn--hollow">{row.ctaLabel}</span>
                  ) : (
                    <Link href={href} className="cr-btn cr-btn--hollow">
                      {row.ctaLabel}
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}

/* ==========================================================================
   10. 6-TILE COLLECTION LIST GRID (Tile #1 Autoplaying Video + 5 Photos)
   ========================================================================== */
export function CreativeCollectionList({
  slug,
  previewMode = false,
}: {
  slug: string;
  previewMode?: boolean;
}) {
  const tiles = CREATIVE_STAGE1_DATA.collectionList;
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  return (
    <section className="cr-collist" aria-label="Shop by collection">
      <div className="cr-container cr-container--small">
        <div className="cr-collist__grid">
          {tiles.map((tile) => {
            const inner = (
              <>
                <div className="cr-collist__media">
                  {tile.video ? (
                    <video
                      playsInline
                      autoPlay
                      loop
                      muted
                      poster={tile.image}
                      aria-label={tile.title}
                    >
                      <source src={tile.video} type="video/mp4" />
                    </video>
                  ) : (
                    <img src={tile.image} alt={tile.title} loading="lazy" />
                  )}
                </div>
                <div className="cr-collist__scrim" />
                <div className="cr-collist__content">
                  <h3 className="cr-collist__title">{tile.title}</h3>
                  <span className="cr-collist__cta">View collection</span>
                </div>
              </>
            );

            if (previewMode) {
              return (
                <div key={tile.key} className="cr-collist__tile">
                  {inner}
                </div>
              );
            }
            return (
              <Link
                key={tile.key}
                href={`${baseHref}${tile.href}`}
                className="cr-collist__tile"
              >
                {inner}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   11. INTERACTIVE STORE LOCATIONS & MAP VIEWER
   ========================================================================== */
export function CreativeStoreMap() {
  const stores = CREATIVE_STAGE1_DATA.stores;
  const [activeIdx, setActiveIdx] = useState(0);
  const current = stores[activeIdx] ?? stores[0];

  return (
    <section className="cr-map-sec" aria-label="Store locations">
      <div className="cr-container">
        <div className="cr-map__grid">
          {/* Left Accordion List */}
          <div className="cr-map__list">
            {stores.map((store, idx) => {
              const isOpen = idx === activeIdx;
              return (
                <div key={store.id} className="cr-map__entry">
                  <button
                    type="button"
                    className="cr-map__trigger"
                    aria-expanded={isOpen}
                    onClick={() => setActiveIdx(idx)}
                  >
                    <span className="cr-map__store-name">{store.name}</span>
                    <span
                      className="cr-map__plus"
                      style={{ opacity: isOpen ? 0 : 1 }}
                      aria-hidden="true"
                    >
                      <Plus size={16} strokeWidth={1.6} />
                    </span>
                  </button>

                  {isOpen ? (
                    <div className="cr-map__details">
                      <div className="cr-map__addr">
                        {store.addressLines.map((line) => (
                          <div key={line}>{line}</div>
                        ))}
                      </div>
                      <div className="cr-map__hours">
                        {store.hoursLines.map((line) => (
                          <div key={line}>{line}</div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* Right Synced Map Photo + Get Directions Pill */}
          <div className="cr-map__viewer">
            <img
              src={current.mapImage}
              alt={`${current.name} map`}
              loading="lazy"
            />
            <a
              href={current.directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cr-btn cr-btn--primary cr-map__directions"
            >
              Get directions
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
