"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Globe,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import "./blaze.css";
import { BLAZE_STAGE1_DATA } from "./blazeData";
import { BLAZE_ALL_PRODUCTS, BLAZE_COLLECTIONS_META } from "./blazeCatalog";
import { BlazeSocialIconsRow } from "./blazeIcons";

export interface BlazeHeaderProps {
  slug: string;
  itemCount: number;
  previewMode?: boolean;
  solidByDefault?: boolean;
  onOpenCart: () => void;
  onOpenTrackModal?: () => void;
  onSelectHeader?: () => void;
}

export function BlazeHeader({
  slug,
  itemCount,
  previewMode = false,
  solidByDefault = false,
  onOpenCart,
  onOpenTrackModal,
  onSelectHeader,
}: BlazeHeaderProps) {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(solidByDefault);
  const [megaOpen, setMegaOpen] = useState(false);
  const [megaColsOpen, setMegaColsOpen] = useState(true);
  const [hoveredImage, setHoveredImage] = useState<string>(
    BLAZE_STAGE1_DATA.header.megaDefaultImage,
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileColsOpen, setMobileColsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const baseHref = `/s/${encodeURIComponent(slug)}`;
  const catalogHref = `${baseHref}/catalog`;
  const ann = BLAZE_STAGE1_DATA.announcement;
  const hdr = BLAZE_STAGE1_DATA.header;

  useEffect(() => {
    if (solidByDefault) {
      setScrolled(true);
      return;
    }
    const onScroll = () => setScrolled(window.scrollY > 46);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [solidByDefault]);

  useEffect(() => {
    if (!megaOpen && !drawerOpen && !searchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMegaOpen(false);
        setDrawerOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [megaOpen, drawerOpen, searchOpen]);

  const isTransparent = !solidByDefault && !scrolled && !megaOpen && !searchOpen;

  function hrefForType(
    type: "catalog" | "collections" | "blog" | "features",
  ): string {
    if (type === "blog") return `${baseHref}/pages/blog`;
    if (type === "features") return `${baseHref}/pages/features`;
    return catalogHref;
  }

  function hrefForCollection(colSlug: string): string {
    if (colSlug === "all") return catalogHref;
    return `${baseHref}/collections/${encodeURIComponent(colSlug)}`;
  }

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return BLAZE_ALL_PRODUCTS.slice(0, 4);
    return BLAZE_ALL_PRODUCTS.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        p.dietaryTags.some((t) => t.toLowerCase().includes(q)),
    ).slice(0, 6);
  }, [searchQuery]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (previewMode) return;
    const q = searchQuery.trim();
    setSearchOpen(false);
    router.push(q ? `${catalogHref}?search=${encodeURIComponent(q)}` : catalogHref);
  }

  const wrapClass = solidByDefault
    ? "bz-header-wrap bz-header-wrap--solid"
    : `bz-header-wrap bz-header-wrap--overlay${
        isTransparent ? " bz-header-wrap--transparent" : " bz-header-wrap--scrolled"
      }`;

  return (
    <>
      {/* 1. Sunny Yellow Top Announcement Bar */}
      <div className="bz-announcement">
        <div className="bz-container bz-announcement__inner">
          <span>{ann.text}</span>
          {previewMode ? (
            <span className="bz-announcement__link">{ann.linkLabel}</span>
          ) : (
            <Link href={catalogHref} className="bz-announcement__link">
              {ann.linkLabel}
            </Link>
          )}
        </div>
      </div>

      {/* 2. Sticky / Overlay Header */}
      <div
        className={wrapClass}
        onClick={onSelectHeader ? () => onSelectHeader() : undefined}
      >
        <header className="bz-container bz-header">
          {/* Left: Mobile Hamburger + Desktop Oval "Menu" Button */}
          <div className="bz-header__left">
            <button
              type="button"
              className="bz-header__icon-btn bz-header__mobile-only"
              aria-label="Open menu"
              onClick={() => !previewMode && setDrawerOpen(true)}
            >
              <Menu size={24} strokeWidth={1.7} />
            </button>

            <button
              type="button"
              className="bz-header__oval-btn"
              aria-expanded={megaOpen}
              aria-haspopup="dialog"
              onClick={() => !previewMode && setMegaOpen((v) => !v)}
            >
              Menu
            </button>
          </div>

          {/* Center: Blaze Wordmark Logo */}
          <div className="bz-header__logo">
            {previewMode ? (
              <span className="bz-header__logo-link">
                <img
                  src={isTransparent ? hdr.logoLight : hdr.logoDark}
                  alt="Blaze"
                />
              </span>
            ) : (
              <Link
                href={baseHref}
                aria-label="Blaze home"
                className="bz-header__logo-link"
              >
                <img
                  src={isTransparent ? hdr.logoLight : hdr.logoDark}
                  alt="Blaze"
                />
              </Link>
            )}
          </div>

          {/* Right: Utility Icons + Desktop Oval "Cart (N)" Button */}
          <div className="bz-header__right">
            <button
              type="button"
              className="bz-header__icon-btn bz-header__desktop-only"
              aria-label="Region & Language (USD $)"
              title="United States (USD $)"
            >
              <Globe size={22} strokeWidth={1.7} />
            </button>

            <button
              type="button"
              className="bz-header__icon-btn"
              aria-label="Search flavors"
              onClick={() => !previewMode && setSearchOpen(true)}
            >
              <Search size={22} strokeWidth={1.7} />
            </button>

            <button
              type="button"
              className="bz-header__icon-btn"
              aria-label="Account & Track order"
              onClick={() => !previewMode && onOpenTrackModal?.()}
            >
              <User size={22} strokeWidth={1.7} />
            </button>

            {/* Mobile Cart Icon */}
            <button
              type="button"
              className="bz-header__icon-btn bz-header__mobile-only"
              aria-label={`Cart (${itemCount})`}
              onClick={() => !previewMode && onOpenCart()}
            >
              <ShoppingBag size={22} strokeWidth={1.7} />
              {itemCount > 0 ? (
                <span className="bz-header__cart-badge-mobile">{itemCount}</span>
              ) : null}
            </button>

            {/* Desktop Signature Oval Cart Button */}
            <button
              type="button"
              className="bz-header__oval-btn"
              aria-label={`View Cart (${itemCount})`}
              onClick={() => !previewMode && onOpenCart()}
            >
              Cart ({itemCount})
            </button>
          </div>
        </header>
      </div>

      {/* Desktop Full-Screen Split Mega Menu */}
      {megaOpen ? (
        <div
          className="bz-mega-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
          onClick={() => setMegaOpen(false)}
        >
          <div className="bz-mega-nav-side" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "48px",
              }}
            >
              <Link
                href={baseHref}
                onClick={() => setMegaOpen(false)}
                style={{ width: "152px", display: "block" }}
              >
                <img src={hdr.logoDark} alt="Blaze" style={{ width: "100%", height: "auto" }} />
              </Link>
              <button
                type="button"
                className="bz-close-circle"
                aria-label="Close menu"
                onClick={() => setMegaOpen(false)}
              >
                <X size={20} strokeWidth={2} />
              </button>
            </div>

            <nav aria-label="Primary" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {hdr.megaLinks.map((item) => {
                if ("children" in item && item.children) {
                  return (
                    <div
                      key={item.key}
                      onMouseEnter={() => setHoveredImage(item.image)}
                    >
                      <button
                        type="button"
                        className="bz-mega-link"
                        aria-expanded={megaColsOpen}
                        onClick={() => setMegaColsOpen((v) => !v)}
                      >
                        <span>{item.label}</span>
                        <ChevronDown
                          size={28}
                          style={{
                            transform: megaColsOpen ? "rotate(180deg)" : "none",
                            transition: "transform 0.25s ease",
                          }}
                        />
                      </button>
                      {megaColsOpen ? (
                        <div style={{ paddingLeft: "16px", paddingBottom: "14px", display: "grid", gap: "4px" }}>
                          {item.children.map((sub) => (
                            <Link
                              key={sub.slug}
                              href={hrefForCollection(sub.slug)}
                              className="bz-mega-sublink"
                              onClick={() => setMegaOpen(false)}
                            >
                              {sub.label}
                            </Link>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                }

                return (
                  <Link
                    key={item.key}
                    href={hrefForType(item.hrefType)}
                    className="bz-mega-link"
                    onMouseEnter={() => setHoveredImage(item.image)}
                    onClick={() => setMegaOpen(false)}
                  >
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div style={{ marginTop: "auto", paddingTop: "32px" }}>
              <BlazeSocialIconsRow size={26} />
            </div>
          </div>

          <div
            className="bz-mega-media-side"
            onClick={(e) => e.stopPropagation()}
          >
            <img src={hoveredImage} alt="Blaze flavors showcase" />
          </div>
        </div>
      ) : null}

      {/* Mobile Navigation Drawer */}
      {drawerOpen ? (
        <div
          className="bz-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
          onClick={() => setDrawerOpen(false)}
        >
          <div className="bz-drawer" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                paddingBottom: "16px",
                borderBottom: "1px solid #d4d4c4",
              }}
            >
              <img src={hdr.logoDark} alt="Blaze" style={{ width: "132px", height: "auto" }} />
              <button
                type="button"
                className="bz-close-circle"
                aria-label="Close menu"
                onClick={() => setDrawerOpen(false)}
              >
                <X size={20} strokeWidth={2} />
              </button>
            </div>

            <nav style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <Link
                href={catalogHref}
                className="bz-h4"
                style={{ textDecoration: "none", paddingBlock: "6px" }}
                onClick={() => setDrawerOpen(false)}
              >
                All Products
              </Link>

              <div>
                <button
                  type="button"
                  className="bz-h4"
                  onClick={() => setMobileColsOpen((v) => !v)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    background: "transparent",
                    border: "none",
                    paddingBlock: "6px",
                    cursor: "pointer",
                  }}
                >
                  <span>Collections</span>
                  <ChevronDown
                    size={22}
                    style={{
                      transform: mobileColsOpen ? "rotate(180deg)" : "none",
                      transition: "transform 0.2s ease",
                    }}
                  />
                </button>
                {mobileColsOpen ? (
                  <div style={{ display: "grid", gap: "8px", padding: "8px 0 8px 14px" }}>
                    {(["all", "classic", "protein", "vegan"] as const).map((colKey) => (
                      <Link
                        key={colKey}
                        href={hrefForCollection(colKey)}
                        className="bz-mega-sublink"
                        onClick={() => setDrawerOpen(false)}
                      >
                        {colKey === "all" ? "View All" : BLAZE_COLLECTIONS_META[colKey].title}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>

              <Link
                href={`${baseHref}/pages/blog`}
                className="bz-h4"
                style={{ textDecoration: "none", paddingBlock: "6px" }}
                onClick={() => setDrawerOpen(false)}
              >
                Blog
              </Link>

              <Link
                href={`${baseHref}/pages/features`}
                className="bz-h4"
                style={{ textDecoration: "none", paddingBlock: "6px" }}
                onClick={() => setDrawerOpen(false)}
              >
                Features
              </Link>
            </nav>

            <div style={{ marginTop: "auto", display: "grid", gap: "16px", paddingTop: "20px", borderTop: "1px solid #d4d4c4" }}>
              <button
                type="button"
                className="bz-btn bz-btn--primary bz-btn--full"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenTrackModal?.();
                }}
              >
                Account / Track Order
              </button>
              <BlazeSocialIconsRow size={24} />
            </div>
          </div>
        </div>
      ) : null}

      {/* Search Overlay Modal */}
      {searchOpen ? (
        <div
          className="bz-search-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Search flavors"
          onClick={() => setSearchOpen(false)}
        >
          <div className="bz-search-dialog" onClick={(e) => e.stopPropagation()}>
            <form onSubmit={handleSearchSubmit} className="bz-search-input-row">
              <Search size={22} color="#0d3f48" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search strawberry, high protein, cinnamon..."
                className="bz-search-input"
              />
              <button
                type="button"
                className="bz-close-circle"
                aria-label="Close search"
                onClick={() => setSearchOpen(false)}
              >
                <X size={20} />
              </button>
            </form>

            <div>
              <p className="bz-subheading" style={{ marginBottom: "14px", color: "#2e595d" }}>
                {searchQuery.trim() ? `Results (${searchMatches.length})` : "Popular Flavors"}
              </p>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                  gap: "12px",
                }}
              >
                {searchMatches.map((prod) => (
                  <Link
                    key={prod.handle}
                    href={`${baseHref}/products/${encodeURIComponent(prod.handle)}`}
                    onClick={() => setSearchOpen(false)}
                    className="bz-horiz-product"
                    style={{ background: "#eee9d8" }}
                  >
                    <img
                      src={prod.image}
                      alt={prod.title}
                      className="bz-horiz-product__img"
                    />
                    <div style={{ minWidth: 0 }}>
                      <p className="bz-product-name" style={{ fontSize: "16px" }}>
                        {prod.title}
                      </p>
                      <p className="bz-body-xs bz-subdued">{prod.price}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div>
              <p className="bz-subheading" style={{ marginBottom: "14px", color: "#2e595d" }}>
                Browse Collections
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "12px" }}>
                {(["classic", "protein", "vegan"] as const).map((colKey) => {
                  const meta = BLAZE_COLLECTIONS_META[colKey];
                  return (
                    <Link
                      key={colKey}
                      href={hrefForCollection(colKey)}
                      onClick={() => setSearchOpen(false)}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "8px",
                        padding: "12px",
                        borderRadius: "14px",
                        background: "#eee9d8",
                        textDecoration: "none",
                        color: "#0d3f48",
                        textAlign: "center",
                      }}
                    >
                      <img
                        src={meta.thumbImage}
                        alt={meta.title}
                        style={{
                          width: "72px",
                          height: "72px",
                          borderRadius: "50%",
                          objectFit: "cover",
                        }}
                      />
                      <span className="bz-body-xs" style={{ fontWeight: 700 }}>
                        {colKey === "classic" ? "Original" : meta.title}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
