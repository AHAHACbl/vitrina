"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PrestigeCatalogView } from "@/components/themes/prestige/PrestigeSubpages";
import { CamelliaCatalogView } from "@/components/themes/camellia";
import { CreativeCatalogView } from "@/components/themes/creative";
import { BordersCatalogView } from "@/components/themes/borders";
import { BassCatalogView } from "@/components/themes/bass";
import { BlazeCatalogView } from "@/components/themes/blaze";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Filter,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { formatCountRu, formatRub } from "@vitrina/shared";
import { ApiError, apiGet } from "@/lib/api";
import { StorefrontProductCard } from "@/components/storefront/StorefrontShell";
import {
  resolveFontFamily,
  useStorefront,
  type StorefrontProductsResponse,
} from "@/components/storefront/types";

type SortKey = "newest" | "price_asc" | "price_desc" | "rating_desc";

const SORT_OPTIONS: readonly { value: SortKey; label: string }[] = [
  { value: "newest", label: "Новинки" },
  { value: "price_asc", label: "Сначала дешевле" },
  { value: "price_desc", label: "Сначала дороже" },
  { value: "rating_desc", label: "По рейтингу" },
];

export default function StorefrontCollectionPage() {
  const params = useParams<{ handle: string }>();
  const handle = typeof params?.handle === "string" ? params.handle : "";
  const { slug, data } = useStorefront();

  const themeCode = data.theme.config.themeCode;
  const nativeProps = {
    slug,
    storeProducts: data.featuredProducts,
    initialCollectionHandle: handle,
  };

  switch (themeCode) {
    case "prestige":
      return (
        <Suspense fallback={null}>
          <PrestigeCatalogView {...nativeProps} />
        </Suspense>
      );
    case "botanika":
      return (
        <Suspense fallback={null}>
          <CamelliaCatalogView {...nativeProps} />
        </Suspense>
      );
    case "sever":
      return (
        <Suspense fallback={null}>
          <CreativeCatalogView {...nativeProps} />
        </Suspense>
      );
    case "borders":
      return (
        <Suspense fallback={null}>
          <BordersCatalogView {...nativeProps} />
        </Suspense>
      );
    case "techno":
      return (
        <Suspense fallback={null}>
          <BassCatalogView {...nativeProps} />
        </Suspense>
      );
    case "urban":
      return (
        <Suspense fallback={null}>
          <BlazeCatalogView {...nativeProps} />
        </Suspense>
      );
    default:
      return <GenericStorefrontCollectionPage />;
  }
}

function GenericStorefrontCollectionPage() {
  const params = useParams<{ handle: string }>();
  const handle = typeof params?.handle === "string" ? params.handle : "";
  const { slug, data, tokens } = useStorefront();
  const themeCode = data.theme.config.themeCode;

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [vendor, setVendor] = useState("");
  const [minPriceRub, setMinPriceRub] = useState("");
  const [maxPriceRub, setMaxPriceRub] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>("newest");
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [catalog, setCatalog] = useState<StorefrontProductsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCollection = useCallback(async () => {
    if (!handle) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      qs.set("page", String(page));
      qs.set("limit", "12");
      qs.set("sort", sort);
      qs.set("collectionHandle", handle);
      if (appliedSearch.trim()) qs.set("search", appliedSearch.trim());
      if (vendor) qs.set("vendor", vendor);
      if (minPriceRub.trim()) {
        const rub = Number(minPriceRub);
        if (Number.isFinite(rub) && rub >= 0) {
          qs.set("minPriceKopecks", String(Math.round(rub * 100)));
        }
      }
      if (maxPriceRub.trim()) {
        const rub = Number(maxPriceRub);
        if (Number.isFinite(rub) && rub >= 0) {
          qs.set("maxPriceKopecks", String(Math.round(rub * 100)));
        }
      }
      if (inStockOnly) qs.set("inStockOnly", "true");

      const res = await apiGet<StorefrontProductsResponse>(
        `/api/storefront/${encodeURIComponent(slug)}/products?${qs.toString()}`,
        { skipAuthRefresh: true },
      );
      setCatalog(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Не удалось загрузить коллекцию.",
      );
    } finally {
      setLoading(false);
    }
  }, [
    slug,
    handle,
    page,
    sort,
    appliedSearch,
    vendor,
    minPriceRub,
    maxPriceRub,
    inStockOnly,
  ]);

  useEffect(() => {
    void fetchCollection();
  }, [fetchCollection]);

  const activeCollection =
    catalog?.activeCollection ??
    data.collections.find((c) => c.handle === handle) ??
    null;
  const facets = catalog?.facets;
  const hasActiveFilters = Boolean(
    appliedSearch || vendor || minPriceRub || maxPriceRub || inStockOnly,
  );

  function resetFilters() {
    setSearchInput("");
    setAppliedSearch("");
    setVendor("");
    setMinPriceRub("");
    setMaxPriceRub("");
    setInStockOnly(false);
    setSort("newest");
    setPage(1);
  }

  return (
    <main className="flex-1 py-8 sm:py-12">
      <div
        className="mx-auto px-4 sm:px-6 space-y-6"
        style={{ maxWidth: tokens.containerMaxWidth }}
      >
        {/* Breadcrumbs */}
        <nav
          className="flex items-center gap-2 text-xs"
          style={{ color: tokens.colorMuted }}
        >
          <Link href={`/s/${encodeURIComponent(slug)}`} className="hover:underline">
            Главная
          </Link>
          <span>/</span>
          <Link
            href={`/s/${encodeURIComponent(slug)}/catalog`}
            className="hover:underline"
          >
            Каталог
          </Link>
          <span>/</span>
          <span style={{ color: tokens.colorText }}>
            {activeCollection?.title ?? handle}
          </span>
        </nav>

        {/* Collection Banner */}
        <div
          className="overflow-hidden grid grid-cols-1 md:grid-cols-12 items-center"
          style={{
            backgroundColor: tokens.colorSurface,
            border:
              themeCode === "urban"
                ? `2px solid ${tokens.colorBorder}`
                : `1px solid ${tokens.colorBorder}`,
            borderRadius: tokens.radiusCard,
          }}
        >
          <div className="md:col-span-8 p-6 sm:p-8 space-y-2.5">
            <Link
              href={`/s/${encodeURIComponent(slug)}/catalog`}
              className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
              style={{ color: tokens.colorPrimary }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Весь каталог
            </Link>
            <h1
              className={
                themeCode === "urban"
                  ? "text-3xl sm:text-5xl font-black uppercase tracking-tight"
                  : "text-3xl sm:text-4xl font-bold tracking-tight"
              }
              style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
            >
              {activeCollection?.title ?? "Коллекция"}
            </h1>
            {activeCollection?.description ? (
              <p
                className="text-sm sm:text-base max-w-2xl leading-relaxed"
                style={{ color: tokens.colorMuted }}
              >
                {activeCollection.description}
              </p>
            ) : null}
            {catalog ? (
              <p className="text-xs font-medium" style={{ color: tokens.colorMuted }}>
                {formatCountRu(catalog.total, ["товар", "товара", "товаров"])} в
                подборке
              </p>
            ) : null}
          </div>

          {activeCollection?.imageUrl ? (
            <div className="md:col-span-4 h-48 md:h-full">
              <img
                src={activeCollection.imageUrl}
                alt={activeCollection.title}
                className="h-full w-full object-cover"
              />
            </div>
          ) : null}
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {data.collections.map((c) => {
              const active = c.handle === handle;
              return (
                <Link
                  key={c.id}
                  href={`/s/${encodeURIComponent(slug)}/collections/${encodeURIComponent(c.handle)}`}
                  className="px-3.5 py-1.5 text-xs font-semibold transition-all"
                  style={{
                    backgroundColor: active
                      ? tokens.colorPrimary
                      : tokens.colorSurface,
                    color: active ? tokens.colorPrimaryText : tokens.colorText,
                    border: `1px solid ${
                      active ? tokens.colorPrimary : tokens.colorBorder
                    }`,
                    borderRadius: tokens.radiusButton,
                  }}
                >
                  {c.title}
                </Link>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setAppliedSearch(searchInput.trim());
                setPage(1);
              }}
              className="relative"
            >
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: tokens.colorMuted }}
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Поиск в коллекции..."
                className="h-10 w-52 sm:w-60 pl-9 pr-8 text-sm focus:outline-none"
                style={{
                  backgroundColor: tokens.colorSurface,
                  color: tokens.colorText,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusButton,
                }}
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setAppliedSearch("");
                    setPage(1);
                  }}
                  aria-label="Очистить"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </form>

            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as SortKey);
                setPage(1);
              }}
              aria-label="Сортировка"
              className="h-10 px-3 text-sm font-medium focus:outline-none"
              style={{
                backgroundColor: tokens.colorSurface,
                color: tokens.colorText,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusButton,
              }}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="lg:hidden h-10 px-3 inline-flex items-center gap-1.5 text-sm font-medium"
              style={{
                backgroundColor: tokens.colorSurface,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusButton,
              }}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Фильтры
            </button>
          </div>
        </div>

        {/* Grid + Sidebar */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside
            className={`lg:col-span-3 space-y-5 ${
              mobileFiltersOpen ? "block" : "hidden lg:block"
            }`}
          >
            <div
              className="p-5 space-y-5"
              style={{
                backgroundColor: tokens.colorSurface,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusCard,
              }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold inline-flex items-center gap-2">
                  <Filter className="h-4 w-4" style={{ color: tokens.colorPrimary }} />
                  Фильтры
                </h2>
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                    style={{ color: tokens.colorPrimary }}
                  >
                    <RotateCcw className="h-3 w-3" />
                    Сбросить
                  </button>
                ) : null}
              </div>

              <div className="space-y-2.5">
                <p
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: tokens.colorMuted }}
                >
                  Цена, ₽
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={0}
                    value={minPriceRub}
                    onChange={(e) => {
                      setMinPriceRub(e.target.value);
                      setPage(1);
                    }}
                    placeholder="От"
                    className="h-9 w-full px-2.5 text-xs tabular-nums focus:outline-none"
                    style={{
                      backgroundColor: tokens.colorBg,
                      color: tokens.colorText,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: tokens.radiusButton,
                    }}
                  />
                  <input
                    type="number"
                    min={0}
                    value={maxPriceRub}
                    onChange={(e) => {
                      setMaxPriceRub(e.target.value);
                      setPage(1);
                    }}
                    placeholder="До"
                    className="h-9 w-full px-2.5 text-xs tabular-nums focus:outline-none"
                    style={{
                      backgroundColor: tokens.colorBg,
                      color: tokens.colorText,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: tokens.radiusButton,
                    }}
                  />
                </div>
                {facets?.priceRange.maxKopecks ? (
                  <p className="text-[11px]" style={{ color: tokens.colorMuted }}>
                    От {formatRub(facets.priceRange.minKopecks)} до{" "}
                    {formatRub(facets.priceRange.maxKopecks)}
                  </p>
                ) : null}
              </div>

              <label
                className="flex cursor-pointer items-center gap-2.5 pt-3 text-sm"
                style={{ borderTop: `1px solid ${tokens.colorBorder}` }}
              >
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => {
                    setInStockOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="h-4 w-4 rounded accent-current"
                />
                <span className="text-xs sm:text-sm font-medium">
                  Только в наличии
                </span>
              </label>

              {facets && facets.vendors.length > 0 ? (
                <div
                  className="space-y-2 pt-3"
                  style={{ borderTop: `1px solid ${tokens.colorBorder}` }}
                >
                  <p
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: tokens.colorMuted }}
                  >
                    Бренд
                  </p>
                  <div className="space-y-1">
                    {facets.vendors.map((v) => {
                      const active = vendor === v.value;
                      return (
                        <button
                          key={v.value}
                          type="button"
                          onClick={() => {
                            setVendor(active ? "" : v.value);
                            setPage(1);
                          }}
                          className="flex w-full items-center justify-between px-2.5 py-1.5 text-xs"
                          style={{
                            backgroundColor: active
                              ? `${tokens.colorPrimary}1A`
                              : "transparent",
                            color: active ? tokens.colorPrimary : tokens.colorText,
                            fontWeight: active ? 700 : 500,
                            borderRadius: tokens.radiusButton,
                          }}
                        >
                          <span className="truncate">{v.value}</span>
                          <span style={{ color: tokens.colorMuted }}>{v.count}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          </aside>

          <div className="lg:col-span-9 space-y-6">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <Loader2
                  className="h-7 w-7 animate-spin"
                  style={{ color: tokens.colorPrimary }}
                />
                <span className="text-sm" style={{ color: tokens.colorMuted }}>
                  Загружаем товары коллекции...
                </span>
              </div>
            ) : error ? (
              <div className="p-8 text-center text-sm text-rose-500">
                {error}
              </div>
            ) : !catalog || catalog.products.length === 0 ? (
              <div
                className="p-12 text-center space-y-3"
                style={{
                  backgroundColor: tokens.colorSurface,
                  border: `1px dashed ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusCard,
                }}
              >
                <h3 className="text-lg font-bold">
                  В этой коллекции пока нет подходящих товаров
                </h3>
                <p className="text-sm" style={{ color: tokens.colorMuted }}>
                  Посмотрите полный каталог или сбросьте фильтры.
                </p>
                <div className="flex justify-center gap-2 pt-2">
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="px-4 py-2 text-xs font-semibold"
                      style={{
                        backgroundColor: tokens.colorPrimary,
                        color: tokens.colorPrimaryText,
                        borderRadius: tokens.radiusButton,
                      }}
                    >
                      Сбросить фильтры
                    </button>
                  ) : null}
                  <Link
                    href={`/s/${encodeURIComponent(slug)}/catalog`}
                    className="px-4 py-2 text-xs font-semibold"
                    style={{
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: tokens.radiusButton,
                    }}
                  >
                    Перейти в каталог
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3">
                  {catalog.products.map((product) => (
                    <StorefrontProductCard
                      key={product.id}
                      slug={slug}
                      product={product}
                      themeCode={themeCode}
                      tokens={tokens}
                    />
                  ))}
                </div>

                {catalog.totalPages > 1 ? (
                  <div className="flex items-center justify-center gap-2 pt-4">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex h-9 items-center gap-1 px-3 text-xs font-semibold disabled:opacity-40"
                      style={{
                        backgroundColor: tokens.colorSurface,
                        border: `1px solid ${tokens.colorBorder}`,
                        borderRadius: tokens.radiusButton,
                      }}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Назад
                    </button>
                    <span
                      className="px-3 text-xs font-semibold tabular-nums"
                      style={{ color: tokens.colorMuted }}
                    >
                      Страница {catalog.page} из {catalog.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= catalog.totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(catalog.totalPages, p + 1))
                      }
                      className="inline-flex h-9 items-center gap-1 px-3 text-xs font-semibold disabled:opacity-40"
                      style={{
                        backgroundColor: tokens.colorSurface,
                        border: `1px solid ${tokens.colorBorder}`,
                        borderRadius: tokens.radiusButton,
                      }}
                    >
                      Далее
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
