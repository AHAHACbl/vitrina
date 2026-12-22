import {
  BORDERS_STAGE1_DATA,
  type BordersProductItem,
} from "./bordersData";

export type BordersCollectionKey =
  | "all"
  | "new-arrivals"
  | "on-sale"
  | "outerwear"
  | "knitwear"
  | "shirts"
  | "t-shirts"
  | "sweatshirts"
  | "bottoms"
  | "accessories"
  | "embroidery";

export interface BordersFullProduct extends BordersProductItem {
  category: Exclude<BordersCollectionKey, "all" | "new-arrivals" | "on-sale">;
  priceNum: number;
  compareAtPriceNum: number | null;
  onSale: boolean;
  description: string;
  material: string;
  fitNotes: string;
  care: string;
  gallery: string[];
  colorName: string;
}

export interface BordersCartThemeConfig {
  brandName: string;
  currencySymbol: string;
  headingFont: string;
  bodyFont: string;
  bg: string;
  surface: string;
  fg: string;
  accent: string;
  accentFg: string;
  border: string;
  radius: string;
  buttonRadius: string;
  emptyTitle: string;
  emptyCta: string;
  checkoutLabel: string;
  shippingNote: string;
  freeShippingMessage: string;
}

export const BORDERS_CART_THEME: BordersCartThemeConfig = {
  brandName: "BORDERS",
  currencySymbol: "$",
  headingFont: '"Borders Funnel Sans", "Funnel Sans", sans-serif',
  bodyFont: '"Borders Poppins", "Poppins", sans-serif',
  bg: "#fff55b",
  surface: "#fff55b",
  fg: "#151515",
  accent: "#000000",
  accentFg: "#fff55b",
  border: "#000000",
  radius: "20px",
  buttonRadius: "120px",
  emptyTitle: "Your cart is currently empty.",
  emptyCta: "Continue shopping",
  checkoutLabel: "Checkout",
  shippingNote: "Taxes and shipping calculated at checkout",
  freeShippingMessage: "Complimentary Nordic & express shipping unlocked.",
};

export const themeCartDrawerTokens = BORDERS_CART_THEME;

function parseUsd(price?: string): number {
  if (!price) return 0;
  const n = Number(price.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function normalizeCategory(
  hint: string,
): Exclude<BordersCollectionKey, "all" | "new-arrivals" | "on-sale"> {
  const s = hint.toLowerCase();
  if (s === "outerwear") return "outerwear";
  if (s === "knitwear") return "knitwear";
  if (s === "shirts") return "shirts";
  if (s === "t-shirts") return "t-shirts";
  if (s === "sweatshirts") return "sweatshirts";
  if (s === "bottoms") return "bottoms";
  if (s === "accessories") return "accessories";
  if (s === "embroidery") return "embroidery";
  return "shirts";
}

function buildProductSpecs(
  title: string,
  category: Exclude<BordersCollectionKey, "all" | "new-arrivals" | "on-sale">,
): {
  description: string;
  material: string;
  fitNotes: string;
  care: string;
} {
  const t = title.toLowerCase();
  if (t.includes("puffer") || t.includes("bomber")) {
    return {
      description:
        "Engineered in Jutland for Nordic winter conditions. Constructed from matte water-repellent recycled ripstop shell with lofty Sorona® thermal insulation, storm cuffs, and deep fleece-lined welt pockets.",
      material: "100% Recycled Polyamide shell · Plant-based Sorona® insulation · PFC-free DWR finish",
      fitNotes: "Relaxed boxy outerwear cut designed for easy layering over heavy knitwear.",
      care: "Machine wash cold on gentle cycle. Tumble dry low with tennis balls to restore loft.",
    };
  }
  if (t.includes("overshirt") || category === "shirts") {
    return {
      description:
        "Signature Revolution utility overshirt cut from heavyweight brushed cotton twill. Finished with tonal chest patch pockets, matte corozo buttons, and clean reinforced double-needle seams.",
      material: "100% Organic Cotton Heavy Twill (340 gsm) · GOTS certified mill",
      fitNotes: "Regular to slightly relaxed silhouette. Take your normal size or size up for a jacket fit.",
      care: "Wash at 30°C inside out. Hang dry and steam lightly.",
    };
  }
  if (t.includes("knit") || t.includes("cardigan") || t.includes("vest")) {
    return {
      description:
        "Chunky textured knit crafted from an airy recycled wool and organic cotton blend. Designed with dropped shoulders, chunky ribbed trims, and balanced drape for transitional layering.",
      material: "55% Organic Cotton, 45% Recycled Wool · 5-gauge Fisherman rib knit",
      fitNotes: "Relaxed contemporary fit with generous shoulder line.",
      care: "Hand wash cold or wool cycle. Dry flat to preserve structure.",
    };
  }
  if (t.includes("crewneck") || category === "sweatshirts") {
    return {
      description:
        "Heavyweight 440 gsm brushed organic loopback crewneck sweatshirt. Garment-dyed for rich depth of color with structured 2×2 ribbed cuffs, collar, and hem that hold shape wash after wash.",
      material: "100% GOTS Organic Cotton Heavy Fleece (440 gsm)",
      fitNotes: "Loose Scandinavian streetwear fit with dropped shoulders.",
      care: "Machine wash 30°C with similar colors. Do not tumble dry.",
    };
  }
  if (t.includes("t-shirt") || category === "t-shirts") {
    return {
      description:
        "Everyday streetwear essential knitted from crisp dry-hand organic cotton jersey. Built with a dense ribbed neckline and clean blind-stitched hems for lasting structure.",
      material: "100% Organic Combed Cotton Jersey (240 gsm)",
      fitNotes: "Relaxed loose silhouette with mid-weight structured drape.",
      care: "Machine wash 30°C. Line dry in shade.",
    };
  }
  if (t.includes("trouser") || t.includes("short") || category === "bottoms") {
    return {
      description:
        "Tailored streetwear silhouette featuring an elasticated drawcord waist, deep side-seam pockets, and crisp pleated front volume in breathable organic twill or heavy French terry.",
      material: "98% Organic Cotton, 2% Elastane comfort-stretch weave",
      fitNotes: "Relaxed straight leg with clean ankle taper.",
      care: "Machine wash 30°C gentle cycle. Warm iron if needed.",
    };
  }
  return {
    description:
      "Conscious Scandinavian accessory designed in Denmark for everyday utility. Rib-knitted for warmth and durability using responsibly sourced organic and recycled yarns.",
    material: "80% Organic Cotton, 18% Recycled Polyamide, 2% Elastane",
    fitNotes: "One size — adaptive stretch rib construction.",
    care: "Machine wash cold on delicate cycle. Dry flat.",
  };
}

export const BORDERS_COLLECTIONS_META: Record<
  BordersCollectionKey,
  {
    title: string;
    eyebrow: string;
    description: string;
    image: string;
  }
> = {
  all: {
    title: "All Products",
    eyebrow: "REVOLUTION · DENMARK SINCE 1995",
    description:
      "Conscious Scandinavian streetwear engineered around slow-fashion principles, heavyweight organic fabrics, and bold utility cuts.",
    image: BORDERS_STAGE1_DATA.heroSlides[0]?.image ?? "",
  },
  "new-arrivals": {
    title: "New Arrivals",
    eyebrow: "AW 2025 · CITY TRAIL",
    description:
      "Fresh seasonal drops built for durability and functionality across daily urban life and Nordic nature adventures.",
    image: BORDERS_STAGE1_DATA.heroSlides[1]?.image ?? "",
  },
  "on-sale": {
    title: "Final Autumn Sale",
    eyebrow: "LIMITED ARCHIVE MARKDOWNS",
    description:
      "Up to 33% off selected outerwear, heavyweight crewnecks, utility overshirts, and accessories while stock lasts.",
    image: BORDERS_STAGE1_DATA.heroSlides[2]?.image ?? "",
  },
  outerwear: {
    title: "Outerwear",
    eyebrow: "25 PIECES · WEATHERPROOF LAYERS",
    description:
      "Long puffer jackets, insulated bombers, and zipped overshirts crafted from recycled technical shells.",
    image: BORDERS_STAGE1_DATA.heroSlides[0]?.image ?? "",
  },
  knitwear: {
    title: "Knitwear",
    eyebrow: "ORGANIC & RECYCLED YARNS",
    description:
      "Loose knit cardigans, chunky vests, and cold-weather fisherman beanies spun for multi-season longevity.",
    image: BORDERS_STAGE1_DATA.popularCategories.cards[0]?.image ?? "",
  },
  shirts: {
    title: "Shirts & Overshirts",
    eyebrow: "HEAVYWEIGHT TWILL & TERRY",
    description:
      "Structured utility overshirts and textured Cuban collar shirts built to anchor every layered look.",
    image: BORDERS_STAGE1_DATA.heroSlides[1]?.image ?? "",
  },
  "t-shirts": {
    title: "T-Shirts",
    eyebrow: "240 GSM ORGANIC JERSEY",
    description:
      "Boxy loose tees and regular heavyweight basics garment-dyed in muted Nordic earth tones.",
    image: BORDERS_STAGE1_DATA.shopByCategory.items[0]?.image ?? "",
  },
  sweatshirts: {
    title: "Sweatshirts",
    eyebrow: "440 GSM HEAVY FLEECE",
    description:
      "Brushed organic cotton crewnecks and fleece layers built for comfort and architectural drape.",
    image: BORDERS_STAGE1_DATA.heroSlides[2]?.image ?? "",
  },
  bottoms: {
    title: "Bottoms",
    eyebrow: "RELAXED TAILORING",
    description:
      "Casual Herr trousers and heavyweight terry shorts designed for clean proportions and movement.",
    image: BORDERS_STAGE1_DATA.explore.rows[4]?.image ?? "",
  },
  accessories: {
    title: "Accessories",
    eyebrow: "EVERYDAY UTILITY",
    description:
      "Ribbed fisherman beanies, organic cotton brand socks, and cold-weather staples.",
    image: BORDERS_STAGE1_DATA.popularCategories.cards[2]?.image ?? "",
  },
  embroidery: {
    title: "Embroidery",
    eyebrow: "SIGNATURE DETAIL EDIT",
    description:
      "Limited graphic embroidery capsules across shirts, knitwear, and heavyweight organic jersey.",
    image: BORDERS_STAGE1_DATA.editorialSplit.image,
  },
};

function buildAllBordersProducts(): BordersFullProduct[] {
  const byHandle = new Map<string, BordersFullProduct>();

  const register = (item: BordersProductItem) => {
    const key = item.handle.toLowerCase();
    if (byHandle.has(key)) return;
    const category = normalizeCategory(item.collectionHint);
    const specs = buildProductSpecs(item.title, category);
    const priceNum = parseUsd(item.price) || 89.95;
    const compareAtPriceNum = item.compareAtPrice
      ? parseUsd(item.compareAtPrice)
      : null;
    const onSale =
      Boolean(compareAtPriceNum && compareAtPriceNum > priceNum) ||
      item.badges.some((b) => b.variant === "sale");

    const gallery = [
      item.primaryImage,
      ...(item.secondaryImage && item.secondaryImage !== item.primaryImage
        ? [item.secondaryImage]
        : []),
    ].filter(Boolean);

    byHandle.set(key, {
      ...item,
      category,
      priceNum,
      compareAtPriceNum,
      onSale,
      description: specs.description,
      material: specs.material,
      fitNotes: specs.fitNotes,
      care: specs.care,
      gallery,
      colorName: item.colors[0]?.name ?? "Signature Edition",
    });
  };

  for (const p of BORDERS_STAGE1_DATA.featuredProducts.products) register(p);
  for (const p of BORDERS_STAGE1_DATA.onSaleProducts.products) register(p);
  for (const p of BORDERS_STAGE1_DATA.shopTheLook.products) register(p);

  return [...byHandle.values()];
}

export const BORDERS_ALL_PRODUCTS: readonly BordersFullProduct[] =
  buildAllBordersProducts();

export function normalizeBordersCollection(
  raw?: string | null,
): BordersCollectionKey {
  const s = (raw ?? "").trim().toLowerCase();
  if (!s || s === "all" || s === "featured") return "all";
  if (s.includes("new")) return "new-arrivals";
  if (s.includes("sale") || s.includes("скид")) return "on-sale";
  if (s.includes("outer") || s.includes("jacket") || s.includes("puffer"))
    return "outerwear";
  if (s.includes("knit") || s.includes("beanie") || s.includes("benie"))
    return "knitwear";
  if (s.includes("t-shirt") || s.includes("tee")) return "t-shirts";
  if (s.includes("shirt")) return "shirts";
  if (s.includes("sweat") || s.includes("fleece") || s.includes("crew"))
    return "sweatshirts";
  if (s.includes("bottom") || s.includes("pant") || s.includes("short") || s.includes("trouser"))
    return "bottoms";
  if (s.includes("access") || s.includes("sock")) return "accessories";
  if (s.includes("embroider")) return "embroidery";
  return "all";
}

export function findBordersProductByHandle(handle: string): BordersFullProduct {
  const clean = handle.trim().toLowerCase();
  const exact = BORDERS_ALL_PRODUCTS.find(
    (p) => p.handle.toLowerCase() === clean,
  );
  if (exact) return exact;
  const byTitle = BORDERS_ALL_PRODUCTS.find(
    (p) => p.title.toLowerCase() === clean,
  );
  if (byTitle) return byTitle;
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  const fallback = BORDERS_ALL_PRODUCTS[0];
  if (!fallback) {
    throw new Error("BORDERS_ALL_PRODUCTS is unexpectedly empty");
  }
  return BORDERS_ALL_PRODUCTS[hash % BORDERS_ALL_PRODUCTS.length] ?? fallback;
}
