"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { PRESTIGE_STAGE1_DATA } from "./prestigeData";

export interface PrestigeHeaderProps {
  slug: string;
  itemCount: number;
  previewMode?: boolean;
  solidByDefault?: boolean;
  onOpenCart: () => void;
  onOpenTrackModal?: () => void;
  onSelectHeader?: () => void;
}

export function PrestigeHeader({
  slug,
  itemCount,
  previewMode = false,
  solidByDefault = false,
  onOpenCart,
  onOpenTrackModal,
  onSelectHeader,
}: PrestigeHeaderProps) {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(solidByDefault);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const data = PRESTIGE_STAGE1_DATA.header;
  const baseHref = `/s/${encodeURIComponent(slug)}`;
  const catalogHref = `${baseHref}/catalog`;

  function navHrefFor(label: string): string {
    const l = label.toLowerCase();
    if (l === "women") return `${baseHref}/collections/women`;
    if (l === "men") return `${baseHref}/collections/men`;
    if (l === "blog") return `${baseHref}/pages/blog`;
    if (l === "about") return `${baseHref}/pages/o-nas`;
    return catalogHref;
  }

  useEffect(() => {
    if (solidByDefault) {
      setScrolled(true);
      return;
    }
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [solidByDefault]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (previewMode) return;
    const q = searchQuery.trim();
    setSearchOpen(false);
    router.push(q ? `${catalogHref}?search=${encodeURIComponent(q)}` : catalogHref);
  }

  return (
    <>
      {/* 1. Condensed Top Countdown Announcement Bar */}
      <div className="pr-cd-bar">
        <div className="pr-cd-bar__inner">
          <div className="pr-cd-bar__text">
            <span className="pr-cd-bar__title">{data.countdownText}</span>
            {previewMode ? (
              <span className="pr-cd-bar__link">{data.countdownLinkLabel}</span>
            ) : (
              <Link href={catalogHref} className="pr-cd-bar__link">
                {data.countdownLinkLabel}
              </Link>
            )}
          </div>

          <div className="pr-cd-bar__timer" aria-label="Sale countdown">
            <div className="pr-cd-bar__unit-box">
              <span className="pr-cd-bar__digits">00</span>
              <span className="pr-cd-bar__unit">Day</span>
            </div>
            <span className="pr-cd-bar__sep">:</span>
            <div className="pr-cd-bar__unit-box">
              <span className="pr-cd-bar__digits">00</span>
              <span className="pr-cd-bar__unit">Hrs</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Sticky Header (Transparent over Hero on home; Solid White on inner pages) */}
      <div
        className={`pr-header-wrap${solidByDefault ? " pr-header-wrap--solid" : ""}`}
        onClick={onSelectHeader ? () => onSelectHeader() : undefined}
      >
        <header
          className={`pr-header${solidByDefault || scrolled || searchOpen ? " pr-header--solid" : ""}`}
        >
          <div className="pr-header__left">
            <button
              type="button"
              className="pr-header__burger"
              aria-label="Open menu"
              onClick={() => !previewMode && setDrawerOpen(true)}
            >
              <Menu size={22} strokeWidth={1.35} />
            </button>

            <nav aria-label="Main navigation">
              <ul className="pr-header__nav">
                {data.navItems.map((item) => (
                  <li key={item}>
                    {previewMode ? (
                      <span className="pr-header__nav-btn">{item}</span>
                    ) : (
                      <Link href={navHrefFor(item)} className="pr-header__nav-btn">
                        {item}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          {/* Center Wordmark Logo (White over hero / Black when solid) */}
          <div className="pr-header__logo">
            {previewMode ? (
              <span>
                <img
                  src={data.logoDark}
                  alt="Prestige"
                  className="pr-header__logo-dark"
                />
                <img
                  src={data.logoWhite}
                  alt="Prestige"
                  className="pr-header__logo-light"
                />
              </span>
            ) : (
              <Link href={`/s/${encodeURIComponent(slug)}`} aria-label="Prestige home">
                <img
                  src={data.logoDark}
                  alt="Prestige"
                  className="pr-header__logo-dark"
                />
                <img
                  src={data.logoWhite}
                  alt="Prestige"
                  className="pr-header__logo-light"
                />
              </Link>
            )}
          </div>

          {/* Right Utility Actions */}
          <div className="pr-header__right">
            <button
              type="button"
              className="pr-header__currency"
              aria-label="Currency selector"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" style={{ borderRadius: "999px", flexShrink: 0 }}>
                <clipPath id="prUsFlagClip">
                  <circle cx="12" cy="12" r="12" />
                </clipPath>
                <g clipPath="url(#prUsFlagClip)">
                  <rect width="24" height="24" fill="#ffffff" />
                  <rect y="0" width="24" height="2.4" fill="#b22234" />
                  <rect y="4.8" width="24" height="2.4" fill="#b22234" />
                  <rect y="9.6" width="24" height="2.4" fill="#b22234" />
                  <rect y="14.4" width="24" height="2.4" fill="#b22234" />
                  <rect y="19.2" width="24" height="2.4" fill="#b22234" />
                  <rect width="12" height="12" fill="#3c3b6e" />
                </g>
              </svg>
              <span>USD $</span>
              <ChevronDown size={13} strokeWidth={1.5} />
            </button>

            <button
              type="button"
              className="pr-header__icon-btn pr-header__account-desktop"
              aria-label="Account and order tracking"
              onClick={() => !previewMode && onOpenTrackModal?.()}
            >
              <User size={20} strokeWidth={1.35} />
            </button>

            <button
              type="button"
              className="pr-header__icon-btn"
              aria-label="Search"
              onClick={() => !previewMode && setSearchOpen((v) => !v)}
            >
              {searchOpen ? (
                <X size={20} strokeWidth={1.35} />
              ) : (
                <Search size={20} strokeWidth={1.35} />
              )}
            </button>

            <button
              type="button"
              className="pr-header__icon-btn"
              aria-label={`Cart (${itemCount})`}
              onClick={() => !previewMode && onOpenCart()}
            >
              <ShoppingBag size={20} strokeWidth={1.35} />
              {itemCount > 0 ? (
                <span className="pr-header__cart-dot">{itemCount}</span>
              ) : null}
            </button>
          </div>
        </header>

        {searchOpen ? (
          <div className="pr-search-bar">
            <form
              onSubmit={handleSearch}
              className="pr-container"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
                maxWidth: "780px",
              }}
            >
              <Search size={18} strokeWidth={1.4} />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search for bags, wallets, collections..."
                style={{
                  flex: 1,
                  border: "none",
                  outline: "none",
                  fontSize: "0.9375rem",
                  background: "transparent",
                }}
              />
              <button type="submit" className="pr-btn pr-btn--dark">
                Search
              </button>
            </form>
          </div>
        ) : null}
      </div>

      {/* Mobile Drawer Navigation */}
      {drawerOpen ? (
        <div
          className="pr-drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div className="pr-drawer" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                paddingBottom: "1rem",
                borderBottom: "1px solid #e5e5e5",
              }}
            >
              <img
                src={data.logoDark}
                alt="Prestige"
                style={{ width: "110px", height: "auto" }}
              />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setDrawerOpen(false)}
                style={{ background: "transparent", border: "none", cursor: "pointer" }}
              >
                <X size={20} strokeWidth={1.4} />
              </button>
            </div>

            <nav style={{ display: "grid", gap: "1.25rem" }}>
              {data.navItems.map((item) => (
                <Link
                  key={item}
                  href={navHrefFor(item)}
                  onClick={() => setDrawerOpen(false)}
                  className="pr-h5"
                  style={{
                    textDecoration: "none",
                    color: "#1c1c1c",
                    paddingBottom: "0.75rem",
                    borderBottom: "1px solid #efefef",
                  }}
                >
                  {item}
                </Link>
              ))}
            </nav>

            <div style={{ marginTop: "auto", paddingTop: "1rem" }}>
              <button
                type="button"
                className="pr-h6"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenTrackModal?.();
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  background: "transparent",
                  border: "none",
                  color: "#1c1c1c",
                  cursor: "pointer",
                }}
              >
                <User size={16} strokeWidth={1.4} />
                <span>Account / Track order</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
