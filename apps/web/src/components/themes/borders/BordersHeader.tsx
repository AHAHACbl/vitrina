"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "./borders.css";
import { BORDERS_STAGE1_DATA } from "./bordersData";
import { BORDERS_ALL_PRODUCTS } from "./bordersCatalog";
import {
  BordersArrowIcon,
  BordersBagIcon,
  BordersBurgerIcon,
  BordersChevronDownIcon,
  BordersCloseIcon,
  BordersSearchIcon,
  BordersUsFlagIcon,
} from "./BordersIcons";

export interface BordersHeaderProps {
  slug: string;
  itemCount: number;
  previewMode?: boolean;
  solidByDefault?: boolean;
  onOpenCart: () => void;
  onOpenTrackModal?: () => void;
  onSelectHeader?: () => void;
}

export function BordersHeader({
  slug,
  itemCount,
  previewMode = false,
  solidByDefault: _solidByDefault = true,
  onOpenCart,
  onOpenTrackModal,
  onSelectHeader,
}: BordersHeaderProps) {
  const router = useRouter();
  const [megaOpen, setMegaOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCurrency, setSelectedCurrency] = useState("United States · USD $");
  const [selectedLang, setSelectedLang] = useState("English");
  const headerRef = useRef<HTMLElement | null>(null);

  const data = BORDERS_STAGE1_DATA.header;
  const baseHref = `/s/${encodeURIComponent(slug)}`;
  const catalogHref = `${baseHref}/catalog`;

  const collectionHref = (col: string) =>
    col === "all" ? catalogHref : `${baseHref}/collections/${encodeURIComponent(col)}`;
  const productHref = (handle: string) =>
    `${baseHref}/products/${encodeURIComponent(handle)}`;
  const pageHref = (pageSlug: string) =>
    `${baseHref}/pages/${encodeURIComponent(pageSlug)}`;

  const anySidebarOpen = menuOpen || searchOpen || currencyOpen;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMegaOpen(false);
        setMenuOpen(false);
        setSearchOpen(false);
        setCurrencyOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!megaOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMegaOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [megaOpen]);

  useEffect(() => {
    if (!anySidebarOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [anySidebarOpen]);

  const liveSearchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return BORDERS_ALL_PRODUCTS.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.colors.some((c) => c.name.toLowerCase().includes(q)),
    ).slice(0, 6);
  }, [searchQuery]);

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
    <>
      <header
        ref={headerRef}
        className={`bd-header${megaOpen ? " is-mega-open" : ""}`}
        onClick={onSelectHeader ? () => onSelectHeader() : undefined}
        onMouseLeave={() => setMegaOpen(false)}
      >
        <div className="bd-header__grid">
          {/* Left: BORDERS Wordmark */}
          <div className="bd-header__logo-cell">
            {previewMode ? (
              <span className="bd-header__logo-link">
                <img
                  src={BORDERS_STAGE1_DATA.logo.src}
                  alt={BORDERS_STAGE1_DATA.logo.alt}
                  width={BORDERS_STAGE1_DATA.logo.width}
                  height={BORDERS_STAGE1_DATA.logo.height}
                  className="bd-header__logo-img"
                />
              </span>
            ) : (
              <Link
                href={baseHref}
                className="bd-header__logo-link"
                title={BORDERS_STAGE1_DATA.storeTitle}
              >
                <img
                  src={BORDERS_STAGE1_DATA.logo.src}
                  alt={BORDERS_STAGE1_DATA.logo.alt}
                  width={BORDERS_STAGE1_DATA.logo.width}
                  height={BORDERS_STAGE1_DATA.logo.height}
                  className="bd-header__logo-img"
                />
              </Link>
            )}
          </div>

          {/* Center-Right: Desktop Classic Navigation */}
          <nav className="bd-header__nav" aria-label="Main navigation">
            <ul className="bd-header__nav-list">
              <li
                className="bd-header__nav-item"
                onMouseEnter={() => !previewMode && setMegaOpen(true)}
              >
                <button
                  type="button"
                  className="bd-header__nav-link"
                  aria-expanded={megaOpen}
                  onClick={() => !previewMode && setMegaOpen((v) => !v)}
                >
                  <span className="bd-italic-hover">
                    {data.megaMenu.triggerLabel}
                  </span>
                  <span
                    className={`bd-header__chevron${megaOpen ? " is-open" : ""}`}
                  >
                    <BordersChevronDownIcon />
                  </span>
                </button>
              </li>

              {data.topLinks.map((item) => {
                const href =
                  item.type === "collection"
                    ? collectionHref(item.target)
                    : pageHref(item.target);
                return (
                  <li key={item.label} className="bd-header__nav-item">
                    {previewMode ? (
                      <span className="bd-header__nav-link">
                        <span className="bd-italic-hover">{item.label}</span>
                      </span>
                    ) : (
                      <Link
                        href={href}
                        className="bd-header__nav-link"
                        onClick={() => setMegaOpen(false)}
                      >
                        <span className="bd-italic-hover">{item.label}</span>
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Right: Bordered Icon Cells (Currency / Search / Cart / Mobile Menu) */}
          <div className="bd-header__icons">
            <button
              type="button"
              className="bd-header__icon-cell bd-portable-hide"
              title="Choose language / currency"
              aria-label="Choose language / currency"
              onClick={() => {
                if (previewMode) return;
                setMegaOpen(false);
                setCurrencyOpen(true);
              }}
            >
              <span className="bd-header__icon-inner">
                <BordersUsFlagIcon />
              </span>
            </button>

            <button
              type="button"
              className="bd-header__icon-cell"
              title="Open search"
              aria-label="Search"
              onClick={() => {
                if (previewMode) return;
                setMegaOpen(false);
                setSearchOpen(true);
              }}
            >
              <span className="bd-header__icon-inner">
                <BordersSearchIcon className="bd-icon-svg" />
              </span>
            </button>

            <button
              type="button"
              className="bd-header__icon-cell bd-header__cart-cell"
              title="Shopping Cart"
              aria-label={`Shopping Cart (${itemCount})`}
              onClick={() => {
                if (previewMode) return;
                setMegaOpen(false);
                onOpenCart();
              }}
            >
              <span className="bd-header__icon-inner bd-header__bag-wrap">
                <BordersBagIcon className="bd-icon-svg bd-icon-svg--bag" />
                <span className="bd-header__cart-count" aria-hidden="true">
                  {itemCount}
                </span>
              </span>
            </button>

            <button
              type="button"
              className="bd-header__icon-cell bd-header__burger-cell"
              title="Menu"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              onClick={() => {
                if (previewMode) return;
                setMegaOpen(false);
                setMenuOpen(true);
              }}
            >
              <span className="bd-header__icon-inner">
                <BordersBurgerIcon className="bd-icon-svg bd-icon-svg--burger" />
              </span>
            </button>
          </div>
        </div>

        {/* Full-Width Desktop Mega Menu Dropdown */}
        {megaOpen ? (
          <div className="bd-mega" role="region" aria-label="Shop categories">
            <div className="bd-mega__grid">
              {/* Left 2fr Column: Autumn & Summer stacked groups */}
              <div className="bd-mega__lists">
                {data.megaMenu.columns.map((group) => (
                  <div key={group.heading} className="bd-mega__group">
                    <span className="bd-mega__group-title">{group.heading}</span>
                    <ul className="bd-mega__links">
                      {group.links.map((lnk) => (
                        <li key={`${group.heading}-${lnk.label}`}>
                          <Link
                            href={collectionHref(lnk.collection)}
                            className="bd-mega__big-link bd-arrow-link"
                            onClick={() => setMegaOpen(false)}
                          >
                            <span className="bd-arrow-link__icon">
                              <BordersArrowIcon direction="right" />
                            </span>
                            <span className="bd-arrow-link__text bd-italic-hover">
                              {lnk.label}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Right 2x 1fr Promo Cards */}
              {data.megaMenu.promos.map((promo) => {
                const href =
                  promo.hrefType === "collection"
                    ? collectionHref(promo.target)
                    : productHref(promo.target);
                return (
                  <div key={promo.title} className="bd-mega__promo">
                    <Link
                      href={href}
                      className="bd-mega__promo-img-wrap"
                      style={{ aspectRatio: promo.aspectRatio }}
                      onClick={() => setMegaOpen(false)}
                    >
                      <img src={promo.image} alt={promo.title} loading="lazy" />
                    </Link>
                    <p className="bd-mega__promo-title">{promo.title}</p>
                    <Link
                      href={href}
                      className="bd-btn bd-btn--outline bd-btn--medium bd-btn--arrow"
                      onClick={() => setMegaOpen(false)}
                    >
                      <span className="bd-btn__text">{promo.ctaLabel}</span>
                      <span className="bd-btn__arrow">
                        <BordersArrowIcon direction="right" />
                      </span>
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </header>

      {/* Mega Menu Backdrop */}
      {megaOpen ? (
        <div
          className="bd-mega-overlay"
          aria-hidden="true"
          onClick={() => setMegaOpen(false)}
        />
      ) : null}

      {/* Slide-Over Search Sidebar */}
      {searchOpen ? (
        <div
          className="bd-sidebar-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Search"
          onClick={() => setSearchOpen(false)}
        >
          <div className="bd-sidebar" onClick={(e) => e.stopPropagation()}>
            <div className="bd-sidebar__header">
              <span className="bd-sidebar__title">Search</span>
              <button
                type="button"
                className="bd-sidebar__close"
                aria-label="Close sidebar"
                onClick={() => setSearchOpen(false)}
              >
                <BordersCloseIcon />
              </button>
            </div>

            <div className="bd-sidebar__body">
              <form
                onSubmit={handleSearchSubmit}
                className="bd-sidebar__search-box"
              >
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Type a keyword..."
                  className="bd-input bd-sidebar__search-input"
                  aria-label="Search products"
                />
              </form>

              {searchQuery.trim() ? (
                <div className="bd-sidebar__section">
                  <span className="bd-sidebar__section-label">
                    RESULTS ({liveSearchMatches.length})
                  </span>
                  {liveSearchMatches.length === 0 ? (
                    <p className="bd-sidebar__empty">
                      No matching pieces found for &ldquo;{searchQuery}&rdquo;.
                    </p>
                  ) : (
                    <div>
                      {liveSearchMatches.map((prod) => (
                        <Link
                          key={prod.handle}
                          href={productHref(prod.handle)}
                          className="bd-sidebar__result-item"
                          onClick={() => setSearchOpen(false)}
                        >
                          <img
                            src={prod.primaryImage}
                            alt={prod.title}
                            className="bd-sidebar__result-thumb"
                          />
                          <div className="bd-sidebar__result-meta">
                            <span className="bd-sidebar__result-title">
                              {prod.title}
                            </span>
                            <span className="bd-sidebar__result-price">
                              {prod.price}
                            </span>
                          </div>
                        </Link>
                      ))}
                      <div className="bd-sidebar__search-all-wrap">
                        <Link
                          href={`${catalogHref}?search=${encodeURIComponent(searchQuery.trim())}`}
                          className="bd-btn bd-btn--solid bd-btn--medium bd-btn--full"
                          onClick={() => setSearchOpen(false)}
                        >
                          <span className="bd-btn__text">
                            View all results
                          </span>
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bd-sidebar__section">
                  <span className="bd-sidebar__section-label">POPULAR</span>
                  {data.searchPopular.map((item) => (
                    <Link
                      key={item.label}
                      href={collectionHref(item.collection)}
                      className="bd-sidebar__row-link bd-arrow-link"
                      onClick={() => setSearchOpen(false)}
                    >
                      <span className="bd-arrow-link__icon">
                        <BordersArrowIcon direction="right" />
                      </span>
                      <span className="bd-arrow-link__text bd-italic-hover">
                        {item.label}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Slide-Over Mobile Navigation Sidebar */}
      {menuOpen ? (
        <div
          className="bd-sidebar-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          onClick={() => setMenuOpen(false)}
        >
          <div className="bd-sidebar" onClick={(e) => e.stopPropagation()}>
            <div className="bd-sidebar__header">
              <span className="bd-sidebar__title">Menu</span>
              <button
                type="button"
                className="bd-sidebar__close"
                aria-label="Close sidebar"
                onClick={() => setMenuOpen(false)}
              >
                <BordersCloseIcon />
              </button>
            </div>

            <div className="bd-sidebar__body">
              {data.megaMenu.columns.map((group) => (
                <div key={group.heading} className="bd-sidebar__nav-group">
                  <span className="bd-sidebar__nav-heading">
                    {group.heading}
                  </span>
                  <ul className="bd-sidebar__nav-list">
                    {group.links.map((lnk) => (
                      <li key={`${group.heading}-${lnk.label}`}>
                        <Link
                          href={collectionHref(lnk.collection)}
                          className="bd-sidebar__big-link bd-arrow-link"
                          onClick={() => setMenuOpen(false)}
                        >
                          <span className="bd-arrow-link__icon">
                            <BordersArrowIcon direction="right" />
                          </span>
                          <span className="bd-arrow-link__text bd-italic-hover">
                            {lnk.label}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              <div className="bd-sidebar__nav-group">
                <ul className="bd-sidebar__nav-list bd-sidebar__nav-list--sm">
                  {data.topLinks.map((lnk) => (
                    <li key={lnk.label}>
                      <Link
                        href={
                          lnk.type === "collection"
                            ? collectionHref(lnk.target)
                            : pageHref(lnk.target)
                        }
                        className="bd-sidebar__small-link bd-arrow-link"
                        onClick={() => setMenuOpen(false)}
                      >
                        <span className="bd-arrow-link__icon">
                          <BordersArrowIcon direction="right" />
                        </span>
                        <span className="bd-arrow-link__text bd-italic-hover">
                          {lnk.label}
                        </span>
                      </Link>
                    </li>
                  ))}
                  {onOpenTrackModal ? (
                    <li>
                      <button
                        type="button"
                        className="bd-sidebar__small-link bd-arrow-link"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenTrackModal();
                        }}
                      >
                        <span className="bd-arrow-link__icon">
                          <BordersArrowIcon direction="right" />
                        </span>
                        <span className="bd-arrow-link__text bd-italic-hover">
                          Track Order
                        </span>
                      </button>
                    </li>
                  ) : null}
                </ul>
              </div>
            </div>

            <div className="bd-sidebar__footer">
              <div className="bd-sidebar__social-pills">
                {data.mobileSocial.map((net) => (
                  <Link
                    key={net}
                    href={pageHref("contact")}
                    className="bd-btn bd-btn--outline bd-btn--medium"
                    onClick={() => setMenuOpen(false)}
                  >
                    <span className="bd-btn__text">{net}</span>
                  </Link>
                ))}
              </div>
              <div className="bd-sidebar__locale-row">
                <div className="bd-sidebar__locale-col">
                  <span className="bd-sidebar__locale-label">
                    Choose language
                  </span>
                  <div className="bd-select-wrap">
                    <select
                      className="vitrina-select bd-select"
                      value={selectedLang}
                      onChange={(e) => setSelectedLang(e.target.value)}
                      aria-label="Choose language"
                    >
                      {data.languages.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                    <span className="bd-select-caret" aria-hidden="true">
                      <BordersChevronDownIcon />
                    </span>
                  </div>
                </div>
                <div className="bd-sidebar__locale-col">
                  <span className="bd-sidebar__locale-label">
                    Choose currency
                  </span>
                  <div className="bd-select-wrap">
                    <select
                      className="vitrina-select bd-select"
                      value={selectedCurrency}
                      onChange={(e) => setSelectedCurrency(e.target.value)}
                      aria-label="Choose currency"
                    >
                      {data.currencies.map((cur) => {
                        const val = `${cur.label} · ${cur.currency}`;
                        return (
                          <option key={cur.code} value={val}>
                            {val}
                          </option>
                        );
                      })}
                    </select>
                    <span className="bd-select-caret" aria-hidden="true">
                      <BordersChevronDownIcon />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Slide-Over Currency Sidebar (Desktop US Flag Trigger) */}
      {currencyOpen ? (
        <div
          className="bd-sidebar-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Choose currency"
          onClick={() => setCurrencyOpen(false)}
        >
          <div className="bd-sidebar" onClick={(e) => e.stopPropagation()}>
            <div className="bd-sidebar__header">
              <span className="bd-sidebar__title">Choose currency</span>
              <button
                type="button"
                className="bd-sidebar__close"
                aria-label="Close sidebar"
                onClick={() => setCurrencyOpen(false)}
              >
                <BordersCloseIcon />
              </button>
            </div>
            <div className="bd-sidebar__body">
              <div className="bd-sidebar__section">
                <span className="bd-sidebar__section-label">
                  COUNTRY / CURRENCY
                </span>
                {data.currencies.map((cur) => {
                  const val = `${cur.label} · ${cur.currency}`;
                  const active = selectedCurrency === val;
                  return (
                    <button
                      key={cur.code}
                      type="button"
                      className={`bd-sidebar__row-link${active ? " is-active" : ""}`}
                      onClick={() => {
                        setSelectedCurrency(val);
                        setCurrencyOpen(false);
                      }}
                    >
                      <span>{cur.label}</span>
                      <span className="bd-sidebar__currency-code">
                        {cur.currency}
                      </span>
                    </button>
                  );
                })}
              </div>
              {onOpenTrackModal ? (
                <div className="bd-sidebar__section">
                  <span className="bd-sidebar__section-label">ORDERS</span>
                  <button
                    type="button"
                    className="bd-sidebar__row-link bd-arrow-link"
                    onClick={() => {
                      setCurrencyOpen(false);
                      onOpenTrackModal();
                    }}
                  >
                    <span className="bd-arrow-link__icon">
                      <BordersArrowIcon direction="right" />
                    </span>
                    <span className="bd-arrow-link__text bd-italic-hover">
                      Track your order
                    </span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
