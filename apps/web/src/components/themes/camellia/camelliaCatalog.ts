import { CAMELLIA_DATA, type CamelliaProductCardItem } from "./camelliaData";

export type CamelliaCollectionKey =
  | "all"
  | "serums"
  | "moisturizers"
  | "cleanser"
  | "eye-care"
  | "face-oils"
  | "sale";

export interface CamelliaFullProduct extends CamelliaProductCardItem {
  category: Exclude<CamelliaCollectionKey, "all" | "sale">;
  priceNum: number;
  compareAtNum: number | null;
  onSale: boolean;
  subtitle: string;
  description: string;
  keyActives: string[];
  howToUse: string;
  ingredients: string;
  variantLabel: string;
  variants: string[];
  skinConcerns: string[];
}

export interface CamelliaCartThemeTokens {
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
}

export const CAMELLIA_CART_THEME: CamelliaCartThemeTokens = {
  brandName: "Nuvia",
  currencySymbol: "$",
  headingFont: '"Camellia Gloock", Georgia, serif',
  bodyFont: '"Camellia Bricolage", system-ui, -apple-system, sans-serif',
  bg: "#ffffff",
  surface: "#fff6fc",
  fg: "#1f1f1f",
  accent: "#e00087",
  accentFg: "#ffffff",
  border: "#f0dce9",
  radius: "70px",
};

export const themeCartDrawerTokens = CAMELLIA_CART_THEME;

function parseUsd(price?: string): number {
  if (!price) return 0;
  const n = Number(price.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function inferCategory(
  handle: string,
  title: string,
): Exclude<CamelliaCollectionKey, "all" | "sale"> {
  const s = `${handle} ${title}`.toLowerCase();
  if (s.includes("eye") || s.includes("night cream")) return "eye-care";
  if (s.includes("cleanser") || s.includes("foam") || s.includes("milk"))
    return "cleanser";
  if (s.includes("elixir") || s.includes("oil")) return "face-oils";
  if (s.includes("serum")) return "serums";
  return "moisturizers";
}

function enrichProduct(
  item: CamelliaProductCardItem,
  category: Exclude<CamelliaCollectionKey, "all" | "sale">,
): CamelliaFullProduct {
  const priceNum = parseUsd(item.price) || 199;
  const compareNum = parseUsd(item.compareAtPrice);
  const onSale = Boolean(item.badge) || (compareNum > 0 && compareNum > priceNum);

  if (category === "serums" || category === "face-oils") {
    return {
      ...item,
      category,
      priceNum,
      compareAtNum: compareNum > priceNum ? compareNum : null,
      onSale,
      subtitle: "Concentrated Botanical Active · Daily Glow",
      description:
        "A high-potency bio-fermented serum engineered to visibly plump fine lines, restore luminosity, and reinforce the skin moisture barrier with weightless absorption.",
      keyActives: [
        "Triple-Weight Hyaluronic Acid (2%)",
        "Bio-Peptide Complex",
        "Andean Rosehip & Botanical Antioxidants",
      ],
      howToUse:
        "Press 3–4 drops gently onto clean, slightly damp skin morning and evening before moisturizer.",
      ingredients:
        "Aqua, Glycerin, Sodium Hyaluronate, Palmitoyl Tripeptide-1, Rosa Canina Fruit Oil, Camellia Japonica Seed Extract, Niacinamide, Tocopherol.",
      variantLabel: "Size",
      variants: ["30ml", "50ml", "100ml"],
      skinConcerns: ["Dull Skin", "Dry Skin", "Fine Lines"],
    };
  }

  if (category === "cleanser") {
    return {
      ...item,
      category,
      priceNum,
      compareAtNum: compareNum > priceNum ? compareNum : null,
      onSale,
      subtitle: "pH-Balanced Botanical Ritual · Purifying",
      description:
        "A velvety, non-stripping botanical cleanser that lifts daily SPF, impurities, and excess sebum while preserving natural intercellular lipids for calm, comfortable skin.",
      keyActives: [
        "Camellia Flower Hydrosol",
        "Bio-Fermented Oat Amino Acids",
        "Centella Asiatica Calm Complex",
      ],
      howToUse:
        "Massage 1–2 pumps onto damp skin with lukewarm water for 45 seconds, then rinse thoroughly and pat dry.",
      ingredients:
        "Aqua, Sodium Cocoyl Glutamate, Camellia Japonica Flower Water, Glycerin, Avena Sativa Kernel Extract, Panthenol, Allantoin.",
      variantLabel: "Volume",
      variants: ["200ml", "350ml"],
      skinConcerns: ["Acne-Prone", "Sensitive Skin", "Oily Skin"],
    };
  }

  if (category === "eye-care") {
    return {
      ...item,
      category,
      priceNum,
      compareAtNum: compareNum > priceNum ? compareNum : null,
      onSale,
      subtitle: "Targeted Overnight & Contour Recovery",
      description:
        "Formulated for the delicate orbital contour and overnight barrier repair. Visibly firms, reduces morning puffiness, and delivers sustained lipid replenishment while you sleep.",
      keyActives: [
        "Clinical-Grade Ceramides NP & EOP",
        "Encapsulated Caffeine & Peptides",
        "Cold-Pressed Camellia Seed Oil",
      ],
      howToUse:
        "Tap a pearl-sized amount gently along the orbital bone or across face and neck as the final evening step.",
      ingredients:
        "Aqua, Squalane, Ceramide NP, Camellia Japonica Seed Oil, Acetyl Hexapeptide-8, Caffeine, Butyrospermum Parkii Butter, Tocopherol.",
      variantLabel: "Skin Type",
      variants: ["Dry", "Normal", "Oily"],
      skinConcerns: ["Dry Skin", "Dull Skin", "Sensitive Skin"],
    };
  }

  return {
    ...item,
    category,
    priceNum,
    compareAtNum: compareNum > priceNum ? compareNum : null,
    onSale,
    subtitle: "Barrier-Fortifying Daily Hydration Veil",
    description:
      "A cloud-light botanical cream formulated with biomimetic ceramides, triple hyaluronic acid, and cold-pressed camellia lipids to lock in 24-hour moisture with a satin glow.",
    keyActives: [
      "Biomimetic Ceramides (5%)",
      "Biotechnological Hyaluronic Acid",
      "Camellia Japonica Lipid Complex",
    ],
    howToUse:
      "Smooth generously over face and neck morning and evening after serums. Layers seamlessly under SPF and makeup.",
    ingredients:
      "Aqua, Caprylic/Capric Triglyceride, Squalane, Glycerin, Ceramide NP, Sodium Hyaluronate, Camellia Japonica Seed Oil, Panthenol.",
    variantLabel: "Weight",
    variants: ["30g", "50g"],
    skinConcerns: ["Dry Skin", "Sensitive Skin", "Dull Skin"],
  };
}

export const CAMELLIA_COLLECTIONS_META: Record<
  CamelliaCollectionKey,
  {
    title: string;
    eyebrow: string;
    description: string;
    bannerImage: string;
  }
> = {
  all: {
    title: "All Skin Care",
    eyebrow: "Nuvia Botanical Apothecary",
    description:
      "Thoughtful, bio-fermented skincare essentials crafted to cleanse, treat, hydrate, and nourish your natural glow.",
    bannerImage: "/shopify-ref/camellia/Group_7_6bab9e.jpg",
  },
  serums: {
    title: "Serums",
    eyebrow: "Award-Winning Actives",
    description:
      "High-concentration peptide, hyaluronic, and botanical brightening serums designed for visible cellular renewal.",
    bannerImage: "/shopify-ref/camellia/serums-collection-img_d1dba5.jpg",
  },
  moisturizers: {
    title: "Moisturizers",
    eyebrow: "Barrier Hydration",
    description:
      "Cloud-soft ceramide creams and silk hydration veils that replenish lipid comfort without heaviness.",
    bannerImage: "/shopify-ref/camellia/Moisturizers-collection_89f575.jpg",
  },
  cleanser: {
    title: "Cleansers",
    eyebrow: "Step #1 · Purify",
    description:
      "pH-balanced cream, milk, and gentle foam cleansers that melt impurities while protecting your barrier.",
    bannerImage: "/shopify-ref/camellia/Group_1484583095_5d175c.jpg",
  },
  "eye-care": {
    title: "Eye Care & Night",
    eyebrow: "Targeted Recovery",
    description:
      "Depuffing gels, firming eye creams, and intensive overnight recovery treatments for luminous rest.",
    bannerImage: "/shopify-ref/camellia/eye-care-collection_c6651a.jpg",
  },
  "face-oils": {
    title: "Face Oils & Elixirs",
    eyebrow: "Botanical Radiance",
    description:
      "Cold-pressed camellia and rosehip elixirs engineered to seal moisture and revive dull skin tone.",
    bannerImage: "/shopify-ref/camellia/face-oil-collection_63d58b.jpg",
  },
  sale: {
    title: "Special Offers",
    eyebrow: "Limited Seasonal Edit",
    description:
      "Curated Nuvia award-winning serums, eye treatments, and cleansers at exclusive seasonal savings.",
    bannerImage: "/shopify-ref/camellia/bundke_f6d090.jpg",
  },
};

function buildCatalog(): CamelliaFullProduct[] {
  const byHandle = new Map<string, CamelliaFullProduct>();

  const register = (
    item: CamelliaProductCardItem,
    explicitCategory?: Exclude<CamelliaCollectionKey, "all" | "sale">,
  ) => {
    const key = item.handle.trim().toLowerCase();
    if (!key || byHandle.has(key)) return;
    const cat = explicitCategory ?? inferCategory(item.handle, item.title);
    byHandle.set(key, enrichProduct(item, cat));
  };

  for (const p of CAMELLIA_DATA.featuredCollection1.products) {
    register(p);
  }
  for (const p of CAMELLIA_DATA.featuredCollection2.products) {
    register(p);
  }
  for (const col of CAMELLIA_DATA.collectionList.columns) {
    const cat =
      col.collectionSlug === "eye-care"
        ? "eye-care"
        : col.collectionSlug === "cleanser"
          ? "cleanser"
          : "moisturizers";
    for (const it of col.items) {
      register(
        {
          handle: it.handle,
          title: it.title,
          vendor: "Nuvia",
          price: it.price,
          compareAtPrice: it.compareAtPrice,
          unitPrice: it.unitPrice,
          primaryImage: it.image,
          secondaryImage: it.image,
          gallery: [it.image],
        },
        cat,
      );
    }
  }
  for (const b of CAMELLIA_DATA.bundleProducts.items) {
    const firstOpt = b.options[0];
    if (!firstOpt) continue;
    register({
      handle: b.handle,
      title: b.title,
      vendor: b.vendor,
      price: firstOpt.priceFormatted,
      compareAtPrice: b.compareAtPrice,
      unitPrice: firstOpt.unitPrice,
      primaryImage: b.image,
      secondaryImage: b.secondaryImage,
      gallery: [b.image, b.secondaryImage],
    });
  }

  return [...byHandle.values()];
}

export const CAMELLIA_ALL_PRODUCTS: readonly CamelliaFullProduct[] = buildCatalog();

export function normalizeCamelliaCollection(
  raw?: string | null,
): CamelliaCollectionKey {
  const s = (raw ?? "").trim().toLowerCase();
  if (s.includes("serum") || s.includes("сыворот")) return "serums";
  if (s.includes("moistur") || s.includes("cream") || s.includes("увлаж"))
    return "moisturizers";
  if (s.includes("clean") || s.includes("очищ") || s.includes("toner"))
    return "cleanser";
  if (s.includes("eye") || s.includes("night")) return "eye-care";
  if (s.includes("oil") || s.includes("elixir")) return "face-oils";
  if (s.includes("sale") || s.includes("hot") || s.includes("скид")) return "sale";
  return "all";
}

export function findCamelliaProductByHandle(handle: string): CamelliaFullProduct {
  const clean = handle.trim().toLowerCase();
  const exact = CAMELLIA_ALL_PRODUCTS.find(
    (p) => p.handle.toLowerCase() === clean,
  );
  if (exact) return exact;
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return (
    CAMELLIA_ALL_PRODUCTS[hash % CAMELLIA_ALL_PRODUCTS.length] ??
    CAMELLIA_ALL_PRODUCTS[0]!
  );
}
