"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "./camellia.css";
import { CAMELLIA_DATA } from "./camelliaData";
import {
  CamelliaCartIcon,
  CamelliaCloseIcon,
  CamelliaSearchIcon,
} from "./CamelliaIcons";

export interface CamelliaHeaderProps {
  slug: string;
  itemCount: number;
  previewMode?: boolean;
  solidByDefault?: boolean;
  onOpenCart: () => void;
  onOpenTrackModal?: () => void;
  onSelectHeader?: () => void;
}

export function CamelliaHeader({
  slug,
  itemCount,
  previewMode = false,
  solidByDefault = false,
  onOpenCart,
  onOpenTrackModal,
  onSelectHeader,
}: CamelliaHeaderProps) {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(solidByDefault);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTab, setSearchTab] = useState<"products" | "collections">(
    "products",
  );
  const [searchQuery, setSearchQuery] = useState("");

  const data = CAMELLIA_DATA.header;
  const baseHref = `/s/${encodeURIComponent(slug)}`;
  const catalogHref = `${baseHref}/catalog`;

  useEffect(() => {
    if (solidByDefault) {
      setScrolled(true);
      return;
    }
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [solidByDefault]);

  useEffect(() => {
    if (!searchOpen && !drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen, drawerOpen]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (previewMode) return;
    const q = searchQuery.trim();
    setSearchOpen(false);
    router.push(
      q ? `${catalogHref}?search=${encodeURIComponent(q)}` : catalogHref,
    );
  }

  return (
    <div className="cm-root" style={{ overflow: "visible", background: "transparent" }}>
      <div
        className={`cm-header-wrap${
          solidByDefault
            ? " cm-header-wrap--solid"
            : scrolled || searchOpen
              ? " cm-header-wrap--scrolled"
              : ""
        }`}
        onClick={onSelectHeader ? () => onSelectHeader() : undefined}
      >
        <header className="cm-header">
          {/* Left: Mobile Burger & Desktop Nav */}
          <div className="cm-header__left">
            <button
              type="button"
              className="cm-header__burger"
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              onClick={() => !previewMode && setDrawerOpen(true)}
            >
              <span className="cm-header__burger-lines" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            </button>

            <nav aria-label="Main navigation">
              <ul className="cm-header__nav">
                {data.navItems.map((item) => (
                  <li key={item.label}>
                    {previewMode ? (
                      <span className="cm-header__nav-link">{item.label}</span>
                    ) : (
                      <Link
                        href={`${baseHref}${item.href}`}
                        className="cm-header__nav-link"
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          {/* Center: Camellia SVG Brand Wordmark */}
          <div className="cm-header__logo">
            {previewMode ? (
              <span>
                <img src={data.logo} alt={data.brandAlt} width={130} height={80} />
              </span>
            ) : (
              <Link href={baseHref} aria-label="Camellia home">
                <img src={data.logo} alt={data.brandAlt} width={130} height={80} />
              </Link>
            )}
          </div>

          {/* Right: Search, Login, Magenta Pill Bag */}
          <div className="cm-header__right">
            <button
              type="button"
              className="cm-header__action-btn"
              aria-label="Search"
              aria-expanded={searchOpen}
              onClick={() => !previewMode && setSearchOpen((v) => !v)}
            >
              {searchOpen ? (
                <CamelliaCloseIcon size={15} />
              ) : (
                <CamelliaSearchIcon size={18} />
              )}
              <span className="cm-header__desktop-only">Search</span>
            </button>

            <button
              type="button"
              className="cm-header__action-btn cm-header__desktop-only"
              onClick={() => !previewMode && onOpenTrackModal?.()}
            >
              Login
            </button>

            <button
              type="button"
              className="cm-btn cm-header__bag"
              aria-label={`Bag (${itemCount})`}
              onClick={() => !previewMode && onOpenCart()}
            >
              <CamelliaCartIcon size={16} />
              <span className="cm-header__bag-label">Bag</span>
              {itemCount > 0 ? (
                <span className="cm-header__bag-count">{itemCount}</span>
              ) : null}
            </button>
          </div>
        </header>

        {/* Predictive Search Panel */}
        {searchOpen ? (
          <div className="cm-search-panel" role="dialog" aria-label="Search store">
            <div className="cm-search-panel__inner">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <h2 className="cm-h3">{data.searchHeading}</h2>
                <button
                  type="button"
                  aria-label="Close search"
                  onClick={() => setSearchOpen(false)}
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    padding: "8px",
                    color: "#000000",
                  }}
                >
                  <CamelliaCloseIcon size={14} />
                </button>
              </div>

              <form onSubmit={handleSearchSubmit} className="cm-search-form">
                <div className="cm-search-field">
                  <input
                    type="search"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search cleansers, serums, creams..."
                    className="cm-search-input"
                  />
                  <button
                    type="submit"
                    className="cm-btn cm-search-submit"
                    aria-label="Submit search"
                  >
                    <CamelliaSearchIcon size={16} />
                  </button>
                </div>
              </form>

              <div className="cm-search-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={searchTab === "products"}
                  className={`cm-search-tab${
                    searchTab === "products" ? " cm-search-tab--active" : ""
                  }`}
                  onClick={() => setSearchTab("products")}
                >
                  Products
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={searchTab === "collections"}
                  className={`cm-search-tab${
                    searchTab === "collections" ? " cm-search-tab--active" : ""
                  }`}
                  onClick={() => setSearchTab("collections")}
                >
                  Collections
                </button>
              </div>

              {searchTab === "products" ? (
                <div className="cm-search-grid">
                  {data.searchProducts.map((p) => (
                    <Link
                      key={p.handle}
                      href={`${baseHref}/products/${encodeURIComponent(p.handle)}`}
                      className="cm-search-card"
                      onClick={() => setSearchOpen(false)}
                    >
                      <img
                        src={p.image}
                        alt={p.title}
                        className="cm-search-card__img"
                      />
                      <span className="cm-pcard__vendor">{p.vendor}</span>
                      <span
                        style={{
                          fontSize: "14px",
                          fontWeight: 600,
                          color: "#000000",
                        }}
                      >
                        {p.title}
                      </span>
                      <span style={{ fontSize: "13px", fontWeight: 600, color: "#000" }}>
                        {p.price}{" "}
                        <span style={{ fontWeight: 400, color: "#707070", fontSize: "11px" }}>
                          {p.unitPrice}
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="cm-search-grid">
                  {data.searchCollections.map((c) => (
                    <Link
                      key={c.slug}
                      href={`${baseHref}/collections/${encodeURIComponent(c.slug)}`}
                      className="cm-search-card"
                      onClick={() => setSearchOpen(false)}
                    >
                      <img
                        src={c.image}
                        alt={c.title}
                        className="cm-search-card__img"
                      />
                      <span
                        style={{
                          fontSize: "15px",
                          fontWeight: 600,
                          color: "#000000",
                          paddingBlock: "4px",
                        }}
                      >
                        {c.title}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* Mobile Navigation Drawer */}
      {drawerOpen ? (
        <div
          className="cm-drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
        >
          <div className="cm-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="cm-drawer__head">
              <img src={data.logo} alt={data.brandAlt} width={96} height={58} />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setDrawerOpen(false)}
                style={{
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  padding: "6px",
                  color: "#111111",
                }}
              >
                <CamelliaCloseIcon size={14} />
              </button>
            </div>

            <div style={{ padding: "14px 20px", borderBottom: "1px solid #ead6e4" }}>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenTrackModal?.();
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  padding: 0,
                  fontWeight: 600,
                  fontSize: "15px",
                  color: "#000000",
                  cursor: "pointer",
                }}
              >
                Login / Track Order
              </button>
            </div>

            <nav className="cm-drawer__nav">
              {data.navItems.map((item) => (
                <Link
                  key={item.label}
                  href={`${baseHref}${item.href}`}
                  className="cm-drawer__link"
                  onClick={() => setDrawerOpen(false)}
                >
                  <span>{item.label}</span>
                </Link>
              ))}
              <Link
                href={`${baseHref}/collections/moisturizers`}
                className="cm-drawer__link"
                onClick={() => setDrawerOpen(false)}
              >
                <span>Moisturizers</span>
              </Link>
              <Link
                href={`${baseHref}/collections/cleanser`}
                className="cm-drawer__link"
                onClick={() => setDrawerOpen(false)}
              >
                <span>Cleansers</span>
              </Link>
              <Link
                href={`${baseHref}/collections/eye-care`}
                className="cm-drawer__link"
                onClick={() => setDrawerOpen(false)}
              >
                <span>Eye Care</span>
              </Link>
              <Link
                href={`${baseHref}/pages/dostavka-i-oplata`}
                className="cm-drawer__link"
                onClick={() => setDrawerOpen(false)}
              >
                <span>FAQ &amp; Contact</span>
              </Link>
            </nav>
          </div>
        </div>
      ) : null}
    </div>
  );
}
