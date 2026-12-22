"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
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
import { PrestigeCatalogView } from "@/components/themes/prestige/PrestigeSubpages";
import { CamelliaCatalogView } from "@/components/themes/camellia";
import { CreativeCatalogView } from "@/components/themes/creative";
import { BordersCatalogView } from "@/components/themes/borders";
import { BassCatalogView } from "@/components/themes/bass";
import { BlazeCatalogView } from "@/components/themes/blaze";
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

function CatalogContent({
  lockedCollectionHandle,
}: {
  lockedCollectionHandle?: string;
}) {
  const { slug, data, tokens } = useStorefront();
  const searchParams = useSearchParams();
  const themeCode = data.theme.config.themeCode;

  const initialSearch =
    searchParams.get("search") ?? searchParams.get("q") ?? "";
  const initialCollection =
    lockedCollectionHandle ?? searchParams.get("collection") ?? "";

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
  const [collectionHandle, setCollectionHandle] = useState(initialCollection);
  const [vendor, setVendor] = useState("");
  const [minPriceRub, setMinPriceRub] = useState("");
  const [maxPriceRub, setMaxPriceRub] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>("newest");
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [catalog, setCatalog] = useState<StorefrontProductsResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = searchParams.get("search") ?? searchParams.get("q") ?? "";
    setSort(
      SORT_OPTIONS.find((o) => o.value === searchParams.get("sort"))?.value ??
        "newest",
    );
    setCollectionHandle(
      lockedCollectionHandle ?? searchParams.get("collection") ?? "",
    );
    setSearchInput(q);
    setAppliedSearch(q);
    setPage(1);
  }, [searchParams, lockedCollectionHandle]);

  useEffect(() => {
    if (lockedCollectionHandle !== undefined) {
      setCollectionHandle(lockedCollectionHandle);
      setPage(1);
    }
  }, [lockedCollectionHandle]);

  const fetchCatalog = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams();
        qs.set("page", String(page));
        qs.set("limit", "12");
        qs.set("sort", sort);
        if (appliedSearch.trim()) qs.set("search", appliedSearch.trim());
        if (collectionHandle) qs.set("collectionHandle", collectionHandle);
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
          { skipAuthRefresh: true, signal },
        );
        if (!signal?.aborted) setCatalog(res);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить каталог товаров.",
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [
      slug,
      page,
      sort,
      appliedSearch,
      collectionHandle,
      vendor,
      minPriceRub,
      maxPriceRub,
      inStockOnly,
    ],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    void fetchCatalog(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchCatalog]);

  const hasActiveFilters = Boolean(
    appliedSearch ||
    (!lockedCollectionHandle && collectionHandle) ||
    vendor ||
    minPriceRub ||
    maxPriceRub ||
    inStockOnly,
  );

  function resetFilters() {
    setSearchInput("");
    setAppliedSearch("");
    if (!lockedCollectionHandle) setCollectionHandle("");
    setVendor("");
    setMinPriceRub("");
    setMaxPriceRub("");
    setInStockOnly(false);
    setSort("newest");
    setPage(1);
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
    setPage(1);
  }

  const activeCollection = catalog?.activeCollection;
  const facets = catalog?.facets;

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
          <Link
            href={`/s/${encodeURIComponent(slug)}`}
            className="hover:underline"
          >
            Главная
          </Link>
          <span>/</span>
          {lockedCollectionHandle ? (
            <>
              <Link
                href={`/s/${encodeURIComponent(slug)}/catalog`}
                className="hover:underline"
              >
                Каталог
              </Link>
              <span>/</span>
              <span style={{ color: tokens.colorText }}>
                {activeCollection?.title ?? lockedCollectionHandle}
              </span>
            </>
          ) : (
            <span style={{ color: tokens.colorText }}>Каталог</span>
          )}
        </nav>

        {/* Page Title & Collection Header */}
        <div
          className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between"
          style={{ borderBottom: `1px solid ${tokens.colorBorder}` }}
        >
          <div className="space-y-1.5 max-w-2xl">
            <h1
              className={
                themeCode === "urban"
                  ? "text-3xl sm:text-5xl font-black uppercase tracking-tight"
                  : "text-3xl sm:text-4xl font-bold tracking-tight"
              }
              style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
            >
              {activeCollection ? activeCollection.title : "Каталог товаров"}
            </h1>
            {activeCollection?.description ? (
              <p
                className="text-sm sm:text-base"
                style={{ color: tokens.colorMuted }}
              >
                {activeCollection.description}
              </p>
            ) : (
              <p className="text-sm" style={{ color: tokens.colorMuted }}>
                {catalog
                  ? `Найдено ${formatCountRu(catalog.total, ["товар", "товара", "товаров"])}`
                  : "Загрузка ассортимента..."}
              </p>
            )}
          </div>

          {/* Search & Sort Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            <form
              onSubmit={handleSearchSubmit}
              className="relative flex-1 sm:flex-initial"
            >
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: tokens.colorMuted }}
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Поиск в каталоге..."
                className="h-10 w-full sm:w-60 pl-9 pr-8 text-sm focus:outline-none"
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
                  aria-label="Очистить поиск"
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
              aria-label="Сортировка товаров"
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
              className="lg:hidden h-10 px-3.5 inline-flex items-center gap-2 text-sm font-medium"
              style={{
                backgroundColor: tokens.colorSurface,
                color: tokens.colorText,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusButton,
              }}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Фильтры
            </button>
          </div>
        </div>

        {/* Collection Quick Chips */}
        {!lockedCollectionHandle &&
        (facets?.collections ?? data.collections).length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCollectionHandle("");
                setPage(1);
              }}
              className="px-3.5 py-1.5 text-xs font-semibold transition-all"
              style={{
                backgroundColor:
                  collectionHandle === ""
                    ? tokens.colorPrimary
                    : tokens.colorSurface,
                color:
                  collectionHandle === ""
                    ? tokens.colorPrimaryText
                    : tokens.colorText,
                border: `1px solid ${
                  collectionHandle === ""
                    ? tokens.colorPrimary
                    : tokens.colorBorder
                }`,
                borderRadius: tokens.radiusButton,
              }}
            >
              Все товары
            </button>
            {(
              facets?.collections ??
              data.collections.map((c) => ({
                id: c.id,
                handle: c.handle,
                title: c.title,
                count: c.productsCount ?? 0,
              }))
            ).map((col) => {
              const active = collectionHandle === col.handle;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => {
                    setCollectionHandle(active ? "" : col.handle);
                    setPage(1);
                  }}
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
                  {col.title}
                  {col.count > 0 ? (
                    <span className="ml-1.5 opacity-70 tabular-nums">
                      {col.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Main 2-Column Layout: Filters Sidebar + Grid */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Sidebar Filters */}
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
                  <Filter
                    className="h-4 w-4"
                    style={{ color: tokens.colorPrimary }}
                  />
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

              {/* Price Filter */}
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
                    placeholder={
                      facets?.priceRange.minKopecks
                        ? `от ${Math.floor(facets.priceRange.minKopecks / 100)}`
                        : "От"
                    }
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
                    placeholder={
                      facets?.priceRange.maxKopecks
                        ? `до ${Math.ceil(facets.priceRange.maxKopecks / 100)}`
                        : "До"
                    }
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
                  <p
                    className="text-[11px]"
                    style={{ color: tokens.colorMuted }}
                  >
                    Диапазон: {formatRub(facets.priceRange.minKopecks)} —{" "}
                    {formatRub(facets.priceRange.maxKopecks)}
                  </p>
                ) : null}
              </div>

              {/* In Stock Only */}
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

              {/* Vendor / Brand Filter */}
              {facets && facets.vendors.length > 0 ? (
                <div
                  className="space-y-2.5 pt-3"
                  style={{ borderTop: `1px solid ${tokens.colorBorder}` }}
                >
                  <p
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: tokens.colorMuted }}
                  >
                    Бренд / Производитель
                  </p>
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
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
                          className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs transition-colors"
                          style={{
                            backgroundColor: active
                              ? `${tokens.colorPrimary}1A`
                              : "transparent",
                            color: active
                              ? tokens.colorPrimary
                              : tokens.colorText,
                            fontWeight: active ? 700 : 500,
                            borderRadius: tokens.radiusButton,
                          }}
                        >
                          <span className="truncate">{v.value}</span>
                          <span
                            className="tabular-nums text-[11px]"
                            style={{ color: tokens.colorMuted }}
                          >
                            {v.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          </aside>

          {/* Products Grid */}
          <div className="lg:col-span-9 space-y-6">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <Loader2
                  className="h-7 w-7 animate-spin"
                  style={{ color: tokens.colorPrimary }}
                />
                <span className="text-sm" style={{ color: tokens.colorMuted }}>
                  Подбираем товары...
                </span>
              </div>
            ) : error ? (
              <div
                className="p-8 text-center space-y-3"
                style={{
                  backgroundColor: tokens.colorSurface,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusCard,
                }}
              >
                <p className="text-sm text-rose-500">{error}</p>
                <button
                  type="button"
                  onClick={() => void fetchCatalog()}
                  className="px-4 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: tokens.colorPrimary,
                    color: tokens.colorPrimaryText,
                    borderRadius: tokens.radiusButton,
                  }}
                >
                  Повторить загрузку
                </button>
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
                <h3
                  className="text-lg font-bold"
                  style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
                >
                  По вашим параметрам ничего не найдено
                </h3>
                <p className="text-sm" style={{ color: tokens.colorMuted }}>
                  Попробуйте изменить запрос или сбросить активные фильтры.
                </p>
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-2 inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold"
                    style={{
                      backgroundColor: tokens.colorPrimary,
                      color: tokens.colorPrimaryText,
                      borderRadius: tokens.radiusButton,
                    }}
                  >
                    <RotateCcw className="h-4 w-4" />
                    Сбросить фильтры
                  </button>
                ) : null}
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

                {/* Pagination */}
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

function CatalogRouter() {
  const { slug, data } = useStorefront();
  const props = { slug, storeProducts: data.featuredProducts };
  switch (data.theme.config.themeCode) {
    case "prestige":
      return <PrestigeCatalogView {...props} />;
    case "botanika":
      return <CamelliaCatalogView {...props} />;
    case "sever":
      return <CreativeCatalogView {...props} />;
    case "borders":
      return <BordersCatalogView {...props} />;
    case "techno":
      return <BassCatalogView {...props} />;
    case "urban":
      return <BlazeCatalogView {...props} />;
    default:
      return <CatalogContent />;
  }
}

export default function StorefrontCatalogPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 flex justify-center">
          <Loader2 className="h-7 w-7 animate-spin opacity-50" />
        </div>
      }
    >
      <CatalogRouter />
    </Suspense>
  );
}
