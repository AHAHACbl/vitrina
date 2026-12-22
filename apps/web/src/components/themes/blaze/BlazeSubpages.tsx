"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ChevronDown,
  Minus,
  Plus,
  SlidersHorizontal,
  X,
} from "lucide-react";
import "./blaze.css";
import { useOptionalCart } from "../../storefront/CartProvider";
import {
  getDefaultVariant,
  type StorefrontProduct,
} from "../../storefront/types";
import {
  BLAZE_ALL_PRODUCTS,
  BLAZE_COLLECTIONS_META,
  findBlazeProductByHandle,
  normalizeBlazeCollection,
  type BlazeCollectionKey,
} from "./blazeCatalog";
import { BLAZE_STAGE1_DATA } from "./blazeData";
import {
  BlazeImageWithTextPanels,
  BlazeProductCard,
} from "./BlazeHeroAndProducts";
import {
  BlazeBenefitsSection,
  BlazeComparisonTable,
  BlazeMediaTabs,
} from "./BlazeInteractiveSections";
import {
  BlazeButtonArrow,
  BlazeFeatureIcon,
  BlazeStarIcon,
  BlazeWaveSpacer,
} from "./blazeIcons";

function stableHash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

function useBlazeQuickAdd(storeProducts: StorefrontProduct[]) {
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
   1. BLAZE CATALOG / COLLECTION VIEW (/catalog & /collections/[handle])
   ========================================================================== */
export function BlazeCatalogView({
  slug,
  storeProducts,
  initialCollectionHandle,
}: {
  slug: string;
  storeProducts: StorefrontProduct[];
  initialCollectionHandle?: string;
}) {
  const searchParams = useSearchParams();
  const quickAdd = useBlazeQuickAdd(storeProducts);

  const queryCollection =
    initialCollectionHandle ?? searchParams.get("collection") ?? "";
  const querySearch = (
    searchParams.get("search") ??
    searchParams.get("q") ??
    ""
  ).trim();

  const [activeCollection, setActiveCollection] = useState<BlazeCollectionKey>(
    normalizeBlazeCollection(queryCollection),
  );
  const [selectedDietary, setSelectedDietary] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<number>(16);
  const [sortBy, setSortBy] = useState<
    "featured" | "price_asc" | "price_desc" | "title"
  >("featured");
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const colKey: BlazeCollectionKey = initialCollectionHandle
    ? normalizeBlazeCollection(initialCollectionHandle)
    : activeCollection;
  const meta = BLAZE_COLLECTIONS_META[colKey];
  const homeHref = `/s/${encodeURIComponent(slug)}`;

  const dietaryOptions = [
    "No Added Sugar",
    "High Protein",
    "Dairy Free",
    "Gluten Free",
  ];

  const filteredProducts = useMemo(() => {
    let list = [...BLAZE_ALL_PRODUCTS];
    if (colKey !== "all") {
      list = list.filter((p) => p.category === colKey);
    }
    if (querySearch) {
      const q = querySearch.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.tagline.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.dietaryTags.some((t) => t.toLowerCase().includes(q)),
      );
    }
    if (selectedDietary) {
      list = list.filter((p) => p.dietaryTags.includes(selectedDietary));
    }
    list = list.filter((p) => p.priceNum <= maxPrice);

    if (sortBy === "price_asc") list.sort((a, b) => a.priceNum - b.priceNum);
    else if (sortBy === "price_desc") list.sort((a, b) => b.priceNum - a.priceNum);
    else if (sortBy === "title") list.sort((a, b) => a.title.localeCompare(b.title));
    return list;
  }, [colKey, querySearch, selectedDietary, maxPrice, sortBy]);

  const heroWaveFill =
    meta.scheme === "bz-scheme-3"
      ? "#0d3f48"
      : meta.scheme === "bz-scheme-4"
        ? "#ffc1ea"
        : "#ffde5f";

  return (
    <main className="bz-root bz-scheme-1">
      {/* Collection Hero with Shaped Photo + Wave Transition */}
      <section className={`bz-col-hero ${meta.scheme}`}>
        <div className="bz-container bz-col-hero__grid">
          <div style={{ display: "flex", flexDirection: "column", gap: "18px", alignItems: "flex-start" }}>
            <nav className="bz-breadcrumb" aria-label="Breadcrumb">
              <Link href={homeHref}>Home</Link>
              <span>/</span>
              <span>{meta.title}</span>
            </nav>

            <span className="bz-subheading">{meta.eyebrow}</span>
            <h1 className="bz-h1">
              {querySearch ? `Search: "${querySearch}"` : meta.title}
            </h1>
            <p className="bz-body-base" style={{ maxWidth: "560px" }}>
              {meta.description}
            </p>
          </div>

          <div style={{ position: "relative", maxWidth: "360px", width: "100%", marginInline: "auto" }}>
            <div className={`bz-shaped-image bz-shape--${meta.maskShape}`}>
              <img src={meta.heroImage} alt={meta.title} />
            </div>
            <div
              className="bz-circular-sticker"
              style={{ position: "absolute", top: "-24px", right: "-12px", width: "112px", height: "112px" }}
            >
              <img src={BLAZE_STAGE1_DATA.header.circleDecor} alt="" />
            </div>
          </div>
        </div>
      </section>

      <BlazeWaveSpacer fill={heroWaveFill} bg="#fbf6e3" position="bottom" />

      {/* Sticky Filter & Sort Toolbar */}
      <div className="bz-toolbar">
        <div className="bz-container bz-toolbar__inner">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="bz-pill-tab"
              onClick={() => setFilterDrawerOpen(true)}
            >
              <SlidersHorizontal size={15} />
              <span>Filter</span>
              {selectedDietary || maxPrice < 16 ? (
                <span
                  style={{
                    background: "#ffde5f",
                    color: "#0d3f48",
                    borderRadius: "999px",
                    padding: "1px 7px",
                    fontSize: "12px",
                  }}
                >
                  {(selectedDietary ? 1 : 0) + (maxPrice < 16 ? 1 : 0)}
                </span>
              ) : null}
            </button>

            {!initialCollectionHandle ? (
              <div className="bz-col-tabs">
                {(
                  [
                    ["all", "All Flavors"],
                    ["classic", "Original"],
                    ["protein", "High Protein"],
                    ["vegan", "Dairy Free"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`bz-pill-tab${colKey === key ? " is-active" : ""}`}
                    onClick={() => setActiveCollection(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
            <span className="bz-body-xs bz-subdued" style={{ fontWeight: 600 }}>
              {filteredProducts.length}{" "}
              {filteredProducts.length === 1 ? "pint" : "pints"}
            </span>

            <div className="bz-select-wrap">
              <select
                className="vitrina-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label="Sort flavors"
              >
                <option value="featured">Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="title">Alphabetically: A–Z</option>
              </select>
              <ChevronDown size={15} className="bz-select-wrap__icon" />
            </div>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      <section className="bz-section-pad bz-scheme-1" style={{ paddingTop: "56px" }}>
        <div className="bz-container">
          {selectedDietary || maxPrice < 16 ? (
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "28px", alignItems: "center" }}>
              {selectedDietary ? (
                <button
                  type="button"
                  className="bz-pill-tab is-active"
                  onClick={() => setSelectedDietary("")}
                >
                  <span>{selectedDietary}</span>
                  <X size={14} />
                </button>
              ) : null}
              {maxPrice < 16 ? (
                <button
                  type="button"
                  className="bz-pill-tab is-active"
                  onClick={() => setMaxPrice(16)}
                >
                  <span>Up to ${maxPrice}</span>
                  <X size={14} />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setSelectedDietary("");
                  setMaxPrice(16);
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#0d3f48",
                  fontWeight: 700,
                  fontSize: "14px",
                  textDecoration: "underline",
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
                paddingBlock: "64px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "18px",
              }}
            >
              <h2 className="bz-h3">No flavors match those filters</h2>
              <button
                type="button"
                className="bz-btn bz-btn--primary"
                onClick={() => {
                  setSelectedDietary("");
                  setMaxPrice(16);
                  setActiveCollection("all");
                }}
              >
                <span>Show All Flavors</span>
                <BlazeButtonArrow />
              </button>
            </div>
          ) : (
            <div className="bz-catalog-grid">
              {filteredProducts.map((product) => (
                <BlazeProductCard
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

      {/* Slide-Over Blaze Filter Drawer */}
      {filterDrawerOpen ? (
        <div
          className="bz-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Filter flavors"
          onClick={() => setFilterDrawerOpen(false)}
        >
          <div className="bz-drawer" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                paddingBottom: "16px",
                borderBottom: "1px solid #d4d4c4",
              }}
            >
              <span className="bz-h4">Filter Pints</span>
              <button
                type="button"
                className="bz-close-circle"
                aria-label="Close filters"
                onClick={() => setFilterDrawerOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ display: "grid", gap: "24px" }}>
              <div style={{ display: "grid", gap: "12px" }}>
                <p className="bz-subheading">Dietary Lifestyle</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {dietaryOptions.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={`bz-pill-tab${selectedDietary === tag ? " is-active" : ""}`}
                      onClick={() =>
                        setSelectedDietary(selectedDietary === tag ? "" : tag)
                      }
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gap: "12px",
                  paddingTop: "20px",
                  borderTop: "1px solid #d4d4c4",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <p className="bz-subheading">Max Price per Pint</p>
                  <span className="bz-subheading">${maxPrice.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={16}
                  step={0.5}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  style={{ accentColor: "#0d3f48", width: "100%" }}
                />
              </div>
            </div>

            <div
              style={{
                marginTop: "auto",
                display: "grid",
                gap: "12px",
                paddingTop: "20px",
                borderTop: "1px solid #d4d4c4",
              }}
            >
              <button
                type="button"
                className="bz-btn bz-btn--primary bz-btn--full"
                onClick={() => setFilterDrawerOpen(false)}
              >
                <span>View {filteredProducts.length} Flavors</span>
                <BlazeButtonArrow />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedDietary("");
                  setMaxPrice(16);
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#0d3f48",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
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
   2. BLAZE PRODUCT DETAIL PAGE (/products/[handle])
   ========================================================================== */
const PACK_OPTIONS = [
  { id: "pack-1", label: "Single Pint", count: 1, discount: 0, note: "Try 1 pint" },
  { id: "pack-3", label: "3-Pack", count: 3, discount: 0.15, note: "Save 15%" },
  { id: "pack-6", label: "6-Pack Box", count: 6, discount: 0.2, note: "Save 20%" },
] as const;

export function BlazeProductView({
  slug,
  handle,
  storeProducts,
}: {
  slug: string;
  handle: string;
  storeProducts: StorefrontProduct[];
}) {
  const product = useMemo(() => findBlazeProductByHandle(handle), [handle]);
  const quickAdd = useBlazeQuickAdd(storeProducts);

  const [imgIdx, setImgIdx] = useState(0);
  const [packIdx, setPackIdx] = useState(1);
  const [qty, setQty] = useState(1);
  const [openAcc, setOpenAcc] = useState<string | null>("ingredients");
  const [addedPulse, setAddedPulse] = useState(false);

  const selectedPack = PACK_OPTIONS[packIdx] ?? PACK_OPTIONS[0];
  const packPrice =
    product.priceNum * selectedPack.count * (1 - selectedPack.discount);
  const totalPrice = packPrice * qty;

  const related = useMemo(() => {
    const others = BLAZE_ALL_PRODUCTS.filter((p) => p.handle !== product.handle);
    return others.slice(0, 3);
  }, [product]);

  const homeHref = `/s/${encodeURIComponent(slug)}`;
  const colMeta = BLAZE_COLLECTIONS_META[product.category];
  const colHref = `${homeHref}/collections/${encodeURIComponent(product.category)}`;

  function handleAddToCart() {
    quickAdd(product.handle, qty * selectedPack.count);
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1500);
  }

  return (
    <main className="bz-root bz-scheme-1">
      <section className="bz-section-pad" style={{ paddingTop: "36px" }}>
        <div className="bz-container">
          <nav className="bz-breadcrumb" aria-label="Breadcrumb" style={{ marginBottom: "28px" }}>
            <Link href={homeHref}>Home</Link>
            <span>/</span>
            <Link href={colHref}>{colMeta.title}</Link>
            <span>/</span>
            <span>{product.title}</span>
          </nav>

          <div className="bz-pdp-grid">
            {/* Left Gallery */}
            <div>
              <div style={{ position: "relative" }}>
                <div className="bz-pdp-main-img">
                  <img
                    src={product.gallery[imgIdx] ?? product.image}
                    alt={product.title}
                  />
                </div>

                {product.onSale ? (
                  <div className="bz-product-card__badge-wrap">
                    <span className="bz-product-card__sale-oval bz-badge-font">
                      Sale
                    </span>
                  </div>
                ) : null}
              </div>

              {product.gallery.length > 1 ? (
                <div className="bz-pdp-thumbs">
                  {product.gallery.map((src, idx) => (
                    <button
                      key={`${src}-${idx}`}
                      type="button"
                      className={`bz-pdp-thumb${idx === imgIdx ? " is-active" : ""}`}
                      aria-label={`View photo ${idx + 1}`}
                      onClick={() => setImgIdx(idx)}
                    >
                      <img src={src} alt="" />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Right Sticky Info */}
            <div className="bz-pdp-info">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <span style={{ display: "inline-flex", gap: "2px" }}>
                  {[0, 1, 2, 3, 4].map((s) => (
                    <BlazeStarIcon key={s} size={18} color="#ffaa00" />
                  ))}
                </span>
                <span className="bz-body-xs" style={{ fontWeight: 700 }}>
                  4.9 (134 reviews)
                </span>
              </div>

              <h1 className="bz-h2">{product.title}</h1>

              <p className="bz-body-base bz-subdued">{product.tagline}</p>

              {/* Price Row */}
              <div className="bz-product-card__price-row">
                <span className="bz-h4" style={{ fontFamily: "var(--bz-font-body)", fontWeight: 700 }}>
                  ${packPrice.toFixed(2)}
                </span>
                {selectedPack.discount > 0 ? (
                  <span className="bz-product-card__compare">
                    ${(product.priceNum * selectedPack.count).toFixed(2)}
                  </span>
                ) : product.compareAtPrice ? (
                  <span className="bz-product-card__compare">
                    {product.compareAtPrice}
                  </span>
                ) : null}
                {selectedPack.discount > 0 ? (
                  <span className="bz-product-card__save-pill">
                    {selectedPack.note}
                  </span>
                ) : product.saveBadge ? (
                  <span className="bz-product-card__save-pill">
                    {product.saveBadge}
                  </span>
                ) : null}
              </div>

              {/* Nutrition Snapshot Pills */}
              <div className="bz-nutrition-grid">
                <div className="bz-nutrition-pill">
                  <span className="bz-h5">{product.calories}</span>
                  <span className="bz-body-xs bz-subdued">Per Pint</span>
                </div>
                <div className="bz-nutrition-pill">
                  <span className="bz-h5">{product.protein}</span>
                  <span className="bz-body-xs bz-subdued">Protein</span>
                </div>
                <div className="bz-nutrition-pill">
                  <span className="bz-h5">{product.addedSugar}</span>
                  <span className="bz-body-xs bz-subdued">Added Sugar</span>
                </div>
              </div>

              {/* Pack Size Selector */}
              <div style={{ display: "grid", gap: "10px" }}>
                <span className="bz-subheading">Choose Pack Size</span>
                <div className="bz-variant-grid">
                  {PACK_OPTIONS.map((pack, idx) => (
                    <button
                      key={pack.id}
                      type="button"
                      className={`bz-variant-btn${idx === packIdx ? " is-active" : ""}`}
                      onClick={() => setPackIdx(idx)}
                    >
                      <span style={{ fontWeight: 700, fontSize: "15px" }}>
                        {pack.label}
                      </span>
                      <span className="bz-body-xs" style={{ opacity: 0.8 }}>
                        {pack.note}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Quantity + Add To Cart */}
              <div style={{ display: "flex", gap: "12px", alignItems: "stretch", flexWrap: "wrap" }}>
                <div className="bz-qty-box">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                  >
                    <Minus size={16} />
                  </button>
                  <span>{qty}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQty((q) => Math.min(20, q + 1))}
                  >
                    <Plus size={16} />
                  </button>
                </div>

                <button
                  type="button"
                  className="bz-btn bz-btn--primary"
                  style={{ flex: 1, minWidth: "220px" }}
                  onClick={handleAddToCart}
                >
                  <span>
                    {addedPulse
                      ? "Added to Your Pint Box!"
                      : `Add to Cart · $${totalPrice.toFixed(2)}`}
                  </span>
                  <BlazeButtonArrow />
                </button>
              </div>

              {/* Feature Highlights */}
              <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
                {product.features.map((f) => (
                  <div
                    key={f.label}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "6px 12px",
                      borderRadius: "999px",
                      background: "#eee9d8",
                      fontSize: "14px",
                      fontWeight: 600,
                    }}
                  >
                    <BlazeFeatureIcon kind={f.icon} size={17} />
                    <span>{f.label}</span>
                  </div>
                ))}
              </div>

              <p className="bz-body-sm bz-subdued">{product.description}</p>

              {/* Collapsible Accordions */}
              <div className="bz-accordion-list">
                {[
                  {
                    id: "ingredients",
                    title: "Ingredients & Allergens",
                    body: product.ingredients,
                  },
                  {
                    id: "shipping",
                    title: "Frozen Dry-Ice Shipping",
                    body: "Every order ships insulated with eco-friendly dry ice via 2-day express courier so your pints arrive rock-solid and scoop-ready anywhere in the continental US.",
                  },
                  {
                    id: "guarantee",
                    title: "Melt-Free Joy Guarantee",
                    body: "If a single pint arrives anything less than frozen perfection, snap a photo within 48 hours and we will ship a fresh box on the house.",
                  },
                ].map((acc) => {
                  const open = openAcc === acc.id;
                  return (
                    <div key={acc.id} className="bz-accordion-item">
                      <button
                        type="button"
                        className="bz-accordion-trigger"
                        aria-expanded={open}
                        onClick={() => setOpenAcc(open ? null : acc.id)}
                      >
                        <span>{acc.title}</span>
                        {open ? <Minus size={18} /> : <Plus size={18} />}
                      </button>
                      {open ? (
                        <div className="bz-accordion-body">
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

      {/* Related Products */}
      <section className="bz-section-pad bz-scheme-2">
        <div className="bz-container">
          <div className="bz-heading-group">
            <span className="bz-subheading">Build your 3-pack &amp; save 20%</span>
            <h2 className="bz-h2">More Crowd-Pleasers</h2>
          </div>

          <div className="bz-catalog-grid">
            {related.map((item) => (
              <BlazeProductCard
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
   3. BLAZE INFO PAGES (Blog, FAQ / Contact, About / Features)
   ========================================================================== */
export function BlazeInfoPageView({
  slug,
  pageSlug,
}: {
  slug: string;
  pageSlug: string;
}) {
  const searchParams = useSearchParams();
  const norm = pageSlug.trim().toLowerCase();
  const [selectedTag, setSelectedTag] = useState<string>("All");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactSent, setContactSent] = useState(false);

  const catalogHref = `/s/${encodeURIComponent(slug)}/catalog`;
  const articleParam = searchParams.get("article") ?? "";

  if (norm.includes("blog") || norm.includes("journal") || norm.includes("news")) {
    const posts = BLAZE_STAGE1_DATA.blog.posts;
    const tags = ["All", "Tips", "Lifestyle", "News"];
    const visible =
      selectedTag === "All"
        ? posts
        : posts.filter((p) => p.tag.toLowerCase() === selectedTag.toLowerCase());
    const activeArticle = articleParam
      ? posts.find((p) => p.slug === articleParam)
      : null;

    return (
      <main className="bz-root bz-scheme-1">
        <section className="bz-scheme-5" style={{ paddingBlock: "64px 52px" }}>
          <div className="bz-container" style={{ textAlign: "center", display: "grid", gap: "18px", justifyItems: "center" }}>
            <span className="bz-subheading">Blaze Scoop Journal</span>
            <h1 className="bz-h1">{BLAZE_STAGE1_DATA.blog.heading}</h1>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center" }}>
              {tags.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`bz-pill-tab${selectedTag === t ? " is-active" : ""}`}
                  onClick={() => setSelectedTag(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </section>
        <BlazeWaveSpacer fill="#ffde5f" bg="#fbf6e3" position="bottom" />

        {activeArticle ? (
          <section className="bz-section-pad" style={{ paddingBottom: "40px" }}>
            <div className="bz-container" style={{ maxWidth: "900px" }}>
              <article
                style={{
                  background: "#eee9d8",
                  borderRadius: "24px",
                  overflow: "hidden",
                }}
              >
                <div style={{ position: "relative", aspectRatio: "16 / 9" }}>
                  <img
                    src={activeArticle.image}
                    alt={activeArticle.title}
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                  />
                </div>
                <div style={{ padding: "36px", display: "grid", gap: "18px" }}>
                  <span className="bz-product-card__save-pill" style={{ justifySelf: "start" }}>
                    {activeArticle.tag} · {activeArticle.readTime}
                  </span>
                  <h2 className="bz-h3">{activeArticle.title}</h2>
                  {activeArticle.fullText.map((para, i) => (
                    <p key={i} className="bz-body-base bz-subdued">
                      {para}
                    </p>
                  ))}
                  <div style={{ paddingTop: "8px" }}>
                    <Link href={catalogHref} className="bz-btn bz-btn--primary">
                      <span>Shop All Flavors</span>
                      <BlazeButtonArrow />
                    </Link>
                  </div>
                </div>
              </article>
            </div>
          </section>
        ) : null}

        <section className="bz-section-pad" style={{ paddingTop: "48px" }}>
          <div className="bz-container">
            <div className="bz-catalog-grid">
              {visible.map((post) => (
                <Link
                  key={post.slug}
                  href={`/s/${encodeURIComponent(slug)}/pages/blog?article=${encodeURIComponent(
                    post.slug,
                  )}`}
                  className="bz-article-card"
                >
                  <div className="bz-article-card__media">
                    <img src={post.image} alt={post.title} loading="lazy" />
                    <span className="bz-article-card__tag bz-badge-font">
                      {post.tag}
                    </span>
                  </div>
                  <div className="bz-article-card__content">
                    <h2 className="bz-h5">{post.title}</h2>
                    <p className="bz-body-sm bz-subdued">{post.excerpt}</p>
                  </div>
                </Link>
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
    norm.includes("shipping") ||
    norm.includes("dostavka") ||
    norm.includes("policy") ||
    norm.includes("terms") ||
    norm.includes("privacy") ||
    norm.includes("refund")
  ) {
    const faqs = [
      {
        q: "How does Blaze ship ice cream without melting?",
        a: "Every box is packed in thick curbside-recyclable thermal liners with food-grade dry ice and shipped via 2-day express courier so pints arrive frozen solid.",
      },
      {
        q: "How is Blaze sweet with 0g added sugar?",
        a: "We use a balanced blend of monk fruit extract and allulose — natural rare-sugar sweeteners that taste clean with zero bitter aftertaste and zero glycemic crash.",
      },
      {
        q: "Is your Original 100% Cream line lactose free?",
        a: "Yes! We add natural lactase enzyme directly to fresh Vermont cream so you enjoy real dairy richness without any lactose discomfort.",
      },
      {
        q: "How does the Buy 3, Save 20% bundle work?",
        a: "Add any 3 or more pints to your cart (or choose a 6-Pack Box on any flavor page) and your discount is applied automatically at checkout.",
      },
    ];

    return (
      <main className="bz-root bz-scheme-1">
        <section className="bz-scheme-4" style={{ paddingBlock: "64px 52px" }}>
          <div className="bz-container" style={{ textAlign: "center", display: "grid", gap: "16px", justifyItems: "center" }}>
            <span className="bz-subheading">Creamy Club Support</span>
            <h1 className="bz-h1">FAQs &amp; Contact</h1>
            <p className="bz-body-base" style={{ maxWidth: "560px" }}>
              Questions about dry-ice shipping, macros, or picking your first 3-pack? We&apos;ve got you.
            </p>
          </div>
        </section>
        <BlazeWaveSpacer fill="#ffc1ea" bg="#fbf6e3" position="bottom" />

        <section className="bz-section-pad" style={{ paddingTop: "56px" }}>
          <div className="bz-container" style={{ maxWidth: "820px", display: "grid", gap: "56px" }}>
            <div className="bz-accordion-list">
              {faqs.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q} className="bz-accordion-item">
                    <button
                      type="button"
                      className="bz-accordion-trigger"
                      aria-expanded={open}
                      onClick={() => setOpenFaq(open ? null : idx)}
                    >
                      <span>{item.q}</span>
                      {open ? <Minus size={18} /> : <Plus size={18} />}
                    </button>
                    {open ? (
                      <div className="bz-accordion-body">
                        <p>{item.a}</p>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className="bz-footer__newsletter bz-scheme-5" style={{ maxWidth: "none" }}>
              <h2 className="bz-h3">Drop Us a Scoop Note</h2>
              <p className="bz-body-sm">
                Our Vermont creamery team replies within 24 hours.
              </p>

              {contactSent ? (
                <p
                  className="bz-h5"
                  style={{
                    background: "#fbf6e3",
                    padding: "18px 24px",
                    borderRadius: "12px",
                    width: "100%",
                  }}
                >
                  Message received — we&apos;ll be in touch shortly!
                </p>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setContactSent(true);
                  }}
                  style={{ display: "grid", gap: "12px", width: "100%", maxWidth: "540px" }}
                >
                  <input type="text" required placeholder="Your Name" className="bz-input" />
                  <input type="email" required placeholder="Your Email" className="bz-input" />
                  <textarea
                    required
                    rows={4}
                    placeholder="Tell us what flavor or order you need help with..."
                    className="bz-input"
                    style={{ minHeight: "120px" }}
                  />
                  <button type="submit" className="bz-btn bz-btn--primary bz-btn--full">
                    <span>Send Message</span>
                    <BlazeButtonArrow />
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>
    );
  }

  // Default: About Us / Features Page (Full cohesive Blaze editorial showcase)
  return (
    <main className="bz-root bz-scheme-1">
      <section className="bz-scheme-5" style={{ paddingBlock: "64px 52px" }}>
        <div className="bz-container" style={{ textAlign: "center", display: "grid", gap: "18px", justifyItems: "center" }}>
          <span className="bz-subheading">Made in United States</span>
          <h1 className="bz-h1">Joyful Dessert, Rebuilt</h1>
          <p className="bz-body-base" style={{ maxWidth: "600px" }}>
            Real Vermont cream, monk fruit sweetness, up to 42g of protein per pint, and zero sugar crash.
          </p>
          <Link href={catalogHref} className="bz-btn bz-btn--primary">
            <span>Shop All Pints</span>
            <BlazeButtonArrow />
          </Link>
        </div>
      </section>
      <BlazeWaveSpacer fill="#ffde5f" bg="#fbf6e3" position="bottom" />

      <BlazeComparisonTable />
      <BlazeBenefitsSection />
      <BlazeMediaTabs />
      <BlazeImageWithTextPanels slug={slug} />
    </main>
  );
}
