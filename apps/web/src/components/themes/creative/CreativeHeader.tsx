"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import "./creative.css";
import { CREATIVE_STAGE1_DATA } from "./creativeData";

export interface CreativeHeaderProps {
  slug: string;
  itemCount: number;
  previewMode?: boolean;
  solidByDefault?: boolean;
  onOpenCart: () => void;
  onOpenTrackModal?: () => void;
  onSelectHeader?: () => void;
}

function AnnouncementSvg({ kind }: { kind: string }) {
  if (kind === "shirt") {
    return (
      <svg viewBox="0 0 25 25" fill="none" aria-hidden="true">
        <line x1="12" y1="4.5" x2="12" y2="7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="4.5" y1="8" x2="4.5" y2="11.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="19.5" y1="8" x2="19.5" y2="11.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="14" y1="9.5" x2="17" y2="9.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
        <path
          d="M15.973.943A.5.5,0,0,1,16.5.5a7.5,7.5,0,0,1,7,7.483V11a.5.5,0,0,1-.5.5H19.5V23a.5.5,0,0,1-.5.5H5a.5.5,0,0,1-.5-.5V11.5H1A.5.5,0,0,1,.5,11V7.984A7.5,7.5,0,0,1,7.5.5a.5.5,0,0,1,.53.442,4,4,0,0,0,7.948,0Z"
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
        <path d="M14.49,5.5V1A.5.5,0,0,0,14,.5H11a.5.5,0,0,0-.5.5V5.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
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
      <circle cx="19.999" cy="17.989" r="1.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="12.999" y1="3.489" x2="23.499" y2="3.489" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="0.499" y1="20.489" x2="15.499" y2="20.489" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CreativeHeader({
  slug,
  itemCount,
  previewMode = false,
  solidByDefault = false,
  onOpenCart,
  onOpenTrackModal,
  onSelectHeader,
}: CreativeHeaderProps) {
  const router = useRouter();
  const [annIdx, setAnnIdx] = useState(0);
  const [scrolled, setScrolled] = useState(solidByDefault);
  const [hovered, setHovered] = useState(false);
  const [openMega, setOpenMega] = useState<"" | "store" | "collections">("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const announcements = CREATIVE_STAGE1_DATA.announcements;
  const header = CREATIVE_STAGE1_DATA.header;
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  const resolveHref = (path: string) =>
    path.startsWith("/") ? `${baseHref}${path}` : `${baseHref}/catalog`;

  useEffect(() => {
    const id = window.setInterval(() => {
      setAnnIdx((prev) => (prev + 1) % announcements.length);
    }, 8000);
    return () => window.clearInterval(id);
  }, [announcements.length]);

  useEffect(() => {
    if (solidByDefault) {
      setScrolled(true);
      return;
    }
    const onScroll = () => setScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [solidByDefault]);

  const activeAnn = announcements[annIdx] ?? announcements[0];
  const isSolid = solidByDefault || scrolled || hovered || Boolean(openMega);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (previewMode) return;
    const q = searchQuery.trim();
    setSearchOpen(false);
    router.push(
      q
        ? `${baseHref}/catalog?search=${encodeURIComponent(q)}`
        : `${baseHref}/catalog`,
    );
  }

  return (
    <>
      {/* 1. Dark Chalk Announcement Bar */}
      <div className="cr-ann" role="region" aria-label="Store announcements">
        <div className="cr-ann__inner">
          <button
            type="button"
            className="cr-ann__nav cr-ann__nav--prev"
            aria-label="Previous announcement"
            onClick={() =>
              setAnnIdx((i) => (i - 1 + announcements.length) % announcements.length)
            }
          >
            <ChevronLeft size={14} strokeWidth={1.6} />
          </button>

          <div className="cr-ann__msg">
            <span className="cr-ann__icon">
              <AnnouncementSvg kind={activeAnn.icon} />
            </span>
            <span>{activeAnn.text}</span>
          </div>

          <button
            type="button"
            className="cr-ann__nav cr-ann__nav--next"
            aria-label="Next announcement"
            onClick={() => setAnnIdx((i) => (i + 1) % announcements.length)}
          >
            <ChevronRight size={14} strokeWidth={1.6} />
          </button>
        </div>
      </div>

      {/* 2. Sticky Transparent -> Solid White Chalk Header */}
      <div
        className={`cr-header-wrap${solidByDefault ? " cr-header-wrap--solid" : ""}`}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => {
          setHovered(false);
          setOpenMega("");
        }}
        onClick={onSelectHeader ? () => onSelectHeader() : undefined}
      >
        <header className={`cr-header${isSolid ? " cr-header--solid" : ""}`}>
          <div className="cr-header__left">
            <button
              type="button"
              className="cr-header__burger"
              aria-label="Open navigation menu"
              onClick={() => !previewMode && setDrawerOpen(true)}
            >
              <Menu size={21} strokeWidth={1.5} />
            </button>

            <div className="cr-header__logo-box">
              {previewMode ? (
                <span className="cr-header__logo">
                  <img
                    src={header.logoDark}
                    alt="Chalk"
                    className="cr-header__logo-img cr-header__logo-dark"
                  />
                  <img
                    src={header.logoWhite}
                    alt="Chalk"
                    className="cr-header__logo-img cr-header__logo-white"
                  />
                </span>
              ) : (
                <Link
                  href={baseHref}
                  className="cr-header__logo"
                  aria-label="Chalk home"
                  onClick={() => setOpenMega("")}
                >
                  <img
                    src={header.logoDark}
                    alt="Chalk"
                    className="cr-header__logo-img cr-header__logo-dark"
                  />
                  <img
                    src={header.logoWhite}
                    alt="Chalk"
                    className="cr-header__logo-img cr-header__logo-white"
                  />
                </Link>
              )}
            </div>

            <nav aria-label="Main navigation">
              <ul className="cr-header__nav">
                {header.navItems.map((item) => {
                  const hasMega =
                    item.megaKey === "store" || item.megaKey === "collections";
                  if (hasMega) {
                    const key = item.megaKey as "store" | "collections";
                    return (
                      <li
                        key={item.label}
                        onMouseEnter={() => !previewMode && setOpenMega(key)}
                      >
                        <button
                          type="button"
                          className="cr-header__nav-link"
                          data-open={openMega === key ? "true" : "false"}
                          aria-expanded={openMega === key}
                          onClick={() =>
                            !previewMode &&
                            setOpenMega((curr) => (curr === key ? "" : key))
                          }
                        >
                          <span>{item.label}</span>
                          <ChevronDown size={12} strokeWidth={1.6} />
                        </button>
                      </li>
                    );
                  }
                  const isSale = item.label.toLowerCase() === "sale";
                  const linkCls = `cr-header__nav-link${
                    isSale ? " cr-header__nav-link--sale" : ""
                  }`;
                  return (
                    <li key={item.label} onMouseEnter={() => setOpenMega("")}>
                      {previewMode ? (
                        <span className={linkCls}>{item.label}</span>
                      ) : (
                        <Link
                          href={resolveHref(item.href)}
                          className={linkCls}
                          onClick={() => setOpenMega("")}
                        >
                          {item.label}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          <div className="cr-header__right">
            <button
              type="button"
              className="cr-header__locale"
              aria-label="Country and currency"
            >
              <span>Netherlands (EUR €)</span>
              <ChevronDown size={11} strokeWidth={1.5} />
            </button>

            <button
              type="button"
              className="cr-header__locale"
              aria-label="Language"
            >
              <span>English</span>
              <ChevronDown size={11} strokeWidth={1.5} />
            </button>

            <button
              type="button"
              className="cr-header__icon-btn cr-header__account-desktop"
              aria-label="Account and order tracking"
              onClick={() => !previewMode && onOpenTrackModal?.()}
            >
              <User size={19} strokeWidth={1.45} />
            </button>

            <button
              type="button"
              className="cr-header__icon-btn"
              aria-label={`Cart (${itemCount})`}
              onClick={() => !previewMode && onOpenCart()}
            >
              <ShoppingBag size={19} strokeWidth={1.45} />
              <span className="cr-header__cart-badge">{itemCount}</span>
            </button>

            <button
              type="button"
              className="cr-header__icon-btn"
              aria-label="Search store"
              onClick={() => !previewMode && setSearchOpen(true)}
            >
              <Search size={19} strokeWidth={1.45} />
            </button>
          </div>
        </header>

        {/* Desktop Store Mega Menu */}
        {openMega === "store" && !previewMode ? (
          <div className="cr-mega" role="region" aria-label="Store menu">
            <div className="cr-mega__inner">
              <div className="cr-mega__store-grid">
                <div className="cr-mega__cols">
                  {header.storeMega.columns.map((col) => (
                    <div key={col.heading}>
                      <p className="cr-mega__col-title">{col.heading}</p>
                      <ul className="cr-mega__col-list">
                        {col.links.map((lnk) => (
                          <li key={lnk.label}>
                            <Link
                              href={resolveHref(lnk.href)}
                              className="cr-mega__col-link"
                              onClick={() => setOpenMega("")}
                            >
                              {lnk.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <div className="cr-mega__promos">
                  {header.storeMega.promos.map((promo) => (
                    <Link
                      key={promo.title}
                      href={resolveHref(promo.href)}
                      className="cr-mega__promo-card"
                      onClick={() => setOpenMega("")}
                    >
                      <div className="cr-mega__promo-media">
                        <img src={promo.image} alt={promo.title} loading="lazy" />
                      </div>
                      <span className="cr-mega__promo-title">{promo.title}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Desktop Collections Mega Menu */}
        {openMega === "collections" && !previewMode ? (
          <div className="cr-mega" role="region" aria-label="Collections menu">
            <div className="cr-mega__inner">
              <div className="cr-mega__col-tiles">
                {header.collectionsMega.map((col) => (
                  <Link
                    key={col.title}
                    href={resolveHref(col.href)}
                    className="cr-mega__tile"
                    onClick={() => setOpenMega("")}
                  >
                    <div className="cr-mega__tile-media">
                      <img src={col.image} alt={col.title} loading="lazy" />
                    </div>
                    <span className="cr-mega__tile-title">{col.title}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Slide-Over Search Drawer */}
      {searchOpen ? (
        <div
          className="cr-drawer-backdrop cr-drawer-backdrop--right"
          onClick={() => setSearchOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Search store"
        >
          <div className="cr-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="cr-drawer__head">
              <h3 style={{ fontSize: "17px", fontWeight: 500 }}>Search</h3>
              <button
                type="button"
                className="cr-drawer__close"
                aria-label="Close search"
                onClick={() => setSearchOpen(false)}
              >
                <X size={20} strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSearchSubmit} className="cr-search-form">
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search our store..."
              />
              <button
                type="submit"
                className="cr-btn cr-btn--primary cr-btn--sm"
              >
                Search
              </button>
            </form>

            <div style={{ display: "grid", gap: "10px", marginTop: "6px" }}>
              <p style={{ fontSize: "12px", color: "rgba(33,33,33,0.55)" }}>
                Popular collections
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {header.collectionsMega.map((c) => (
                  <Link
                    key={c.title}
                    href={resolveHref(c.href)}
                    onClick={() => setSearchOpen(false)}
                    className="cr-col-pill"
                    style={{ textDecoration: "none" }}
                  >
                    {c.title}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile Navigation Drawer */}
      {drawerOpen ? (
        <div
          className="cr-drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div className="cr-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="cr-drawer__head">
              <img
                src={header.logoDark}
                alt="Chalk"
                style={{ height: "42px", width: "auto" }}
              />
              <button
                type="button"
                className="cr-drawer__close"
                aria-label="Close menu"
                onClick={() => setDrawerOpen(false)}
              >
                <X size={20} strokeWidth={1.5} />
              </button>
            </div>

            <nav style={{ display: "grid", gap: "4px" }}>
              {[
                { label: "All products", href: "/catalog" },
                { label: "Jackets & Overshirts", href: "/collections/jackets-overshirts" },
                { label: "Pants & Shorts", href: "/collections/pants-shorts" },
                { label: "Shirts", href: "/collections/shirts" },
                { label: "Sweatshirts", href: "/collections/sweatshirts" },
                { label: "Organic", href: "/collections/organic" },
                { label: "On sale", href: "/collections/on-sale" },
                { label: "Journal", href: "/pages/blog" },
                { label: "About us", href: "/pages/o-nas" },
                { label: "FAQ & Contact", href: "/pages/faq" },
              ].map((lnk) => (
                <Link
                  key={lnk.label}
                  href={resolveHref(lnk.href)}
                  onClick={() => setDrawerOpen(false)}
                  style={{
                    padding: "11px 0",
                    borderBottom: "1px solid rgba(33,33,33,0.1)",
                    fontSize: "14px",
                    textDecoration: "none",
                    color: lnk.label === "On sale" ? "#c00000" : "#212121",
                  }}
                >
                  {lnk.label}
                </Link>
              ))}
            </nav>

            <div style={{ marginTop: "auto", paddingTop: "12px" }}>
              <button
                type="button"
                className="cr-btn cr-btn--hollow cr-btn--full"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenTrackModal?.();
                }}
              >
                <User size={15} strokeWidth={1.5} />
                <span>Track order</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
