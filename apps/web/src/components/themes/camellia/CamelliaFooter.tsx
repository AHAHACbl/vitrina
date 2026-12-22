"use client";

import React from "react";
import Link from "next/link";
import "./camellia.css";
import { useOptionalCart } from "../../storefront/CartProvider";
import { CAMELLIA_DATA } from "./camelliaData";
import { CamelliaCartIcon } from "./CamelliaIcons";

export interface CamelliaFooterProps {
  slug: string;
  previewMode?: boolean;
  onQuickAdd?: (handle: string) => void;
  showFooterTop?: boolean;
}

export function CamelliaFooter({
  slug,
  previewMode = false,
  onQuickAdd,
  showFooterTop = true,
}: CamelliaFooterProps) {
  const cart = useOptionalCart();
  const baseHref = `/s/${encodeURIComponent(slug)}`;
  const top = CAMELLIA_DATA.footerTop;
  const foot = CAMELLIA_DATA.footer;
  const fp = foot.featuredProduct;

  const tickerRepeated = [
    ...top.tickerLogos,
    ...top.tickerLogos,
    ...top.tickerLogos,
    ...top.tickerLogos,
  ];

  function handleFeaturedAdd() {
    if (previewMode) return;
    if (onQuickAdd) {
      onQuickAdd(fp.handle);
      return;
    }
    cart?.openDrawer();
  }

  return (
    <div className="cm-root">
      {/* 16. Footer Top — Blush Pink 3-Column Editorial + Press Logo Ticker */}
      {showFooterTop ? (
        <section className="cm-scheme-1 cm-ft-top">
          <div
            className="cm-topo"
            style={
              {
                "--cm-topo-color": "#ffedf9",
                "--cm-topo-url": `url(${top.topoSvg})`,
              } as React.CSSProperties
            }
            aria-hidden="true"
          />

          <div className="cm-container">
            <div className="cm-ft-top__grid">
              {/* Left: Floating Product Cutout */}
              <div className="cm-ft-top__side">
                <img
                  src={top.sideProductImage}
                  alt="Nuvia botanical skincare"
                  loading="lazy"
                />
              </div>

              {/* Center: Tall Editorial Portrait with Bottom Nuvia Wordmark */}
              <div className="cm-ft-top__banner">
                <img
                  src={top.centerBannerImage}
                  alt="Nuvia Beauty Ritual"
                  loading="lazy"
                />
                <div className="cm-ft-top__badge-logo">
                  {previewMode ? (
                    <img src={top.centerBadgeLogo} alt="Nuvia" loading="lazy" />
                  ) : (
                    <Link href={baseHref} aria-label="Nuvia home">
                      <img src={top.centerBadgeLogo} alt="Nuvia" loading="lazy" />
                    </Link>
                  )}
                </div>
              </div>

              {/* Right: Follow On Socials */}
              <div className="cm-ft-top__social">
                <h6
                  style={{
                    fontFamily: "var(--cm-font-body)",
                    fontSize: "16px",
                    fontWeight: 600,
                    color: "#000000",
                  }}
                >
                  {top.followHeading}
                </h6>
                <ul className="cm-ft-top__social-list">
                  {top.socialLinks.map((name) => (
                    <li key={name}>
                      {previewMode ? (
                        <span className="cm-ft-top__social-link">{name}</span>
                      ) : (
                        <Link
                          href={`${baseHref}/pages/blog`}
                          className="cm-ft-top__social-link"
                        >
                          {name}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Press / Partner Ticker Strip */}
          <div className="cm-ft-top__ticker" aria-hidden="true">
            <div className="cm-ft-top__ticker-track">
              {tickerRepeated.map((src, i) => (
                <img
                  key={`${src}-${i}`}
                  src={src}
                  alt=""
                  className="cm-ft-top__ticker-img"
                  loading="lazy"
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* 17. Main Jet-Black Bordered Footer */}
      <footer className="cm-scheme-3 cm-footer">
        <div className="cm-container">
          <div className="cm-footer__row">
            {/* Block 1: Footer Brand Mark */}
            <div className="cm-footer__box cm-footer__logo-box">
              {previewMode ? (
                <img src={foot.logo} alt="Nuvia" loading="lazy" />
              ) : (
                <Link href={baseHref} aria-label="Nuvia home">
                  <img src={foot.logo} alt="Nuvia" loading="lazy" />
                </Link>
              )}
            </div>

            {/* Block 2: Navigation Links */}
            <div className="cm-footer__box cm-footer__menu-box">
              <ul className="cm-footer__menu-list">
                {foot.menuLinks.map((item) => (
                  <li key={item.label}>
                    {previewMode ? (
                      <span className="cm-footer__menu-link">{item.label}</span>
                    ) : (
                      <Link
                        href={`${baseHref}${item.path}`}
                        className="cm-footer__menu-link"
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Block 3: Featured Product Quick-Add Card */}
            <div className="cm-footer__box cm-footer__prod-box">
              <div className="cm-footer__prod-inner">
                <div className="cm-footer__prod-img">
                  <img src={fp.image} alt={fp.title} loading="lazy" />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  {previewMode ? (
                    <p
                      style={{
                        fontSize: "15px",
                        fontWeight: 600,
                        color: "#fcfcfc",
                        marginBottom: "4px",
                      }}
                    >
                      {fp.title}
                    </p>
                  ) : (
                    <Link
                      href={`${baseHref}/products/${encodeURIComponent(fp.handle)}`}
                      style={{
                        display: "block",
                        fontSize: "15px",
                        fontWeight: 600,
                        color: "#fcfcfc",
                        textDecoration: "none",
                        marginBottom: "4px",
                      }}
                    >
                      {fp.title}
                    </Link>
                  )}
                  <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                    <strong style={{ fontSize: "15px", color: "#fcfcfc" }}>
                      {fp.price}
                    </strong>
                    <s style={{ fontSize: "13px", color: "#a6a6a6" }}>
                      {fp.compareAtPrice}
                    </s>
                  </div>
                  <span
                    style={{
                      display: "block",
                      fontSize: "11px",
                      textTransform: "uppercase",
                      color: "#989898",
                      marginTop: "3px",
                    }}
                  >
                    {fp.unitPrice}
                  </span>
                </div>
              </div>

              <div className="cm-footer__prod-atc">
                <button
                  type="button"
                  className="cm-btn cm-btn--circle"
                  aria-label={`Add ${fp.title} to cart`}
                  onClick={handleFeaturedAdd}
                >
                  <CamelliaCartIcon size={16} />
                </button>
              </div>
            </div>
          </div>

          <div className="cm-footer__bottom">
            <p>{foot.copyright}</p>
            <div className="cm-footer__legal">
              {previewMode ? (
                <span>Terms &amp; Conditions and Privacy Policy</span>
              ) : (
                <>
                  <Link href={`${baseHref}/pages/dostavka-i-oplata`}>
                    Terms &amp; Conditions
                  </Link>{" "}
                  and{" "}
                  <Link href={`${baseHref}/pages/dostavka-i-oplata`}>
                    Privacy Policy
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
