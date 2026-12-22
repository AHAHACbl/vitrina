"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronDown, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import "./bass.css";
import { BASS_STAGE1_DATA } from "./bassData";
import { BASS_ALL_PRODUCTS } from "./bassCatalog";

export interface BassHeaderProps {
  slug: string;
  itemCount: number;
  previewMode?: boolean;
  solidByDefault?: boolean;
  onOpenCart: () => void;
  onOpenTrackModal?: () => void;
  onSelectHeader?: () => void;
}

export function BassHeader({
  slug,
  itemCount,
  previewMode = false,
  solidByDefault = false,
  onOpenCart,
  onOpenTrackModal,
  onSelectHeader,
}: BassHeaderProps) {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(solidByDefault);
  const [megaOpen, setMegaOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileShopOpen, setMobileShopOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [placeholderIdx, setPlaceholderIdx] = useState(0);

  const data = BASS_STAGE1_DATA.header;
  const baseHref = `/s/${encodeURIComponent(slug)}`;
  const catalogHref = `${baseHref}/catalog`;
  const collectionHref = (col: string) =>
    col === "all" ? catalogHref : `${baseHref}/collections/${encodeURIComponent(col)}`;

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
    if (!searchOpen) return;
    const id = window.setInterval(() => {
      setPlaceholderIdx((i) => (i + 1) % data.searchPlaceholders.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, [searchOpen, data.searchPlaceholders.length]);

  useEffect(() => {
    if (!searchOpen && !megaOpen && !drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setMegaOpen(false);
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen, megaOpen, drawerOpen]);

  const liveMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return BASS_ALL_PRODUCTS.slice(0, 4);
    return BASS_ALL_PRODUCTS.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q),
    ).slice(0, 4);
  }, [searchQuery]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (previewMode) return;
    const q = searchQuery.trim();
    setSearchOpen(false);
    router.push(q ? `${catalogHref}?search=${encodeURIComponent(q)}` : catalogHref);
  }

  const paddedCount = String(itemCount).padStart(2, "0");
  const activePlaceholder =
    data.searchPlaceholders[placeholderIdx] ?? data.searchPlaceholders[0] ?? "Headphones";

  return (
    <>
      {/* 1. Promotion Announcement Marquee Bar */}
      <div className="bs-promo-bar" role="region" aria-label="Announcement">
        <div className="bs-promo-bar__track">
          {[0, 1, 2, 3].map((rep) => (
            <div className="bs-promo-bar__group" key={rep} aria-hidden={rep > 0}>
              {BASS_STAGE1_DATA.promotionBar.map((msg) => (
                <span key={`${rep}-${msg}`} className="bs-promo-bar__item">
                  {msg}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* 2. Main Header */}
      <div
        className={`bs-header-wrap${solidByDefault ? " bs-header-wrap--solid" : ""}`}
        onMouseLeave={() => setMegaOpen(false)}
        onClick={onSelectHeader ? () => onSelectHeader() : undefined}
      >
        <header
          className={`bs-header${solidByDefault || megaOpen || searchOpen ? " bs-header--solid" : ""}${!solidByDefault && scrolled ? " bs-header--scrolled" : ""}`}
        >
          {/* Left: BASS Logo */}
          <div className="bs-header__logo">
            {previewMode ? (
              <span>
                <img src={data.logoWhite} alt="Bass" />
              </span>
            ) : (
              <Link href={baseHref} aria-label="Bass home">
                <img src={data.logoWhite} alt="Bass" />
              </Link>
            )}
          </div>

          {/* Center: Desktop Nav with Bracket Hover */}
          <nav aria-label="Main navigation">
            <ul className="bs-header__nav">
              {data.navItems.map((item) => {
                const isShop = item.key === "shop";
                return (
                  <li
                    key={item.key}
                    className="bs-header__nav-item"
                    onMouseEnter={() => {
                      if (!previewMode && isShop) {
                        setMegaOpen(true);
                        setSearchOpen(false);
                      } else if (!isShop) {
                        setMegaOpen(false);
                      }
                    }}
                  >
                    {previewMode ? (
                      <span className="bs-header__nav-link">{item.label}</span>
                    ) : isShop ? (
                      <button
                        type="button"
                        className="bs-header__nav-link"
                        aria-expanded={megaOpen}
                        onClick={() => {
                          setMegaOpen((v) => !v);
                          setSearchOpen(false);
                        }}
                      >
                        {item.label}
                      </button>
                    ) : (
                      <Link
                        href={collectionHref(item.collection)}
                        className="bs-header__nav-link"
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Right: Search, Account, Cart (00), Mobile Burger */}
          <div className="bs-header__actions">
            <button
              type="button"
              className="bs-header__action-btn"
              aria-label="Search"
              onClick={() => {
                if (previewMode) return;
                setMegaOpen(false);
                setSearchOpen((v) => !v);
              }}
            >
              <span className="bs-header__action-icon" aria-hidden="true">
                {searchOpen ? <X size={19} strokeWidth={1.6} /> : <Search size={19} strokeWidth={1.6} />}
              </span>
              <span className="bs-header__action-label">Search</span>
            </button>

            <button
              type="button"
              className="bs-header__action-btn bs-header__account-desktop"
              aria-label="Account and order tracking"
              onClick={() => !previewMode && onOpenTrackModal?.()}
            >
              <span className="bs-header__action-icon" aria-hidden="true">
                <User size={19} strokeWidth={1.6} />
              </span>
              <span className="bs-header__action-label">Account</span>
            </button>

            <button
              type="button"
              className="bs-header__action-btn"
              aria-label={`Cart (${itemCount})`}
              onClick={() => !previewMode && onOpenCart()}
            >
              <span className="bs-header__action-icon" aria-hidden="true">
                <ShoppingBag size={19} strokeWidth={1.6} />
              </span>
              <span className="bs-header__action-label">Cart</span>
              <span className="bs-header__cart-count">{paddedCount}</span>
            </button>

            <button
              type="button"
              className="bs-header__burger"
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              onClick={() => !previewMode && setDrawerOpen(true)}
            >
              <Menu size={22} strokeWidth={1.6} />
            </button>
          </div>
        </header>

        {/* Desktop Shop Mega Menu */}
        {megaOpen ? (
          <div className="bs-mega" role="region" aria-label="Shop categories">
            <div className="bs-container">
              <div className="bs-mega__grid">
                <div className="bs-mega__links">
                  {data.megaCategories.map((cat) => (
                    <Link
                      key={cat.collection}
                      href={collectionHref(cat.collection)}
                      className="bs-mega__link"
                      onClick={() => setMegaOpen(false)}
                    >
                      <span className="bs-mega__thumb">
                        <img src={cat.image} alt="" />
                      </span>
                      <span>{cat.label}</span>
                    </Link>
                  ))}
                </div>

                <div className="bs-mega__banners">
                  {data.megaBanners.map((b) => (
                    <Link
                      key={b.heading}
                      href={collectionHref(b.collection)}
                      className="bs-mega__banner"
                      onClick={() => setMegaOpen(false)}
                    >
                      <span className="bs-mega__banner-media">
                        <img src={b.image} alt={b.heading} />
                      </span>
                      <span className="bs-type-subheading bs-muted">{b.eyebrow}</span>
                      <span className="bs-type-secondary-heading">{b.heading}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Predictive Search Dropdown */}
        {searchOpen ? (
          <div className="bs-search-panel" role="dialog" aria-label="Search Bass">
            <div className="bs-container">
              <form onSubmit={handleSearchSubmit} className="bs-search-panel__row">
                <Search size={20} strokeWidth={1.6} style={{ color: "#a3a3a3", flexShrink: 0 }} />
                <input
                  type="search"
                  autoFocus
                  className="bs-search-panel__input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={activePlaceholder}
                  aria-label="Search gear"
                />
                <button type="submit" className="bs-btn-primary" style={{ padding: "10px 18px" }}>
                  <span>Search</span>
                  <ArrowRight size={14} />
                </button>
                <button
                  type="button"
                  aria-label="Close search"
                  onClick={() => setSearchOpen(false)}
                  style={{
                    background: "transparent",
                    border: 0,
                    color: "#fafafa",
                    cursor: "pointer",
                    padding: "6px",
                  }}
                >
                  <X size={20} strokeWidth={1.6} />
                </button>
              </form>

              <div className="bs-search-panel__results">
                {liveMatches.map((prod) => (
                  <Link
                    key={prod.handle}
                    href={`${baseHref}/products/${encodeURIComponent(prod.handle)}`}
                    className="bs-search-card"
                    onClick={() => setSearchOpen(false)}
                  >
                    <span className="bs-search-card__img">
                      <img src={prod.primaryImage} alt={prod.title} />
                    </span>
                    <span className="bs-type-caption">{prod.title}</span>
                    <span className="bs-type-caption bs-muted">{prod.price}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Mobile Navigation Drawer */}
      {drawerOpen ? (
        <div
          className="bs-drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
        >
          <div className="bs-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="bs-drawer__top">
              <img src={data.logoWhite} alt="Bass" style={{ width: "80px", height: "auto" }} />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setDrawerOpen(false)}
                style={{ background: "transparent", border: 0, color: "#fafafa", cursor: "pointer" }}
              >
                <X size={22} strokeWidth={1.6} />
              </button>
            </div>

            <nav className="bs-drawer__nav" aria-label="Mobile navigation">
              <div>
                <button
                  type="button"
                  className="bs-drawer__link"
                  aria-expanded={mobileShopOpen}
                  onClick={() => setMobileShopOpen((v) => !v)}
                >
                  <span>Shop</span>
                  <ChevronDown
                    size={18}
                    style={{
                      transform: mobileShopOpen ? "rotate(180deg)" : "none",
                      transition: "transform 0.2s ease",
                    }}
                  />
                </button>
                {mobileShopOpen ? (
                  <div className="bs-drawer__sublist">
                    {data.megaCategories.map((cat) => (
                      <Link
                        key={cat.collection}
                        href={collectionHref(cat.collection)}
                        className="bs-drawer__sublink"
                        onClick={() => setDrawerOpen(false)}
                      >
                        <span className="bs-mega__thumb" style={{ width: "26px", height: "26px" }}>
                          <img src={cat.image} alt="" />
                        </span>
                        <span>{cat.label}</span>
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>

              {data.navItems
                .filter((i) => i.key !== "shop")
                .map((item) => (
                  <Link
                    key={item.key}
                    href={collectionHref(item.collection)}
                    className="bs-drawer__link"
                    onClick={() => setDrawerOpen(false)}
                  >
                    <span>{item.label}</span>
                  </Link>
                ))}
            </nav>

            <div style={{ marginTop: "auto", paddingTop: "16px", borderTop: "1px solid #26262a" }}>
              <button
                type="button"
                className="bs-type-caption"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenTrackModal?.();
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  background: "transparent",
                  border: 0,
                  color: "#fafafa",
                  cursor: "pointer",
                }}
              >
                <User size={16} strokeWidth={1.6} />
                <span>Sign in / Track order</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
