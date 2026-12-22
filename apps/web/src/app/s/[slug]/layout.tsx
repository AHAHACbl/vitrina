"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Store } from "lucide-react";
import {
  DEMO_STORE_SLUGS,
  getDemoThemeBySlug,
  THEME_CATALOG,
  THEME_CODES,
  type ThemeCode,
} from "@vitrina/shared";
import { ApiError, apiGet } from "@/lib/api";
import { PageLoader } from "@/components/ui";
import { CartProvider } from "@/components/storefront/CartProvider";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import {
  getEffectiveTokens,
  isDarkColor,
  StorefrontContext,
  type StorefrontBootstrapData,
  type StorefrontContextValue,
} from "@/components/storefront/types";

const DEMO_SWITCHER_ORDER: readonly ThemeCode[] = [
  "sever",
  "botanika",
  "techno",
  "borders",
  "ignite",
  "prestige",
  "klassika",
  "urban",
  "impact",
  "broadcast",
  "symmetry",
  "copenhagen",
  "beyours",
  "local",
  "pipeline",
].filter((code): code is ThemeCode =>
  (THEME_CODES as readonly string[]).includes(code),
);

function DemoStoreTopBar({ demoThemeCode }: { demoThemeCode: ThemeCode }) {
  return (
    <aside
      aria-label="Переключатель демо-витрин"
      className="sticky top-0 z-50 flex h-10 w-full max-w-full overflow-hidden items-center justify-between gap-3 bg-[#111213] px-4 text-xs text-white border-b border-white/10"
    >
      <div className="flex items-center gap-2.5 shrink-0 min-w-0">
        <Link
          href="/themes"
          className="shrink-0 font-medium text-white/80 hover:text-white transition-colors"
        >
          ← Все темы
        </Link>
        <span
          className="h-3.5 w-px bg-white/15 shrink-0"
          aria-hidden="true"
        />
        <strong className="font-semibold text-white shrink-0">
          {THEME_CATALOG[demoThemeCode].name}
        </strong>
        <span className="hidden xl:inline truncate text-[11px] text-white/55">
          Демо-магазин · тестовые заказы включены
        </span>
      </div>

      <nav
        aria-label="Живые демо-магазины"
        className="hidden md:flex min-w-0 flex-1 max-w-[54vw] items-center gap-1 overflow-x-auto no-scrollbar rounded-full bg-white/[0.07] p-0.5 border border-white/10"
      >
        {DEMO_SWITCHER_ORDER.map((code) => {
          const active = code === demoThemeCode;
          return (
            <Link
              key={code}
              href={`/s/${DEMO_STORE_SLUGS[code]}`}
              aria-current={active ? "page" : undefined}
              className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] leading-none transition-colors ${
                active
                  ? "bg-white font-semibold text-[#111213] shadow-xs"
                  : "text-white/70 hover:text-white hover:bg-white/10"
              }`}
            >
              {THEME_CATALOG[code].name}
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center shrink-0">
        <Link
          href={"/auth/register?theme=" + demoThemeCode}
          className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11.5px] font-semibold leading-none text-[#111213] hover:bg-white/90 transition-colors"
        >
          Выбрать эту тему →
        </Link>
      </div>
    </aside>
  );
}

function DemoStoreChromeScope({
  demoThemeCode,
  children,
}: {
  demoThemeCode: ThemeCode;
  children: React.ReactNode;
}) {
  const searchParams = useSearchParams();
  const showDemoBar = searchParams.get("clean") !== "1";

  return (
    <div
      style={
        {
          "--vitrina-demo-bar-h": showDemoBar ? "40px" : "0px",
        } as React.CSSProperties
      }
    >
      {showDemoBar ? <DemoStoreTopBar demoThemeCode={demoThemeCode} /> : null}
      {children}
    </div>
  );
}

export default function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";

  const [data, setData] = useState<StorefrontBootstrapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);
  const [trackModalOpen, setTrackModalOpen] = useState(false);

  const loadStorefront = useCallback(async () => {
    if (!slug) return;
    setNotFoundError(null);
    try {
      const res = await apiGet<StorefrontBootstrapData>(
        `/api/storefront/${encodeURIComponent(slug)}`,
        { skipAuthRefresh: true },
      );
      setData(res);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setNotFoundError(err.message || "Магазин недоступен.");
      } else {
        setNotFoundError(
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить витрину магазина.",
        );
      }
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    setLoading(true);
    void loadStorefront();
  }, [loadStorefront]);

  useEffect(() => {
    if (data?.store?.name) {
      document.title = data.store.name;
    }
  }, [data?.store?.name]);

  const tokens = useMemo(
    () => (data ? getEffectiveTokens(data.theme.config) : null),
    [data],
  );
  const isDark = useMemo(
    () => (tokens ? isDarkColor(tokens.colorBg) : false),
    [tokens],
  );

  const openTrackModal = useCallback(() => setTrackModalOpen(true), []);
  const closeTrackModal = useCallback(() => setTrackModalOpen(false), []);

  const contextValue = useMemo<StorefrontContextValue | null>(() => {
    if (!data || !tokens) return null;
    return {
      slug: data.store.slug,
      data,
      tokens,
      isDark,
      openTrackModal,
      refreshStorefront: loadStorefront,
    };
  }, [data, tokens, isDark, openTrackModal, loadStorefront]);

  if (loading) {
    return <PageLoader fullScreen label="Загружаем витрину магазина..." />;
  }

  if (notFoundError || !data || !contextValue) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-soft space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
            <Store className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-slate-950">
              Магазин недоступен
            </h1>
            <p className="text-sm text-slate-500 leading-relaxed">
              {notFoundError ||
                "Возможно, магазин временно приостановлен или адрес введён с ошибкой."}
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              onClick={() => void loadStorefront()}
              className="text-sm font-semibold underline underline-offset-4"
            >
              Попробовать снова
            </button>
          </div>
        </div>
      </div>
    );
  }

  const demoThemeCode = getDemoThemeBySlug(data.store.slug);

  const storefrontContent = (
    <>
      {data.store.settings.privateStore && (
        <aside className="bg-neutral-900 text-white flex justify-center items-center gap-4 py-2 px-4 text-xs">
          Предпросмотр · Магазин закрыт для покупателей
          <Link className="underline underline-offset-2" href="/admin">
            В кабинет
          </Link>
        </aside>
      )}

      <StorefrontShell
        store={data.store}
        config={data.theme.config}
        customCss={data.theme.customCss}
        menusByLocation={data.menusByLocation}
        pages={data.pages}
        trackModalOpen={trackModalOpen}
        onOpenTrackModal={openTrackModal}
        onCloseTrackModal={closeTrackModal}
      >
        {children}
      </StorefrontShell>
    </>
  );

  return (
    <StorefrontContext.Provider value={contextValue}>
      <CartProvider
        slug={data.store.slug}
        defaultFreeShippingThresholdKopecks={
          data.store.settings?.freeShippingThresholdKopecks ?? null
        }
      >
        {demoThemeCode ? (
          <Suspense
            fallback={
              <div
                style={
                  {
                    "--vitrina-demo-bar-h": "40px",
                  } as React.CSSProperties
                }
              >
                <DemoStoreTopBar demoThemeCode={demoThemeCode} />
                {storefrontContent}
              </div>
            }
          >
            <DemoStoreChromeScope demoThemeCode={demoThemeCode}>
              {storefrontContent}
            </DemoStoreChromeScope>
          </Suspense>
        ) : (
          <div
            style={
              {
                "--vitrina-demo-bar-h": "0px",
              } as React.CSSProperties
            }
          >
            {storefrontContent}
          </div>
        )}
      </CartProvider>
    </StorefrontContext.Provider>
  );
}
