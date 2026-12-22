import { PRESTIGE_STAGE1_DATA, type PrestigeProductItem } from "./prestigeData";

export type PrestigeCollectionKey =
  | "all"
  | "women"
  | "men"
  | "weekend"
  | "accessories";

export interface PrestigeFullProduct extends PrestigeProductItem {
  category: Exclude<PrestigeCollectionKey, "all">;
  priceNum: number;
  description: string;
  colorName: string;
  colorHex: string;
  gallery: string[];
  dimensions: string;
  material: string;
}

function parseUsd(price: string): number {
  const n = Number(price.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : 350;
}

function inferColor(title: string): { name: string; hex: string } {
  const t = title.toLowerCase();
  if (t.includes("black")) return { name: "Black Liégé", hex: "#1c1c1c" };
  if (t.includes("petrol")) return { name: "Petrol Liégé", hex: "#284c56" };
  if (t.includes("brown")) return { name: "Brown Patent", hex: "#523226" };
  if (t.includes("ivory")) return { name: "Ivory Liégé", hex: "#ede9e0" };
  if (t.includes("navy")) return { name: "Navy Leather", hex: "#233044" };
  if (t.includes("khaki")) return { name: "Khaki Pebbled", hex: "#62604b" };
  if (t.includes("greige")) return { name: "Greige Pebbled", hex: "#b8afa2" };
  if (t.includes("camel")) return { name: "Camel Liégé", hex: "#a6754f" };
  if (t.includes("almond")) return { name: "Almond Green", hex: "#8e9a87" };
  return { name: "Classic Calfskin", hex: "#3c3530" };
}

function buildDescription(title: string, category: Exclude<PrestigeCollectionKey, "all">): {
  description: string;
  dimensions: string;
  material: string;
} {
  const t = title.toLowerCase();
  if (t.includes("continental") || category === "accessories") {
    return {
      description:
        "Continental wallet crafted from structured Italian liégé calfskin. Features an interior zipped coin compartment, two flat note sleeves, twelve card slots, and subtle heat-embossed Léo et Violette Paris branding.",
      dimensions: "19 × 10 × 2 cm · Weight: 185 g",
      material: "100% Italian full-grain liégé calfskin · Microfiber suede lining · Handmade near Naples",
    };
  }
  if (t.includes("weekender") || category === "weekend") {
    return {
      description:
        "Designed for 48-hour escapes and cabin travel. Generous structured compartment with padded 16-inch laptop sleeve, internal zip pocket, reinforced rolled leather handles, and detachable shoulder strap.",
      dimensions: "48 × 28 × 22 cm · Cabin approved · Weight: 1.45 kg",
      material: "100% Italian pebbled or buffalo calfskin · Brushed gold/gunmetal hardware · Handmade near Naples",
    };
  }
  if (t.includes("briefcase") || t.includes("cartable") || t.includes("portfolio") || t.includes("backpack")) {
    return {
      description:
        "Architectural everyday business silhouette imagined in Paris on rue Sainte-Anne. Fits up to a 15-inch laptop with dedicated internal dividers, exterior quick-access slip pocket, and clean matte edge finishing.",
      dimensions: "38 × 27 × 8 cm · Fits 15\" laptop · Weight: 980 g",
      material: "100% Italian full-grain calfskin · Cotton twill lining · Handmade in our family-owned Naples workshop",
    };
  }
  return {
    description:
      "Timeless Parisian silhouette with signature clasp hardware and clean architectural lines. Adjustable strap allows shoulder or crossbody wear, finished with hand-painted edges and suede-touch interior lining.",
    dimensions: "23 × 16 × 7 cm · Strap drop: 26–52 cm · Weight: 440 g",
    material: "100% Italian full-grain liégé calfskin · Pale gold clasp · Handmade near Naples, Italy",
  };
}

export const PRESTIGE_COLLECTIONS_META: Record<
  PrestigeCollectionKey,
  { title: string; eyebrow: string; description: string; bannerDesktop: string; bannerMobile: string }
> = {
  all: {
    title: "All products",
    eyebrow: "Léo et Violette · Paris",
    description:
      "Timeless leather handbags, structured briefcases, weekenders, and small leather goods crafted in Italy without intermediaries.",
    bannerDesktop: PRESTIGE_STAGE1_DATA.slides[1].desktopImage,
    bannerMobile: PRESTIGE_STAGE1_DATA.slides[1].mobileImage,
  },
  women: {
    title: "Women",
    eyebrow: "Handbags & Shoulder Bags",
    description:
      "Architectural Parisian icons — Le Dalia, Le Nova, Le Gina, and Le Primo — sculpted in Italian liégé and pebbled calfskin.",
    bannerDesktop: PRESTIGE_STAGE1_DATA.mediaGrid[0].image,
    bannerMobile: PRESTIGE_STAGE1_DATA.slides[2].mobileImage,
  },
  men: {
    title: "Men",
    eyebrow: "Business & Everyday",
    description:
      "Functional elegance for work and travel: Le Nouveau Cartable, Le Slim Briefcase, Le Portfolio, and Le Nouveau Backpack.",
    bannerDesktop: PRESTIGE_STAGE1_DATA.mediaGrid[1].image,
    bannerMobile: PRESTIGE_STAGE1_DATA.overlay1.mobile,
  },
  weekend: {
    title: "Weekend bags",
    eyebrow: "48h Travel",
    description:
      "Cabin-sized weekenders designed for effortless departures in supple pebbled and full-grain buffalo leather.",
    bannerDesktop: PRESTIGE_STAGE1_DATA.overlay1.desktop,
    bannerMobile: PRESTIGE_STAGE1_DATA.overlay1.mobile,
  },
  accessories: {
    title: "Small leather goods",
    eyebrow: "Wallets & Cardholders",
    description:
      "Refined everyday essentials handcrafted from the same Italian calfskin as our signature bags.",
    bannerDesktop: PRESTIGE_STAGE1_DATA.mediaGrid[2].image,
    bannerMobile: PRESTIGE_STAGE1_DATA.imageWithTextBlock.mobile,
  },
};

function buildAllPrestigeProducts(): PrestigeFullProduct[] {
  const byHandle = new Map<string, PrestigeFullProduct>();

  const addItem = (
    p: PrestigeProductItem,
    category: Exclude<PrestigeCollectionKey, "all">,
    extraGallery?: string[],
  ) => {
    const key = p.handle.toLowerCase();
    if (byHandle.has(key)) return;
    const color = inferColor(p.title);
    const meta = buildDescription(p.title, category);
    const gallery = [
      p.primaryImage,
      ...(p.secondaryImage && p.secondaryImage !== p.primaryImage ? [p.secondaryImage] : []),
      ...(extraGallery ?? []),
    ].filter(Boolean);

    byHandle.set(key, {
      ...p,
      category,
      priceNum: parseUsd(p.price),
      description: meta.description,
      colorName: color.name,
      colorHex: color.hex,
      gallery,
      dimensions: meta.dimensions,
      material: meta.material,
    });
  };

  for (const p of PRESTIGE_STAGE1_DATA.featuredCollections1.tabs[0]?.products ?? []) {
    addItem(p, "women");
  }
  for (const p of PRESTIGE_STAGE1_DATA.featuredCollections1.tabs[1]?.products ?? []) {
    addItem(p, "men");
  }
  for (const p of PRESTIGE_STAGE1_DATA.featuredCollections2.tabs[0]?.products ?? []) {
    addItem(p, "weekend");
  }
  for (const look of PRESTIGE_STAGE1_DATA.shopTheLook.looks) {
    for (const p of look.products) {
      const cat = p.title.toLowerCase().includes("briefcase") ? "men" : "women";
      addItem(p, cat);
    }
  }

  const fp = PRESTIGE_STAGE1_DATA.featuredProduct;
  addItem(
    {
      handle: fp.handle,
      title: fp.title,
      badge: fp.badge,
      price: fp.price,
      primaryImage: fp.images[0] ?? "",
      secondaryImage: fp.images[1] ?? fp.images[0] ?? "",
      swatches: fp.swatches.map((s) => ({ label: s.label, image: s.image, color: "#a6754f" })),
    },
    "accessories",
    fp.images.slice(2),
  );

  return [...byHandle.values()];
}

export const PRESTIGE_ALL_PRODUCTS: readonly PrestigeFullProduct[] = buildAllPrestigeProducts();

export function normalizePrestigeCollection(raw?: string | null): PrestigeCollectionKey {
  const s = (raw ?? "").trim().toLowerCase();
  if (s.includes("women") || s.includes("жен") || s.includes("bag") || s.includes("сумк")) {
    return "women";
  }
  if (s.includes("men") || s.includes("муж") || s.includes("brief") || s.includes("пальто")) {
    return "men";
  }
  if (s.includes("week") || s.includes("travel") || s.includes("backpack")) {
    return "weekend";
  }
  if (s.includes("access") || s.includes("small") || s.includes("wallet") || s.includes("аксес")) {
    return "accessories";
  }
  return "all";
}

export function findPrestigeProductByHandle(handle: string): PrestigeFullProduct {
  const clean = handle.trim().toLowerCase();
  const exact = PRESTIGE_ALL_PRODUCTS.find((p) => p.handle.toLowerCase() === clean);
  if (exact) return exact;
  let hash = 0;
  for (let i = 0; i < clean.length; i++) hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  return (
    PRESTIGE_ALL_PRODUCTS[hash % PRESTIGE_ALL_PRODUCTS.length] ??
    PRESTIGE_ALL_PRODUCTS[0]!
  );
}
