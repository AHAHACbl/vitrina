import {
  CREATIVE_STAGE1_DATA,
  type CreativeBadge,
  type CreativeSwatch,
} from "./creativeData";

export type CreativeCollectionKey =
  | "all"
  | "jackets-overshirts"
  | "organic"
  | "on-sale"
  | "pants-shorts"
  | "shirts"
  | "sweatshirts"
  | "socks"
  | "tees";

export interface CreativeFullProduct {
  handle: string;
  title: string;
  price: string;
  priceNum: number;
  badges: CreativeBadge[];
  primaryImage: string;
  secondaryImage: string;
  swatches: CreativeSwatch[];
  moreCount: string;
  extraGallery: string[];
  category: Exclude<CreativeCollectionKey, "all" | "organic" | "on-sale">;
  tags: string[];
  description: string;
  fabric: string;
  fitNotes: string;
  colorName: string;
  colorHex: string;
  gallery: string[];
  sizes: string[];
}

export interface CreativeCartThemeConfig {
  brandName: string;
  currencySymbol: string;
  currencyCode: string;
  headingFont: string;
  bodyFont: string;
  bg: string;
  surface: string;
  fg: string;
  muted: string;
  accent: string;
  accentFg: string;
  border: string;
  radius: string;
  buttonRadius: string;
  freeShippingMessage: string;
  emptyTitle: string;
  emptyCta: string;
}

export const CREATIVE_CART_THEME: CreativeCartThemeConfig = {
  brandName: "CHALK",
  currencySymbol: "€",
  currencyCode: "EUR",
  headingFont: '"Creative Work Sans", "Work Sans", sans-serif',
  bodyFont: '"Creative Work Sans", "Work Sans", sans-serif',
  bg: "#ffffff",
  surface: "#f2f2f2",
  fg: "#212121",
  muted: "rgba(33, 33, 33, 0.7)",
  accent: "#e88565",
  accentFg: "#ffffff",
  border: "rgba(33, 33, 33, 0.16)",
  radius: "6px",
  buttonRadius: "30px",
  freeShippingMessage: "Free worldwide shipping on all orders!",
  emptyTitle: "Your cart is currently empty",
  emptyCta: "Shop now",
};

export const themeCartDrawerTokens = CREATIVE_CART_THEME;

function parseEuro(price: string): number {
  const cleaned = price.replace(/[^0-9.,]/g, "").replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : 84.95;
}

function inferCategory(
  title: string,
  handle: string,
): Exclude<CreativeCollectionKey, "all" | "organic" | "on-sale"> {
  const s = `${title} ${handle}`.toLowerCase();
  if (s.includes("pant") || s.includes("trouser") || s.includes("short")) {
    return "pants-shorts";
  }
  if (s.includes("sock") || s.includes("twist")) {
    return "socks";
  }
  if (s.includes("sweatshirt")) {
    return "sweatshirts";
  }
  if (s.includes("kyoto") || (s.includes("shirt") && !s.includes("overshirt"))) {
    return "shirts";
  }
  if (s.includes("tee") || s.includes("t-shirt")) {
    return "tees";
  }
  return "jackets-overshirts";
}

function buildCopy(
  title: string,
  category: Exclude<CreativeCollectionKey, "all" | "organic" | "on-sale">,
): { description: string; fabric: string; fitNotes: string; sizes: string[] } {
  const t = title.toLowerCase();
  if (category === "pants-shorts") {
    return {
      description:
        "Tailored everyday legwear cut with a relaxed tapered silhouette and generous pocket depth. Garment-washed for a lived-in handle from day one, finished with corozo nut buttons and clean internal binding.",
      fabric:
        "100% organic cotton twill (310 gsm) · Non-toxic reactive dye · Responsibly woven in Portugal",
      fitNotes:
        "Relaxed mid-rise waist with slight taper through the ankle. Take your regular waist size.",
      sizes: ["28", "30", "32", "34", "36"],
    };
  }
  if (category === "socks") {
    return {
      description:
        "Three-pair gift pack knitted from soft combed cotton with reinforced heel and toe zones. Breathable ribbed cuff stays put without pinching.",
      fabric:
        "82% organic combed cotton, 16% recycled polyamide, 2% elastane · Knitted in Portugal",
      fitNotes: "Fits UK 7–11 / EU 41–45 with gentle stretch recovery.",
      sizes: ["One Size"],
    };
  }
  if (category === "sweatshirts") {
    return {
      description:
        "Heavyweight loopback jersey engineered to hold its architectural shoulder line wash after wash. Subtle set-in sleeves, double-ribbed collar, and garment-dyed depth of color.",
      fabric:
        "100% GOTS-certified organic loopback cotton (380 gsm) · Pre-shrunk · Made in Portugal",
      fitNotes: "Classic regular fit. Size up one for a looser layered drape.",
      sizes: ["XS", "S", "M", "L", "XL"],
    };
  }
  if (category === "shirts") {
    return {
      description:
        "Refined studio shirt uniting workwear utility with soft Japanese-inspired collar geometry. Effortless worn buttoned up under outerwear or open over a heavyweight tee.",
      fabric:
        "100% organic Japanese-weave chambray cotton · Mother-of-pearl finish buttons · Wash at 30°C",
      fitNotes: "Boxy relaxed cut designed to layer smoothly. True to size.",
      sizes: ["XS", "S", "M", "L", "XL"],
    };
  }
  if (t.includes("fleece")) {
    return {
      description:
        "Warm mid-weight recycled pile fleece structured like an architectural chore jacket. High stand collar, zip front, and woven ripstop trim pockets built for crisp commutes.",
      fabric:
        "100% recycled polyester thermal pile (340 gsm) · Cotton canvas binding · YKK metal zipper",
      fitNotes: "Regular layering fit with room for knitwear underneath.",
      sizes: ["XS", "S", "M", "L", "XL"],
    };
  }
  if (t.includes("cord")) {
    return {
      description:
        "Wide-wale cotton corduroy cut in our signature studio block. Soft velvety ridges catch natural light while holding a sharp boxy drape across seasons.",
      fabric:
        "100% organic 8-wale cotton corduroy (360 gsm) · Corozo buttons · Responsibly made in Portugal",
      fitNotes: "Slightly relaxed boxy fit. Wear as a top layer or mid-layer.",
      sizes: ["XS", "S", "M", "L", "XL"],
    };
  }
  return {
    description:
      "Soft, warm, and durable chore silhouette cut from garment-dyed cotton canvas. Equally suited as an outer jacket in transitional weather or a structured mid-layer under winter coats.",
    fabric:
      "100% organic brushed cotton canvas (320 gsm) · Matte corozo buttons · Internal chest pocket",
    fitNotes:
      "Relaxed studio block designed to fit and flatter. Take your normal size.",
    sizes: ["XS", "S", "M", "L", "XL"],
  };
}

export const CREATIVE_COLLECTIONS_META: Record<
  CreativeCollectionKey,
  {
    title: string;
    eyebrow: string;
    description: string;
    bannerImage: string;
  }
> = {
  all: {
    title: "All products",
    eyebrow: "Chalk · Complete Collection",
    description:
      "Timeless menswear essentials crafted from organic cotton twill, brushed canvas, corduroy, and recycled fleece with low-impact dye processes.",
    bannerImage: CREATIVE_STAGE1_DATA.heroSlides[0].desktopImage,
  },
  "jackets-overshirts": {
    title: "Jackets & Overshirts",
    eyebrow: "Outerwear & Layers",
    description:
      "Soft, warm and comfortable, our jackets and atelier overshirts work equally as a top layer or middle layer during colder weather.",
    bannerImage: CREATIVE_STAGE1_DATA.heroSlides[0].desktopImage,
  },
  organic: {
    title: "Organic",
    eyebrow: "Less But Better",
    description:
      "Natural organic fibres, non-toxic dye baths, and durable workwear construction designed to minimise our environmental footprint.",
    bannerImage: CREATIVE_STAGE1_DATA.heroSlides[1].desktopImage,
  },
  "on-sale": {
    title: "On sale",
    eyebrow: "Up to 40% Off",
    description:
      "Seasonal archive highlights with up to 40% off plus complimentary worldwide shipping on every order.",
    bannerImage: CREATIVE_STAGE1_DATA.saleBanner.image,
  },
  "pants-shorts": {
    title: "Pants & Shorts",
    eyebrow: "Perfect Pants",
    description:
      "Double-pleated organic twill trousers, drawstring indigo pants, corduroy staples, and easy warm-weather shorts.",
    bannerImage: CREATIVE_STAGE1_DATA.collectionList[1].image,
  },
  shirts: {
    title: "Shirts",
    eyebrow: "Favourite Shirts",
    description:
      "Slim and regular-fit studio shirts combining clean modern design with carefully sourced Japanese and Portuguese fabrics.",
    bannerImage: CREATIVE_STAGE1_DATA.editorialRows[0].image,
  },
  sweatshirts: {
    title: "Sweatshirts",
    eyebrow: "Organic Jersey",
    description:
      "Garment-dyed loopback sweatshirts in rich mineral pigments, built for everyday comfort and lasting shape.",
    bannerImage: CREATIVE_STAGE1_DATA.collectionList[3].image,
  },
  socks: {
    title: "Socks",
    eyebrow: "Everyday Essentials",
    description:
      "Combed organic cotton twisted-yarn socks knitted in multi-packs for breathable all-day wear.",
    bannerImage: CREATIVE_STAGE1_DATA.collectionList[4].image,
  },
  tees: {
    title: "Tees",
    eyebrow: "Studio Basics",
    description:
      "Heavyweight organic jersey tees and breathable underlayers crafted for clean drape on their own or beneath an overshirt.",
    bannerImage: CREATIVE_STAGE1_DATA.collectionList[5].image,
  },
};

function buildAllCreativeProducts(): CreativeFullProduct[] {
  const byHandle = new Map<string, CreativeFullProduct>();

  const register = (
    raw: {
      readonly handle: string;
      readonly title: string;
      readonly price: string;
      readonly badges: readonly CreativeBadge[];
      readonly primaryImage: string;
      readonly secondaryImage: string;
      readonly swatches: readonly CreativeSwatch[];
      readonly moreCount: string;
      readonly extraGallery: readonly string[];
    },
    tag?: string,
  ) => {
    const key = raw.handle.trim().toLowerCase();
    const existing = byHandle.get(key);
    if (existing) {
      if (tag && !existing.tags.includes(tag)) {
        existing.tags.push(tag);
      }
      return;
    }

    const category = inferCategory(raw.title, raw.handle);
    const copy = buildCopy(raw.title, category);
    const firstSwatch = raw.swatches[0];
    const gallerySet = new Set<string>();
    if (raw.primaryImage) gallerySet.add(raw.primaryImage);
    if (raw.secondaryImage) gallerySet.add(raw.secondaryImage);
    for (const s of raw.swatches) {
      if (s.image) gallerySet.add(s.image);
    }
    for (const img of raw.extraGallery) {
      if (img) gallerySet.add(img);
    }

    const tags: string[] = [category];
    if (tag && !tags.includes(tag)) tags.push(tag);
    if (raw.badges.some((b) => b.text.toLowerCase().includes("organic"))) {
      if (!tags.includes("organic")) tags.push("organic");
    }

    byHandle.set(key, {
      handle: raw.handle,
      title: raw.title,
      price: raw.price,
      priceNum: parseEuro(raw.price),
      badges: raw.badges.map((b) => ({ kind: b.kind, text: b.text })),
      primaryImage: raw.primaryImage,
      secondaryImage: raw.secondaryImage,
      swatches: raw.swatches.map((s) => ({
        id: s.id,
        label: s.label,
        color: s.color,
        image: s.image,
      })),
      moreCount: raw.moreCount,
      extraGallery: [...raw.extraGallery],
      category,
      tags,
      description: copy.description,
      fabric: copy.fabric,
      fitNotes: copy.fitNotes,
      colorName: firstSwatch?.label ?? "Chalk Studio",
      colorHex: firstSwatch?.color ?? "#212121",
      gallery: [...gallerySet],
      sizes: copy.sizes,
    });
  };

  for (const tab of CREATIVE_STAGE1_DATA.featuredCollections1.tabs) {
    const tag =
      tab.id.includes("organic")
        ? "organic"
        : tab.id.includes("sale")
          ? "on-sale"
          : "jackets-overshirts";
    for (const p of tab.products) {
      register(p, tag);
    }
  }
  for (const p of CREATIVE_STAGE1_DATA.featuredCollections2.products) {
    register(p, "pants-shorts");
  }

  return [...byHandle.values()];
}

export const CREATIVE_ALL_PRODUCTS: readonly CreativeFullProduct[] =
  buildAllCreativeProducts();

export function normalizeCreativeCollection(
  raw?: string | null,
): CreativeCollectionKey {
  const s = (raw ?? "").trim().toLowerCase();
  if (!s || s === "all" || s === "the-store" || s === "catalog") return "all";
  if (s.includes("jacket") || s.includes("overshirt") || s.includes("outer") || s.includes("верхн")) {
    return "jackets-overshirts";
  }
  if (s.includes("organic") || s.includes("new")) return "organic";
  if (s.includes("sale") || s.includes("скид")) return "on-sale";
  if (s.includes("pant") || s.includes("trouser") || s.includes("short") || s.includes("bottom")) {
    return "pants-shorts";
  }
  if (s.includes("sweat") || s.includes("knit")) return "sweatshirts";
  if (s.includes("shirt") || s.includes("рубаш")) return "shirts";
  if (s.includes("sock")) return "socks";
  if (s.includes("tee") || s.includes("top")) return "tees";
  return "all";
}

export function findCreativeProductByHandle(
  handle: string,
): CreativeFullProduct {
  const clean = handle.trim().toLowerCase();
  const exact = CREATIVE_ALL_PRODUCTS.find(
    (p) => p.handle.toLowerCase() === clean,
  );
  if (exact) return exact;
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return (
    CREATIVE_ALL_PRODUCTS[hash % CREATIVE_ALL_PRODUCTS.length] ??
    CREATIVE_ALL_PRODUCTS[0]!
  );
}
