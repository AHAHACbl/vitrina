"use client";

import React, { useMemo, useState } from "react";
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
import { useOptionalCart } from "../../storefront/CartProvider";
import {
  getDefaultVariant,
  type StorefrontProduct,
} from "../../storefront/types";
import {
  findPrestigeProductByHandle,
  normalizePrestigeCollection,
  PRESTIGE_ALL_PRODUCTS,
  PRESTIGE_COLLECTIONS_META,
  type PrestigeCollectionKey,
} from "./prestigeCatalog";
import { PRESTIGE_STAGE1_DATA } from "./prestigeData";
import { PrestigeProductCard } from "./PrestigeHeroAndCollections";
import {
  PrestigeImageWithTextBlock,
  PrestigeMultiColumnAbout,
  PrestigeOverlayBanner,
  PrestigeRichText,
} from "./PrestigeEditorialSections";
import { PrestigeTimeline } from "./PrestigeInteractiveSections";

function stableHash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) >>> 0;
  return h;
}

function usePrestigeQuickAdd(storeProducts: StorefrontProduct[]) {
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
   1. PRESTIGE COLLECTION / CATALOG VIEW (/catalog & /collections/[handle])
   ========================================================================== */
export function PrestigeCatalogView({
  slug,
  storeProducts,
  initialCollectionHandle,
}: {
  slug: string;
  storeProducts: StorefrontProduct[];
  initialCollectionHandle?: string;
}) {
  const searchParams = useSearchParams();
  const quickAdd = usePrestigeQuickAdd(storeProducts);

  const queryCollection = initialCollectionHandle ?? searchParams.get("collection") ?? "";
  const querySearch = (searchParams.get("search") ?? searchParams.get("q") ?? "").trim();

  const [activeCollection, setActiveCollection] = useState<PrestigeCollectionKey>(
    normalizePrestigeCollection(queryCollection),
  );
  const [sortBy, setSortBy] = useState<"featured" | "price_asc" | "price_desc" | "title">("featured");
  const [denseGrid, setDenseGrid] = useState(true);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<number>(600);

  const colKey: PrestigeCollectionKey = initialCollectionHandle
    ? normalizePrestigeCollection(initialCollectionHandle)
    : activeCollection;
  const meta = PRESTIGE_COLLECTIONS_META[colKey];

  const availableColors = useMemo(
    () => [...new Set(PRESTIGE_ALL_PRODUCTS.map((p) => p.colorName))],
    [],
  );

  const filteredProducts = useMemo(() => {
    let list = [...PRESTIGE_ALL_PRODUCTS];
    if (colKey !== "all") {
      list = list.filter((p) => p.category === colKey);
    }
    if (querySearch) {
      const q = querySearch.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.colorName.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q),
      );
    }
    if (selectedColor) {
      list = list.filter((p) => p.colorName === selectedColor);
    }
    list = list.filter((p) => p.priceNum <= maxPrice);

    if (sortBy === "price_asc") list.sort((a, b) => a.priceNum - b.priceNum);
    else if (sortBy === "price_desc") list.sort((a, b) => b.priceNum - a.priceNum);
    else if (sortBy === "title") list.sort((a, b) => a.title.localeCompare(b.title));
    return list;
  }, [colKey, querySearch, selectedColor, maxPrice, sortBy]);

  const homeHref = `/s/${encodeURIComponent(slug)}`;

  return (
    <main className="pr-scheme-1">
      {/* Collection Hero Banner */}
      <section className="pr-col-banner">
        <picture>
          <source media="(max-width: 699px)" srcSet={meta.bannerMobile} />
          <img src={meta.bannerDesktop} alt={meta.title} />
        </picture>
        <div className="pr-col-banner__scrim" />
        <div className="pr-col-banner__content">
          <nav className="pr-breadcrumb pr-breadcrumb--light" aria-label="Breadcrumb">
            <Link href={homeHref}>Home</Link>
            <span>/</span>
            <span>{meta.title}</span>
          </nav>
          <p className="pr-h6">{meta.eyebrow}</p>
          <h1 className="pr-h1">{querySearch ? `Search: "${querySearch}"` : meta.title}</h1>
          <p className="pr-col-banner__desc">{meta.description}</p>
        </div>
      </section>

      {/* Collection Tabs Strip (when on /catalog) */}
      {!initialCollectionHandle ? (
        <div className="pr-col-tabs-bar">
          <div className="pr-container">
            <div className="pr-col-tabs">
              {(
                [
                  ["all", "All products"],
                  ["women", "Women"],
                  ["men", "Men"],
                  ["weekend", "Weekend bags"],
                  ["accessories", "Small leather goods"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`pr-col-tab${colKey === key ? " pr-col-tab--active" : ""}`}
                  onClick={() => setActiveCollection(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Exact Prestige Sticky Collection Toolbar */}
      <div className="pr-col-toolbar">
        <div className="pr-col-toolbar__cell pr-col-toolbar__left">
          <button
            type="button"
            className="pr-col-toolbar__btn"
            onClick={() => setFilterDrawerOpen(true)}
          >
            <SlidersHorizontal size={14} strokeWidth={1.5} />
            <span>Filter</span>
            {selectedColor || maxPrice < 600 ? (
              <span className="pr-col-toolbar__badge">
                {(selectedColor ? 1 : 0) + (maxPrice < 600 ? 1 : 0)}
              </span>
            ) : null}
          </button>
        </div>

        <div className="pr-col-toolbar__cell pr-col-toolbar__center">
          <span className="pr-h6 pr-subdued">
            {filteredProducts.length} {filteredProducts.length === 1 ? "product" : "products"}
          </span>
        </div>

        <div className="pr-col-toolbar__cell pr-col-toolbar__right">
          <div className="pr-col-toolbar__density">
            <button
              type="button"
              aria-label="Larger grid"
              className={!denseGrid ? "is-active" : ""}
              onClick={() => setDenseGrid(false)}
            >
              <Grid2x2 size={15} strokeWidth={1.4} />
            </button>
            <button
              type="button"
              aria-label="4-column grid"
              className={denseGrid ? "is-active" : ""}
              onClick={() => setDenseGrid(true)}
            >
              <Grid3x3 size={15} strokeWidth={1.4} />
            </button>
          </div>

          <label className="pr-col-toolbar__sort">
            <span className="pr-h6">Sort by</span>
            <select
              className="vitrina-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort products"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price, low to high</option>
              <option value="price_desc">Price, high to low</option>
              <option value="title">Alphabetically, A–Z</option>
            </select>
            <ChevronDown size={13} strokeWidth={1.4} />
          </label>
        </div>
      </div>

      {/* Product Grid */}
      <section className="pr-section">
        <div className="pr-container">
          {selectedColor || maxPrice < 600 ? (
            <div className="pr-active-filters">
              {selectedColor ? (
                <button
                  type="button"
                  className="pr-filter-chip"
                  onClick={() => setSelectedColor("")}
                >
                  Color: {selectedColor} <X size={12} />
                </button>
              ) : null}
              {maxPrice < 600 ? (
                <button
                  type="button"
                  className="pr-filter-chip"
                  onClick={() => setMaxPrice(600)}
                >
                  Up to ${maxPrice} <X size={12} />
                </button>
              ) : null}
              <button
                type="button"
                className="pr-link"
                style={{ fontSize: "0.75rem", background: "transparent", border: "none", cursor: "pointer" }}
                onClick={() => {
                  setSelectedColor("");
                  setMaxPrice(600);
                }}
              >
                Clear all
              </button>
            </div>
          ) : null}

          {filteredProducts.length === 0 ? (
            <div style={{ textAlign: "center", paddingBlock: "4rem", display: "grid", gap: "1rem", justifyItems: "center" }}>
              <p className="pr-h4">No products match your selection</p>
              <button
                type="button"
                className="pr-btn pr-btn--dark"
                onClick={() => {
                  setSelectedColor("");
                  setMaxPrice(600);
                  setActiveCollection("all");
                }}
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div
              className={`pr-collection-grid${
                denseGrid ? " pr-collection-grid--4" : " pr-collection-grid--3"
              }`}
            >
              {filteredProducts.map((product) => (
                <PrestigeProductCard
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

      {/* Slide-Over Prestige Filter Drawer */}
      {filterDrawerOpen ? (
        <div
          className="pr-drawer-backdrop"
          onClick={() => setFilterDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Filter products"
        >
          <div className="pr-drawer" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                paddingBottom: "1rem",
                borderBottom: "1px solid #dddddd",
              }}
            >
              <span className="pr-h5">Filters</span>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setFilterDrawerOpen(false)}
                style={{ background: "transparent", border: "none", cursor: "pointer" }}
              >
                <X size={20} strokeWidth={1.4} />
              </button>
            </div>

            <div style={{ display: "grid", gap: "1.75rem" }}>
              <div style={{ display: "grid", gap: "0.75rem" }}>
                <p className="pr-h6">Leather &amp; Colour</p>
                <div style={{ display: "grid", gap: "0.55rem" }}>
                  {availableColors.map((c) => (
                    <label
                      key={c}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.65rem",
                        fontSize: "0.875rem",
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={selectedColor === c}
                        onChange={() => setSelectedColor(selectedColor === c ? "" : c)}
                      />
                      <span>{c}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div style={{ display: "grid", gap: "0.75rem", paddingTop: "1rem", borderTop: "1px solid #e5e5e5" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <p className="pr-h6">Max price</p>
                  <span className="pr-h6">${maxPrice}</span>
                </div>
                <input
                  type="range"
                  min={200}
                  max={600}
                  step={10}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  style={{ accentColor: "#1c1c1c" }}
                />
              </div>
            </div>

            <div style={{ marginTop: "auto", display: "grid", gap: "0.75rem", paddingTop: "1.25rem", borderTop: "1px solid #dddddd" }}>
              <button
                type="button"
                className="pr-btn pr-btn--dark pr-btn--full"
                onClick={() => setFilterDrawerOpen(false)}
              >
                View {filteredProducts.length} results
              </button>
              <button
                type="button"
                className="pr-link"
                style={{
                  background: "transparent",
                  border: "none",
                  fontSize: "0.75rem",
                  justifySelf: "center",
                  cursor: "pointer",
                }}
                onClick={() => {
                  setSelectedColor("");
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
   2. PRESTIGE PRODUCT DETAIL PAGE (/products/[handle])
   ========================================================================== */
export function PrestigeProductView({
  slug,
  handle,
  storeProducts,
}: {
  slug: string;
  handle: string;
  storeProducts: StorefrontProduct[];
}) {
  const product = useMemo(() => findPrestigeProductByHandle(handle), [handle]);
  const quickAdd = usePrestigeQuickAdd(storeProducts);
  const [imgIdx, setImgIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [openAcc, setOpenAcc] = useState<string | null>("details");
  const [addedPulse, setAddedPulse] = useState(false);

  const siblings = useMemo(
    () =>
      PRESTIGE_ALL_PRODUCTS.filter(
        (p) => p.handle !== product.handle && p.category === product.category,
      ).slice(0, 4),
    [product],
  );
  const related =
    siblings.length >= 4
      ? siblings
      : [
          ...siblings,
          ...PRESTIGE_ALL_PRODUCTS.filter(
            (p) => p.handle !== product.handle && !siblings.some((s) => s.handle === p.handle),
          ),
        ].slice(0, 4);

  const homeHref = `/s/${encodeURIComponent(slug)}`;
  const colHref = `/s/${encodeURIComponent(slug)}/collections/${product.category}`;
  const colTitle = PRESTIGE_COLLECTIONS_META[product.category].title;

  function onAdd() {
    quickAdd(product.handle, qty);
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1400);
  }

  return (
    <main className="pr-scheme-1">
      <section className="pr-pdp-section">
        <div className="pr-container pr-container--xl">
          <nav className="pr-breadcrumb" aria-label="Breadcrumb" style={{ marginBottom: "2rem" }}>
            <Link href={homeHref}>Home</Link>
            <span>/</span>
            <Link href={colHref}>{colTitle}</Link>
            <span>/</span>
            <span>{product.title}</span>
          </nav>

          <div className="pr-pdp-grid">
            {/* Left Gallery: Vertical Thumbs + 1:1 Large Viewer */}
            <div className="pr-fp-gallery">
              {product.gallery.length > 1 ? (
                <div className="pr-fp-thumbs">
                  {product.gallery.map((src, idx) => (
                    <button
                      key={`${src}-${idx}`}
                      type="button"
                      className={`pr-fp-thumb${idx === imgIdx ? " pr-fp-thumb--active" : ""}`}
                      aria-label={`View photo ${idx + 1}`}
                      onClick={() => setImgIdx(idx)}
                    >
                      <img src={src} alt="" />
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="pr-pdp-main-photo">
                <img
                  src={product.gallery[imgIdx] ?? product.primaryImage}
                  alt={product.title}
                />
              </div>
            </div>

            {/* Right Sticky Product Info */}
            <div className="pr-pdp-info">
              <p className="pr-h6 pr-subdued">Léo et Violette</p>
              {product.badge ? (
                <span
                  className="pr-h6"
                  style={{
                    fontSize: "0.65rem",
                    background: "#e4e4e4",
                    padding: "0.2rem 0.55rem",
                    justifySelf: "start",
                  }}
                >
                  {product.badge}
                </span>
              ) : null}
              <h1 className="pr-h2">{product.title}</h1>
              <div style={{ display: "grid", gap: "0.25rem" }}>
                <p className="pr-h4 pr-subdued">{product.price}</p>
                <p style={{ fontSize: "0.75rem", color: "rgba(28, 28, 28, 0.58)" }}>
                  Tax included. Shipping calculated at checkout.
                </p>
              </div>

              <hr style={{ border: 0, borderTop: "1px solid #d4d4d4", margin: "0.25rem 0" }} />

              <p style={{ color: "rgba(28, 28, 28, 0.8)" }}>{product.description}</p>

              {/* Color Swatch */}
              <div style={{ display: "grid", gap: "0.65rem" }}>
                <span style={{ fontSize: "0.8125rem" }}>
                  <span className="pr-subdued">Color: </span>
                  <span>{product.colorName}</span>
                </span>
                <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                  <span
                    title={product.colorName}
                    style={{
                      width: "34px",
                      height: "34px",
                      padding: "2px",
                      border: "1px solid #1c1c1c",
                      display: "inline-block",
                    }}
                  >
                    <span
                      style={{
                        display: "block",
                        width: "100%",
                        height: "100%",
                        backgroundColor: product.colorHex,
                      }}
                    />
                  </span>
                </div>
              </div>

              {/* Quantity + Add To Cart */}
              <div style={{ display: "grid", gap: "1rem", marginTop: "0.25rem" }}>
                <div className="pr-qty" style={{ justifySelf: "start" }}>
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
                  className="pr-btn pr-btn--dark pr-btn--full"
                  onClick={onAdd}
                >
                  {addedPulse ? "Added to cart" : `Add to cart · ${product.price}`}
                </button>
              </div>

              {/* Prestige Collapsible Accordions */}
              <div className="pr-accordions">
                {[
                  {
                    id: "details",
                    title: "Details & Dimensions",
                    body: product.dimensions,
                  },
                  {
                    id: "materials",
                    title: "Materials & Know-how",
                    body: product.material,
                  },
                  {
                    id: "shipping",
                    title: "Shipping & Free returns",
                    body: "Complimentary express delivery worldwide. Free returns within 30 days on all unworn items in original dust bag and gift box.",
                  },
                ].map((acc) => {
                  const isOpen = openAcc === acc.id;
                  return (
                    <div key={acc.id} className="pr-accordion">
                      <button
                        type="button"
                        className="pr-accordion__toggle"
                        aria-expanded={isOpen}
                        onClick={() => setOpenAcc(isOpen ? null : acc.id)}
                      >
                        <span className="pr-h6">{acc.title}</span>
                        {isOpen ? <Minus size={14} /> : <Plus size={14} />}
                      </button>
                      {isOpen ? (
                        <div className="pr-accordion__body">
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

      {/* Related Products Carousel */}
      <section className="pr-section pr-section--bordered pr-scheme-1">
        <div className="pr-container">
          <div className="pr-stack">
            <div className="pr-sec-header">
              <p className="pr-h6">Complete your wardrobe</p>
              <h2 className="pr-h2">You may also like</h2>
            </div>

            <div className="pr-collection-grid pr-collection-grid--4">
              {related.map((item) => (
                <PrestigeProductCard
                  key={item.handle}
                  slug={slug}
                  product={item}
                  onQuickAdd={(h) => quickAdd(h, 1)}
                />
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

/* ==========================================================================
   3. PRESTIGE EDITORIAL / BLOG / FAQ PAGES (/pages/[pageSlug])
   ========================================================================== */
export function PrestigeInfoPageView({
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
    const blog = PRESTIGE_STAGE1_DATA.blogPosts;
    return (
      <main className="pr-scheme-1">
        <section className="pr-section">
          <div className="pr-container pr-container--lg">
            <div className="pr-stack">
              <div className="pr-sec-header">
                <p className="pr-h6">{blog.subheading}</p>
                <h1 className="pr-h1">{blog.heading}</h1>
              </div>

              <div className="pr-blog-grid">
                {blog.posts.map((post) => (
                  <article key={post.title} className="pr-blog-card">
                    <div className="pr-blog-card__img-wrap">
                      <img src={post.image} alt={post.title} />
                    </div>
                    <div style={{ display: "grid", gap: "0.75rem", justifyItems: "start" }}>
                      <span className="pr-h6 pr-subdued">{post.category}</span>
                      <h2 className="pr-h4">{post.title}</h2>
                      <p style={{ color: "rgba(28, 28, 28, 0.72)", fontSize: "0.875rem" }}>
                        Inside our Paris studio and Italian leather workshop: how each piece is
                        conceived, patterned, and finished to last a decade.
                      </p>
                      <Link
                        href={`/s/${encodeURIComponent(slug)}/catalog`}
                        className="pr-link"
                        style={{ fontSize: "0.8125rem" }}
                      >
                        Explore collection
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
    );
  }

  if (
    norm.includes("dostavka") ||
    norm.includes("shipping") ||
    norm.includes("faq") ||
    norm.includes("contact") ||
    norm.includes("politika")
  ) {
    const faqs = [
      {
        q: "How fast is express delivery?",
        a: "Orders placed before 14:00 are dispatched the same business day via DHL Express or CDEK Express. Delivery takes 1–3 business days with live tracking.",
      },
      {
        q: "What is your return & exchange policy?",
        a: "You have 30 days from receipt to return or exchange any unused item in its original protective dust bag and box free of charge.",
      },
      {
        q: "Where are Léo et Violette bags made?",
        a: "Every piece is designed in Paris on rue Sainte-Anne and handcrafted by our partner family-owned workshop near Naples, Italy, using full-grain Italian calfskin.",
      },
      {
        q: "How should I care for liégé calfskin?",
        a: "Wipe gently with a soft dry cloth after wear, store upright inside its cotton dust bag away from direct heat, and condition twice yearly with a neutral beeswax cream.",
      },
    ];

    return (
      <main className="pr-scheme-1">
        <section className="pr-section">
          <div className="pr-container pr-container--sm">
            <div className="pr-stack">
              <div className="pr-sec-header">
                <p className="pr-h6">Client Services</p>
                <h1 className="pr-h1">FAQ &amp; Contact</h1>
              </div>

              <div className="pr-accordions">
                {faqs.map((item, idx) => {
                  const open = openFaq === idx;
                  return (
                    <div key={item.q} className="pr-accordion">
                      <button
                        type="button"
                        className="pr-accordion__toggle"
                        aria-expanded={open}
                        onClick={() => setOpenFaq(open ? null : idx)}
                      >
                        <span className="pr-h6">{item.q}</span>
                        {open ? <Minus size={14} /> : <Plus size={14} />}
                      </button>
                      {open ? (
                        <div className="pr-accordion__body">
                          <p>{item.a}</p>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <div
                style={{
                  background: "#ffffff",
                  padding: "2.5rem var(--pr-gutter)",
                  display: "grid",
                  gap: "1.25rem",
                }}
              >
                <div className="pr-sec-header">
                  <p className="pr-h6">Write to us</p>
                  <h2 className="pr-h3">Contact our Paris studio</h2>
                </div>

                {contactSent ? (
                  <p className="pr-h6" style={{ textAlign: "center", paddingBlock: "1rem" }}>
                    Thank you — our concierge team will respond within 24 hours.
                  </p>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setContactSent(true);
                    }}
                    style={{ display: "grid", gap: "1rem", maxWidth: "520px", width: "100%", marginInline: "auto" }}
                  >
                    <input type="text" required placeholder="Name" className="pr-input pr-input--light" />
                    <input type="email" required placeholder="E-mail" className="pr-input pr-input--light" />
                    <textarea
                      required
                      rows={4}
                      placeholder="Your message"
                      className="pr-input pr-input--light"
                      style={{ height: "auto", paddingBlock: "0.75rem" }}
                    />
                    <button type="submit" className="pr-btn pr-btn--dark">
                      Send message
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
    );
  }

  // Default: About Us / Our Story / Commitments (Exact Prestige editorial composition)
  return (
    <main className="pr-scheme-1">
      <PrestigeOverlayBanner slug={slug} variant="couple" />
      <PrestigeRichText slug={slug} />
      <PrestigeMultiColumnAbout />
      <PrestigeTimeline />
      <PrestigeImageWithTextBlock slug={slug} />
    </main>
  );
}
