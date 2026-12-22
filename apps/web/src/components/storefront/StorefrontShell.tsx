"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import { ShopStyles } from "./ShopContent";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  Mail,
  Menu,
  Package,
  Plus,
  Search,
  Send,
  ShoppingBag,
  Star,
  X,
} from "lucide-react";
import {
  formatRub,
  type ThemeCode,
  type ThemeConfig,
  type ThemeSection,
  type ThemeTokens,
} from "@vitrina/shared";
import { apiPost } from "@/lib/api";
import { useOptionalCart } from "./CartProvider";
import { CartDrawer } from "./CartDrawer";
import "../themes/prestige/prestige.css";
import { PrestigeHeader } from "../themes/prestige/PrestigeHeader";
import {
  PrestigeFooter,
  PrestigeSocialAndIcons,
} from "../themes/prestige/PrestigeFooter";
import { CamelliaHeader, CamelliaFooter } from "../themes/camellia";
import {
  CreativeHeader,
  CreativeNewsletter,
  CreativeFooter,
} from "../themes/creative";
import { BordersHeader, BordersFooter } from "../themes/borders";
import { BassHeader, BassFooter } from "../themes/bass";
import { BlazeHeader, BlazeFooter } from "../themes/blaze";
import {
  getAspectClass,
  getDefaultVariant,
  getDiscountPercent,
  getEffectiveTokens,
  getProductPrimaryImage,
  isDarkColor,
  isLegacyOrMissingImageUrl,
  resolveFontFamily,
  resolveStorefrontUrl,
  StorefrontContext,
  type StorefrontMenu,
  type StorefrontMenuItem,
  type StorefrontPageSummary,
  type StorefrontPaymentProvider,
  type StorefrontProduct,
  type StorefrontStore,
} from "./types";

const StorefrontChromeContext = createContext(false);

export function useHasStorefrontChrome(): boolean {
  return useContext(StorefrontChromeContext);
}

export function getThemeCssVars(tokens: ThemeTokens): React.CSSProperties {
  const accentInk = isDarkColor(tokens.colorAccent) ? "#FFFFFF" : "#131411";
  return {
    "--sf-paper": tokens.colorBg,
    "--sf-surface": tokens.colorSurface,
    "--sf-text": tokens.colorText,
    "--sf-muted": tokens.colorMuted,
    "--sf-cta": tokens.colorPrimary,
    "--sf-label": tokens.colorPrimaryText,
    "--sf-accent": tokens.colorAccent,
    "--sf-accent-ink": accentInk,
    "--sf-line": tokens.colorBorder,
    "--sf-card": tokens.radiusCard,
    "--sf-radius": tokens.radiusButton,
    "--sf-max": tokens.containerMaxWidth,
    "--sf-head-font": resolveFontFamily(tokens.fontHeading),
    "--sf-body-font": resolveFontFamily(tokens.fontBody),
    backgroundColor: tokens.colorBg,
    color: tokens.colorText,
    fontFamily: resolveFontFamily(tokens.fontBody),
  } as React.CSSProperties;
}

// ============================================================================
// Announcement Bar (5 Structurally Distinct Official Shopify Theme Strips)
// ============================================================================

export type PreviewViewport = "desktop" | "tablet" | "mobile";

export interface AnnouncementBarViewProps {
  slug: string;
  themeCode: ThemeCode;
  tokens: ThemeTokens;
  settings: Extract<ThemeSection, { type: "announcement_bar" }>["settings"];
  previewMode?: boolean;
  previewViewport?: PreviewViewport;
}

export function AnnouncementBarView({
  slug,
  themeCode,
  tokens,
  settings,
  previewMode = false,
}: AnnouncementBarViewProps) {
  const defaultBg =
    themeCode === "sever"
      ? "#FFFFFF"
      : themeCode === "techno"
        ? "#162261"
        : themeCode === "klassika"
          ? "#1C1C1C"
          : themeCode === "botanika"
            ? "#F4EFE6"
            : "#EDEBE7";
  const defaultText =
    themeCode === "sever"
      ? "#121212"
      : themeCode === "techno" || themeCode === "klassika"
        ? "#FFFFFF"
        : themeCode === "botanika"
          ? "#2E2A39"
          : "#2A3743";

  const bg = settings.backgroundColor || defaultBg || tokens.colorPrimary;
  const fg = settings.textColor || defaultText || tokens.colorPrimaryText;

  const content = (
    <>
      <span>{settings.text}</span>
      {settings.linkText && settings.linkUrl ? (
        previewMode ? (
          <u className="ml-2 cursor-default">{settings.linkText}</u>
        ) : (
          <Link
            className="ml-2 underline underline-offset-4 hover:opacity-80"
            href={resolveStorefrontUrl(slug, settings.linkUrl)}
          >
            {settings.linkText}
          </Link>
        )
      ) : null}
    </>
  );

  return (
    <div
      className="sf-ann"
      data-ann-theme={themeCode}
      style={{
        backgroundColor: bg,
        color: fg,
        borderColor:
          themeCode === "sever"
            ? "#E8E8E8"
            : themeCode === "botanika"
              ? "#EAE2D6"
              : "transparent",
      }}
    >
      {content}
    </div>
  );
}

// ============================================================================
// Storefront Header (5 1:1 Shopify Demo Mastheads)
// ============================================================================

export interface StorefrontHeaderProps {
  store: StorefrontStore;
  config: ThemeConfig;
  tokens: ThemeTokens;
  menusByLocation: Record<string, StorefrontMenu>;
  previewMode?: boolean;
  previewViewport?: PreviewViewport;
  onOpenTrackModal?: () => void;
  selectedHeader?: boolean;
  onSelectHeader?: () => void;
}

const FALLBACK_HEADER_MENUS: Readonly<
  Record<ThemeCode, readonly StorefrontMenuItem[]>
> = {
  sever: [
    { id: "dawn-bags", label: "Сумки", url: "/catalog" },
    { id: "dawn-shoes", label: "Обувь", url: "/catalog" },
    { id: "dawn-catalog", label: "Каталог", url: "/catalog" },
  ],
  techno: [
    { id: "wh-phones", label: "Смартфоны", url: "/catalog" },
    { id: "wh-audio", label: "Аудио и ANC", url: "/catalog" },
    { id: "wh-laptops", label: "Ноутбуки", url: "/catalog" },
    { id: "wh-watches", label: "Умные часы", url: "/catalog" },
    { id: "wh-catalog", label: "Весь каталог", url: "/catalog" },
  ],
  klassika: [
    { id: "pr-coats", label: "Верхняя одежда", url: "/catalog" },
    { id: "pr-bags", label: "Сумки", url: "/catalog" },
    { id: "pr-cashmere", label: "Кашемир", url: "/catalog" },
    { id: "pr-catalog", label: "Каталог", url: "/catalog" },
  ],
  botanika: [
    { id: "sn-cleanse", label: "Очищение", url: "/catalog" },
    { id: "sn-serums", label: "Сыворотки", url: "/catalog" },
    { id: "sn-cream", label: "Увлажнение", url: "/catalog" },
    { id: "sn-catalog", label: "Весь уход", url: "/catalog" },
  ],
  urban: [
    { id: "im-new", label: "Новинки", url: "/catalog" },
    { id: "im-linen", label: "Боксы", url: "/catalog" },
    { id: "im-bags", label: "Весь каталог", url: "/catalog" },
  ],
  ignite: [
    { id: "ig-phones", label: "Смартфоны", url: "/catalog" },
    { id: "ig-laptops", label: "Ноутбуки", url: "/catalog" },
    { id: "ig-audio", label: "Наушники", url: "/catalog" },
    { id: "ig-all", label: "Весь каталог", url: "/catalog" },
  ],
  impact: [
    { id: "imp-anc", label: "Наушники ANC", url: "/catalog" },
    { id: "imp-spk", label: "Акустика", url: "/catalog" },
    { id: "imp-all", label: "Каталог", url: "/catalog" },
  ],
  prestige: [
    { id: "prs-bags", label: "Сумки", url: "/catalog" },
    { id: "prs-coats", label: "Пальто и кашемир", url: "/catalog" },
    { id: "prs-all", label: "Коллекция", url: "/catalog" },
  ],
  broadcast: [
    { id: "brd-new", label: "Новинки", url: "/catalog" },
    { id: "brd-knit", label: "Трикотаж", url: "/catalog" },
    { id: "brd-all", label: "Каталог", url: "/catalog" },
  ],
  symmetry: [
    { id: "sym-new", label: "Новинки", url: "/catalog" },
    { id: "sym-coats", label: "Пальто", url: "/catalog" },
    { id: "sym-bags", label: "Сумки", url: "/catalog" },
  ],
  borders: [
    { id: "bdr-garments", label: "Гардероб", url: "/catalog" },
    { id: "bdr-objects", label: "Объекты", url: "/catalog" },
    { id: "bdr-all", label: "Индекс", url: "/catalog" },
  ],
  copenhagen: [
    { id: "cph-cloth", label: "Одежда", url: "/catalog" },
    { id: "cph-home", label: "Дом и свет", url: "/catalog" },
    { id: "cph-all", label: "Каталог", url: "/catalog" },
  ],
  beyours: [
    { id: "by-clean", label: "Очищение", url: "/catalog" },
    { id: "by-serum", label: "Сыворотки", url: "/catalog" },
    { id: "by-all", label: "Весь уход", url: "/catalog" },
  ],
  local: [
    { id: "loc-coffee", label: "Кофе", url: "/catalog" },
    { id: "loc-pantry", label: "Бакалея", url: "/catalog" },
    { id: "loc-all", label: "Вся лавка", url: "/catalog" },
  ],
  pipeline: [
    { id: "pip-outer", label: "Верхняя одежда", url: "/catalog" },
    { id: "pip-knit", label: "Меринос", url: "/catalog" },
    { id: "pip-all", label: "Каталог", url: "/catalog" },
  ],
};

function isTrackNavItem(item: { url: string; label: string }): boolean {
  return (
    item.url === "/track" ||
    item.url.endsWith("/track") ||
    item.label.toLowerCase().includes("отслед")
  );
}

export function StorefrontHeader({
  store,
  config,
  tokens,
  menusByLocation,
  previewMode = false,
  previewViewport,
  onOpenTrackModal,
  selectedHeader = false,
  onSelectHeader,
}: StorefrontHeaderProps) {
  const isMobileVp = previewViewport === "mobile";
  const isTabletVp = previewViewport === "tablet";
  const isCompactVp = isMobileVp || isTabletVp;
  const router = useRouter();
  const cart = useOptionalCart();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const slug = store.slug;
  const themeCode = config.themeCode;
  const headerMenu = menusByLocation["header"];

  const navItems = useMemo(() => {
    if (headerMenu && headerMenu.items.length > 0) {
      return headerMenu.items;
    }
    return [...FALLBACK_HEADER_MENUS[themeCode]];
  }, [headerMenu, themeCode]);

  const nonTrackNavItems = useMemo(
    () => navItems.filter((item) => !isTrackNavItem(item)),
    [navItems],
  );

  const trackNavItem = useMemo(
    () => navItems.find((item) => isTrackNavItem(item)),
    [navItems],
  );

  const logoText = config.header.logoText || store.name;
  const rawLogoUrl = config.header.logoUrl || store.logoUrl;
  const logoUrl = !isLegacyOrMissingImageUrl(rawLogoUrl) ? rawLogoUrl : null;
  const itemCount = cart?.itemCount ?? 0;

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (previewMode) return;
    const q = searchValue.trim();
    const target = q
      ? `/s/${encodeURIComponent(slug)}/catalog?search=${encodeURIComponent(q)}`
      : `/s/${encodeURIComponent(slug)}/catalog`;
    setSearchOpen(false);
    setMobileMenuOpen(false);
    router.push(target);
  }

  function renderNavItem(
    item: { id: string; label: string; url: string; openInNewTab?: boolean },
    customClassName: string,
    customColor?: string,
  ) {
    const isTrack = isTrackNavItem(item);
    const resolved = resolveStorefrontUrl(slug, item.url);
    const style = customColor ? { color: customColor } : undefined;

    if (previewMode) {
      return (
        <span
          key={item.id}
          className={`${customClassName} cursor-default select-none`}
          style={style}
        >
          {item.label}
        </span>
      );
    }

    if (isTrack && onOpenTrackModal) {
      return (
        <button
          key={item.id}
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onOpenTrackModal();
          }}
          className={customClassName}
          style={style}
        >
          {item.label}
        </button>
      );
    }

    return (
      <Link
        key={item.id}
        href={resolved}
        target={item.openInNewTab ? "_blank" : undefined}
        rel={item.openInNewTab ? "noopener noreferrer" : undefined}
        onClick={() => setMobileMenuOpen(false)}
        className={customClassName}
        style={style}
      >
        {item.label}
      </Link>
    );
  }

  function wrapHeaderRoot(content: React.ReactNode) {
    if (!previewMode || !onSelectHeader) {
      return content;
    }
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          onSelectHeader();
        }}
        onKeyDown={(e) => {
          if (
            e.target === e.currentTarget &&
            (e.key === "Enter" || e.key === " ")
          ) {
            e.preventDefault();
            onSelectHeader();
          }
        }}
        className={`relative group/hdr transition-all cursor-pointer ${
          selectedHeader
            ? "ring-2 ring-inset ring-[#005BD3]"
            : "hover:ring-2 hover:ring-inset hover:ring-[#005BD3]/60"
        }`}
      >
        <div
          className={`pointer-events-none absolute left-3 top-1.5 z-40 inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold shadow-sm transition-opacity ${
            selectedHeader
              ? "bg-[#005BD3] text-white opacity-100"
              : "bg-[#1A1A1A]/90 text-white opacity-0 group-hover/hdr:opacity-100"
          }`}
        >
          Шапка сайта
        </div>
        {content}
      </div>
    );
  }

  const compact = isCompactVp ? " mast-compact" : "";
  const logoContent = logoUrl ? <img src={logoUrl} alt={logoText} /> : logoText;
  const renderLogo = () =>
    previewMode ? (
      <span>{logoContent}</span>
    ) : (
      <Link href={resolveStorefrontUrl(slug, "/")}>{logoContent}</Link>
    );

  const searchDrawerForm = (
    <form
      className="sf-search"
      onSubmit={handleSearchSubmit}
      style={{
        backgroundColor: tokens.colorSurface,
        borderColor: tokens.colorBorder,
        borderRadius: tokens.radiusButton,
      }}
    >
      <input
        type="search"
        aria-label="Поиск товаров"
        placeholder="Найти товар в каталоге..."
        value={searchValue}
        onChange={(e) => setSearchValue(e.target.value)}
        autoFocus={searchOpen}
        disabled={previewMode}
      />
      <button type="submit" aria-label="Найти">
        <Search size={18} />
      </button>
    </form>
  );

  // --------------------------------------------------------------------------
  // 1. WAREHOUSE (`techno`) — Royal Navy #1E2D7D Header + Integrated White/Cyan Search + White Category Bar
  // --------------------------------------------------------------------------
  if (themeCode === "techno") {
    return wrapHeaderRoot(
      <header
        className={`sf-mast sf-mast-warehouse${compact}`}
        style={{ borderColor: tokens.colorBorder }}
      >
        <div className="sf-wh-primary">
          <div
            className="sf-wh-in"
            style={{ maxWidth: tokens.containerMaxWidth }}
          >
            <button
              type="button"
              className="sf-menu sf-wh-iconbtn"
              onClick={() => !previewMode && setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-label="Меню магазина"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            <div
              className="sf-logo sf-wh-logo"
              style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
            >
              {renderLogo()}
            </div>

            {config.header.showSearch ? (
              <form
                className="sf-wh-search"
                onSubmit={handleSearchSubmit}
                role="search"
              >
                <input
                  type="search"
                  aria-label="Поиск товаров"
                  placeholder="Поиск по названию, бренду или артикулу..."
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  disabled={previewMode}
                />
                <button
                  type="submit"
                  aria-label="Найти"
                  style={{ backgroundColor: tokens.colorPrimary }}
                >
                  <Search size={19} />
                </button>
              </form>
            ) : null}

            <div className="sf-wh-actions">
              {config.header.showSearch ? (
                <button
                  type="button"
                  className="sf-search-toggle sf-wh-iconbtn"
                  aria-label={searchOpen ? "Закрыть поиск" : "Поиск товаров"}
                  aria-expanded={searchOpen}
                  onClick={() => {
                    if (!previewMode) {
                      setSearchOpen(!searchOpen);
                      setMobileMenuOpen(false);
                    }
                  }}
                >
                  {searchOpen ? <X size={20} /> : <Search size={20} />}
                </button>
              ) : null}

              {config.header.showAccount || trackNavItem ? (
                <button
                  type="button"
                  className="sf-wh-track"
                  aria-label="Отследить заказ"
                  onClick={() => !previewMode && onOpenTrackModal?.()}
                >
                  <Package size={18} />
                  <span>Отследить заказ</span>
                </button>
              ) : null}

              {config.header.showCart ? (
                <button
                  type="button"
                  className="sf-wh-cart"
                  style={{
                    backgroundColor: tokens.colorPrimary,
                    color: tokens.colorPrimaryText,
                    borderRadius: tokens.radiusButton,
                  }}
                  aria-label={`Корзина, товаров ${itemCount}`}
                  onClick={() => !previewMode && cart?.openDrawer()}
                >
                  <ShoppingBag size={18} />
                  <span>Корзина · {itemCount}</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div
          className="sf-wh-subnav"
          style={{
            backgroundColor: tokens.colorSurface,
            borderColor: tokens.colorBorder,
          }}
        >
          <nav
            className="sf-wh-subnav-in"
            aria-label="Категории магазина"
            style={{ maxWidth: tokens.containerMaxWidth }}
          >
            {nonTrackNavItems.map((item) =>
              renderNavItem(item, "sf-wh-navlink", tokens.colorText),
            )}
          </nav>
        </div>

        {searchOpen ? (
          <div
            className="sf-search-row"
            style={{ backgroundColor: tokens.colorSurface }}
          >
            {searchDrawerForm}
          </div>
        ) : null}
        {mobileMenuOpen ? (
          <nav
            className="sf-expanded"
            style={{
              backgroundColor: tokens.colorSurface,
              color: tokens.colorText,
            }}
          >
            {nonTrackNavItems.map((item) =>
              renderNavItem(item, "sf-navitem", tokens.colorText),
            )}
            {trackNavItem
              ? renderNavItem(trackNavItem, "sf-navitem", tokens.colorText)
              : null}
          </nav>
        ) : null}
      </header>,
    );
  }

  // --------------------------------------------------------------------------
  // 2. SENSE (`botanika`) — Stacked 2-Row Centered Header on #FDFBF7
  // --------------------------------------------------------------------------
  if (themeCode === "botanika") {
    return wrapHeaderRoot(
      <header
        className={`sf-mast sf-mast-sense${compact}`}
        style={{
          backgroundColor: tokens.colorBg,
          color: tokens.colorText,
          borderColor: "#EAE2D6",
        }}
      >
        <div
          className="sf-sense-top"
          style={{ maxWidth: tokens.containerMaxWidth }}
        >
          <div className="sf-sense-left">
            <button
              type="button"
              className="sf-menu"
              onClick={() => !previewMode && setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-label="Меню магазина"
            >
              {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
            {config.header.showSearch ? (
              <button
                type="button"
                className="sf-icon-btn"
                aria-label={searchOpen ? "Закрыть поиск" : "Поиск товаров"}
                aria-expanded={searchOpen}
                onClick={() => {
                  if (!previewMode) {
                    setSearchOpen(!searchOpen);
                    setMobileMenuOpen(false);
                  }
                }}
              >
                {searchOpen ? <X size={20} /> : <Search size={20} />}
              </button>
            ) : null}
          </div>

          <div
            className="sf-logo sf-sense-logo"
            style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
          >
            {renderLogo()}
          </div>

          <div className="sf-actions">
            {config.header.showAccount || trackNavItem ? (
              <button
                type="button"
                aria-label="Отследить заказ"
                title="Отследить заказ"
                onClick={() => !previewMode && onOpenTrackModal?.()}
              >
                <Package size={20} />
              </button>
            ) : null}
            {config.header.showCart ? (
              <button
                type="button"
                aria-label={`Корзина, товаров ${itemCount}`}
                onClick={() => !previewMode && cart?.openDrawer()}
              >
                <ShoppingBag size={20} />
                {itemCount > 0 ? (
                  <b
                    className="sf-cart-dot"
                    style={{
                      backgroundColor: tokens.colorPrimary,
                      color: tokens.colorPrimaryText,
                    }}
                  >
                    {itemCount}
                  </b>
                ) : null}
              </button>
            ) : null}
          </div>
        </div>

        <nav
          className="sf-sense-nav"
          aria-label="Навигация магазина"
          style={{ maxWidth: tokens.containerMaxWidth }}
        >
          {nonTrackNavItems.map((item) => renderNavItem(item, "sf-navitem"))}
        </nav>

        {searchOpen ? (
          <div className="sf-search-row">{searchDrawerForm}</div>
        ) : null}
        {mobileMenuOpen ? (
          <nav className="sf-expanded">
            {nonTrackNavItems.map((item) => renderNavItem(item, "sf-navitem"))}
            {trackNavItem ? renderNavItem(trackNavItem, "sf-navitem") : null}
          </nav>
        ) : null}
      </header>,
    );
  }

  // --------------------------------------------------------------------------
  // 3. IMPULSE (`urban`) — Split Editorial Header (Search + Left Nav | IMPULSE | Right Nav + Track + Bag)
  // --------------------------------------------------------------------------
  if (themeCode === "urban") {
    const mid = Math.ceil(nonTrackNavItems.length / 2);
    const leftNav = nonTrackNavItems.slice(0, mid);
    const rightNav = nonTrackNavItems.slice(mid);

    return wrapHeaderRoot(
      <header
        className={`sf-mast sf-mast-impulse${compact}`}
        style={{
          backgroundColor: tokens.colorBg,
          color: tokens.colorText,
          borderColor: "#E5E4E0",
        }}
      >
        <div
          className="sf-head sf-impulse-head"
          style={{ maxWidth: tokens.containerMaxWidth }}
        >
          <div className="sf-impulse-left">
            <button
              type="button"
              className="sf-menu"
              onClick={() => !previewMode && setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-label="Меню магазина"
            >
              {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
            {config.header.showSearch ? (
              <button
                type="button"
                className="sf-icon-btn"
                aria-label={searchOpen ? "Закрыть поиск" : "Поиск товаров"}
                aria-expanded={searchOpen}
                onClick={() => {
                  if (!previewMode) {
                    setSearchOpen(!searchOpen);
                    setMobileMenuOpen(false);
                  }
                }}
              >
                {searchOpen ? <X size={20} /> : <Search size={20} />}
              </button>
            ) : null}
            <nav className="sf-nav sf-impulse-nav" aria-label="Разделы">
              {leftNav.map((item) => renderNavItem(item, "sf-navitem"))}
            </nav>
          </div>

          <div
            className="sf-logo sf-impulse-logo"
            style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
          >
            {renderLogo()}
          </div>

          <div className="sf-impulse-right">
            <nav className="sf-nav sf-impulse-nav" aria-label="Коллекции">
              {rightNav.map((item) => renderNavItem(item, "sf-navitem"))}
            </nav>
            <div className="sf-actions">
              {config.header.showAccount || trackNavItem ? (
                <button
                  type="button"
                  aria-label="Отследить заказ"
                  title="Отследить заказ"
                  onClick={() => !previewMode && onOpenTrackModal?.()}
                >
                  <Package size={20} />
                </button>
              ) : null}
              {config.header.showCart ? (
                <button
                  type="button"
                  aria-label={`Корзина, товаров ${itemCount}`}
                  onClick={() => !previewMode && cart?.openDrawer()}
                >
                  <ShoppingBag size={20} />
                  {itemCount > 0 ? <b>{itemCount}</b> : null}
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {searchOpen ? (
          <div className="sf-search-row">{searchDrawerForm}</div>
        ) : null}
        {mobileMenuOpen ? (
          <nav className="sf-expanded">
            {nonTrackNavItems.map((item) => renderNavItem(item, "sf-navitem"))}
            {trackNavItem ? renderNavItem(trackNavItem, "sf-navitem") : null}
          </nav>
        ) : null}
      </header>,
    );
  }

  // --------------------------------------------------------------------------
  // 4. PRESTIGE (`klassika`) — Non-Colliding 3-Col Grid Header on #EFEFEF/95
  // --------------------------------------------------------------------------
  if (themeCode === "klassika") {
    return wrapHeaderRoot(
      <header
        className={`sf-mast sf-mast-prestige${compact}`}
        style={{
          backgroundColor: tokens.colorBg,
          color: tokens.colorText,
          borderColor: "#D8D8D8",
        }}
      >
        <div
          className="sf-head sf-prestige-head"
          style={{ maxWidth: tokens.containerMaxWidth }}
        >
          <div className="sf-prestige-left">
            <button
              type="button"
              className="sf-menu"
              onClick={() => !previewMode && setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-label="Меню магазина"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <nav className="sf-nav" aria-label="Навигация Дома">
              {nonTrackNavItems.map((item) => renderNavItem(item, "sf-navitem"))}
            </nav>
          </div>

          <div
            className="sf-logo sf-prestige-logo"
            style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
          >
            {renderLogo()}
          </div>

          <div className="sf-actions sf-prestige-actions">
            {config.header.showAccount || trackNavItem ? (
              <button
                type="button"
                aria-label="Отследить заказ"
                onClick={() => !previewMode && onOpenTrackModal?.()}
              >
                <Package size={18} className="sf-pr-ico" />
                <span className="sf-pr-lbl">Заказ</span>
              </button>
            ) : null}
            {config.header.showSearch ? (
              <button
                type="button"
                aria-label={searchOpen ? "Закрыть поиск" : "Поиск товаров"}
                aria-expanded={searchOpen}
                onClick={() => {
                  if (!previewMode) {
                    setSearchOpen(!searchOpen);
                    setMobileMenuOpen(false);
                  }
                }}
              >
                {searchOpen ? (
                  <X size={18} className="sf-pr-ico" />
                ) : (
                  <Search size={18} className="sf-pr-ico" />
                )}
                <span className="sf-pr-lbl">Поиск</span>
              </button>
            ) : null}
            {config.header.showCart ? (
              <button
                type="button"
                aria-label={`Корзина, товаров ${itemCount}`}
                onClick={() => !previewMode && cart?.openDrawer()}
              >
                <ShoppingBag size={18} className="sf-pr-ico" />
                <span className="sf-pr-lbl">
                  Корзина{itemCount > 0 ? ` (${itemCount})` : ""}
                </span>
                {itemCount > 0 ? <b className="sf-pr-cnt">{itemCount}</b> : null}
              </button>
            ) : null}
          </div>
        </div>

        {searchOpen ? (
          <div className="sf-search-row">{searchDrawerForm}</div>
        ) : null}
        {mobileMenuOpen ? (
          <nav className="sf-expanded">
            {nonTrackNavItems.map((item) => renderNavItem(item, "sf-navitem"))}
            {trackNavItem ? renderNavItem(trackNavItem, "sf-navitem") : null}
          </nav>
        ) : null}
      </header>,
    );
  }

  // --------------------------------------------------------------------------
  // 5. DAWN (`sever`, and custom headerStyle fallback) — Clean 80px Left-Aligned Masthead
  // --------------------------------------------------------------------------
  const style = tokens.headerStyle;
  const navLinks = nonTrackNavItems.map((item) =>
    renderNavItem(item, "sf-navitem"),
  );

  return wrapHeaderRoot(
    <header
      className={`sf-mast sf-mast-dawn${compact}`}
      style={{
        backgroundColor: tokens.colorBg,
        color: tokens.colorText,
        borderColor: tokens.colorBorder,
      }}
    >
      <div
        className={`sf-head mast-${style}`}
        style={{ maxWidth: tokens.containerMaxWidth }}
      >
        <button
          type="button"
          className="sf-menu"
          onClick={() => !previewMode && setMobileMenuOpen(!mobileMenuOpen)}
          aria-expanded={mobileMenuOpen}
          aria-label="Меню магазина"
        >
          {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>

        <div
          className="sf-logo"
          style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
        >
          {renderLogo()}
        </div>

        <nav className="sf-nav" aria-label="Навигация магазина">
          {navLinks}
        </nav>

        {style === "split" && config.header.showSearch ? (
          <div className="sf-inline-search">{searchDrawerForm}</div>
        ) : null}

        <div className="sf-actions">
          {config.header.showSearch ? (
            <button
              type="button"
              className="sf-search-toggle"
              aria-label={searchOpen ? "Закрыть поиск" : "Поиск товаров"}
              aria-expanded={searchOpen}
              onClick={() => {
                if (!previewMode) {
                  setSearchOpen(!searchOpen);
                  setMobileMenuOpen(false);
                }
              }}
            >
              {searchOpen ? <X size={20} /> : <Search size={20} />}
            </button>
          ) : null}
          {config.header.showAccount || trackNavItem ? (
            <button
              type="button"
              aria-label="Отследить заказ"
              title="Отследить заказ"
              onClick={() => !previewMode && onOpenTrackModal?.()}
            >
              <Package size={20} />
            </button>
          ) : null}
          {config.header.showCart ? (
            <button
              type="button"
              aria-label={`Корзина, товаров ${itemCount}`}
              onClick={() => !previewMode && cart?.openDrawer()}
            >
              <ShoppingBag size={20} />
              {itemCount > 0 ? <b>{itemCount}</b> : null}
            </button>
          ) : null}
        </div>
      </div>

      {searchOpen ? (
        <div className="sf-search-row">{searchDrawerForm}</div>
      ) : null}
      {mobileMenuOpen ? (
        <nav className="sf-expanded">
          {navLinks}
          {trackNavItem ? renderNavItem(trackNavItem, "sf-navitem") : null}
        </nav>
      ) : null}
    </header>,
  );
}

// ============================================================================
// Storefront Product Card (5 Distinct 1:1 Shopify Theme Cards)
// ============================================================================

export interface StorefrontProductCardProps {
  slug: string;
  product: StorefrontProduct;
  themeCode: ThemeCode;
  tokens: ThemeTokens;
  previewMode?: boolean;
  fallbackIndex?: number;
  /** Used by Warehouse (techno) dense 1px-bordered SKU matrix */
  matrixCell?: boolean;
}

export function StorefrontProductCard({
  slug,
  product,
  themeCode,
  tokens,
  previewMode = false,
  fallbackIndex,
  matrixCell = false,
}: StorefrontProductCardProps) {
  const cart = useOptionalCart();
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const defaultVariant = getDefaultVariant(product);
  const imageUrl = getProductPrimaryImage(product, themeCode, fallbackIndex);
  const selectable = (product.variants?.length ?? 0) > 1;
  const priceKopecks =
    selectable && product.minPriceKopecks
      ? product.minPriceKopecks
      : (defaultVariant?.priceKopecks ??
        product.minPriceKopecks ??
        product.priceKopecks);
  const compareAt =
    defaultVariant?.compareAtPriceKopecks ?? product.compareAtPriceKopecks;
  const discountPct = getDiscountPercent(priceKopecks, compareAt);
  const savingsKopecks =
    compareAt && compareAt > priceKopecks ? compareAt - priceKopecks : 0;
  const productHref = `/s/${encodeURIComponent(slug)}/products/${encodeURIComponent(product.handle)}`;

  async function handleQuickAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (previewMode || !defaultVariant || !product.inStock || !cart) return;
    setAdding(true);
    try {
      const ok = await cart.addItem(defaultVariant.id, 1, { openDrawer: true });
      if (ok) {
        setJustAdded(true);
        window.setTimeout(() => setJustAdded(false), 1500);
      }
    } finally {
      setAdding(false);
    }
  }

  const wrapLink = (children: React.ReactNode, className?: string) =>
    previewMode ? (
      <div className={className}>{children}</div>
    ) : (
      <Link href={productHref} className={className}>
        {children}
      </Link>
    );

  // --------------------------------------------------------------------------
  // WAREHOUSE (`techno`) — 1px #E1E3E4 Bordered Commercial Product Cell
  // --------------------------------------------------------------------------
  if (themeCode === "techno") {
    const filledStars =
      product.ratingAvg > 0
        ? Math.max(1, Math.min(5, Math.round(product.ratingAvg)))
        : 5;
    const vendorLabel = (product.vendor?.trim() || "TECH ORIGINAL").toUpperCase();

    return (
      <article
        className={`sf-item sf-wh-card group${matrixCell ? " is-matrix" : ""}`}
        data-look="techno"
        style={{
          backgroundColor: tokens.colorSurface,
          borderColor: tokens.colorBorder,
          borderRadius: matrixCell ? "0px" : tokens.radiusCard,
        }}
      >
        {wrapLink(
          <>
            <div className="sf-item-photo aspect-square sf-wh-photo">
              <img alt={product.title} loading="lazy" src={imageUrl} />
              {!product.inStock ? (
                <span className="sf-wh-badge is-muted">Нет в наличии</span>
              ) : savingsKopecks > 0 ? (
                <span className="sf-wh-badge">
                  Экономия {formatRub(savingsKopecks)}
                </span>
              ) : null}
            </div>

            <div className="sf-wh-body">
              <span
                className="sf-wh-vendor"
                style={{ color: tokens.colorMuted }}
              >
                {vendorLabel}
              </span>
              <h3
                className="sf-wh-title"
                style={{ color: tokens.colorText }}
              >
                {product.title}
              </h3>

              <div className="sf-wh-price-row">
                <span
                  className="sf-wh-price"
                  style={{ color: tokens.colorPrimary }}
                >
                  {selectable &&
                  product.minPriceKopecks &&
                  product.minPriceKopecks < product.priceKopecks
                    ? "от "
                    : ""}
                  {formatRub(priceKopecks)}
                </span>
                {savingsKopecks > 0 && compareAt ? (
                  <del style={{ color: tokens.colorMuted }}>
                    {formatRub(compareAt)}
                  </del>
                ) : null}
              </div>

              <div
                className="sf-wh-stars"
                aria-label={`Рейтинг ${filledStars} из 5`}
              >
                {[1, 2, 3, 4, 5].map((st) => (
                  <Star
                    key={st}
                    size={13}
                    fill={st <= filledStars ? "#FFBD00" : "none"}
                    color="#FFBD00"
                  />
                ))}
                {product.reviewsCount > 0 ? (
                  <span style={{ color: tokens.colorMuted }}>
                    ({product.reviewsCount})
                  </span>
                ) : null}
              </div>

              <div
                className={`sf-wh-stock ${product.inStock ? "in-stock" : "out-stock"}`}
              >
                <i aria-hidden="true" />
                <span>
                  {product.inStock ? "В наличии" : "Под заказ"}
                </span>
              </div>
            </div>
          </>,
          "sf-wh-link",
        )}

        <div className="sf-wh-cta-wrap">
          {previewMode ? (
            <span
              className="sf-wh-btn"
              style={{
                backgroundColor: tokens.colorPrimary,
                color: tokens.colorPrimaryText,
                borderRadius: tokens.radiusButton,
              }}
            >
              В корзину
            </span>
          ) : !product.inStock ? (
            <Link
              href={productHref}
              className="sf-wh-btn is-disabled"
              style={{ borderRadius: tokens.radiusButton }}
            >
              Подробнее
            </Link>
          ) : selectable || !cart || !defaultVariant ? (
            <Link
              href={productHref}
              className="sf-wh-btn"
              style={{
                backgroundColor: tokens.colorPrimary,
                color: tokens.colorPrimaryText,
                borderRadius: tokens.radiusButton,
              }}
            >
              Выбрать вариант
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleQuickAdd}
              disabled={adding}
              aria-label={`В корзину, ${product.title}`}
              className="sf-wh-btn"
              style={{
                backgroundColor: tokens.colorPrimary,
                color: tokens.colorPrimaryText,
                borderRadius: tokens.radiusButton,
              }}
            >
              {adding ? (
                <Loader2 size={15} className="animate-spin" />
              ) : justAdded ? (
                <Check size={15} />
              ) : null}
              <span>{justAdded ? "Добавлено" : "В корзину"}</span>
            </button>
          )}
        </div>
      </article>
    );
  }

  // --------------------------------------------------------------------------
  // Hover Quick-Add Overlay Helper for Dawn / Prestige / Sense / Impulse
  // --------------------------------------------------------------------------
  const quickAddOverlay =
    !previewMode && product.inStock && cart && defaultVariant ? (
      <div className="sf-hover-quick">
        {selectable ? (
          <Link
            href={productHref}
            className="sf-hover-quick-btn"
            aria-label={`Выбрать вариант товара ${product.title}`}
          >
            <span>Выбрать</span>
            <ArrowRight size={13} />
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={adding}
            className="sf-hover-quick-btn"
            aria-label={`В корзину, ${product.title}`}
          >
            {adding ? (
              <Loader2 size={13} className="animate-spin" />
            ) : justAdded ? (
              <Check size={13} />
            ) : (
              <Plus size={13} />
            )}
            <span>{justAdded ? "Добавлено" : "В корзину"}</span>
          </button>
        )}
      </div>
    ) : null;

  // --------------------------------------------------------------------------
  // PRESTIGE (`klassika`) — Borderless Studio Card on #EFEFEF + Micro Unboxed Tag
  // --------------------------------------------------------------------------
  if (themeCode === "klassika") {
    const microTag = !product.inStock
      ? "РАСПРОДАНО"
      : discountPct
        ? `−${discountPct}%`
        : (fallbackIndex ?? 0) % 2 === 1
          ? "BEST SELLER"
          : "NEW";

    return (
      <article
        className="sf-item sf-pr-card group"
        data-look="klassika"
        style={{ color: tokens.colorText }}
      >
        <div className={`sf-item-photo ${getAspectClass(tokens.cardAspectRatio, themeCode)}`}>
          {wrapLink(
            <>
              <img alt={product.title} loading="lazy" src={imageUrl} />
              <em className="sf-pr-tag">{microTag}</em>
            </>,
            "sf-photo-hit",
          )}
          {quickAddOverlay}
        </div>
        {wrapLink(
          <div className="sf-pr-info">
            <h3>{product.title}</h3>
            <p style={{ color: tokens.colorMuted }}>
              <span>{formatRub(priceKopecks)}</span>
              {discountPct && compareAt ? (
                <del>{formatRub(compareAt)}</del>
              ) : null}
            </p>
          </div>,
        )}
      </article>
    );
  }

  // --------------------------------------------------------------------------
  // SENSE (`botanika`) — 12px Rounded Soft White Card + #5A2D4F Berry-Plum Pill Badge
  // --------------------------------------------------------------------------
  if (themeCode === "botanika") {
    return (
      <article
        className="sf-item sf-sn-card group"
        data-look="botanika"
        style={{
          backgroundColor: tokens.colorSurface,
          color: tokens.colorText,
          borderRadius: tokens.radiusCard,
        }}
      >
        <div
          className={`sf-item-photo ${getAspectClass(tokens.cardAspectRatio, themeCode)} sf-sn-photo`}
        >
          {wrapLink(
            <>
              <img alt={product.title} loading="lazy" src={imageUrl} />
              {!product.inStock ? (
                <span className="sf-sn-pill is-sold">Распродано</span>
              ) : discountPct ? (
                <span
                  className="sf-sn-pill"
                  style={{ backgroundColor: tokens.colorAccent }}
                >
                  Скидка −{discountPct}%
                </span>
              ) : null}
            </>,
            "sf-photo-hit",
          )}
          {quickAddOverlay}
        </div>

        {wrapLink(
          <div className="sf-sn-info">
            <h3 style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}>
              {product.title}
            </h3>
            <p>
              <span>{formatRub(priceKopecks)}</span>
              {discountPct && compareAt ? (
                <del style={{ color: tokens.colorMuted }}>
                  {formatRub(compareAt)}
                </del>
              ) : null}
            </p>
          </div>,
        )}
      </article>
    );
  }

  // --------------------------------------------------------------------------
  // IMPULSE (`urban`) — 2:3 Portrait Sharp Card + Top-Right #2A3743 NEW Tag + 2 Left Lines
  // --------------------------------------------------------------------------
  if (themeCode === "urban") {
    const showBadge =
      !product.inStock || Boolean(discountPct) || (fallbackIndex ?? 0) < 3;
    const badgeText = !product.inStock
      ? "РАСПРОДАНО"
      : discountPct
        ? `−${discountPct}%`
        : "NEW";

    return (
      <article
        className="sf-item sf-im-card group"
        data-look="urban"
        style={{ color: tokens.colorText }}
      >
        <div
          className={`sf-item-photo ${getAspectClass(tokens.cardAspectRatio, themeCode)} sf-im-photo`}
        >
          {wrapLink(
            <>
              <img alt={product.title} loading="lazy" src={imageUrl} />
              {showBadge ? (
                <em
                  className="sf-im-tag"
                  style={{
                    backgroundColor: tokens.colorPrimary,
                    color: tokens.colorPrimaryText,
                  }}
                >
                  {badgeText}
                </em>
              ) : null}
            </>,
            "sf-photo-hit",
          )}
          {quickAddOverlay}
        </div>

        {wrapLink(
          <div className="sf-im-info">
            <h3>{product.title}</h3>
            <p>
              <span>{formatRub(priceKopecks)}</span>
              {discountPct && compareAt ? (
                <del style={{ color: tokens.colorMuted }}>
                  {formatRub(compareAt)}
                </del>
              ) : null}
            </p>
          </div>,
        )}
      </article>
    );
  }

  // --------------------------------------------------------------------------
  // DAWN (`sever`) — 1:1 Square on #F3F3F3, 0px Radius, Zero Borders, Strictly 2 Clean Lines
  // --------------------------------------------------------------------------
  return (
    <article
      className="sf-item sf-dawn-card group"
      data-look="sever"
      style={{ color: tokens.colorText }}
    >
      <div
        className={`sf-item-photo ${getAspectClass(tokens.cardAspectRatio, themeCode)} sf-dawn-photo`}
        style={{
          backgroundColor: tokens.colorSurface,
          borderRadius: tokens.radiusCard,
        }}
      >
        {wrapLink(
          <>
            <img alt={product.title} loading="lazy" src={imageUrl} />
            {!product.inStock ? (
              <em className="sf-dawn-tag">Распродано</em>
            ) : discountPct ? (
              <em className="sf-dawn-tag">Скидка</em>
            ) : null}
          </>,
          "sf-photo-hit",
        )}
        {quickAddOverlay}
      </div>

      {wrapLink(
        <div className="sf-dawn-info">
          <h3>{product.title}</h3>
          <p>
            <span>{formatRub(priceKopecks)}</span>
            {discountPct && compareAt ? (
              <del style={{ color: tokens.colorMuted }}>
                {formatRub(compareAt)}
              </del>
            ) : null}
          </p>
        </div>,
      )}
    </article>
  );
}

// ============================================================================
// Storefront Footer (5 Distinct 1:1 Shopify Demo Footers + Live Newsletter)
// ============================================================================

export interface StorefrontFooterProps {
  store: StorefrontStore;
  themeCode: ThemeCode;
  tokens: ThemeTokens;
  menusByLocation: Record<string, StorefrontMenu>;
  pages: StorefrontPageSummary[];
  paymentProviders?: StorefrontPaymentProvider[];
  settings?: Extract<ThemeSection, { type: "footer" }>["settings"];
  previewMode?: boolean;
  previewViewport?: PreviewViewport;
  onOpenTrackModal?: () => void;
}

function normalizeTelegramHref(raw: string): string | null {
  const clean = raw.trim();
  if (!clean) return null;
  if (/^https:\/\//i.test(clean)) return clean;
  const handle = clean.replace(/^@/, "").replace(/^t\.me\//i, "").trim();
  return /^[a-z0-9_]{3,64}$/i.test(handle) ? `https://t.me/${handle}` : null;
}

function normalizeExternalHttps(raw?: string | null): string | null {
  const clean = raw?.trim() ?? "";
  if (!clean) return null;
  if (/^https:\/\//i.test(clean)) return clean;
  return null;
}

function FooterInlineNewsletter({
  slug,
  themeCode,
  previewMode,
}: {
  slug: string;
  themeCode: ThemeCode;
  previewMode: boolean;
}) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (previewMode) {
      setDone(true);
      return;
    }
    const clean = email.trim();
    if (!clean || !clean.includes("@")) {
      setError("Укажите корректный e-mail.");
      return;
    }
    setError(null);
    if (submitting) return;
    setSubmitting(true);
    try {
      await apiPost(
        `/api/storefront/${encodeURIComponent(slug)}/newsletter`,
        { email: clean, consent: true },
        { skipAuthRefresh: true },
      );
      setDone(true);
      setEmail("");
    } catch {
      setError("Не удалось оформить подписку. Попробуйте позже.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="sf-foot-news-ok" role="status">
        <CheckCircle2 size={16} />
        <span>
          {previewMode
            ? "Предпросмотр: подписка оформлена"
            : "Спасибо! Вы подписаны на рассылку магазина."}
        </span>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`sf-foot-news sf-foot-news-${themeCode}`}
    >
      <div className="sf-foot-news-field">
        {themeCode === "urban" ? (
          <Mail size={16} className="sf-foot-mail-ico" aria-hidden="true" />
        ) : null}
        <input
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Электронная почта"
          aria-label="Электронная почта для подписки"
          maxLength={255}
          required
        />
        <button
          type="submit"
          disabled={submitting}
          aria-label="Подписаться на новости"
        >
          {submitting ? (
            <Loader2 size={16} className="animate-spin" />
          ) : themeCode === "techno" ? (
            "Подписаться"
          ) : themeCode === "klassika" ? (
            "ОК"
          ) : (
            <ArrowRight size={17} />
          )}
        </button>
      </div>
      {error ? (
        <p className="sf-foot-news-err" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

export function StorefrontFooter({
  store,
  themeCode,
  tokens,
  menusByLocation,
  pages,
  paymentProviders,
  settings,
  previewMode = false,
  previewViewport,
  onOpenTrackModal,
}: StorefrontFooterProps) {
  const storefrontCtx = useContext(StorefrontContext);
  const isMobileVp = previewViewport === "mobile";
  const slug = store.slug;
  const shopMenu = menusByLocation["footer_shop"];
  const infoMenu = menusByLocation["footer_info"];

  const aboutText =
    settings?.aboutText?.trim() || store.description?.trim() || "";
  const showLegalDetails = settings?.showLegalDetails ?? true;
  const showPaymentBadges = settings?.showPaymentBadges ?? false;
  const copyrightText =
    settings?.copyrightText?.trim() ||
    `© ${new Date().getFullYear()} ${store.name}`;

  const telegramHref = normalizeTelegramHref(
    settings?.telegramUrl || store.supportTelegram || "",
  );
  const vkHref = normalizeExternalHttps(settings?.vkUrl);

  const shopItems =
    shopMenu && shopMenu.items.length > 0
      ? shopMenu.items
      : [
          { id: "fs-catalog", label: "Каталог товаров", url: "/catalog" },
          { id: "fs-track", label: "Отследить заказ", url: "/track" },
        ];

  const infoItems =
    infoMenu && infoMenu.items.length > 0
      ? infoMenu.items
      : pages.slice(0, 6).map((p) => ({
          id: p.id,
          label: p.title,
          url: `/pages/${p.slug}`,
        }));

  const hasLegalDetails = Boolean(
    store.legal.legalName?.trim() ||
      store.legal.inn?.trim() ||
      store.legal.ogrn?.trim() ||
      store.legal.kpp?.trim() ||
      store.legal.legalAddress?.trim(),
  );

  const availablePayments =
    paymentProviders ?? storefrontCtx?.data.paymentProviders ?? [];
  const confirmedPayments = useMemo(
    () => availablePayments.filter((p) => !p.isSandbox),
    [availablePayments],
  );

  const showLegalColumn =
    (showLegalDetails && (hasLegalDetails || previewMode)) ||
    (showPaymentBadges && (confirmedPayments.length > 0 || previewMode));

  const renderFooterLink = (item: {
    id: string;
    label: string;
    url: string;
    openInNewTab?: boolean;
  }) => {
    const isTrack = isTrackNavItem(item);
    const resolved = resolveStorefrontUrl(slug, item.url);

    if (previewMode) {
      return (
        <span key={item.id} className="sf-foot-link cursor-default">
          {item.label}
        </span>
      );
    }

    if (isTrack && onOpenTrackModal) {
      return (
        <button
          key={item.id}
          type="button"
          onClick={onOpenTrackModal}
          className="sf-foot-link"
        >
          {item.label}
        </button>
      );
    }

    return (
      <Link
        key={item.id}
        href={resolved}
        target={item.openInNewTab ? "_blank" : undefined}
        rel={item.openInNewTab ? "noopener noreferrer" : undefined}
        className="sf-foot-link"
      >
        {item.label}
      </Link>
    );
  };

  const privacyPage = pages.find(
    (p) =>
      p.slug.includes("politika") ||
      p.slug.includes("privacy") ||
      p.slug.includes("konfident"),
  );

  const isDarkFooter = themeCode === "klassika" || themeCode === "urban";
  const footVars = getThemeCssVars(tokens);
  const footerBg =
    themeCode === "sever"
      ? "#F3F3F3"
      : themeCode === "techno"
        ? "#F3F5F6"
        : themeCode === "klassika"
          ? "#1C1C1C"
          : themeCode === "botanika"
            ? "#FDFBF7"
            : "#2A3743";
  const footerText =
    themeCode === "klassika"
      ? "#F2F2F2"
      : themeCode === "urban"
        ? "#FFFFFF"
        : tokens.colorText;
  const footerMuted =
    themeCode === "klassika"
      ? "#A0A0A0"
      : themeCode === "urban"
        ? "rgba(255,255,255,0.72)"
        : tokens.colorMuted;
  const footerLine =
    themeCode === "klassika"
      ? "#2E2E2E"
      : themeCode === "urban"
        ? "rgba(255,255,255,0.14)"
        : themeCode === "botanika"
          ? "#EAE2D6"
          : tokens.colorBorder;

  const footStyle: React.CSSProperties = {
    ...footVars,
    "--sf-text": footerText,
    "--sf-muted": footerMuted,
    "--sf-line": footerLine,
    backgroundColor: footerBg,
    color: footerText,
    borderColor: footerLine,
  } as React.CSSProperties;

  return (
    <footer
      className={`sf-foot${isMobileVp ? " sf-mobile" : ""}${isDarkFooter ? " sf-foot-dark" : ""}`}
      data-theme={themeCode}
      style={footStyle}
    >
      {/* Sense (`botanika`) Continuous Lime-to-Blush Gradient Newsletter Band */}
      {themeCode === "botanika" ? (
        <div className="sf-sense-grad-news">
          <div className="sf-sense-grad-in">
            <h3 style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}>
              Подпишитесь на ритуалы ухода
            </h3>
            <p>
              Узнавайте первыми о сезонных формулах, ботанических экстрактах и
              закрытых предложениях.
            </p>
            <FooterInlineNewsletter
              slug={slug}
              themeCode="botanika"
              previewMode={previewMode}
            />
          </div>
        </div>
      ) : null}

      <div className="sf-foot-in">
        <div className="sf-foot-grid">
          <div className="sf-foot-brand">
            <h3 className="sf-foot-title">{store.name}</h3>
            {aboutText ? <p className="sf-foot-about">{aboutText}</p> : null}

            {store.contactPhone ||
            store.contactEmail ||
            telegramHref ||
            vkHref ? (
              <div className="sf-foot-contacts">
                {store.contactPhone ? (
                  previewMode ? (
                    <span>{store.contactPhone}</span>
                  ) : (
                    <a href={`tel:${store.contactPhone}`}>
                      {store.contactPhone}
                    </a>
                  )
                ) : null}
                {store.contactEmail ? (
                  previewMode ? (
                    <span style={{ color: footerMuted }}>
                      {store.contactEmail}
                    </span>
                  ) : (
                    <a
                      href={`mailto:${store.contactEmail}`}
                      style={{ color: footerMuted }}
                    >
                      {store.contactEmail}
                    </a>
                  )
                ) : null}
                {telegramHref || vkHref ? (
                  <div className="sf-foot-socials">
                    {telegramHref ? (
                      previewMode ? (
                        <span className="sf-foot-pill">
                          <Send size={14} /> Telegram
                        </span>
                      ) : (
                        <a
                          href={telegramHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="sf-foot-pill"
                        >
                          <Send size={14} /> Telegram
                        </a>
                      )
                    ) : null}
                    {vkHref ? (
                      previewMode ? (
                        <span className="sf-foot-pill">ВКонтакте</span>
                      ) : (
                        <a
                          href={vkHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="sf-foot-pill"
                        >
                          ВКонтакте
                        </a>
                      )
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="sf-foot-col">
            <h4 className="sf-foot-head">{shopMenu?.title || "Магазин"}</h4>
            <div className="sf-foot-links">
              {shopItems.map(renderFooterLink)}
            </div>
          </div>

          {infoItems.length > 0 ? (
            <div className="sf-foot-col">
              <h4 className="sf-foot-head">
                {infoMenu?.title || "Покупателям"}
              </h4>
              <div className="sf-foot-links">
                {infoItems.map(renderFooterLink)}
              </div>
            </div>
          ) : null}

          {showLegalColumn ? (
            <div className="sf-foot-col">
              {showLegalDetails && (hasLegalDetails || previewMode) ? (
                <div className="sf-foot-col">
                  <h4 className="sf-foot-head">Реквизиты продавца</h4>
                  {hasLegalDetails ? (
                    <div className="sf-foot-legal">
                      {store.legal.legalName ? (
                        <strong>{store.legal.legalName}</strong>
                      ) : null}
                      {store.legal.inn ? (
                        <span>ИНН {store.legal.inn}</span>
                      ) : null}
                      {store.legal.ogrn ? (
                        <span>
                          {store.legal.ogrn.length === 15 ? "ОГРНИП" : "ОГРН"}{" "}
                          {store.legal.ogrn}
                        </span>
                      ) : null}
                      {store.legal.kpp ? (
                        <span>КПП {store.legal.kpp}</span>
                      ) : null}
                      {store.legal.legalAddress ? (
                        <span>{store.legal.legalAddress}</span>
                      ) : null}
                    </div>
                  ) : (
                    <p className="sf-foot-legal">
                      Реквизиты не указаны в настройках магазина.
                    </p>
                  )}
                </div>
              ) : null}

              {showPaymentBadges &&
              (confirmedPayments.length > 0 || previewMode) ? (
                <div className="sf-foot-col">
                  <h4 className="sf-foot-head">Оплата</h4>
                  {confirmedPayments.length > 0 ? (
                    <div className="sf-foot-badges">
                      {confirmedPayments.map((provider) => (
                        <span
                          key={provider.providerCode}
                          className="sf-foot-badge"
                        >
                          {provider.displayName || provider.meta.shortName}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="sf-foot-legal">
                      СБП · Банковские карты РФ · Чек 54-ФЗ
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          {themeCode !== "botanika" ? (
            <div className="sf-foot-col sf-foot-news-col">
              <h4 className="sf-foot-head">
                {themeCode === "techno"
                  ? "Подписка на новинки"
                  : themeCode === "klassika"
                    ? "Рассылка Дома"
                    : "Подписка"}
              </h4>
              <p className="sf-foot-legal">
                {themeCode === "techno"
                  ? "Закрытые поставки флагманов, обзоры и спеццены для подписчиков."
                  : themeCode === "urban"
                    ? "Ранний доступ к сезонным капсулам и обновлениям гардероба."
                    : "Узнавайте первыми о новых поступлениях и коллекциях."}
              </p>
              <FooterInlineNewsletter
                slug={slug}
                themeCode={themeCode}
                previewMode={previewMode}
              />
            </div>
          ) : null}
        </div>

        {/* Dawn (`sever`) crisp bottom newsletter + utility bar */}
        <div className="sf-foot-bottom">
          <div className="sf-foot-copy">
            <span>{copyrightText}</span>
            {privacyPage ? (
              previewMode ? (
                <span>{privacyPage.title}</span>
              ) : (
                <Link
                  href={resolveStorefrontUrl(
                    slug,
                    `/pages/${privacyPage.slug}`,
                  )}
                >
                  {privacyPage.title}
                </Link>
              )
            ) : null}
          </div>

          <span className="sf-foot-platform">
            Работает на{" "}
            {previewMode ? (
              <strong>Витрине</strong>
            ) : (
              <Link href="/">Витрине</Link>
            )}
          </span>
        </div>
      </div>
    </footer>
  );
}

// ============================================================================
// Main Storefront Shell Wrapper (used by /s/[slug]/layout.tsx)
// ============================================================================

export interface StorefrontShellProps {
  store: StorefrontStore;
  config: ThemeConfig;
  customCss?: string | null;
  menusByLocation: Record<string, StorefrontMenu>;
  pages: StorefrontPageSummary[];
  trackModalOpen: boolean;
  onOpenTrackModal: () => void;
  onCloseTrackModal: () => void;
  children: React.ReactNode;
}

export function StorefrontShell({
  store,
  config,
  customCss,
  menusByLocation,
  pages,
  trackModalOpen,
  onOpenTrackModal,
  onCloseTrackModal,
  children,
}: StorefrontShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const cart = useOptionalCart();
  const [orderLookup, setOrderLookup] = useState("");

  const tokens = useMemo(() => {
    const base = getEffectiveTokens(config);
    switch (config.themeCode) {
      case "prestige":
        return {
          ...base,
          colorBg: "#EFEFEF",
          colorSurface: "#FFFFFF",
          colorText: "#1C1C1C",
          colorMuted: "#6E6E6E",
          colorPrimary: "#1C1C1C",
          colorPrimaryText: "#FFFFFF",
          colorBorder: "#DDDDDD",
          radiusCard: "0px" as const,
          radiusButton: "0px" as const,
        };
      case "botanika":
        return {
          ...base,
          colorBg: "#FFFFFF",
          colorSurface: "#FFF6FC",
          colorText: "#1F1F1F",
          colorMuted: "#6C5B66",
          colorPrimary: "#E00087",
          colorPrimaryText: "#FFFFFF",
          colorBorder: "#F0DCE9",
          radiusCard: "16px" as const,
          radiusButton: "9999px" as const,
        };
      case "sever":
        return {
          ...base,
          colorBg: "#FFFFFF",
          colorSurface: "#F2F2F2",
          colorText: "#212121",
          colorMuted: "#5E5E5E",
          colorPrimary: "#E88565",
          colorPrimaryText: "#FFFFFF",
          colorBorder: "#E2E2E2",
          radiusCard: "8px" as const,
          radiusButton: "9999px" as const,
        };
      case "borders":
        return {
          ...base,
          colorBg: "#FFF55B",
          colorSurface: "#FFF55B",
          colorText: "#151515",
          colorMuted: "#474520",
          colorPrimary: "#000000",
          colorPrimaryText: "#FFF55B",
          colorBorder: "#000000",
          radiusCard: "16px" as const,
          radiusButton: "9999px" as const,
        };
      case "techno":
        return {
          ...base,
          colorBg: "#0B0B0C",
          colorSurface: "#141416",
          colorText: "#FAFAFA",
          colorMuted: "#A3A3A3",
          colorPrimary: "#FF5A1F",
          colorPrimaryText: "#0B0B0C",
          colorBorder: "#26262A",
          radiusCard: "4px" as const,
          radiusButton: "4px" as const,
        };
      case "urban":
        return {
          ...base,
          colorBg: "#FBF6E3",
          colorSurface: "#EEE9D8",
          colorText: "#0D3F48",
          colorMuted: "#46686F",
          colorPrimary: "#FFDE5F",
          colorPrimaryText: "#0D3F48",
          colorBorder: "#D4D4C4",
          radiusCard: "16px" as const,
          radiusButton: "9999px" as const,
        };
      default:
        return base;
    }
  }, [config]);
  const baseStorePath = `/s/${encodeURIComponent(store.slug)}`;
  const trimmedPath = (pathname ?? "").replace(/\/+$/, "") || "/";
  const normalizedPath = trimmedPath.toLowerCase();
  const isStorefrontHome =
    trimmedPath === "/s/" + store.slug ||
    trimmedPath === "/s/" + encodeURIComponent(store.slug) ||
    trimmedPath === "/" ||
    normalizedPath === `/s/${store.slug.toLowerCase()}` ||
    normalizedPath === `/s/${encodeURIComponent(store.slug).toLowerCase()}`;
  const isCheckoutPage =
    normalizedPath === "/checkout" ||
    normalizedPath.startsWith("/checkout/") ||
    normalizedPath === `/s/${store.slug.toLowerCase()}/checkout` ||
    normalizedPath.startsWith(`/s/${store.slug.toLowerCase()}/checkout/`);

  const announcementSection = config.sections.find(
    (s): s is Extract<ThemeSection, { type: "announcement_bar" }> =>
      s.type === "announcement_bar" && s.enabled,
  );
  const footerSection = config.sections.find(
    (s): s is Extract<ThemeSection, { type: "footer" }> =>
      s.type === "footer" && s.enabled,
  );

  function handleTrackSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = orderLookup.trim();
    if (!cleaned) return;
    onCloseTrackModal();
    setOrderLookup("");
    router.push(
      `/s/${encodeURIComponent(store.slug)}/track/${encodeURIComponent(cleaned)}`,
    );
  }

  const isNativeRebuiltTheme =
    config.themeCode === "prestige" ||
    config.themeCode === "botanika" ||
    config.themeCode === "sever" ||
    config.themeCode === "borders" ||
    config.themeCode === "techno" ||
    config.themeCode === "urban";
  const useIframeViewportLock = isStorefrontHome && !isNativeRebuiltTheme;

  const checkoutBrandMeta = useMemo(() => {
    switch (config.themeCode) {
      case "prestige":
        return {
          label: "PRESTIGE",
          subtitle: "Checkout",
          style: {
            backgroundColor: "#FFFFFF",
            color: "#1C1C1C",
            borderBottom: "1px solid #DDDDDD",
            letterSpacing: "0.18em",
            textTransform: "uppercase" as const,
          },
        };
      case "botanika":
        return {
          label: "Nuvia",
          subtitle: "Checkout",
          style: {
            backgroundColor: "#FFFFFF",
            color: "#1F1F1F",
            borderBottom: "1px solid #F0DCE9",
          },
        };
      case "sever":
        return {
          label: "CHALK",
          subtitle: "Checkout",
          style: {
            backgroundColor: "#FFFFFF",
            color: "#212121",
            borderBottom: "1px solid rgba(33,33,33,0.16)",
            letterSpacing: "0.08em",
            textTransform: "uppercase" as const,
          },
        };
      case "borders":
        return {
          label: "BORDERS",
          subtitle: "Checkout",
          style: {
            backgroundColor: "#FFF55B",
            color: "#151515",
            borderBottom: "1px solid #000000",
            letterSpacing: "0.08em",
            textTransform: "uppercase" as const,
          },
        };
      case "techno":
        return {
          label: "BASS",
          subtitle: "Checkout",
          style: {
            backgroundColor: "#0B0B0C",
            color: "#FAFAFA",
            borderBottom: "1px solid #26262A",
            letterSpacing: "0.12em",
            textTransform: "uppercase" as const,
          },
        };
      case "urban":
        return {
          label: "SUNDAY",
          subtitle: "Checkout",
          style: {
            backgroundColor: "#FBF6E3",
            color: "#0D3F48",
            borderBottom: "1px solid #D4D4C4",
            letterSpacing: "0.06em",
            textTransform: "uppercase" as const,
          },
        };
      default:
        return null;
    }
  }, [config.themeCode]);

  const renderNativeSubpageShell = () => {
    const wrappedChildren = (
      <div className="flex-1 flex flex-col">
        <StorefrontChromeContext.Provider value={true}>
          {children}
        </StorefrontChromeContext.Provider>
      </div>
    );
    const commonHeaderProps = {
      slug: store.slug,
      itemCount: cart?.itemCount ?? 0,
      solidByDefault: true,
      onOpenCart: () => cart?.openDrawer(),
      onOpenTrackModal,
    };

    switch (config.themeCode) {
      case "prestige":
        return (
          <div className="pr-root flex-1 flex flex-col">
            <PrestigeHeader {...commonHeaderProps} />
            {wrappedChildren}
            <PrestigeSocialAndIcons slug={store.slug} />
            <PrestigeFooter slug={store.slug} />
          </div>
        );
      case "botanika":
        return (
          <div className="cm-root flex-1 flex flex-col">
            <CamelliaHeader {...commonHeaderProps} />
            {wrappedChildren}
            <CamelliaFooter slug={store.slug} />
          </div>
        );
      case "sever":
        return (
          <div className="cr-root flex-1 flex flex-col">
            <CreativeHeader {...commonHeaderProps} />
            {wrappedChildren}
            <CreativeNewsletter slug={store.slug} />
            <CreativeFooter slug={store.slug} />
          </div>
        );
      case "borders":
        return (
          <div className="bd-root flex-1 flex flex-col">
            <div className="bd-frame flex-1 flex flex-col">
              <BordersHeader {...commonHeaderProps} />
              {wrappedChildren}
              <BordersFooter slug={store.slug} />
            </div>
          </div>
        );
      case "techno":
        return (
          <div className="bs-root flex-1 flex flex-col">
            <BassHeader {...commonHeaderProps} />
            {wrappedChildren}
            <BassFooter slug={store.slug} />
          </div>
        );
      case "urban":
        return (
          <div className="bz-root flex-1 flex flex-col">
            <BlazeHeader {...commonHeaderProps} />
            {wrappedChildren}
            <BlazeFooter slug={store.slug} />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div
      className={
        (useIframeViewportLock
          ? "overflow-hidden "
          : "vitrina-storefront-root min-h-screen ") +
        "shop-style-scope flex flex-col"
      }
      data-theme={config.themeCode}
      style={{
        ...getThemeCssVars(tokens),
        ...(useIframeViewportLock
          ? { height: "calc(100dvh - var(--vitrina-demo-bar-h, 0px))" }
          : {}),
      }}
    >
      {/* Safe Scoped Custom CSS */}
      {customCss && customCss.trim().length > 0 ? (
        <ShopStyles css={customCss} />
      ) : null}

      {/* Shared Storefront Announcement Bar & Header on inner sub-pages (flagships render their own 1:1 chrome on homepage) */}
      {isCheckoutPage ? (
        <div
          className="checkout-brand"
          style={checkoutBrandMeta?.style}
        >
          <Link href={baseStorePath}>
            {checkoutBrandMeta?.label ?? (config.header.logoText || store.name)}
          </Link>
          <span>{checkoutBrandMeta?.subtitle ?? "Оформление заказа"}</span>
        </div>
      ) : !isStorefrontHome && isNativeRebuiltTheme ? (
        renderNativeSubpageShell()
      ) : !isStorefrontHome ? (
        <>
          {announcementSection ? (
            <AnnouncementBarView
              slug={store.slug}
              themeCode={config.themeCode}
              tokens={tokens}
              settings={announcementSection.settings}
            />
          ) : null}
          <StorefrontHeader
            store={store}
            config={config}
            tokens={tokens}
            menusByLocation={menusByLocation}
            onOpenTrackModal={onOpenTrackModal}
          />
        </>
      ) : null}

      {!isStorefrontHome && !isCheckoutPage && isNativeRebuiltTheme ? null : (
        <div className={isStorefrontHome ? "flex-1 min-h-0 flex flex-col" : "flex-1 flex flex-col"}>
          <StorefrontChromeContext.Provider value={!isCheckoutPage}>
            {children}
          </StorefrontChromeContext.Provider>
        </div>
      )}

      {/* Shared Storefront Footer on inner sub-pages */}
      {!isCheckoutPage &&
      !isStorefrontHome &&
      !isNativeRebuiltTheme &&
      footerSection ? (
        <StorefrontFooter
          store={store}
          themeCode={config.themeCode}
          tokens={tokens}
          menusByLocation={menusByLocation}
          pages={pages}
          settings={footerSection.settings}
          onOpenTrackModal={onOpenTrackModal}
        />
      ) : null}

      {/* Persistent Slide-Over Cart Drawer */}
      <CartDrawer
        tokens={tokens}
        themeCode={config.themeCode}
        enablePromoCodes={store.settings?.enablePromoCodes !== false}
      />

      {/* Order Tracking Lookup Modal */}
      {trackModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Отследить заказ"
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={onCloseTrackModal}
          />
          <div
            className="relative z-10 w-full max-w-md p-6 shadow-2xl animate-fade-in space-y-4"
            style={{
              backgroundColor: tokens.colorSurface,
              color: tokens.colorText,
              border: `1px solid ${tokens.colorBorder}`,
              borderRadius: tokens.radiusCard,
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  className="text-lg font-bold"
                  style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
                >
                  Отследить заказ
                </h2>
                <p
                  className="mt-1 text-xs"
                  style={{ color: tokens.colorMuted }}
                >
                  Введите номер заказа из письма или СМС (например, SF-1001)
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseTrackModal}
                aria-label="Закрыть"
                className="p-1 opacity-70 hover:opacity-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleTrackSubmit} className="space-y-3">
              <input
                type="text"
                autoFocus
                required
                value={orderLookup}
                onChange={(e) => setOrderLookup(e.target.value)}
                placeholder="Номер заказа, например SF-1001"
                className="h-11 w-full px-3.5 text-sm font-mono uppercase focus:outline-none"
                style={{
                  backgroundColor: tokens.colorBg,
                  color: tokens.colorText,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusButton,
                }}
              />
              <button
                type="submit"
                className="h-11 w-full flex items-center justify-center gap-2 text-sm font-semibold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: tokens.colorPrimary,
                  color: tokens.colorPrimaryText,
                  borderRadius: tokens.radiusButton,
                }}
              >
                Проверить статус
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
