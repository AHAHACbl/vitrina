"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronDown, Grid2x2, Grid3x3, Minus, Plus, X } from "lucide-react";
import "./camellia.css";
import { useOptionalCart } from "../../storefront/CartProvider";
import {
  getDefaultVariant,
  type StorefrontProduct,
} from "../../storefront/types";
import {
  CAMELLIA_ALL_PRODUCTS,
  CAMELLIA_COLLECTIONS_META,
  findCamelliaProductByHandle,
  normalizeCamelliaCollection,
  type CamelliaCollectionKey,
} from "./camelliaCatalog";
import { CAMELLIA_DATA } from "./camelliaData";
import {
  CamelliaProductCard,
  CamelliaProductSequence,
} from "./CamelliaHeroAndProducts";
import { CamelliaFeatureTabs } from "./CamelliaInteractiveSections";
import { CamelliaManifestoBanner } from "./CamelliaEditorialSections";
import {
  CamelliaFilterIcon,
  CamelliaSparkleIcon,
} from "./CamelliaIcons";

function stableHash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

function useCamelliaQuickAdd(storeProducts: StorefrontProduct[]) {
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
   1. CAMELLIA CATALOG / COLLECTION VIEW (/catalog & /collections/[handle])
   ========================================================================== */
export function CamelliaCatalogView({
  slug,
  storeProducts,
  initialCollectionHandle,
}: {
  slug: string;
  storeProducts: StorefrontProduct[];
  initialCollectionHandle?: string;
}) {
  const searchParams = useSearchParams();
  const quickAdd = useCamelliaQuickAdd(storeProducts);

  const queryCollection =
    initialCollectionHandle ?? searchParams.get("collection") ?? "";
  const querySearch = (
    searchParams.get("search") ??
    searchParams.get("q") ??
    ""
  ).trim();

  const [activeCollection, setActiveCollection] =
    useState<CamelliaCollectionKey>(
      normalizeCamelliaCollection(queryCollection),
    );
  const [sortBy, setSortBy] = useState<
    "featured" | "price_asc" | "price_desc" | "title"
  >("featured");
  const [denseGrid, setDenseGrid] = useState(true);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [selectedConcern, setSelectedConcern] = useState<string>("");
  const [onlySale, setOnlySale] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number>(1200);

  const colKey: CamelliaCollectionKey = initialCollectionHandle
    ? normalizeCamelliaCollection(initialCollectionHandle)
    : activeCollection;
  const meta = CAMELLIA_COLLECTIONS_META[colKey];

  const allConcerns = useMemo(
    () => [
      "Dry Skin",
      "Oily Skin",
      "Sensitive Skin",
      "Acne-Prone",
      "Dull Skin",
    ],
    [],
  );

  const filteredProducts = useMemo(() => {
    let list = [...CAMELLIA_ALL_PRODUCTS];
    if (colKey === "sale") {
      list = list.filter((p) => p.onSale);
    } else if (colKey !== "all") {
      list = list.filter((p) => p.category === colKey);
    }
    if (querySearch) {
      const q = querySearch.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q),
      );
    }
    if (selectedConcern) {
      list = list.filter((p) => p.skinConcerns.includes(selectedConcern));
    }
    if (onlySale) {
      list = list.filter((p) => p.onSale);
    }
    list = list.filter((p) => p.priceNum <= maxPrice);

    if (sortBy === "price_asc") list.sort((a, b) => a.priceNum - b.priceNum);
    else if (sortBy === "price_desc")
      list.sort((a, b) => b.priceNum - a.priceNum);
    else if (sortBy === "title")
      list.sort((a, b) => a.title.localeCompare(b.title));

    return list;
  }, [colKey, querySearch, selectedConcern, onlySale, maxPrice, sortBy]);

  const homeHref = `/s/${encodeURIComponent(slug)}`;
  const activeFilterCount =
    (selectedConcern ? 1 : 0) + (onlySale ? 1 : 0) + (maxPrice < 1200 ? 1 : 0);

  return (
    <div className="cm-root">
      <main className="cm-scheme-2">
        {/* Collection Hero Banner */}
        <section className="cm-col-hero">
          <img
            src={meta.bannerImage}
            alt={meta.title}
            className="cm-col-hero__bg"
          />
          <div className="cm-col-hero__scrim" aria-hidden="true" />
          <div className="cm-col-hero__inner">
            <nav className="cm-breadcrumb" aria-label="Breadcrumb">
              <Link href={homeHref}>Home</Link>
              <span>/</span>
              <span>{meta.title}</span>
            </nav>
            <span className="cm-tagline-pill">{meta.eyebrow}</span>
            <h1 className="cm-h1">
              {querySearch ? `Search: "${querySearch}"` : meta.title}
            </h1>
            <p className="cm-body-lg" style={{ color: "#444444" }}>
              {meta.description}
            </p>
          </div>
        </section>

        {/* Collection Filter Pills */}
        {!initialCollectionHandle ? (
          <div className="cm-col-pills" role="tablist" aria-label="Collections">
            {(
              [
                ["all", "All Skin Care"],
                ["serums", "Serums"],
                ["moisturizers", "Moisturizers"],
                ["cleanser", "Cleansers"],
                ["eye-care", "Eye Care"],
                ["face-oils", "Face Oils"],
                ["sale", "Special Offers"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={colKey === key}
                className={`cm-col-pill${
                  colKey === key ? " cm-col-pill--active" : ""
                }`}
                onClick={() => setActiveCollection(key)}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}

        {/* Sticky Filter / Sort Toolbar */}
        <div className="cm-toolbar">
          <div className="cm-container">
            <div className="cm-toolbar__inner">
              <button
                type="button"
                className="cm-btn cm-btn--outline"
                style={{ padding: "9px 18px", fontSize: "13px" }}
                onClick={() => setFilterDrawerOpen(true)}
              >
                <CamelliaFilterIcon size={14} />
                <span>Filter</span>
                {activeFilterCount > 0 ? (
                  <span
                    style={{
                      minWidth: "18px",
                      height: "18px",
                      borderRadius: "999px",
                      background: "#e00087",
                      color: "#ffffff",
                      fontSize: "11px",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {activeFilterCount}
                  </span>
                ) : null}
              </button>

              <span style={{ fontSize: "13px", color: "#707070" }}>
                {filteredProducts.length}{" "}
                {filteredProducts.length === 1 ? "product" : "products"}
              </span>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                }}
              >
                <div
                  className="cm-header__desktop-only"
                  style={{ gap: "4px", alignItems: "center" }}
                >
                  <button
                    type="button"
                    aria-label="3-column grid"
                    onClick={() => setDenseGrid(false)}
                    style={{
                      background: !denseGrid ? "#fff6fc" : "transparent",
                      border: "1px solid #e5d4df",
                      borderRadius: "8px",
                      padding: "6px",
                      color: !denseGrid ? "#e00087" : "#555555",
                      cursor: "pointer",
                    }}
                  >
                    <Grid2x2 size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label="4-column grid"
                    onClick={() => setDenseGrid(true)}
                    style={{
                      background: denseGrid ? "#fff6fc" : "transparent",
                      border: "1px solid #e5d4df",
                      borderRadius: "8px",
                      padding: "6px",
                      color: denseGrid ? "#e00087" : "#555555",
                      cursor: "pointer",
                    }}
                  >
                    <Grid3x3 size={15} />
                  </button>
                </div>

                <label className="cm-toolbar__sort-wrap">
                  <span style={{ fontSize: "12px", color: "#707070" }}>
                    Sort:
                  </span>
                  <select
                    className="vitrina-select cm-toolbar__select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    aria-label="Sort products"
                  >
                    <option value="featured">Featured</option>
                    <option value="price_asc">Price, low to high</option>
                    <option value="price_desc">Price, high to low</option>
                    <option value="title">Alphabetically, A–Z</option>
                  </select>
                  <ChevronDown
                    size={13}
                    style={{
                      position: "absolute",
                      right: "12px",
                      pointerEvents: "none",
                      color: "#555555",
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Product Grid */}
        <section className="cm-sec">
          <div className="cm-container">
            {activeFilterCount > 0 ? (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "8px",
                  marginBottom: "22px",
                  alignItems: "center",
                }}
              >
                {selectedConcern ? (
                  <button
                    type="button"
                    className="cm-col-pill cm-col-pill--active"
                    onClick={() => setSelectedConcern("")}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <span>Concern: {selectedConcern}</span>
                    <X size={12} />
                  </button>
                ) : null}
                {onlySale ? (
                  <button
                    type="button"
                    className="cm-col-pill cm-col-pill--active"
                    onClick={() => setOnlySale(false)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <span>On Sale</span>
                    <X size={12} />
                  </button>
                ) : null}
                {maxPrice < 1200 ? (
                  <button
                    type="button"
                    className="cm-col-pill cm-col-pill--active"
                    onClick={() => setMaxPrice(1200)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <span>Up to ${maxPrice}</span>
                    <X size={12} />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedConcern("");
                    setOnlySale(false);
                    setMaxPrice(1200);
                  }}
                  style={{
                    background: "transparent",
                    border: "none",
                    textDecoration: "underline",
                    fontSize: "13px",
                    color: "#000000",
                    cursor: "pointer",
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
                  paddingBlock: "56px",
                  display: "grid",
                  gap: "16px",
                  justifyItems: "center",
                }}
              >
                <p className="cm-h4">No formulas match your filters</p>
                <button
                  type="button"
                  className="cm-btn"
                  onClick={() => {
                    setSelectedConcern("");
                    setOnlySale(false);
                    setMaxPrice(1200);
                    setActiveCollection("all");
                  }}
                >
                  <span>Reset filters</span>
                </button>
              </div>
            ) : (
              <div
                className={`cm-catalog-grid${
                  denseGrid ? " cm-catalog-grid--4" : " cm-catalog-grid--3"
                }`}
              >
                {filteredProducts.map((product) => (
                  <CamelliaProductCard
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
            className="cm-drawer-backdrop"
            onClick={() => setFilterDrawerOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Filter skincare products"
          >
            <div className="cm-drawer" onClick={(e) => e.stopPropagation()}>
              <div className="cm-drawer__head">
                <h2 className="cm-h5">Filters</h2>
                <button
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setFilterDrawerOpen(false)}
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    color: "#111111",
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <div
                style={{
                  padding: "20px",
                  display: "grid",
                  gap: "24px",
                }}
              >
                <div style={{ display: "grid", gap: "10px" }}>
                  <p
                    style={{
                      fontSize: "12px",
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.08em",
                      color: "#000000",
                    }}
                  >
                    Skin Concern
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                    {allConcerns.map((concern) => (
                      <button
                        key={concern}
                        type="button"
                        className={`cm-col-pill${
                          selectedConcern === concern ? " cm-col-pill--active" : ""
                        }`}
                        onClick={() =>
                          setSelectedConcern(
                            selectedConcern === concern ? "" : concern,
                          )
                        }
                      >
                        {concern}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gap: "10px",
                    paddingTop: "16px",
                    borderTop: "1px solid #ecd8e5",
                  }}
                >
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      fontSize: "14px",
                      cursor: "pointer",
                      color: "#111111",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={onlySale}
                      onChange={(e) => setOnlySale(e.target.checked)}
                      style={{ accentColor: "#e00087" }}
                    />
                    <span>Special Offers &amp; Discounts Only</span>
                  </label>
                </div>

                <div
                  style={{
                    display: "grid",
                    gap: "10px",
                    paddingTop: "16px",
                    borderTop: "1px solid #ecd8e5",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#000000",
                    }}
                  >
                    <span>Max Price</span>
                    <span>${maxPrice}</span>
                  </div>
                  <input
                    type="range"
                    min={120}
                    max={1200}
                    step={20}
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    style={{ accentColor: "#e00087" }}
                  />
                </div>
              </div>

              <div
                style={{
                  marginTop: "auto",
                  padding: "20px",
                  borderTop: "1px solid #ecd8e5",
                  display: "grid",
                  gap: "10px",
                }}
              >
                <button
                  type="button"
                  className="cm-btn cm-btn--full"
                  onClick={() => setFilterDrawerOpen(false)}
                >
                  <span>View {filteredProducts.length} Results</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedConcern("");
                    setOnlySale(false);
                    setMaxPrice(1200);
                  }}
                  style={{
                    background: "transparent",
                    border: "none",
                    fontSize: "13px",
                    textDecoration: "underline",
                    color: "#555555",
                    cursor: "pointer",
                  }}
                >
                  Reset all
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}

/* ==========================================================================
   2. CAMELLIA PRODUCT DETAIL PAGE (/products/[handle])
   ========================================================================== */
export function CamelliaProductView({
  slug,
  handle,
  storeProducts,
}: {
  slug: string;
  handle: string;
  storeProducts: StorefrontProduct[];
}) {
  const product = useMemo(() => findCamelliaProductByHandle(handle), [handle]);
  const quickAdd = useCamelliaQuickAdd(storeProducts);

  const [imgIdx, setImgIdx] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState(
    product.variants[0] ?? "50ml",
  );
  const [qty, setQty] = useState(1);
  const [openAcc, setOpenAcc] = useState<string | null>("actives");
  const [addedPulse, setAddedPulse] = useState(false);

  const gallery =
    product.gallery.length > 0 ? product.gallery : [product.primaryImage];
  const mainPhoto = gallery[imgIdx] ?? product.primaryImage;

  const related = useMemo(() => {
    const sameCat = CAMELLIA_ALL_PRODUCTS.filter(
      (p) => p.handle !== product.handle && p.category === product.category,
    );
    if (sameCat.length >= 4) return sameCat.slice(0, 4);
    const others = CAMELLIA_ALL_PRODUCTS.filter(
      (p) =>
        p.handle !== product.handle &&
        !sameCat.some((s) => s.handle === p.handle),
    );
    return [...sameCat, ...others].slice(0, 4);
  }, [product]);

  const homeHref = `/s/${encodeURIComponent(slug)}`;
  const colHref = `${homeHref}/collections/${encodeURIComponent(product.category)}`;
  const colTitle = CAMELLIA_COLLECTIONS_META[product.category].title;

  function onAdd() {
    quickAdd(product.handle, qty);
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1400);
  }

  return (
    <div className="cm-root">
      <main className="cm-scheme-2">
        <section className="cm-sec">
          <div className="cm-container">
            <nav
              className="cm-breadcrumb"
              aria-label="Breadcrumb"
              style={{ marginBottom: "24px" }}
            >
              <Link href={homeHref}>Home</Link>
              <span>/</span>
              <Link href={colHref}>{colTitle}</Link>
              <span>/</span>
              <span>{product.title}</span>
            </nav>

            <div className="cm-pdp-grid">
              {/* Left: Gallery */}
              <div className="cm-pdp-gallery">
                {gallery.length > 1 ? (
                  <div className="cm-pdp-thumbs">
                    {gallery.map((src, idx) => (
                      <button
                        key={`${src}-${idx}`}
                        type="button"
                        aria-label={`View image ${idx + 1}`}
                        className={`cm-pdp-thumb${
                          idx === imgIdx ? " cm-pdp-thumb--active" : ""
                        }`}
                        onClick={() => setImgIdx(idx)}
                      >
                        <img src={src} alt="" />
                      </button>
                    ))}
                  </div>
                ) : null}

                <div className="cm-pdp-main">
                  <img src={mainPhoto} alt={product.title} />
                </div>
              </div>

              {/* Right: Sticky Product Details */}
              <div className="cm-pdp-info">
                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "13px", color: "#707070", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                    {product.vendor}
                  </span>
                  {product.badge ? (
                    <span
                      style={{
                        padding: "3px 10px",
                        borderRadius: "999px",
                        background: "#38eea8",
                        color: "#000000",
                        fontSize: "11px",
                        fontWeight: 700,
                      }}
                    >
                      {product.badge}
                    </span>
                  ) : null}
                </div>

                <h1 className="cm-h2">{product.title}</h1>
                <p style={{ fontSize: "14px", color: "#e00087", fontWeight: 500 }}>
                  {product.subtitle}
                </p>

                <div style={{ display: "flex", alignItems: "baseline", gap: "10px", flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "26px", fontWeight: 600, color: "#000000" }}>
                    {product.price}
                  </strong>
                  {product.compareAtPrice ? (
                    <s style={{ fontSize: "16px", color: "#888888" }}>
                      {product.compareAtPrice}
                    </s>
                  ) : null}
                  <span style={{ fontSize: "12px", textTransform: "uppercase", color: "#707070" }}>
                    · {product.unitPrice}
                  </span>
                </div>

                <p style={{ fontSize: "15px", lineHeight: 1.6, color: "#444444" }}>
                  {product.description}
                </p>

                {/* Variant Selector Pills */}
                <div style={{ display: "grid", gap: "10px" }}>
                  <span style={{ fontSize: "13px", fontWeight: 600, color: "#000000" }}>
                    {product.variantLabel}:{" "}
                    <span style={{ fontWeight: 400, color: "#555555" }}>
                      {selectedVariant}
                    </span>
                  </span>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                    {product.variants.map((v) => (
                      <button
                        key={v}
                        type="button"
                        className={`cm-col-pill${
                          selectedVariant === v ? " cm-col-pill--active" : ""
                        }`}
                        onClick={() => setSelectedVariant(v)}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quantity & Add to Bag */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    flexWrap: "wrap",
                    marginTop: "4px",
                  }}
                >
                  <div className="cm-qty">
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
                    className="cm-btn"
                    style={{ flex: 1, minWidth: "200px", height: "48px" }}
                    onClick={onAdd}
                  >
                    <span>
                      {addedPulse
                        ? "Added to Bag"
                        : `Add to Bag · ${product.price}`}
                    </span>
                    <CamelliaSparkleIcon size={13} />
                  </button>
                </div>

                {/* Collapsible Details Accordions */}
                <div style={{ marginTop: "8px" }}>
                  {[
                    {
                      id: "actives",
                      title: "Key Actives & Clinical Benefits",
                      content: product.keyActives.join(" · "),
                    },
                    {
                      id: "usage",
                      title: "How to Use",
                      content: product.howToUse,
                    },
                    {
                      id: "ingredients",
                      title: "Full Ingredients",
                      content: product.ingredients,
                    },
                    {
                      id: "shipping",
                      title: "Shipping & Free Returns",
                      content:
                        "Complimentary express shipping on all skincare orders. Free 30-day glow guarantee and easy returns.",
                    },
                  ].map((acc) => {
                    const isOpen = openAcc === acc.id;
                    return (
                      <div key={acc.id} className="cm-acc-item">
                        <button
                          type="button"
                          className="cm-acc-btn"
                          aria-expanded={isOpen}
                          onClick={() => setOpenAcc(isOpen ? null : acc.id)}
                        >
                          <span>{acc.title}</span>
                          {isOpen ? <Minus size={15} /> : <Plus size={15} />}
                        </button>
                        {isOpen ? (
                          <div className="cm-acc-body">{acc.content}</div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Related Skincare Products */}
        <section
          className="cm-sec cm-scheme-1"
          style={{ borderTop: "1px solid #f4dfec" }}
        >
          <div className="cm-container">
            <header className="cm-sec-head">
              <span className="cm-tagline-pill">Complete Your Ritual</span>
              <h2 className="cm-h3">You May Also Like</h2>
            </header>

            <div className="cm-catalog-grid cm-catalog-grid--4">
              {related.map((item) => (
                <CamelliaProductCard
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
    </div>
  );
}

/* ==========================================================================
   3. CAMELLIA JOURNAL / ABOUT / FAQ INFO PAGES (/pages/[pageSlug])
   ========================================================================== */
export function CamelliaInfoPageView({
  slug,
  pageSlug,
}: {
  slug: string;
  pageSlug: string;
}) {
  const cart = useOptionalCart();
  const norm = pageSlug.trim().toLowerCase();
  const [selectedStorySlug, setSelectedStorySlug] = useState<string | null>(
    null,
  );
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactSent, setContactSent] = useState(false);
  const baseHref = `/s/${encodeURIComponent(slug)}`;

  // 1) Journal / Blog View
  if (
    norm.includes("blog") ||
    norm.includes("journal") ||
    norm.includes("news")
  ) {
    const stories = CAMELLIA_DATA.mediaWithContent.stories;
    const activeStory = stories.find((s) => s.slug === selectedStorySlug);

    return (
      <div className="cm-root">
        <main className="cm-scheme-1">
          <section className="cm-sec">
            <div className="cm-container">
              <header className="cm-sec-head">
                <span className="cm-tagline-pill">Nuvia Journal</span>
                <h1 className="cm-h1">Latest Stories &amp; Insights</h1>
                <p className="cm-sec-head__desc">
                  {CAMELLIA_DATA.mediaWithContent.description}
                </p>
              </header>

              {activeStory ? (
                <article
                  style={{
                    maxWidth: "820px",
                    marginInline: "auto",
                    background: "#ffffff",
                    borderRadius: "12px",
                    overflow: "hidden",
                    border: "1px solid #f0dfea",
                    marginBottom: "36px",
                  }}
                >
                  <img
                    src={activeStory.desktopImage}
                    alt={activeStory.title}
                    style={{
                      width: "100%",
                      maxHeight: "420px",
                      objectFit: "cover",
                      display: "block",
                    }}
                  />
                  <div style={{ padding: "32px", display: "grid", gap: "16px" }}>
                    <span className="cm-tagline-pill" style={{ justifySelf: "start" }}>
                      {activeStory.tagline}
                    </span>
                    <h2 className="cm-h2">{activeStory.title}</h2>
                    <p style={{ fontSize: "13px", color: "#707070" }}>
                      {activeStory.meta}
                    </p>
                    {activeStory.body.map((para, idx) => (
                      <p
                        key={idx}
                        style={{
                          fontSize: "15px",
                          lineHeight: 1.7,
                          color: "#333333",
                        }}
                      >
                        {para}
                      </p>
                    ))}
                    <div style={{ display: "flex", gap: "12px", marginTop: "8px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="cm-btn cm-btn--outline"
                        onClick={() => setSelectedStorySlug(null)}
                      >
                        <span>Back to All Stories</span>
                      </button>
                      <Link href={`${baseHref}/catalog`} className="cm-btn">
                        <span>Shop Featured Formulas</span>
                        <CamelliaSparkleIcon size={13} />
                      </Link>
                    </div>
                  </div>
                </article>
              ) : null}

              <div className="cm-blog-grid">
                {stories.map((story) => (
                  <article key={story.slug} className="cm-blog-card">
                    <img
                      src={story.desktopImage}
                      alt={story.title}
                      className="cm-blog-card__img"
                      loading="lazy"
                    />
                    <div className="cm-blog-card__body">
                      <span
                        style={{
                          fontSize: "12px",
                          color: "#e00087",
                          fontWeight: 600,
                          textTransform: "uppercase",
                        }}
                      >
                        {story.tagline}
                      </span>
                      <h2 className="cm-h5">{story.title}</h2>
                      <p style={{ fontSize: "12px", color: "#707070" }}>
                        {story.meta}
                      </p>
                      <p
                        style={{
                          fontSize: "14px",
                          lineHeight: 1.55,
                          color: "#555555",
                          flex: 1,
                        }}
                      >
                        {story.excerpt}
                      </p>
                      <button
                        type="button"
                        className="cm-btn cm-btn--secondary"
                        style={{ alignSelf: "flex-start", marginTop: "6px" }}
                        onClick={() => setSelectedStorySlug(story.slug)}
                      >
                        <span>Read Article</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  // 2) FAQ / Shipping / Contact View
  if (
    norm.includes("dostavka") ||
    norm.includes("shipping") ||
    norm.includes("faq") ||
    norm.includes("contact") ||
    norm.includes("politika") ||
    norm.includes("privacy")
  ) {
    const faqs = [
      {
        q: "Are Nuvia formulas suitable for sensitive skin?",
        a: "Yes. Every Nuvia cleanser, serum, and barrier cream is dermatologist-tested, free of harsh drying alcohols, and balanced to support the natural skin acid mantle.",
      },
      {
        q: "How should I layer the 4-step daily routine?",
        a: "Cleanse first with Daily Balance Cleanser, treat with Barrier Luxe Cream or Peptide Lift Serum on damp skin, hydrate with Radiance Elixir, and seal with Silk Veil Moisturizer.",
      },
      {
        q: "How fast is shipping and what is your return policy?",
        a: "Orders dispatch within 24 hours with express tracked delivery. We offer a 30-day glow guarantee with complimentary returns on all orders.",
      },
      {
        q: "How can I reach the Nuvia skincare concierge?",
        a: "Email hello@nuviagoodbeauty.com or call +1 (234) 66687-9 — our skin specialists are available 7 days a week.",
      },
    ];

    return (
      <div className="cm-root">
        <main className="cm-scheme-1">
          <section className="cm-sec">
            <div className="cm-container" style={{ maxWidth: "820px" }}>
              <header className="cm-sec-head">
                <span className="cm-tagline-pill">Client Care</span>
                <h1 className="cm-h1">FAQ &amp; Contact</h1>
                <p className="cm-sec-head__desc">
                  All Days available · hello@nuviagoodbeauty.com · +1 (234)
                  66687-9
                </p>
              </header>

              <div
                style={{
                  background: "#ffffff",
                  borderRadius: "12px",
                  padding: "12px 24px",
                  border: "1px solid #f0dfea",
                  marginBottom: "36px",
                }}
              >
                {faqs.map((item, idx) => {
                  const open = openFaq === idx;
                  return (
                    <div key={item.q} className="cm-acc-item">
                      <button
                        type="button"
                        className="cm-acc-btn"
                        aria-expanded={open}
                        onClick={() => setOpenFaq(open ? null : idx)}
                      >
                        <span>{item.q}</span>
                        {open ? <Minus size={15} /> : <Plus size={15} />}
                      </button>
                      {open ? (
                        <div className="cm-acc-body">{item.a}</div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <div
                className="cm-scheme-3"
                style={{
                  borderRadius: "12px",
                  padding: "36px 28px",
                  display: "grid",
                  gap: "18px",
                }}
              >
                <div style={{ textAlign: "center" }}>
                  <h2 className="cm-h3">Write to Our Skin Specialists</h2>
                  <p style={{ color: "#989898", marginTop: "8px" }}>
                    Questions about actives, routines, or your order? We reply
                    within 24 hours.
                  </p>
                </div>

                {contactSent ? (
                  <p
                    style={{
                      textAlign: "center",
                      color: "#38eea8",
                      fontSize: "15px",
                      paddingBlock: "14px",
                    }}
                  >
                    Thank you! Our Nuvia skincare concierge will reply shortly.
                  </p>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setContactSent(true);
                    }}
                    style={{
                      display: "grid",
                      gap: "12px",
                      maxWidth: "520px",
                      width: "100%",
                      marginInline: "auto",
                    }}
                  >
                    <input
                      type="text"
                      required
                      placeholder="Your name"
                      className="cm-nl-input"
                      style={{ paddingRight: "22px" }}
                    />
                    <input
                      type="email"
                      required
                      placeholder="Your email"
                      className="cm-nl-input"
                      style={{ paddingRight: "22px" }}
                    />
                    <textarea
                      rows={4}
                      required
                      placeholder="How can we help with your skincare routine?"
                      style={{
                        borderRadius: "18px",
                        border: "1px solid #353535",
                        background: "#000000",
                        color: "#ffffff",
                        padding: "14px 18px",
                        fontFamily: "var(--cm-font-body)",
                        fontSize: "14px",
                        resize: "vertical",
                      }}
                    />
                    <button type="submit" className="cm-btn cm-btn--full">
                      <span>Send Message</span>
                      <CamelliaSparkleIcon size={13} />
                    </button>
                  </form>
                )}
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  // 3) Brand Story / About Page
  return (
    <div className="cm-root">
      <main>
        <section className="cm-sec cm-scheme-1" style={{ paddingBottom: "24px" }}>
          <div className="cm-container" style={{ textAlign: "center" }}>
            <span
              style={{
                fontSize: "12px",
                fontWeight: 600,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: "#e00087",
                display: "block",
                marginBottom: "10px",
              }}
            >
              About Nuvia Good Beauty
            </span>
            <h1 className="cm-h1">Our Skincare Philosophy</h1>
          </div>
        </section>
        <CamelliaManifestoBanner />
        <CamelliaFeatureTabs />
        <CamelliaProductSequence
          slug={slug}
          onQuickAdd={() => cart?.openDrawer()}
        />
      </main>
    </div>
  );
}
