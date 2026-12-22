"use client";

import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { ArrowUpRight, Monitor, Smartphone, X } from "lucide-react";
import {
  DEFAULT_LAYOUTS,
  PLANS,
  SHOPIFY_DEMO_KEYS,
  THEME_CATALOG,
  getDemoStoreSlug,
  type ThemeCode,
  type ThemeConfig,
  type ThemeSection,
} from "@vitrina/shared";
import {
  THEME_HERO_PHOTOS,
  THEME_PRODUCT_PHOTO_POOLS,
  THEME_PROMO_PHOTOS,
  resolveFontFamily,
} from "@/components/storefront/types";
import { StartLink } from "./MarketingHeader";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const VIRTUAL_DESKTOP_WIDTH = 1360;
const VIRTUAL_DESKTOP_HEIGHT = 1850;
const VIRTUAL_MOBILE_WIDTH = 390;
const VIRTUAL_MOBILE_HEIGHT = 844;

export function ThemeShowcasePreview({
  themeCode,
  config = THEME_CATALOG[themeCode].defaultConfig,
  mobile = false,
}: {
  themeCode: ThemeCode;
  config?: ThemeConfig;
  mobile?: boolean;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const targetWidth = mobile ? VIRTUAL_MOBILE_WIDTH : VIRTUAL_DESKTOP_WIDTH;
  const targetHeight = mobile ? VIRTUAL_MOBILE_HEIGHT : VIRTUAL_DESKTOP_HEIGHT;
  const [scale, setScale] = useState<number>(mobile ? 0.92 : 0.31);
  const [shouldMountFrame, setShouldMountFrame] = useState<boolean>(false);
  const [frameLoaded, setFrameLoaded] = useState<boolean>(false);

  useIsomorphicLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const update = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setScale(w / targetWidth);
      }
    };

    update();

    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => update());
    ro.observe(el);
    return () => ro.disconnect();
  }, [targetWidth]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setShouldMountFrame(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldMountFrame(true);
          io.disconnect();
        }
      },
      { rootMargin: "700px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const effectiveConfig = useMemo<ThemeConfig>(
    () => (config.themeCode === themeCode ? config : { ...config, themeCode }),
    [config, themeCode],
  );

  const brandName =
    effectiveConfig.header.logoText?.trim() || THEME_CATALOG[themeCode].name;

  const heroSection = effectiveConfig.sections.find(
    (s): s is Extract<ThemeSection, { type: "hero_banner" }> =>
      s.type === "hero_banner",
  );
  const heroLayout = heroSection?.settings.layout ?? DEFAULT_LAYOUTS[themeCode];
  const heroHeading =
    heroSection?.settings.heading || THEME_CATALOG[themeCode].tagline;

  const fallbackPhotos = useMemo(() => {
    const hero = THEME_HERO_PHOTOS[themeCode];
    const promo = THEME_PROMO_PHOTOS[themeCode];
    const pool = THEME_PRODUCT_PHOTO_POOLS[themeCode];
    return [hero, promo, ...pool].slice(0, 6);
  }, [themeCode]);

  const shopifyKey = SHOPIFY_DEMO_KEYS[themeCode] ?? "creative";
  const iframeSrc = `/shopify-demos/${shopifyKey}/index.html?preview=1${mobile ? "&mobile=1" : ""}`;

  const t = effectiveConfig.tokens;
  const bodyFont = resolveFontFamily(t.fontBody);

  return (
    <div
      ref={viewportRef}
      className={"sample tsp-viewport" + (mobile ? " sf-mobile" : "")}
      data-theme={themeCode}
      style={
        {
          backgroundColor: t.colorBg,
          color: t.colorText,
          fontFamily: bodyFont,
          "--tsp-scale": scale.toFixed(5),
          "--tsp-bg": t.colorBg,
          "--tsp-surface": t.colorSurface,
          "--tsp-text": t.colorText,
          "--tsp-muted": t.colorMuted,
          "--tsp-primary": t.colorPrimary,
          "--tsp-primary-text": t.colorPrimaryText,
          "--tsp-accent": t.colorAccent,
          "--tsp-border": t.colorBorder,
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      <div
        className={"tsp-canvas tsp-theme-" + themeCode}
        style={{
          backgroundColor: t.colorBg,
          color: t.colorText,
          width: targetWidth,
          height: targetHeight,
        }}
      >
        {/* Instant SSR & pre-hydration backdrop (also satisfies SSR snapshot tests) */}
        <div
          data-layout={heroLayout}
          style={{
            display: frameLoaded ? "none" : "block",
            width: targetWidth,
            height: targetHeight,
            overflow: "hidden",
            backgroundColor: t.colorBg,
            color: t.colorText,
          }}
        >
          <div
            style={{
              height: 64,
              padding: "0 36px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: `1px solid ${t.colorBorder}`,
              fontWeight: 700,
              fontSize: 18,
              letterSpacing: "0.06em",
            }}
          >
            <span>{brandName}</span>
            <span style={{ fontSize: 13, fontWeight: 500, opacity: 0.72 }}>
              Каталог · Корзина
            </span>
          </div>
          <div style={{ position: "relative", height: mobile ? 440 : 720 }}>
            <img
              src={fallbackPhotos[0]}
              alt={heroHeading}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block",
              }}
            />
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: mobile ? "repeat(2, 1fr)" : "repeat(4, 1fr)",
              gap: 20,
              padding: 32,
            }}
          >
            {fallbackPhotos.slice(1, 6).map((url, idx) => (
              <div key={`${url}-${idx}`} style={{ overflow: "hidden" }}>
                <img
                  src={url}
                  alt=""
                  style={{
                    width: "100%",
                    aspectRatio: "1 / 1",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Live 1:1 Verbatim Shopify HTML + CSS Document */}
        {shouldMountFrame ? (
          <iframe
            src={iframeSrc}
            title={brandName}
            tabIndex={-1}
            scrolling="no"
            onLoad={() => setFrameLoaded(true)}
            style={{
              width: targetWidth,
              height: targetHeight,
              border: 0,
              display: "block",
              pointerEvents: "none",
              opacity: frameLoaded ? 1 : 0,
              transition: "opacity 220ms ease",
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

/* ==========================================================================
   ThemeDialog & ThemeShelf (All 15 Verbatim 1:1 Shopify Storefronts)
   ========================================================================== */

export function ThemeDialog({
  code,
  close,
  action,
}: {
  code: ThemeCode;
  close: () => void;
  action?: React.ReactNode;
}) {
  const t = THEME_CATALOG[code];
  const dialog = useRef<HTMLDialogElement>(null);
  const [phone, setPhone] = useState(false);

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = old;
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      aria-label={"Тема " + t.name}
      className="v-theme-dialog"
    >
      <div className="v-theme-dialog-shell">
        <header className="v-theme-dialog-head">
          <strong>{t.name}</strong>
          <div className="v-switch">
            <button
              type="button"
              onClick={() => setPhone(false)}
              aria-pressed={!phone}
              aria-label="Компьютер"
            >
              <Monitor size={16} />
            </button>
            <button
              type="button"
              onClick={() => setPhone(true)}
              aria-pressed={phone}
              aria-label="Телефон"
            >
              <Smartphone size={16} />
            </button>
          </div>
          <button type="button" aria-label="Закрыть" onClick={close}>
            <X size={20} />
          </button>
        </header>
        <div className="v-theme-dialog-stage">
          <div style={{ maxWidth: phone ? 390 : 1160 }}>
            <ThemeShowcasePreview themeCode={code} mobile={phone} />
          </div>
        </div>
        <footer className="v-theme-dialog-foot">
          <div className="v-preview-meta">
            <span>
              {t.minPlan === "starter"
                ? "Бесплатно на старте"
                : "Тариф «" + PLANS[t.minPlan].name + "»"}
            </span>
            <Link
              href={"/s/" + getDemoStoreSlug(code)}
              className="v-preview-demo-link"
            >
              Открыть живой демо-магазин{" "}
              <ArrowUpRight size={15} className="v-arrow-glide" />
            </Link>
          </div>
          {action ?? (
            <StartLink className="v-pill v-small" query={"?theme=" + code}>
              Выбрать тему <ArrowUpRight size={15} className="v-arrow-glide" />
            </StartLink>
          )}
        </footer>
      </div>
    </dialog>
  );
}

const SHELF_ORDER: readonly ThemeCode[] = [
  "sever",      // Creative
  "botanika",   // Camellia
  "techno",     // Bass
  "borders",    // Borders
  "ignite",     // Ignite
  "prestige",   // Prestige
  "klassika",   // Nuxio
  "urban",      // Blaze
  "impact",     // Impact
  "broadcast",  // Broadcast
  "symmetry",   // Symmetry
  "copenhagen", // Copenhagen
  "beyours",    // Be Yours
  "local",      // Local
  "pipeline",   // Pipeline
];

const FEATURED_HOME_ORDER: readonly ThemeCode[] = [
  "sever",    // Creative
  "botanika", // Camellia
  "techno",   // Bass
  "borders",  // Borders
  "ignite",   // Ignite
  "prestige", // Prestige
];

const EDITORIAL_CODES = new Set<ThemeCode>([
  "sever",
  "botanika",
  "prestige",
  "broadcast",
  "symmetry",
  "borders",
  "copenhagen",
  "beyours",
  "pipeline",
]);

type FilterId = "all" | "free" | "editorial" | "catalog";

const FILTERS: readonly {
  readonly id: FilterId;
  readonly label: string;
  readonly match: (code: ThemeCode) => boolean;
}[] = [
  { id: "all", label: `Все темы (${SHELF_ORDER.length})`, match: () => true },
  {
    id: "free",
    label: "Бесплатные (4)",
    match: (code) => THEME_CATALOG[code].minPlan === "starter",
  },
  {
    id: "editorial",
    label: "Мода и красота (9)",
    match: (code) => EDITORIAL_CODES.has(code),
  },
  {
    id: "catalog",
    label: "Техника, дом и еда (6)",
    match: (code) => !EDITORIAL_CODES.has(code),
  },
];

export function ThemeShelf({
  featured = false,
  dark = false,
  initial = null,
}: {
  featured?: boolean;
  dark?: boolean;
  initial?: ThemeCode | null;
}) {
  const [filter, setFilter] = useState<FilterId>("all");
  const activeFilter = FILTERS.find((f) => f.id === filter) ?? FILTERS[0]!;
  const list = featured
    ? FEATURED_HOME_ORDER
    : SHELF_ORDER.filter((code) => activeFilter.match(code));

  return (
    <div
      className={
        "ts-wrap" +
        (featured ? " ts-wrap-featured" : "") +
        (dark ? " ts-wrap-dark" : "")
      }
    >
      {!featured && (
        <div
          className="ts-filter-bar"
          role="toolbar"
          aria-label="Фильтр структуры тем"
        >
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <div className={"ts-grid" + (featured ? " ts-grid-editorial" : "")}>
        {list.map((code, index) => {
          const t = THEME_CATALOG[code];
          const demoHref = "/s/" + getDemoStoreSlug(code);
          const isHighlighted = initial === code;
          const planLabel =
            t.minPlan === "starter"
              ? "Бесплатно"
              : "Тариф «" + PLANS[t.minPlan].name + "»";

          return (
            <article
              key={code}
              className={
                "ts-card" +
                (featured && index < 2 ? " ts-card-lead" : "") +
                (isHighlighted ? " ts-card-active" : "")
              }
            >
              <div className="ts-stage">
                <div className="ts-desktop-crop" aria-hidden="true">
                  <ThemeShowcasePreview themeCode={code} />
                </div>
                <Link
                  href={demoHref}
                  className="ts-stage-hit"
                  aria-label={"Открыть демо-магазин " + t.name}
                >
                  <span className="ts-hover-pill">
                    Открыть демо-магазин{" "}
                    <ArrowUpRight size={14} className="v-arrow-glide" />
                  </span>
                </Link>
              </div>

              <div className="ts-meta">
                <div className="ts-line-1">
                  <Link href={demoHref} className="ts-title">
                    {t.name}
                  </Link>
                  <span className="ts-price">{planLabel}</span>
                </div>
                <div className="ts-line-2">
                  <div className="ts-swatches" aria-hidden="true">
                    {t.previewPalette.map((color) => (
                      <i key={color} style={{ backgroundColor: color }} />
                    ))}
                  </div>
                  <div className="ts-links">
                    <Link href={demoHref} className="ts-demo-link">
                      Демо-магазин
                      <ArrowUpRight size={13} className="v-arrow-glide" />
                    </Link>
                    {!featured && (
                      <>
                        <span className="ts-dot" aria-hidden="true">
                          ·
                        </span>
                        <StartLink
                          query={"?theme=" + code}
                          className="ts-choose-link"
                        >
                          Выбрать
                        </StartLink>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
