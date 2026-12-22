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
import "./bass.css";
import { useOptionalCart } from "../../storefront/CartProvider";
import { getDefaultVariant, type StorefrontProduct } from "../../storefront/types";
import {
  BASS_ALL_PRODUCTS,
  BASS_COLLECTIONS_META,
  findBassProductByHandle,
  normalizeBassCollection,
  type BassCollectionKey,
} from "./bassCatalog";
import { BASS_STAGE1_DATA } from "./bassData";
import { BassProductCard, BassWaveBand } from "./BassHeroAndCatalog";
import { BassBentoGrid } from "./BassEditorialSections";
import { BassFaqSection, BassStatsSection, BassWorksWith } from "./BassInteractiveSections";

function stableHash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) >>> 0;
  return h;
}

function useBassQuickAdd(storeProducts: StorefrontProduct[]) {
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
   1. BASS CATALOG / COLLECTION VIEW (/catalog & /collections/[handle])
   ========================================================================== */
export function BassCatalogView({
  slug,
  storeProducts,
  initialCollectionHandle,
}: {
  slug: string;
  storeProducts: StorefrontProduct[];
  initialCollectionHandle?: string;
}) {
  const searchParams = useSearchParams();
  const quickAdd = useBassQuickAdd(storeProducts);

  const queryCollection = initialCollectionHandle ?? searchParams.get("collection") ?? "";
  const querySearch = (searchParams.get("search") ?? searchParams.get("q") ?? "").trim();

  const [activeCollection, setActiveCollection] = useState<BassCollectionKey>(
    normalizeBassCollection(queryCollection),
  );
  const [sortBy, setSortBy] = useState<"featured" | "price_asc" | "price_desc" | "title">("featured");
  const [denseGrid, setDenseGrid] = useState(true);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedFinish, setSelectedFinish] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<number>(600);

  const colKey: BassCollectionKey = initialCollectionHandle
    ? normalizeBassCollection(initialCollectionHandle)
    : activeCollection;
  const meta = BASS_COLLECTIONS_META[colKey];
  const homeHref = `/s/${encodeURIComponent(slug)}`;

  const availableFinishes = useMemo(
    () => [
      ...new Set(
        BASS_ALL_PRODUCTS.flatMap((p) => p.swatches.map((s) => s.label)),
      ),
    ],
    [],
  );

  const filteredProducts = useMemo(() => {
    let list = [...BASS_ALL_PRODUCTS];
    if (colKey !== "all") {
      list = list.filter((p) => p.collections.includes(colKey));
    }
    if (querySearch) {
      const q = querySearch.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.tagline.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q),
      );
    }
    if (selectedFinish) {
      list = list.filter((p) => p.swatches.some((s) => s.label === selectedFinish));
    }
    list = list.filter((p) => p.priceNum <= maxPrice);

    if (sortBy === "price_asc") list.sort((a, b) => a.priceNum - b.priceNum);
    else if (sortBy === "price_desc") list.sort((a, b) => b.priceNum - a.priceNum);
    else if (sortBy === "title") list.sort((a, b) => a.title.localeCompare(b.title));

    return list;
  }, [colKey, querySearch, selectedFinish, maxPrice, sortBy]);

  const activeFilterCount = (selectedFinish ? 1 : 0) + (maxPrice < 600 ? 1 : 0);

  return (
    <main className="bs-root bs-scheme-1">
      {/* Collection Hero */}
      <section className="bs-col-banner">
        <picture>
          <source media="(max-width: 767px)" srcSet={meta.bannerMobile} />
          <img src={meta.bannerDesktop} alt={meta.title} />
        </picture>
        <div className="bs-col-banner__scrim" aria-hidden="true" />
        <div className="bs-col-banner__inner">
          <nav className="bs-breadcrumb" aria-label="Breadcrumb">
            <Link href={homeHref}>Home</Link>
            <span>/</span>
            <span>{meta.title}</span>
          </nav>
          <p className="bs-type-subheading" style={{ color: "#ff5a1f" }}>
            {meta.eyebrow}
          </p>
          <h1 className="bs-type-display">
            {querySearch ? `Search: "${querySearch}"` : meta.title}
          </h1>
          <p className="bs-type-body" style={{ color: "rgba(250, 250, 250, 0.78)", maxWidth: "560px" }}>
            {meta.description}
          </p>
        </div>
      </section>

      {/* Collection Switcher Chips (on /catalog) */}
      {!initialCollectionHandle ? (
        <div className="bs-container">
          <div className="bs-col-chips" role="tablist" aria-label="Filter by category">
            {(
              [
                ["all", "All gear"],
                ["best-sellers", "Best sellers"],
                ["headphones", "Headphones"],
                ["earbuds", "Earbuds"],
                ["speakers", "Speakers"],
                ["home-audio", "Home audio"],
                ["hi-fi", "Hi-fi"],
                ["wireless", "Wireless"],
                ["accessories", "Accessories"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={colKey === key}
                className={`bs-col-chip${colKey === key ? " is-active" : ""}`}
                onClick={() => setActiveCollection(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Sticky Industrial Toolbar */}
      <div className="bs-toolbar">
        <div className="bs-container bs-toolbar__inner">
          <div style={{ justifySelf: "start" }}>
            <button
              type="button"
              className="bs-toolbar__btn"
              onClick={() => setFilterOpen(true)}
            >
              <SlidersHorizontal size={14} strokeWidth={1.6} />
              <span>Filter</span>
              {activeFilterCount > 0 ? (
                <span style={{ color: "#ff5a1f", fontWeight: 700 }}>({activeFilterCount})</span>
              ) : null}
            </button>
          </div>

          <span className="bs-type-caption bs-muted">
            {filteredProducts.length} {filteredProducts.length === 1 ? "item" : "items"}
          </span>

          <div className="bs-toolbar__right">
            <div className="bs-toolbar__density">
              <button
                type="button"
                aria-label="3-column grid"
                className={!denseGrid ? "is-active" : ""}
                onClick={() => setDenseGrid(false)}
              >
                <Grid2x2 size={14} strokeWidth={1.5} />
              </button>
              <button
                type="button"
                aria-label="4-column grid"
                className={denseGrid ? "is-active" : ""}
                onClick={() => setDenseGrid(true)}
              >
                <Grid3x3 size={14} strokeWidth={1.5} />
              </button>
            </div>

            <div style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
              <select
                className="vitrina-select bs-footer-bottom__select"
                aria-label="Sort products"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              >
                <option value="featured">Featured</option>
                <option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option>
                <option value="title">Alphabetically: A–Z</option>
              </select>
              <ChevronDown
                size={13}
                style={{ position: "absolute", right: "10px", pointerEvents: "none", color: "#a3a3a3" }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      <section style={{ paddingBlock: "40px 84px" }}>
        <div className="bs-container">
          {activeFilterCount > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "24px" }}>
              {selectedFinish ? (
                <button
                  type="button"
                  className="bs-toolbar__btn"
                  onClick={() => setSelectedFinish("")}
                >
                  <span>Finish: {selectedFinish}</span>
                  <X size={12} />
                </button>
              ) : null}
              {maxPrice < 600 ? (
                <button
                  type="button"
                  className="bs-toolbar__btn"
                  onClick={() => setMaxPrice(600)}
                >
                  <span>Up to ${maxPrice}</span>
                  <X size={12} />
                </button>
              ) : null}
              <button
                type="button"
                className="bs-type-caption"
                style={{
                  background: "transparent",
                  border: 0,
                  color: "#ff5a1f",
                  cursor: "pointer",
                  padding: "6px 8px",
                }}
                onClick={() => {
                  setSelectedFinish("");
                  setMaxPrice(600);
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
              <p className="bs-type-secondary-heading">No gear matches your filters</p>
              <button
                type="button"
                className="bs-btn-primary"
                onClick={() => {
                  setSelectedFinish("");
                  setMaxPrice(600);
                  setActiveCollection("all");
                }}
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div
              className={`bs-catalog-grid${
                denseGrid ? " bs-catalog-grid--4" : " bs-catalog-grid--3"
              }`}
            >
              {filteredProducts.map((product) => (
                <BassProductCard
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
      {filterOpen ? (
        <div
          className="bs-drawer-backdrop"
          onClick={() => setFilterOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Filter gear"
        >
          <div className="bs-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="bs-drawer__top">
              <span className="bs-type-secondary-heading">Filters</span>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setFilterOpen(false)}
                style={{ background: "transparent", border: 0, color: "#fafafa", cursor: "pointer" }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ display: "grid", gap: "24px" }}>
              <div style={{ display: "grid", gap: "12px" }}>
                <p className="bs-type-subheading bs-muted">Finish</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {availableFinishes.map((fin) => (
                    <button
                      key={fin}
                      type="button"
                      className={`bs-col-chip${selectedFinish === fin ? " is-active" : ""}`}
                      onClick={() => setSelectedFinish(selectedFinish === fin ? "" : fin)}
                    >
                      {fin}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: "grid", gap: "10px", paddingTop: "18px", borderTop: "1px solid #26262a" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <p className="bs-type-subheading bs-muted">Max price</p>
                  <span className="bs-type-caption" style={{ color: "#ff5a1f" }}>
                    ${maxPrice}
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={600}
                  step={10}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  style={{ accentColor: "#ff5a1f", width: "100%" }}
                />
              </div>
            </div>

            <div style={{ marginTop: "auto", display: "grid", gap: "10px", paddingTop: "16px", borderTop: "1px solid #26262a" }}>
              <button
                type="button"
                className="bs-btn-primary bs-btn--full"
                onClick={() => setFilterOpen(false)}
              >
                View {filteredProducts.length} results
              </button>
              <button
                type="button"
                className="bs-btn-outline bs-btn--full"
                onClick={() => {
                  setSelectedFinish("");
                  setMaxPrice(600);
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
   2. BASS PRODUCT DETAIL PAGE (/products/[handle])
   ========================================================================== */
export function BassProductView({
  slug,
  handle,
  storeProducts,
}: {
  slug: string;
  handle: string;
  storeProducts: StorefrontProduct[];
}) {
  const product = useMemo(() => findBassProductByHandle(handle), [handle]);
  const quickAdd = useBassQuickAdd(storeProducts);

  const [imgIdx, setImgIdx] = useState(0);
  const [swatchIdx, setSwatchIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [openAcc, setOpenAcc] = useState<string | null>("specs");
  const [addedPulse, setAddedPulse] = useState(false);

  useEffect(() => {
    setImgIdx(0);
    setSwatchIdx(0);
    setQty(1);
    setOpenAcc("specs");
  }, [handle]);

  const activeSwatch = product.swatches[swatchIdx] ?? product.swatches[0];
  const activePhoto = product.gallery[imgIdx] ?? activeSwatch?.image ?? product.primaryImage;

  const related = useMemo(() => {
    const sameCat = BASS_ALL_PRODUCTS.filter(
      (p) => p.handle !== product.handle && p.category === product.category,
    );
    const others = BASS_ALL_PRODUCTS.filter(
      (p) => p.handle !== product.handle && p.category !== product.category,
    );
    return [...sameCat, ...others].slice(0, 4);
  }, [product]);

  const homeHref = `/s/${encodeURIComponent(slug)}`;
  const colHref = `${homeHref}/collections/${encodeURIComponent(product.category)}`;
  const colTitle = BASS_COLLECTIONS_META[product.category].title;

  function handleSelectSwatch(idx: number) {
    setSwatchIdx(idx);
    const sw = product.swatches[idx];
    if (sw) {
      const gIdx = product.gallery.indexOf(sw.image);
      if (gIdx >= 0) setImgIdx(gIdx);
    }
  }

  function handleAdd() {
    quickAdd(product.handle, qty);
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1400);
  }

  return (
    <main className="bs-root bs-scheme-1">
      <section className="bs-pdp">
        <div className="bs-container">
          <nav className="bs-breadcrumb" aria-label="Breadcrumb" style={{ marginBottom: "28px" }}>
            <Link href={homeHref}>Home</Link>
            <span>/</span>
            <Link href={colHref}>{colTitle}</Link>
            <span>/</span>
            <span>{product.title}</span>
          </nav>

          <div className="bs-pdp__grid">
            {/* Left: Thumbnails + Main Square Image */}
            <div className="bs-pdp__gallery">
              <div className="bs-pdp__thumbs">
                {product.gallery.map((src, idx) => (
                  <button
                    key={`${src}-${idx}`}
                    type="button"
                    className={`bs-pdp__thumb${idx === imgIdx ? " is-active" : ""}`}
                    aria-label={`View image ${idx + 1}`}
                    onClick={() => setImgIdx(idx)}
                  >
                    <img src={src} alt="" />
                  </button>
                ))}
              </div>

              <div className="bs-pdp__main-img">
                {product.badge ? <span className="bs-pcard__badge">{product.badge}</span> : null}
                <img src={activePhoto} alt={product.title} />
              </div>
            </div>

            {/* Right: Sticky Technical Specification & Buy Box */}
            <div className="bs-pdp__info">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <span className="bs-type-subheading" style={{ color: "#ff5a1f" }}>
                  {colTitle}
                </span>
                <span className="bs-type-caption bs-muted">{product.sku}</span>
              </div>

              <h1 className="bs-type-display" style={{ fontSize: "clamp(32px, 3.6vw, 52px)" }}>
                {product.title}
              </h1>

              <div style={{ display: "flex", alignItems: "baseline", gap: "16px" }}>
                <span className="bs-type-section-heading" style={{ fontSize: "26px" }}>
                  {product.price}
                </span>
                <span className="bs-type-caption bs-muted">
                  30-night home trial · 2-yr warranty
                </span>
              </div>

              <p className="bs-type-body" style={{ color: "rgba(250, 250, 250, 0.82)" }}>
                {product.description}
              </p>

              {/* Finish Swatches */}
              {product.swatches.length > 0 ? (
                <div style={{ display: "grid", gap: "10px", paddingTop: "6px" }}>
                  <span className="bs-type-caption bs-muted">
                    Finish:{" "}
                    <strong style={{ color: "#fafafa", fontWeight: 700 }}>
                      {activeSwatch?.label}
                    </strong>
                  </span>
                  <div className="bs-swatches">
                    {product.swatches.map((sw, idx) => (
                      <button
                        key={sw.label}
                        type="button"
                        className={`bs-swatch bs-swatch--lg${idx === swatchIdx ? " is-active" : ""}`}
                        style={{ backgroundColor: sw.hex }}
                        title={sw.label}
                        aria-label={sw.label}
                        aria-pressed={idx === swatchIdx}
                        onClick={() => handleSelectSwatch(idx)}
                      />
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Key Technical Spec Pills */}
              <div className="bs-pdp__specs-grid">
                {product.specs.slice(0, 4).map((sp) => (
                  <div key={sp.label} className="bs-pdp__spec-box">
                    <span className="bs-type-subheading bs-muted" style={{ fontSize: "10px" }}>
                      {sp.label}
                    </span>
                    <span className="bs-type-caption" style={{ color: "#fafafa" }}>
                      {sp.value}
                    </span>
                  </div>
                ))}
              </div>

              {/* Quantity + Add To Cart */}
              <div style={{ display: "flex", gap: "12px", alignItems: "stretch", paddingTop: "6px" }}>
                <div className="bs-qty">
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
                  className="bs-btn-primary"
                  style={{ flex: 1 }}
                  onClick={handleAdd}
                >
                  {addedPulse
                    ? "Added to cart"
                    : product.badge === "Pre-order"
                      ? `Pre-order · ${product.price}`
                      : `Add to cart · ${product.price}`}
                </button>
              </div>

              {/* Technical Accordions */}
              <div style={{ marginTop: "8px" }}>
                {[
                  {
                    id: "specs",
                    title: "Acoustic specifications",
                    body: product.specs.map((s) => `${s.label}: ${s.value}`).join(" · "),
                  },
                  {
                    id: "box",
                    title: "In the box",
                    body: product.inTheBox,
                  },
                  {
                    id: "repair",
                    title: "Repairability & 2-yr warranty",
                    body: product.repairNote,
                  },
                  {
                    id: "shipping",
                    title: "Shipping & 30-night home trial",
                    body: "Free 2-day shipping on orders over $99. Orders placed before 2 pm ship the same day. Try at home for 30 nights with free return shipping.",
                  },
                ].map((acc) => {
                  const isOpen = openAcc === acc.id;
                  return (
                    <div key={acc.id} className={`bs-faq__item${isOpen ? " is-open" : ""}`}>
                      <button
                        type="button"
                        className="bs-faq__trigger"
                        aria-expanded={isOpen}
                        onClick={() => setOpenAcc(isOpen ? null : acc.id)}
                      >
                        <span className="bs-type-caption">{acc.title}</span>
                        <Plus size={15} className="bs-faq__plus" />
                      </button>
                      {isOpen ? (
                        <div className="bs-faq__answer bs-type-body">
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

      {/* Related Gear */}
      <section className="bs-scheme-2" style={{ paddingBlock: "64px 80px" }}>
        <div className="bs-container">
          <div style={{ display: "grid", gap: "8px", marginBottom: "28px" }}>
            <p className="bs-type-subheading" style={{ color: "#ff5a1f" }}>
              Pair with
            </p>
            <h2 className="bs-type-section-heading">Complete the system</h2>
          </div>

          <div className="bs-catalog-grid bs-catalog-grid--4">
            {related.map((item) => (
              <BassProductCard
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
   3. BASS EDITORIAL / JOURNAL / SUPPORT / ABOUT PAGES (/pages/[pageSlug])
   ========================================================================== */
export function BassInfoPageView({
  slug,
  pageSlug,
}: {
  slug: string;
  pageSlug: string;
}) {
  const norm = pageSlug.trim().toLowerCase();
  const [contactSent, setContactSent] = useState(false);

  // Journal / Blog
  if (norm.includes("journal") || norm.includes("blog") || norm.includes("news")) {
    return (
      <main className="bs-scheme-1">
        <section style={{ paddingBlock: "56px 84px" }}>
          <div className="bs-container">
            <div style={{ display: "grid", gap: "12px", marginBottom: "48px", maxWidth: "700px" }}>
              <p className="bs-type-subheading" style={{ color: "#ff5a1f" }}>
                Bass Journal
              </p>
              <h1 className="bs-type-display">Notes on acoustics &amp; repair</h1>
              <p className="bs-type-body bs-muted">
                Listening guides, teardown notes and engineering decisions from our audio lab.
              </p>
            </div>

            <div style={{ display: "grid", gap: "56px" }}>
              {BASS_STAGE1_DATA.blogPosts.map((post) => (
                <article
                  key={post.slug}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                    gap: "32px",
                    paddingTop: "36px",
                    borderTop: "1px solid #26262a",
                    alignItems: "start",
                  }}
                >
                  <div className="bs-blog__media">
                    <img src={post.image} alt={post.imageAlt} />
                  </div>
                  <div style={{ display: "grid", gap: "14px" }}>
                    <div style={{ display: "flex", gap: "16px" }} className="bs-type-caption bs-muted">
                      <time dateTime={post.isoDate}>{post.date}</time>
                      <span>{post.readTime}</span>
                    </div>
                    <h2 className="bs-type-page-title">{post.title}</h2>
                    {post.body.map((para) => (
                      <p key={para} className="bs-type-body" style={{ color: "rgba(250, 250, 250, 0.78)" }}>
                        {para}
                      </p>
                    ))}
                    <div style={{ paddingTop: "6px" }}>
                      <Link
                        href={`/s/${encodeURIComponent(slug)}/catalog`}
                        className="bs-btn-outline"
                      >
                        Explore the gear
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
    );
  }

  // Support / Shipping / Warranty / FAQ / Contact
  if (
    norm.includes("shipping") ||
    norm.includes("warranty") ||
    norm.includes("contact") ||
    norm.includes("faq") ||
    norm.includes("dostavka") ||
    norm.includes("support")
  ) {
    return (
      <main className="bs-scheme-1">
        <BassFaqSection />

        <section className="bs-scheme-2" style={{ paddingBlock: "64px 88px" }}>
          <div className="bs-container bs-container--content">
            <div style={{ display: "grid", gap: "12px", marginBottom: "28px" }}>
              <p className="bs-type-subheading" style={{ color: "#ff5a1f" }}>
                Direct to engineering support
              </p>
              <h2 className="bs-type-section-heading">Contact Bass</h2>
              <p className="bs-type-body bs-muted">
                Questions about setup, spare parts, or warranty repair? Our technicians reply within one working day.
              </p>
            </div>

            {contactSent ? (
              <div
                style={{
                  padding: "24px",
                  border: "1px solid #ff5a1f",
                  borderRadius: "4px",
                  background: "#0b0b0c",
                }}
              >
                <p className="bs-type-caption" style={{ color: "#ff5a1f" }}>
                  Message received — our acoustic support team will respond shortly.
                </p>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setContactSent(true);
                }}
                style={{ display: "grid", gap: "14px", maxWidth: "560px" }}
              >
                <input type="text" required placeholder="Name" className="bs-input" />
                <input type="email" required placeholder="Email address" className="bs-input" />
                <textarea
                  required
                  rows={4}
                  placeholder="Serial number, gear model, or question"
                  className="bs-input"
                  style={{ height: "auto", paddingBlock: "12px" }}
                />
                <div>
                  <button type="submit" className="bs-btn-primary">
                    Send message
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </main>
    );
  }

  // Default: About / Stockists / Engineering Story
  return (
    <main className="bs-root bs-scheme-1">
      <section className="bs-scheme-1" style={{ paddingBlock: "64px 28px" }}>
        <div className="bs-container bs-container--content" style={{ display: "grid", gap: "14px" }}>
          <p className="bs-type-subheading" style={{ color: "#ff5a1f" }}>
            About Bass · Acoustic Engineering
          </p>
          <h1 className="bs-type-display">Sound with weight.</h1>
          <p className="bs-type-body bs-muted" style={{ maxWidth: "640px" }}>
            Machined aluminium enclosures, replaceable batteries, eleven screws and zero glue. Every headphone, speaker, and turntable is tuned to the same honest studio curve and built to stay on your desk for a decade.
          </p>
        </div>
      </section>
      <BassWaveBand slug={slug} />
      <BassBentoGrid slug={slug} />
      <BassStatsSection />
      <BassWorksWith />
    </main>
  );
}
