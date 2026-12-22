"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ChevronDown,
  Grid2x2,
  Grid3x3,
  Minus,
  Plus,
  SlidersHorizontal,
  X,
} from "lucide-react";
import "./creative.css";
import { useOptionalCart } from "../../storefront/CartProvider";
import {
  getDefaultVariant,
  type StorefrontProduct,
} from "../../storefront/types";
import {
  CREATIVE_ALL_PRODUCTS,
  CREATIVE_COLLECTIONS_META,
  findCreativeProductByHandle,
  normalizeCreativeCollection,
  type CreativeCollectionKey,
} from "./creativeCatalog";
import { CREATIVE_STAGE1_DATA } from "./creativeData";
import {
  CreativeDemoBanner,
  CreativeProductCard,
} from "./CreativeHeroAndCollections";
import {
  CreativeEditorialRows,
  CreativeMultiColumnIcons,
  CreativeStoreMap,
} from "./CreativeEditorialSections";

function stableHash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

function useCreativeQuickAdd(storeProducts: StorefrontProduct[]) {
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
   1. CREATIVE COLLECTION / CATALOG VIEW (/catalog & /collections/[handle])
   ========================================================================== */
export function CreativeCatalogView({
  slug,
  storeProducts,
  initialCollectionHandle,
}: {
  slug: string;
  storeProducts: StorefrontProduct[];
  initialCollectionHandle?: string;
}) {
  const searchParams = useSearchParams();
  const quickAdd = useCreativeQuickAdd(storeProducts);

  const queryCollection =
    initialCollectionHandle ?? searchParams.get("collection") ?? "";
  const querySearch = (
    searchParams.get("search") ??
    searchParams.get("q") ??
    ""
  ).trim();

  const [activeCollection, setActiveCollection] =
    useState<CreativeCollectionKey>(normalizeCreativeCollection(queryCollection));
  const [sortBy, setSortBy] = useState<
    "featured" | "price_asc" | "price_desc" | "title"
  >("featured");
  const [denseGrid, setDenseGrid] = useState(true);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [selectedColor, setSelectedColor] = useState("");
  const [organicOnly, setOrganicOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState(150);

  const colKey: CreativeCollectionKey = initialCollectionHandle
    ? normalizeCreativeCollection(initialCollectionHandle)
    : activeCollection;
  const meta = CREATIVE_COLLECTIONS_META[colKey];

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    for (const p of CREATIVE_ALL_PRODUCTS) {
      for (const sw of p.swatches) {
        if (sw.label) set.add(sw.label);
      }
    }
    return [...set].sort();
  }, []);

  const filteredProducts = useMemo(() => {
    let list = [...CREATIVE_ALL_PRODUCTS];

    if (colKey !== "all") {
      const byTag = list.filter(
        (p) => p.category === colKey || p.tags.includes(colKey),
      );
      // Shirts/Tees fallback to full organic/tops range if specific subset is small
      list =
        byTag.length > 0
          ? byTag
          : list.filter(
              (p) =>
                p.category === "jackets-overshirts" ||
                p.category === "shirts" ||
                p.category === "sweatshirts",
            );
    }

    if (querySearch) {
      const q = querySearch.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.swatches.some((s) => s.label.toLowerCase().includes(q)),
      );
    }

    if (selectedColor) {
      list = list.filter((p) =>
        p.swatches.some((s) => s.label === selectedColor),
      );
    }

    if (organicOnly) {
      list = list.filter((p) => p.tags.includes("organic"));
    }

    list = list.filter((p) => p.priceNum <= maxPrice);

    if (sortBy === "price_asc") list.sort((a, b) => a.priceNum - b.priceNum);
    else if (sortBy === "price_desc")
      list.sort((a, b) => b.priceNum - a.priceNum);
    else if (sortBy === "title")
      list.sort((a, b) => a.title.localeCompare(b.title));

    return list;
  }, [colKey, querySearch, selectedColor, organicOnly, maxPrice, sortBy]);

  const activeFilterCount =
    (selectedColor ? 1 : 0) + (organicOnly ? 1 : 0) + (maxPrice < 150 ? 1 : 0);
  const homeHref = `/s/${encodeURIComponent(slug)}`;

  return (
    <main className="cr-root">
      {/* Collection Hero */}
      <section className="cr-col-hero">
        <img src={meta.bannerImage} alt={meta.title} className="cr-col-hero__img" />
        <div className="cr-col-hero__scrim" />
        <div className="cr-col-hero__content">
          <nav className="cr-breadcrumb cr-breadcrumb--light" aria-label="Breadcrumb">
            <Link href={homeHref}>Home</Link>
            <span>/</span>
            <span>{meta.title}</span>
          </nav>
          <p className="cr-col-hero__eyebrow">{meta.eyebrow}</p>
          <h1 className="cr-col-hero__title">
            {querySearch ? `Search: "${querySearch}"` : meta.title}
          </h1>
          <p className="cr-col-hero__desc">{meta.description}</p>
        </div>
      </section>

      {/* Collection Pill Tabs (on /catalog) */}
      {!initialCollectionHandle ? (
        <div className="cr-col-pills-bar">
          <div className="cr-container">
            <div className="cr-col-pills">
              {(
                [
                  ["all", "All products"],
                  ["jackets-overshirts", "Jackets & Overshirts"],
                  ["organic", "Organic"],
                  ["on-sale", "On sale"],
                  ["pants-shorts", "Pants & Shorts"],
                  ["shirts", "Shirts"],
                  ["sweatshirts", "Sweatshirts"],
                  ["socks", "Socks"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`cr-col-pill${colKey === key ? " cr-col-pill--active" : ""}`}
                  style={
                    key === "on-sale" && colKey !== key
                      ? { color: "#c00000" }
                      : undefined
                  }
                  onClick={() => setActiveCollection(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Sticky Filter & Sort Toolbar */}
      <div className="cr-toolbar">
        <div className="cr-container">
          <div className="cr-toolbar__inner">
            <button
              type="button"
              className="cr-toolbar__btn"
              onClick={() => setFilterDrawerOpen(true)}
            >
              <SlidersHorizontal size={14} strokeWidth={1.6} />
              <span>Filters</span>
              {activeFilterCount > 0 ? (
                <span className="cr-toolbar__badge">{activeFilterCount}</span>
              ) : null}
            </button>

            <span style={{ fontSize: "12.5px", color: "rgba(33,33,33,0.62)" }}>
              {filteredProducts.length}{" "}
              {filteredProducts.length === 1 ? "product" : "products"}
            </span>

            <div className="cr-toolbar__right">
              <div className="cr-toolbar__density">
                <button
                  type="button"
                  aria-label="3-column grid"
                  className={!denseGrid ? "is-active" : ""}
                  onClick={() => setDenseGrid(false)}
                >
                  <Grid2x2 size={15} strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  aria-label="4-column grid"
                  className={denseGrid ? "is-active" : ""}
                  onClick={() => setDenseGrid(true)}
                >
                  <Grid3x3 size={15} strokeWidth={1.5} />
                </button>
              </div>

              <label className="cr-toolbar__sort">
                <select
                  className="vitrina-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  aria-label="Sort products"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="price_asc">Price: Low to high</option>
                  <option value="price_desc">Price: High to low</option>
                  <option value="title">Alphabetically: A–Z</option>
                </select>
                <ChevronDown
                  size={13}
                  strokeWidth={1.5}
                  className="cr-toolbar__sort-icon"
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      <section className="cr-section">
        <div className="cr-container">
          {activeFilterCount > 0 ? (
            <div className="cr-filter-chips">
              {selectedColor ? (
                <button
                  type="button"
                  className="cr-filter-chip"
                  onClick={() => setSelectedColor("")}
                >
                  Color: {selectedColor} <X size={12} />
                </button>
              ) : null}
              {organicOnly ? (
                <button
                  type="button"
                  className="cr-filter-chip"
                  onClick={() => setOrganicOnly(false)}
                >
                  Organic only <X size={12} />
                </button>
              ) : null}
              {maxPrice < 150 ? (
                <button
                  type="button"
                  className="cr-filter-chip"
                  onClick={() => setMaxPrice(150)}
                >
                  Up to €{maxPrice} <X size={12} />
                </button>
              ) : null}
              <button
                type="button"
                style={{
                  border: "none",
                  background: "transparent",
                  fontSize: "12px",
                  textDecoration: "underline",
                  cursor: "pointer",
                  color: "#212121",
                }}
                onClick={() => {
                  setSelectedColor("");
                  setOrganicOnly(false);
                  setMaxPrice(150);
                }}
              >
                Clear all
              </button>
            </div>
          ) : null}

          {filteredProducts.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                paddingBlock: "64px",
                display: "grid",
                gap: "16px",
                justifyItems: "center",
              }}
            >
              <p style={{ fontSize: "17px", fontWeight: 500 }}>
                No products match your selection
              </p>
              <button
                type="button"
                className="cr-btn cr-btn--primary"
                onClick={() => {
                  setSelectedColor("");
                  setOrganicOnly(false);
                  setMaxPrice(150);
                  setActiveCollection("all");
                }}
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div
              className={`cr-catalog-grid${
                denseGrid ? " cr-catalog-grid--4" : " cr-catalog-grid--3"
              }`}
            >
              {filteredProducts.map((product) => (
                <CreativeProductCard
                  key={product.handle}
                  slug={slug}
                  product={product}
                  onQuickAdd={(h) => quickAdd(h, 1)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Slide-Over Filter Drawer */}
      {filterDrawerOpen ? (
        <div
          className="cr-drawer-backdrop"
          onClick={() => setFilterDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Filter products"
        >
          <div className="cr-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="cr-drawer__head">
              <h3 style={{ fontSize: "17px", fontWeight: 500 }}>Filters</h3>
              <button
                type="button"
                className="cr-drawer__close"
                aria-label="Close filters"
                onClick={() => setFilterDrawerOpen(false)}
              >
                <X size={20} strokeWidth={1.5} />
              </button>
            </div>

            <div style={{ display: "grid", gap: "22px" }}>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  fontSize: "13.5px",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={organicOnly}
                  onChange={(e) => setOrganicOnly(e.target.checked)}
                  style={{ accentColor: "#212121" }}
                />
                <span>Organic fabrics only</span>
              </label>

              <div
                style={{
                  display: "grid",
                  gap: "10px",
                  paddingTop: "14px",
                  borderTop: "1px solid rgba(33,33,33,0.12)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "13px",
                    fontWeight: 500,
                  }}
                >
                  <span>Max price</span>
                  <span>€{maxPrice}</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={150}
                  step={5}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  style={{ accentColor: "#e88565" }}
                />
              </div>

              <div
                style={{
                  display: "grid",
                  gap: "10px",
                  paddingTop: "14px",
                  borderTop: "1px solid rgba(33,33,33,0.12)",
                }}
              >
                <p style={{ fontSize: "13px", fontWeight: 500 }}>Color</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {availableColors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`cr-col-pill${
                        selectedColor === c ? " cr-col-pill--active" : ""
                      }`}
                      onClick={() =>
                        setSelectedColor(selectedColor === c ? "" : c)
                      }
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div
              style={{
                marginTop: "auto",
                display: "grid",
                gap: "10px",
                paddingTop: "16px",
                borderTop: "1px solid rgba(33,33,33,0.12)",
              }}
            >
              <button
                type="button"
                className="cr-btn cr-btn--primary cr-btn--full"
                onClick={() => setFilterDrawerOpen(false)}
              >
                View {filteredProducts.length} results
              </button>
              <button
                type="button"
                style={{
                  border: "none",
                  background: "transparent",
                  fontSize: "12.5px",
                  textDecoration: "underline",
                  cursor: "pointer",
                  color: "#212121",
                }}
                onClick={() => {
                  setSelectedColor("");
                  setOrganicOnly(false);
                  setMaxPrice(150);
                }}
              >
                Reset all
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

/* ==========================================================================
   2. CREATIVE PRODUCT DETAIL PAGE (/products/[handle])
   ========================================================================== */
export function CreativeProductView({
  slug,
  handle,
  storeProducts,
}: {
  slug: string;
  handle: string;
  storeProducts: StorefrontProduct[];
}) {
  const product = useMemo(() => findCreativeProductByHandle(handle), [handle]);
  const quickAdd = useCreativeQuickAdd(storeProducts);

  const [imgIdx, setImgIdx] = useState(0);
  const [swatchIdx, setSwatchIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(
    product.sizes[2] ?? product.sizes[0] ?? "M",
  );
  const [qty, setQty] = useState(1);
  const [openAcc, setOpenAcc] = useState<string | null>("fabric");
  const [addedPulse, setAddedPulse] = useState(false);

  useEffect(() => {
    setImgIdx(0);
    setSwatchIdx(0);
    setSelectedSize(product.sizes[2] ?? product.sizes[0] ?? "M");
    setQty(1);
    setAddedPulse(false);
  }, [product]);

  const activeSwatch = product.swatches[swatchIdx];
  const displayImg =
    product.gallery[imgIdx] ?? activeSwatch?.image ?? product.primaryImage;

  const related = useMemo(() => {
    const sameCat = CREATIVE_ALL_PRODUCTS.filter(
      (p) => p.handle !== product.handle && p.category === product.category,
    );
    const others = CREATIVE_ALL_PRODUCTS.filter(
      (p) => p.handle !== product.handle && p.category !== product.category,
    );
    return [...sameCat, ...others].slice(0, 4);
  }, [product]);

  const homeHref = `/s/${encodeURIComponent(slug)}`;
  const colHref = `/s/${encodeURIComponent(slug)}/collections/${product.category}`;
  const colTitle = CREATIVE_COLLECTIONS_META[product.category].title;

  function handleSelectSwatch(idx: number) {
    setSwatchIdx(idx);
    const swImg = product.swatches[idx]?.image;
    if (swImg) {
      const found = product.gallery.indexOf(swImg);
      if (found >= 0) setImgIdx(found);
    }
  }

  function onAdd() {
    quickAdd(product.handle, qty);
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1400);
  }

  return (
    <main className="cr-root">
      <section className="cr-pdp">
        <div className="cr-container">
          <nav
            className="cr-breadcrumb"
            aria-label="Breadcrumb"
            style={{ marginBottom: "22px" }}
          >
            <Link href={homeHref}>Home</Link>
            <span>/</span>
            <Link href={colHref}>{colTitle}</Link>
            <span>/</span>
            <span>{product.title}</span>
          </nav>

          <div className="cr-pdp__grid">
            {/* Left Gallery */}
            <div
              className={`cr-pdp__gallery${
                product.gallery.length > 1 ? " cr-pdp__gallery--with-thumbs" : ""
              }`}
            >
              {product.gallery.length > 1 ? (
                <div className="cr-pdp__thumbs">
                  {product.gallery.map((src, idx) => (
                    <button
                      key={`${src}-${idx}`}
                      type="button"
                      className={`cr-pdp__thumb${
                        idx === imgIdx ? " cr-pdp__thumb--active" : ""
                      }`}
                      aria-label={`View photo ${idx + 1}`}
                      onClick={() => setImgIdx(idx)}
                    >
                      <img src={src} alt="" />
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="cr-pdp__main-media">
                <img src={displayImg} alt={product.title} />
              </div>
            </div>

            {/* Right Sticky Info */}
            <div className="cr-pdp__info">
              <div style={{ display: "grid", gap: "8px" }}>
                <span className="cr-pdp__vendor">Chalk · Form &amp; Thread</span>
                {product.badges.length > 0 ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                    {product.badges.map((b) => (
                      <span key={b.text} className="cr-card__label">
                        {b.text}
                      </span>
                    ))}
                  </div>
                ) : null}
                <h1 className="cr-pdp__title">{product.title}</h1>
                <p className="cr-pdp__price">{product.price}</p>
                <p style={{ fontSize: "12px", color: "rgba(33,33,33,0.55)" }}>
                  Tax included. Free worldwide shipping on all orders.
                </p>
              </div>

              <p style={{ color: "rgba(33,33,33,0.8)", lineHeight: 1.75 }}>
                {product.description}
              </p>

              {/* Color Swatches */}
              {product.swatches.length > 0 ? (
                <div style={{ display: "grid", gap: "8px" }}>
                  <span style={{ fontSize: "12.5px" }}>
                    <span style={{ color: "rgba(33,33,33,0.6)" }}>Color: </span>
                    <strong>{activeSwatch?.label ?? product.colorName}</strong>
                  </span>
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                    {product.swatches.map((sw, idx) => (
                      <button
                        key={`${sw.id}-${idx}`}
                        type="button"
                        title={sw.label}
                        aria-label={`Color: ${sw.label}`}
                        onClick={() => handleSelectSwatch(idx)}
                        style={{
                          width: "26px",
                          height: "26px",
                          borderRadius: "999px",
                          border: "none",
                          padding: 0,
                          cursor: "pointer",
                          background: sw.color,
                          boxShadow:
                            idx === swatchIdx
                              ? "0 0 0 2px #ffffff, 0 0 0 3.5px #212121"
                              : "0 0 0 1px rgba(33,33,33,0.22)",
                        }}
                      />
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Size Selector */}
              <div style={{ display: "grid", gap: "8px" }}>
                <span style={{ fontSize: "12.5px" }}>
                  <span style={{ color: "rgba(33,33,33,0.6)" }}>Size: </span>
                  <strong>{selectedSize}</strong>
                </span>
                <div className="cr-pdp__size-grid">
                  {product.sizes.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      className={`cr-pdp__size-btn${
                        selectedSize === sz ? " cr-pdp__size-btn--active" : ""
                      }`}
                      onClick={() => setSelectedSize(sz)}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              {/* Qty Stepper + Add to Cart */}
              <div className="cr-pdp__buy-row">
                <div className="cr-qty">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                  >
                    <Minus size={14} />
                  </button>
                  <span>{qty}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQty((q) => Math.min(20, q + 1))}
                  >
                    <Plus size={14} />
                  </button>
                </div>

                <button
                  type="button"
                  className="cr-btn cr-btn--primary cr-btn--full"
                  onClick={onAdd}
                >
                  {addedPulse
                    ? "Added to cart"
                    : `Add to cart · ${product.price}`}
                </button>
              </div>

              {/* Collapsible Detail Accordions */}
              <div className="cr-accordions">
                {[
                  { id: "fabric", title: "Fabric & Craft", body: product.fabric },
                  { id: "fit", title: "Fit & Sizing", body: product.fitNotes },
                  {
                    id: "shipping",
                    title: "Worldwide Shipping & Repair",
                    body: "Complimentary worldwide delivery with tracked dispatch. 30-day no-questions-asked returns plus our studio Return & Repair service.",
                  },
                ].map((acc) => {
                  const isOpen = openAcc === acc.id;
                  return (
                    <div key={acc.id} className="cr-accordion">
                      <button
                        type="button"
                        className="cr-accordion__btn"
                        aria-expanded={isOpen}
                        onClick={() => setOpenAcc(isOpen ? null : acc.id)}
                      >
                        <span>{acc.title}</span>
                        {isOpen ? <Minus size={15} /> : <Plus size={15} />}
                      </button>
                      {isOpen ? (
                        <div className="cr-accordion__body">{acc.body}</div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Related Products */}
      <section
        className="cr-section"
        style={{ borderTop: "1px solid rgba(33,33,33,0.12)" }}
      >
        <div className="cr-container">
          <div className="cr-sec-title">
            <h2>You may also like</h2>
          </div>
          <div className="cr-catalog-grid cr-catalog-grid--4">
            {related.map((item) => (
              <CreativeProductCard
                key={item.handle}
                slug={slug}
                product={item}
                onQuickAdd={(h) => quickAdd(h, 1)}
              />
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

/* ==========================================================================
   3. CREATIVE INFO PAGES: JOURNAL / BLOG, FAQ & CONTACT, ABOUT / FEATURES
   ========================================================================== */
export function CreativeInfoPageView({
  slug,
  pageSlug,
}: {
  slug: string;
  pageSlug: string;
}) {
  const norm = pageSlug.trim().toLowerCase();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactSent, setContactSent] = useState(false);

  if (norm.includes("blog") || norm.includes("journal") || norm.includes("news")) {
    const posts = CREATIVE_STAGE1_DATA.journalPosts;
    return (
      <main className="cr-root">
        <section className="cr-section" style={{ paddingBlock: "56px" }}>
          <div className="cr-container">
            <div className="cr-sec-title" style={{ marginBottom: "40px" }}>
              <p
                style={{
                  fontSize: "11.5px",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: "rgba(33,33,33,0.55)",
                  marginBottom: "8px",
                }}
              >
                Chalk Editorial
              </p>
              <h1 style={{ fontSize: "29px" }}>Journal</h1>
            </div>

            <div className="cr-journal-grid">
              {posts.map((post) => (
                <article key={post.id} className="cr-journal-card">
                  <div className="cr-journal-card__media">
                    <img src={post.image} alt={post.title} loading="lazy" />
                  </div>
                  <span
                    style={{
                      fontSize: "11px",
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: "rgba(33,33,33,0.55)",
                    }}
                  >
                    {post.category} · {post.date}
                  </span>
                  <h2 style={{ fontSize: "19px", lineHeight: 1.35 }}>
                    {post.title}
                  </h2>
                  <p style={{ color: "rgba(33,33,33,0.72)", lineHeight: 1.7 }}>
                    {post.excerpt}
                  </p>
                  <div style={{ marginTop: "4px" }}>
                    <Link
                      href={`/s/${encodeURIComponent(slug)}/catalog`}
                      className="cr-btn cr-btn--hollow cr-btn--sm"
                    >
                      Explore collection
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
    );
  }

  if (
    norm.includes("faq") ||
    norm.includes("contact") ||
    norm.includes("dostavka") ||
    norm.includes("shipping") ||
    norm.includes("terms") ||
    norm.includes("politika")
  ) {
    const faqs = [
      {
        q: "Do you really offer free worldwide shipping?",
        a: "Yes — every order ships free worldwide via tracked express courier. Orders placed before 15:00 CET dispatch the same business day.",
      },
      {
        q: "How does your 30-day Happiness Guarantee work?",
        a: "If you don't feel the positive vibes within 30 days of delivery, return any unworn piece in original condition for a full refund or free size exchange.",
      },
      {
        q: "How does the Return & Repair service work?",
        a: "Bring any Chalk garment to our San Francisco, Ventura, or London store—or request a prepaid repair mail-in label—and our workshop will mend seams, replace buttons, or reinforce cuffs.",
      },
      {
        q: "Where are your organic fabrics woven?",
        a: "Our brushed cotton canvas, 8-wale corduroy, and organic twill are woven in family-run Portuguese and Japanese mills using GOTS-certified yarns and non-toxic dye baths.",
      },
    ];

    return (
      <main className="cr-root">
        <section className="cr-section" style={{ paddingBlock: "56px" }}>
          <div className="cr-container cr-container--narrow">
            <div className="cr-sec-title" style={{ marginBottom: "36px" }}>
              <p
                style={{
                  fontSize: "11.5px",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: "rgba(33,33,33,0.55)",
                  marginBottom: "8px",
                }}
              >
                Customer Care
              </p>
              <h1 style={{ fontSize: "29px" }}>FAQ &amp; Contact</h1>
            </div>

            <div className="cr-accordions" style={{ marginBottom: "48px" }}>
              {faqs.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="cr-accordion">
                    <button
                      type="button"
                      className="cr-accordion__btn"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                    >
                      <span>{item.q}</span>
                      {isOpen ? <Minus size={15} /> : <Plus size={15} />}
                    </button>
                    {isOpen ? (
                      <div className="cr-accordion__body">{item.a}</div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div
              style={{
                backgroundColor: "#f2f2f2",
                borderRadius: "6px",
                padding: "32px 28px",
                display: "grid",
                gap: "18px",
              }}
            >
              <div>
                <h2 style={{ fontSize: "21px", marginBottom: "6px" }}>
                  Write to our team
                </h2>
                <p style={{ color: "rgba(33,33,33,0.72)" }}>
                  Questions about sizing, fabric care, or repairs? Email us at{" "}
                  <a
                    href="mailto:support@safeasmilk.co"
                    style={{ textDecoration: "underline" }}
                  >
                    support@safeasmilk.co
                  </a>{" "}
                  or send a message below.
                </p>
              </div>

              {contactSent ? (
                <p style={{ fontWeight: 500 }}>
                  Thank you — our customer care team will reply within 24 hours.
                </p>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setContactSent(true);
                  }}
                  style={{ display: "grid", gap: "12px" }}
                >
                  <input
                    type="text"
                    required
                    placeholder="Your name"
                    className="cr-input"
                    style={{ backgroundColor: "#ffffff" }}
                  />
                  <input
                    type="email"
                    required
                    placeholder="email@example.com"
                    className="cr-input"
                    style={{ backgroundColor: "#ffffff" }}
                  />
                  <textarea
                    required
                    placeholder="How can we help?"
                    className="cr-textarea"
                    style={{ backgroundColor: "#ffffff" }}
                  />
                  <div>
                    <button type="submit" className="cr-btn cr-btn--primary">
                      Send message
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>

        <CreativeStoreMap />
      </main>
    );
  }

  /* Default: About Us / Welcome to our world / Theme features */
  return (
    <main className="cr-root">
      <section className="cr-col-hero">
        <img
          src={CREATIVE_STAGE1_DATA.heroSlides[1].desktopImage}
          alt="Less but better"
          className="cr-col-hero__img"
        />
        <div className="cr-col-hero__scrim" />
        <div className="cr-col-hero__content">
          <p className="cr-col-hero__eyebrow">About Chalk</p>
          <h1 className="cr-col-hero__title">Less but better</h1>
          <p className="cr-col-hero__desc">
            We’re continually pushing to reduce our footprint by choosing
            recycled or natural fibres and non-toxic natural dye processes.
          </p>
        </div>
      </section>

      <CreativeDemoBanner slug={slug} />
      <CreativeEditorialRows slug={slug} />
      <CreativeMultiColumnIcons />
      <CreativeStoreMap />
    </main>
  );
}
