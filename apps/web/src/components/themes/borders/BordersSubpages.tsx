"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Grid2x2, Grid3x3, Minus, Plus, SlidersHorizontal, X } from "lucide-react";
import { useOptionalCart } from "../../storefront/CartProvider";
import {
  getDefaultVariant,
  type StorefrontProduct,
} from "../../storefront/types";
import {
  BORDERS_ALL_PRODUCTS,
  BORDERS_COLLECTIONS_META,
  findBordersProductByHandle,
  normalizeBordersCollection,
  type BordersCollectionKey,
} from "./bordersCatalog";
import { BORDERS_STAGE1_DATA } from "./bordersData";
import { BordersProductCard } from "./BordersProductCard";
import {
  BordersArrowIcon,
  BordersChevronDownIcon,
  BordersCloseIcon,
  BordersStarIcon,
} from "./BordersIcons";
import { BordersStatementRichText } from "./BordersHeroAndProductSections";
import { BordersValueProps } from "./BordersEditorialAndFooter";

function stableHash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

function useBordersQuickAdd(storeProducts: StorefrontProduct[]) {
  const cart = useOptionalCart();

  return (handle: string, quantity = 1) => {
    if (!cart) return;
    if (storeProducts.length > 0) {
      const clean = handle.trim().toLowerCase();
      const matched =
        storeProducts.find((p) => p.handle.toLowerCase() === clean) ??
        storeProducts[stableHash(clean) % storeProducts.length] ??
        storeProducts[0];
      const variant = matched ? getDefaultVariant(matched) : null;
      if (variant) {
        void cart.addItem(variant.id, quantity, { openDrawer: true });
        return;
      }
    }
    cart.openDrawer();
  };
}

/* ==========================================================================
   1. BORDERS COLLECTION / CATALOG VIEW (/catalog & /collections/[handle])
   ========================================================================== */
export function BordersCatalogView({
  slug,
  storeProducts,
  initialCollectionHandle,
}: {
  slug: string;
  storeProducts: StorefrontProduct[];
  initialCollectionHandle?: string;
}) {
  const searchParams = useSearchParams();
  const quickAdd = useBordersQuickAdd(storeProducts);

  const queryCollection =
    initialCollectionHandle ?? searchParams.get("collection") ?? "";
  const querySearch = (
    searchParams.get("search") ??
    searchParams.get("q") ??
    ""
  ).trim();

  const [activeCollection, setActiveCollection] =
    useState<BordersCollectionKey>(normalizeBordersCollection(queryCollection));
  const [sortBy, setSortBy] = useState<
    "featured" | "price_asc" | "price_desc" | "title"
  >("featured");
  const [denseGrid, setDenseGrid] = useState(true);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState(350);

  const colKey: BordersCollectionKey = initialCollectionHandle
    ? normalizeBordersCollection(initialCollectionHandle)
    : activeCollection;
  const meta = BORDERS_COLLECTIONS_META[colKey];

  const availableColors = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of BORDERS_ALL_PRODUCTS) {
      for (const c of p.colors) {
        if (!map.has(c.name)) map.set(c.name, c.hex);
      }
    }
    return [...map.entries()].map(([name, hex]) => ({ name, hex }));
  }, []);

  const availableSizes = ["S", "M", "L", "XL", "XXL"];

  const filteredProducts = useMemo(() => {
    let list = [...BORDERS_ALL_PRODUCTS];

    if (colKey === "on-sale") {
      list = list.filter((p) => p.onSale);
    } else if (colKey === "new-arrivals") {
      list = list.slice(0, 12);
    } else if (colKey === "embroidery") {
      list = list.filter(
        (p) =>
          p.category === "shirts" ||
          p.category === "t-shirts" ||
          p.category === "sweatshirts",
      );
    } else if (colKey !== "all") {
      list = list.filter((p) => p.category === colKey);
    }

    if (querySearch) {
      const q = querySearch.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.colors.some((c) => c.name.toLowerCase().includes(q)),
      );
    }

    if (selectedSize) {
      list = list.filter((p) => p.sizes.includes(selectedSize));
    }
    if (selectedColor) {
      list = list.filter((p) =>
        p.colors.some((c) => c.name === selectedColor),
      );
    }
    if (onSaleOnly) {
      list = list.filter((p) => p.onSale);
    }
    list = list.filter((p) => p.priceNum <= maxPrice);

    if (sortBy === "price_asc") list.sort((a, b) => a.priceNum - b.priceNum);
    else if (sortBy === "price_desc")
      list.sort((a, b) => b.priceNum - a.priceNum);
    else if (sortBy === "title")
      list.sort((a, b) => a.title.localeCompare(b.title));

    return list;
  }, [
    colKey,
    querySearch,
    selectedSize,
    selectedColor,
    onSaleOnly,
    maxPrice,
    sortBy,
  ]);

  const activeFilterCount =
    (selectedSize ? 1 : 0) +
    (selectedColor ? 1 : 0) +
    (onSaleOnly ? 1 : 0) +
    (maxPrice < 350 ? 1 : 0);

  const homeHref = `/s/${encodeURIComponent(slug)}`;

  const collectionTabs: ReadonlyArray<readonly [BordersCollectionKey, string]> = [
    ["all", "All"],
    ["on-sale", "On Sale"],
    ["outerwear", "Outerwear"],
    ["shirts", "Shirts"],
    ["knitwear", "Knitwear"],
    ["sweatshirts", "Sweatshirts"],
    ["t-shirts", "T-Shirts"],
    ["bottoms", "Bottoms"],
    ["accessories", "Accessories"],
  ];

  function resetAllFilters() {
    setSelectedSize("");
    setSelectedColor("");
    setOnSaleOnly(false);
    setMaxPrice(350);
    if (!initialCollectionHandle) setActiveCollection("all");
  }

  return (
    <main className="bd-subpage">
      {/* Collection Hero Header */}
      <section className="bd-section bd-col-hero">
        <div className="bd-col-hero__grid">
          <div className="bd-col-hero__text">
            <nav className="bd-breadcrumb" aria-label="Breadcrumb">
              <Link href={homeHref}>Home</Link>
              <span>/</span>
              <span>{meta.title}</span>
            </nav>
            <p className="bd-col-hero__eyebrow">{meta.eyebrow}</p>
            <h1 className="bd-col-hero__title">
              {querySearch ? `SEARCH: "${querySearch.toUpperCase()}"` : meta.title}
            </h1>
            <p className="bd-col-hero__desc">{meta.description}</p>
          </div>

          {meta.image ? (
            <div className="bd-col-hero__media">
              <div className="bd-col-hero__img-wrap bd-shape--arch-top">
                <img src={meta.image} alt={meta.title} />
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Collection Tabs Strip (when browsing /catalog) */}
      {!initialCollectionHandle ? (
        <div className="bd-section bd-col-tabs-bar">
          <div className="bd-col-tabs" role="tablist" aria-label="Collections">
            {collectionTabs.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={colKey === key}
                className={`bd-btn bd-btn--outline bd-btn--small bd-col-tab${
                  colKey === key ? " is-active" : ""
                }`}
                onClick={() => setActiveCollection(key)}
              >
                <span className="bd-btn__text">{label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Sticky 3-Cell Bordered Collection Toolbar */}
      <div className="bd-col-toolbar">
        <div className="bd-col-toolbar__cell bd-col-toolbar__left">
          <button
            type="button"
            className="bd-col-toolbar__btn"
            onClick={() => setFilterDrawerOpen(true)}
          >
            <SlidersHorizontal size={15} strokeWidth={1.8} />
            <span>Filter</span>
            {activeFilterCount > 0 ? (
              <span className="bd-col-toolbar__count-pill">
                {activeFilterCount}
              </span>
            ) : null}
          </button>
        </div>

        <div className="bd-col-toolbar__cell bd-col-toolbar__center">
          <span className="bd-col-toolbar__meta">
            {filteredProducts.length}{" "}
            {filteredProducts.length === 1 ? "PRODUCT" : "PRODUCTS"}
          </span>
        </div>

        <div className="bd-col-toolbar__cell bd-col-toolbar__right">
          <div className="bd-col-toolbar__density">
            <button
              type="button"
              aria-label="3-column grid"
              className={!denseGrid ? "is-active" : ""}
              onClick={() => setDenseGrid(false)}
            >
              <Grid2x2 size={16} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              aria-label="4-column grid"
              className={denseGrid ? "is-active" : ""}
              onClick={() => setDenseGrid(true)}
            >
              <Grid3x3 size={16} strokeWidth={1.8} />
            </button>
          </div>

          <label className="bd-col-toolbar__sort">
            <span className="bd-col-toolbar__sort-label">SORT:</span>
            <span className="bd-select-wrap bd-select-wrap--inline">
              <select
                className="vitrina-select bd-select bd-select--toolbar"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label="Sort products"
              >
                <option value="featured">Featured</option>
                <option value="price_asc">Price, low to high</option>
                <option value="price_desc">Price, high to low</option>
                <option value="title">Alphabetically, A–Z</option>
              </select>
              <span className="bd-select-caret" aria-hidden="true">
                <BordersChevronDownIcon />
              </span>
            </span>
          </label>
        </div>
      </div>

      {/* Active Filter Chips */}
      {activeFilterCount > 0 ? (
        <div className="bd-active-filters">
          {selectedSize ? (
            <button
              type="button"
              className="bd-filter-chip"
              onClick={() => setSelectedSize("")}
            >
              Size: {selectedSize} <X size={12} />
            </button>
          ) : null}
          {selectedColor ? (
            <button
              type="button"
              className="bd-filter-chip"
              onClick={() => setSelectedColor("")}
            >
              Color: {selectedColor} <X size={12} />
            </button>
          ) : null}
          {onSaleOnly ? (
            <button
              type="button"
              className="bd-filter-chip"
              onClick={() => setOnSaleOnly(false)}
            >
              On Sale <X size={12} />
            </button>
          ) : null}
          {maxPrice < 350 ? (
            <button
              type="button"
              className="bd-filter-chip"
              onClick={() => setMaxPrice(350)}
            >
              Up to ${maxPrice} <X size={12} />
            </button>
          ) : null}
          <button
            type="button"
            className="bd-filter-clear"
            onClick={resetAllFilters}
          >
            Clear all
          </button>
        </div>
      ) : null}

      {/* Bordered Product Grid */}
      <section className="bd-section">
        {filteredProducts.length === 0 ? (
          <div className="bd-empty-state">
            <h2 className="bd-empty-state__title">NO MATCHING PIECES</h2>
            <p className="bd-empty-state__desc">
              Try clearing one of your active filters or explore the full Scandinavian streetwear index.
            </p>
            <button
              type="button"
              className="bd-btn bd-btn--solid bd-btn--medium"
              onClick={resetAllFilters}
            >
              <span className="bd-btn__text">Reset filters</span>
            </button>
          </div>
        ) : (
          <div
            className={`bd-product-grid ${
              denseGrid ? "bd-product-grid--4" : "bd-product-grid--3"
            }`}
          >
            {filteredProducts.map((product) => (
              <BordersProductCard
                key={product.handle}
                slug={slug}
                product={product}
                onQuickAdd={quickAdd}
              />
            ))}
          </div>
        )}
      </section>

      {/* Slide-Over Borders Filter Sidebar Drawer */}
      {filterDrawerOpen ? (
        <div
          className="bd-sidebar-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Filter products"
          onClick={() => setFilterDrawerOpen(false)}
        >
          <div className="bd-sidebar" onClick={(e) => e.stopPropagation()}>
            <div className="bd-sidebar__header">
              <span className="bd-sidebar__title">Filter</span>
              <button
                type="button"
                className="bd-sidebar__close"
                aria-label="Close filters"
                onClick={() => setFilterDrawerOpen(false)}
              >
                <BordersCloseIcon />
              </button>
            </div>

            <div className="bd-sidebar__body">
              <div className="bd-sidebar__filter-block">
                <span className="bd-sidebar__filter-title">Size</span>
                <div className="bd-quick-buy__sizes">
                  {availableSizes.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      className={`bd-size-pill${selectedSize === sz ? " is-active" : ""}`}
                      onClick={() =>
                        setSelectedSize(selectedSize === sz ? "" : sz)
                      }
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bd-sidebar__filter-block">
                <span className="bd-sidebar__filter-title">Color</span>
                <div className="bd-sidebar__color-grid">
                  {availableColors.map((c) => {
                    const active = selectedColor === c.name;
                    return (
                      <button
                        key={c.name}
                        type="button"
                        className={`bd-sidebar__color-chip${active ? " is-active" : ""}`}
                        onClick={() =>
                          setSelectedColor(active ? "" : c.name)
                        }
                      >
                        <span
                          className="bd-sidebar__color-dot"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span>{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bd-sidebar__filter-block">
                <div className="bd-sidebar__price-row">
                  <span className="bd-sidebar__filter-title">Max Price</span>
                  <span className="bd-sidebar__price-val">${maxPrice}</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={350}
                  step={10}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="bd-range"
                />
              </div>

              <div className="bd-sidebar__filter-block">
                <label className="bd-sidebar__checkbox-row">
                  <input
                    type="checkbox"
                    checked={onSaleOnly}
                    onChange={(e) => setOnSaleOnly(e.target.checked)}
                  />
                  <span>On Sale items only</span>
                </label>
              </div>
            </div>

            <div className="bd-sidebar__footer">
              <button
                type="button"
                className="bd-btn bd-btn--solid bd-btn--medium bd-btn--full"
                onClick={() => setFilterDrawerOpen(false)}
              >
                <span className="bd-btn__text">
                  View {filteredProducts.length} results
                </span>
              </button>
              <button
                type="button"
                className="bd-filter-clear bd-filter-clear--center"
                onClick={resetAllFilters}
              >
                Reset all filters
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

/* ==========================================================================
   2. BORDERS PRODUCT DETAIL PAGE (/products/[handle])
   ========================================================================== */
export function BordersProductView({
  slug,
  handle,
  storeProducts,
}: {
  slug: string;
  handle: string;
  storeProducts: StorefrontProduct[];
}) {
  const product = useMemo(() => findBordersProductByHandle(handle), [handle]);
  const quickAdd = useBordersQuickAdd(storeProducts);

  const [imgIdx, setImgIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] ?? "");
  const [selectedColor, setSelectedColor] = useState(
    product.colors[0]?.name ?? "",
  );
  const [qty, setQty] = useState(1);
  const [openAcc, setOpenAcc] = useState<string | null>("materials");
  const [addedPulse, setAddedPulse] = useState(false);

  useEffect(() => {
    setImgIdx(0);
    setSelectedSize(product.sizes[0] ?? "");
    setSelectedColor(product.colors[0]?.name ?? "");
    setQty(1);
    setAddedPulse(false);
  }, [product.handle, product.sizes, product.colors]);

  const siblings = useMemo(
    () =>
      BORDERS_ALL_PRODUCTS.filter(
        (p) => p.handle !== product.handle && p.category === product.category,
      ).slice(0, 4),
    [product],
  );
  const related =
    siblings.length >= 4
      ? siblings
      : [
          ...siblings,
          ...BORDERS_ALL_PRODUCTS.filter(
            (p) =>
              p.handle !== product.handle &&
              !siblings.some((s) => s.handle === p.handle),
          ),
        ].slice(0, 4);

  const homeHref = `/s/${encodeURIComponent(slug)}`;
  const colHref = `${homeHref}/collections/${encodeURIComponent(product.category)}`;
  const colTitle = BORDERS_COLLECTIONS_META[product.category].title;

  function handleAddToCart() {
    if (product.soldOut) return;
    quickAdd(product.handle, qty);
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1400);
  }

  return (
    <main className="bd-subpage">
      {/* Breadcrumb Bar */}
      <div className="bd-pdp-breadcrumb-bar">
        <nav className="bd-breadcrumb" aria-label="Breadcrumb">
          <Link href={homeHref}>Home</Link>
          <span>/</span>
          <Link href={colHref}>{colTitle}</Link>
          <span>/</span>
          <span>{product.title}</span>
        </nav>
      </div>

      {/* Main 2-Column Bordered Product Section */}
      <section className="bd-section bd-pdp">
        <div className="bd-pdp__grid">
          {/* Left: Gallery + Vertical Thumbs */}
          <div className="bd-pdp__gallery-col">
            <div className="bd-pdp__gallery-inner">
              {product.gallery.length > 1 ? (
                <div className="bd-pdp__thumbs">
                  {product.gallery.map((src, idx) => (
                    <button
                      key={`${src}-${idx}`}
                      type="button"
                      aria-label={`View photo ${idx + 1}`}
                      className={`bd-pdp__thumb${idx === imgIdx ? " is-active" : ""}`}
                      onClick={() => setImgIdx(idx)}
                    >
                      <img src={src} alt="" />
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="bd-pdp__main-media">
                <img
                  src={product.gallery[imgIdx] ?? product.primaryImage}
                  alt={product.title}
                />
                {product.badges.length > 0 ? (
                  <div className="bd-product-card__badges">
                    {product.badges.map((b) => (
                      <span
                        key={b.label}
                        className={`bd-product-card__badge bd-product-card__badge--${b.variant}`}
                      >
                        {b.label}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {/* Right: Sticky Bordered Product Info */}
          <div className="bd-pdp__info-col">
            <div className="bd-pdp__sticky">
              {/* Header Block */}
              <div className="bd-pdp__block">
                <div className="bd-pdp__meta-top">
                  <span className="bd-pdp__vendor">REVOLUTION</span>
                  <span className="bd-pdp__rating">
                    <BordersStarIcon className="bd-pdp__star" />
                    <span>{product.rating}</span>
                  </span>
                </div>

                <h1 className="bd-pdp__title">{product.title}</h1>

                <div className="bd-pdp__price-row">
                  <span className="bd-pdp__price">{product.price}</span>
                  {product.compareAtPrice ? (
                    <del className="bd-pdp__compare">
                      {product.compareAtPrice}
                    </del>
                  ) : null}
                </div>
                <p className="bd-pdp__tax-note">
                  Tax included. Shipping calculated at checkout.
                </p>
              </div>

              {/* Description */}
              <div className="bd-pdp__block">
                <p className="bd-pdp__desc">{product.description}</p>
              </div>

              {/* Variants: Size & Color */}
              {product.sizes.length > 0 || product.colors.length > 0 ? (
                <div className="bd-pdp__block bd-pdp__variants">
                  {product.sizes.length > 0 ? (
                    <div className="bd-pdp__variant-group">
                      <span className="bd-quick-buy__label">
                        Choose size: <strong>{selectedSize}</strong>
                      </span>
                      <div className="bd-quick-buy__sizes">
                        {product.sizes.map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            className={`bd-size-pill${selectedSize === sz ? " is-active" : ""}`}
                            onClick={() => setSelectedSize(sz)}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {product.colors.length > 0 ? (
                    <div className="bd-pdp__variant-group">
                      <span className="bd-quick-buy__label">
                        Choose color: <strong>{selectedColor}</strong>
                      </span>
                      <div className="bd-quick-buy__colors">
                        {product.colors.map((c) => (
                          <button
                            key={c.name}
                            type="button"
                            title={c.name}
                            aria-label={c.name}
                            className={`bd-swatch-dot${selectedColor === c.name ? " is-active" : ""}`}
                            onClick={() => setSelectedColor(c.name)}
                          >
                            <span style={{ backgroundColor: c.hex }} />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Quantity & Add to Cart */}
              <div className="bd-pdp__block bd-pdp__buy-row">
                <div className="bd-qty-pill">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={product.soldOut}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                  >
                    <Minus size={15} strokeWidth={2} />
                  </button>
                  <span>{qty}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={product.soldOut}
                    onClick={() => setQty((q) => Math.min(20, q + 1))}
                  >
                    <Plus size={15} strokeWidth={2} />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.soldOut}
                  className="bd-btn bd-btn--solid bd-pdp__atc"
                  onClick={handleAddToCart}
                >
                  <span className="bd-btn__text">
                    {product.soldOut
                      ? "Sold Out"
                      : addedPulse
                        ? "Added to cart"
                        : `Add to cart · ${product.price}`}
                  </span>
                </button>
              </div>

              {/* Bordered Collapsible Detail Accordions */}
              <div className="bd-accordions">
                {[
                  {
                    id: "materials",
                    title: "Materials & Sustainability",
                    body: product.material,
                  },
                  {
                    id: "fit",
                    title: "Fit & Proportions",
                    body: product.fitNotes,
                  },
                  {
                    id: "care",
                    title: "Care & Delivery",
                    body: `${product.care} Dispatched within 24 hours from our Jutland warehouse with 30-day complimentary returns.`,
                  },
                ].map((acc) => {
                  const isOpen = openAcc === acc.id;
                  return (
                    <div key={acc.id} className="bd-accordion">
                      <button
                        type="button"
                        className="bd-accordion__trigger"
                        aria-expanded={isOpen}
                        onClick={() => setOpenAcc(isOpen ? null : acc.id)}
                      >
                        <span>{acc.title}</span>
                        {isOpen ? <Minus size={16} /> : <Plus size={16} />}
                      </button>
                      {isOpen ? (
                        <div className="bd-accordion__body">
                          <p>{acc.body}</p>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Related Products Grid */}
      <section className="bd-section">
        <div className="bd-section-heading">
          <h2 className="bd-section-heading__title">You May Also Like</h2>
        </div>
        <div className="bd-product-grid bd-product-grid--4">
          {related.map((item) => (
            <BordersProductCard
              key={item.handle}
              slug={slug}
              product={item}
              onQuickAdd={quickAdd}
            />
          ))}
        </div>
      </section>
    </main>
  );
}

/* ==========================================================================
   3. BORDERS INFO PAGES (/pages/about-us, /pages/contact, /pages/news, FAQ)
   ========================================================================== */
export function BordersInfoPageView({
  slug,
  pageSlug,
}: {
  slug: string;
  pageSlug: string;
}) {
  const norm = pageSlug.trim().toLowerCase();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactSent, setContactSent] = useState(false);
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  /* News / Blog / Journal */
  if (
    norm.includes("news") ||
    norm.includes("blog") ||
    norm.includes("journal")
  ) {
    return (
      <main className="bd-subpage">
        <section className="bd-section">
          <div className="bd-section-heading">
            <h1 className="bd-section-heading__title">News &amp; Journal</h1>
          </div>

          <div className="bd-news-grid">
            {BORDERS_STAGE1_DATA.newsPosts.map((post) => (
              <article key={post.id} className="bd-news-card">
                <Link
                  href={`${baseHref}/collections/${encodeURIComponent(post.collection)}`}
                  className="bd-news-card__img-wrap"
                >
                  <img src={post.image} alt={post.title} loading="lazy" />
                </Link>
                <div className="bd-news-card__meta">
                  <span>{post.tag}</span>
                  <span>{post.date}</span>
                </div>
                <h2 className="bd-news-card__title">{post.title}</h2>
                <p className="bd-news-card__excerpt">{post.excerpt}</p>
                <div className="bd-news-card__cta">
                  <Link
                    href={`${baseHref}/collections/${encodeURIComponent(post.collection)}`}
                    className="bd-btn bd-btn--outline bd-btn--medium bd-btn--arrow"
                  >
                    <span className="bd-btn__text">Explore edit</span>
                    <span className="bd-btn__arrow">
                      <BordersArrowIcon direction="right" />
                    </span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
    );
  }

  /* Contacts / Shipping / FAQ */
  if (
    norm.includes("contact") ||
    norm.includes("dostavka") ||
    norm.includes("shipping") ||
    norm.includes("faq") ||
    norm.includes("politika")
  ) {
    const faqs = [
      {
        q: "Where do you ship from and how long does delivery take?",
        a: "All orders dispatch from our Aarhus, Jutland logistics hub within 24 business hours. Standard EU/Nordic delivery takes 2–4 business days; worldwide express arrives in 3–5 days.",
      },
      {
        q: "How does your 30-day return & exchange policy work?",
        a: "Unworn items with original tags may be returned or exchanged within 30 days of delivery using the prepaid return label included in every parcel.",
      },
      {
        q: "What fibers are used in Revolution garments?",
        a: "Over 92% of our collection is woven from GOTS-certified organic cotton, recycled wool, and recycled ripstop polyamide sourced from audited partner factories.",
      },
      {
        q: "How do Revolution overshirts and outerwear fit?",
        a: "Our garments follow a relaxed Scandinavian streetwear block designed for layering. Take your regular size for an intentional boxy drape, or size down for a closer fit.",
      },
    ];

    return (
      <main className="bd-subpage">
        <section className="bd-section">
          <div className="bd-section-heading">
            <h1 className="bd-section-heading__title">Contacts &amp; FAQ</h1>
          </div>

          <div className="bd-contact-grid">
            {/* Left: FAQ & Studio Info */}
            <div className="bd-contact-col">
              <div className="bd-contact-intro">
                <span className="bd-col-hero__eyebrow">
                  JUTLAND STUDIO · DENMARK
                </span>
                <h2 className="bd-contact-subheading">
                  Frequently Asked Questions
                </h2>
              </div>

              <div className="bd-accordions">
                {faqs.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.q} className="bd-accordion">
                      <button
                        type="button"
                        className="bd-accordion__trigger"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                      >
                        <span>{item.q}</span>
                        {isOpen ? <Minus size={16} /> : <Plus size={16} />}
                      </button>
                      {isOpen ? (
                        <div className="bd-accordion__body">
                          <p>{item.a}</p>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Contact Form */}
            <div className="bd-contact-col">
              <div className="bd-contact-intro">
                <span className="bd-col-hero__eyebrow">DIRECT MESSAGE</span>
                <h2 className="bd-contact-subheading">Write To Our Team</h2>
              </div>

              {contactSent ? (
                <div className="bd-contact-sent">
                  <p>
                    MESSAGE RECEIVED — OUR JUTLAND STUDIO WILL REPLY WITHIN ONE
                    BUSINESS DAY.
                  </p>
                </div>
              ) : (
                <form
                  className="bd-contact-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setContactSent(true);
                  }}
                >
                  <div className="bd-form-field">
                    <label htmlFor="bd-contact-name">Name</label>
                    <input
                      id="bd-contact-name"
                      type="text"
                      required
                      placeholder="Your name"
                      className="bd-input"
                    />
                  </div>
                  <div className="bd-form-field">
                    <label htmlFor="bd-contact-email">Email</label>
                    <input
                      id="bd-contact-email"
                      type="email"
                      required
                      placeholder="you@domain.com"
                      className="bd-input"
                    />
                  </div>
                  <div className="bd-form-field">
                    <label htmlFor="bd-contact-msg">Message</label>
                    <textarea
                      id="bd-contact-msg"
                      required
                      rows={5}
                      placeholder="Order number, sizing question, or wholesale inquiry..."
                      className="bd-input bd-textarea"
                    />
                  </div>
                  <div>
                    <button
                      type="submit"
                      className="bd-btn bd-btn--solid bd-btn--medium bd-btn--arrow"
                    >
                      <span className="bd-btn__text">Send message</span>
                      <span className="bd-btn__arrow">
                        <BordersArrowIcon direction="right" />
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>
    );
  }

  /* Default: About Us / Brand Story */
  return (
    <main className="bd-subpage">
      <BordersStatementRichText slug={slug} variant="dark" />
      <BordersStatementRichText slug={slug} variant="light" />
      <BordersStatementRichText slug={slug} variant="split" />
      <BordersValueProps />
    </main>
  );
}
