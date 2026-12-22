import {
  BLAZE_CART_THEME,
  BLAZE_STAGE1_DATA,
  type BlazeProductCardItem,
} from "./blazeData";

export type BlazeCollectionKey = "all" | "classic" | "protein" | "vegan";

export interface BlazeFullProduct extends BlazeProductCardItem {
  category: Exclude<BlazeCollectionKey, "all">;
  priceNum: number;
  compareAtNum?: number;
  calories: string;
  protein: string;
  addedSugar: string;
  dietaryTags: string[];
  tagline: string;
  description: string;
  ingredients: string;
  gallery: string[];
  accentBg: string;
}

export interface BlazeCollectionMeta {
  key: BlazeCollectionKey;
  title: string;
  eyebrow: string;
  description: string;
  scheme: "bz-scheme-5" | "bz-scheme-3" | "bz-scheme-4" | "bz-scheme-1";
  heroImage: string;
  thumbImage: string;
  maskShape: "stacked-ovals" | "tilted-ovals" | "pebble" | "scallop";
}

export const BLAZE_COLLECTIONS_META: Record<BlazeCollectionKey, BlazeCollectionMeta> = {
  all: {
    key: "all",
    title: "All Flavors",
    eyebrow: "Small-Batch Vermont Cream & Plant Pints",
    description:
      "Every creamy scoop, zero added sugar, and serious flavor. Mix and match any 3 pints and save 20%.",
    scheme: "bz-scheme-5",
    heroImage: "/shopify-ref/blaze/01-all-products_4d1da1.jpg",
    thumbImage: "/shopify-ref/blaze/01-collection_635221.webp",
    maskShape: "scallop",
  },
  classic: {
    key: "classic",
    title: "Original — 100% Cream",
    eyebrow: "Pure Sweet Pleasure",
    description:
      "Real lactase-treated Vermont cream slow-churned with monk fruit and allulose. Smooth, soft, and dangerously good.",
    scheme: "bz-scheme-5",
    heroImage: "/shopify-ref/blaze/01-collection_272c1e.jpg",
    thumbImage: "/shopify-ref/blaze/01-collection_635221.webp",
    maskShape: "stacked-ovals",
  },
  protein: {
    key: "protein",
    title: "High Protein",
    eyebrow: "Fuel Your Day",
    description:
      "36–42g of ultra-filtered milk protein churned right into the custard — zero chalk, full parlor indulgence.",
    scheme: "bz-scheme-4",
    heroImage: "/shopify-ref/blaze/03-collection_487c3c.jpg",
    thumbImage: "/shopify-ref/blaze/02-collection_492e62.webp",
    maskShape: "pebble",
  },
  vegan: {
    key: "vegan",
    title: "Dairy Free",
    eyebrow: "Naturally Delicious",
    description:
      "100% plant-based coconut and oat creamery pints bursting with real fruit ribbons and zero dairy bloat.",
    scheme: "bz-scheme-3",
    heroImage: "/shopify-ref/blaze/02-collection_3bd79c.jpg",
    thumbImage: "/shopify-ref/blaze/03-collection_23516e.webp",
    maskShape: "tilted-ovals",
  },
};

function parseUsd(price: string): number {
  const n = Number(price.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : 10.5;
}

const PRODUCT_ENRICHMENT: Record<
  string,
  {
    category: Exclude<BlazeCollectionKey, "all">;
    calories: string;
    protein: string;
    addedSugar: string;
    dietaryTags: string[];
    tagline: string;
    description: string;
    ingredients: string;
    extraImages: string[];
    accentBg: string;
  }
> = {
  "wild-strawberry-chill": {
    category: "vegan",
    calories: "125 kcal",
    protein: "6g",
    addedSugar: "0g",
    dietaryTags: ["Dairy Free", "No Added Sugar", "Gluten Free"],
    tagline: "Sun-ripened wild strawberries swirled into velvety plant cream.",
    description:
      "Bright, juicy Oregon strawberries reduced into a tart jam ribbon and folded through ultra-creamy coconut-oat custard. Only 125 kcal per entire pint with zero added cane sugar.",
    ingredients:
      "Organic coconut cream, filtered water, wild strawberry puree, allulose, soluble tapioca fiber, organic monk fruit extract, lemon juice, sea salt, guar gum.",
    extraImages: [
      "/shopify-ref/blaze/02-collection_3bd79c.jpg",
      "/shopify-ref/blaze/11-post_abee430e-28f4-47f9-910a-efe2db343844_6ce4e4.webp",
    ],
    accentBg: "#ffc1ea",
  },
  "cinna-buns-of-steel": {
    category: "protein",
    calories: "212 kcal",
    protein: "42g",
    addedSugar: "0g",
    dietaryTags: ["High Protein", "No Added Sugar", "Lactose Free"],
    tagline: "Warm Ceylon cinnamon swirls + cream cheese glaze + 42g protein.",
    description:
      "Tastes straight out of a Sunday bakery oven, frozen on purpose. Packed with 42g of ultra-filtered milk protein and gooey no-sugar-added cinnamon glaze ribbons in every scoop.",
    ingredients:
      "Lactose-free Vermont skim milk, milk protein isolate, sweet cream, allulose, Ceylon cinnamon, cream cheese glaze swirl, vanilla bean extract, monk fruit, sea salt.",
    extraImages: [
      "/shopify-ref/blaze/06-post_d0498441-ebc4-447a-b777-07f913de2454_37781c.webp",
      "/shopify-ref/blaze/09-post_9c45b871-4503-4911-80ef-cc6f873bda7b_59fc1b.webp",
    ],
    accentBg: "#ffde5f",
  },
  "minty-coco-shiver": {
    category: "vegan",
    calories: "130 kcal",
    protein: "7g",
    addedSugar: "0g",
    dietaryTags: ["Dairy Free", "No Added Sugar", "Vegan"],
    tagline: "Cool garden peppermint leaves & crisp dark cacao flakes.",
    description:
      "Steeped real peppermint leaves infused into rich coconut milk and speckled with snappy 72% dark chocolate stracciatella shards. Refreshing, creamy, and completely dairy-free.",
    ingredients:
      "Organic coconut milk, allulose, 72% dark chocolate flakes (cacao mass, cocoa butter, monk fruit), organic peppermint oil, spirulina extract, sea salt.",
    extraImages: [
      "/shopify-ref/blaze/08-post_3e6f3f60-9b84-45fa-bfa1-f91bea7121a8_41dd77.webp",
      "/shopify-ref/blaze/07-post_c398ec90-7cbe-4e66-8b89-bceaaa12520c_103259.webp",
    ],
    accentBg: "#b9f1a5",
  },
  "pistachio-plot-twist": {
    category: "classic",
    calories: "387 kcal",
    protein: "14g",
    addedSugar: "0g",
    dietaryTags: ["Gluten Free", "Roasted Nuts", "Lactose Free"],
    tagline: "Slow-roasted Bronte-style pistachios in lush Vermont cream.",
    description:
      "Stone-ground roasted pistachio butter blended directly into lactose-free Vermont cream and finished with toasted sea-salted pistachio crunch. Rich, nutty, and zero fake green dye.",
    ingredients:
      "Lactose-free Vermont cream, skim milk, roasted Sicilian pistachios, allulose, egg yolks, monk fruit extract, sea salt, natural pistachio extract.",
    extraImages: [
      "/shopify-ref/blaze/01-collection_272c1e.jpg",
      "/shopify-ref/blaze/11-post_abee430e-28f4-47f9-910a-efe2db343844_6ce4e4.webp",
    ],
    accentBg: "#e4ef99",
  },
  "pro-flare": {
    category: "protein",
    calories: "192 kcal",
    protein: "36g",
    addedSugar: "0g",
    dietaryTags: ["High Protein", "Gluten Free", "No Added Sugar"],
    tagline: "Late-night diner cookie dough shake, loaded with 36g protein.",
    description:
      "Our viral post-workout obsession. Brown-butter vanilla custard packed with rice-flour gluten-free chocolate chip cookie dough bites and 36 grams of smooth milk protein.",
    ingredients:
      "Lactose-free milk, whey & milk protein isolate, gluten-free rice-flour cookie dough pieces, dark chocolate chips, allulose, vanilla bean, sea salt, monk fruit.",
    extraImages: [
      "/shopify-ref/blaze/03-collection_487c3c.jpg",
      "/shopify-ref/blaze/04-media-tab_97174d.jpg",
    ],
    accentBg: "#bae3ff",
  },
  "sweet-salty-drama": {
    category: "classic",
    calories: "395 kcal",
    protein: "12g",
    addedSugar: "0g",
    dietaryTags: ["Gluten Free", "No Added Sugar", "Lactose Free"],
    tagline: "Burnt-amber salted caramel ribbons & crunchy toffee bits.",
    description:
      "Deep toasted caramel custard swirled with thick sea-salt caramel fudge and crispy toffee shards. Balanced sweet-salty decadence with zero refined sugar crash.",
    ingredients:
      "Lactose-free Vermont cream, milk, allulose, browned butter caramel swirl, flaky Atlantic sea salt, monk fruit extract, vanilla extract.",
    extraImages: [
      "/shopify-ref/blaze/01-media-tab_506110.jpg",
      "/shopify-ref/blaze/01-collection_272c1e.jpg",
    ],
    accentBg: "#ffde5f",
  },
  "vanilla-crush": {
    category: "classic",
    calories: "370 kcal",
    protein: "12g",
    addedSugar: "0g",
    dietaryTags: ["Gluten Free", "No Added Sugar", "Lactose Free"],
    tagline: "Double-fold Madagascar bourbon vanilla bean flecks.",
    description:
      "Anything but basic. Real hand-scraped Madagascar vanilla beans steeped overnight in fresh Vermont cream for a velvety, aromatic classic you can pair with everything.",
    ingredients:
      "Lactose-free Vermont cream, whole milk, Madagascar bourbon vanilla bean paste, allulose, egg yolks, monk fruit extract, sea salt.",
    extraImages: [
      "/shopify-ref/blaze/03-media-tab_ed3495.jpg",
      "/shopify-ref/blaze/01-collection_272c1e.jpg",
    ],
    accentBg: "#eee9d8",
  },
  "berry-crush-on": {
    category: "vegan",
    calories: "140 kcal",
    protein: "8g",
    addedSugar: "0g",
    dietaryTags: ["Dairy Free", "No Added Sugar", "Gluten Free"],
    tagline: "Real raspberry tang meets white cocoa crunch.",
    description:
      "Pink, bold, and unapologetically tangy. Crushed red raspberries spun into silky coconut-oat cream and loaded with crisp dairy-free white cocoa flakes.",
    ingredients:
      "Organic coconut cream, red raspberry puree, allulose, dairy-free white cocoa flakes, beet juice color, monk fruit extract, sea salt.",
    extraImages: [
      "/shopify-ref/blaze/02-social_3a79ea.jpg",
      "/shopify-ref/blaze/10-post_9835e669-00aa-4707-8312-bf131830e3d2_170e5c.webp",
    ],
    accentBg: "#ffc1ea",
  },
  "blueberry-pro-boost": {
    category: "protein",
    calories: "205 kcal",
    protein: "38g",
    addedSugar: "0g",
    dietaryTags: ["High Protein", "Gluten Free", "No Added Sugar"],
    tagline: "Wild Maine blueberries & cheesecake protein swirls.",
    description:
      "Purple tongue, full stomach, zero regrets after leg day. Wild antioxidant-rich blueberries compoted down into tangy cheesecake custard with 38g of complete protein.",
    ingredients:
      "Lactose-free milk, milk protein isolate, wild Maine blueberry compote, cream cheese, allulose, lemon zest, monk fruit extract, sea salt.",
    extraImages: [
      "/shopify-ref/blaze/05-social_8e2cc9.jpg",
      "/shopify-ref/blaze/07-post_c398ec90-7cbe-4e66-8b89-bceaaa12520c_103259.webp",
    ],
    accentBg: "#c0baff",
  },
};

function buildAllBlazeProducts(): BlazeFullProduct[] {
  const extraCards: BlazeProductCardItem[] = [
    {
      handle: "berry-crush-on",
      title: "Berry Crush-On",
      image: "/shopify-ref/blaze/1_f7f6d83c-9f05-4cc8-820f-5b07d8c364fc_5ae4b0.webp",
      price: "$10.00",
      fromPrice: true,
      features: [
        { icon: "kcal", label: "140 kcal / pint" },
        { icon: "leaf", label: "Dairy Free" },
        { icon: "noSugar", label: "No Added Sugar" },
      ],
    },
    {
      handle: "blueberry-pro-boost",
      title: "Blueberry Pro-Boost",
      image: "/shopify-ref/blaze/1_246756cf-b200-4028-9cc4-012491f8328b_432193.webp",
      price: "$11.00",
      fromPrice: true,
      features: [
        { icon: "protein", label: "38g Protein" },
        { icon: "kcal", label: "205 kcal / pint" },
        { icon: "noSugar", label: "No Added Sugar" },
      ],
    },
  ];

  const baseItems: BlazeProductCardItem[] = [
    ...BLAZE_STAGE1_DATA.popularProducts.items,
    ...extraCards,
  ];

  return baseItems.map((item) => {
    const enr = PRODUCT_ENRICHMENT[item.handle] ?? {
      category: "classic" as const,
      calories: "120 kcal",
      protein: "8g",
      addedSugar: "0g",
      dietaryTags: ["No Added Sugar", "Gluten Free"],
      tagline: "Smooth, soft, and dangerously good.",
      description:
        "Small-batch Blaze ice cream churned for maximum parlor creaminess with zero added sugar.",
      ingredients: "Lactose-free Vermont cream, milk, allulose, monk fruit extract, sea salt.",
      extraImages: ["/shopify-ref/blaze/01-collection_272c1e.jpg"],
      accentBg: "#ffde5f",
    };

    const gallery = [item.image, ...enr.extraImages.filter((u) => u && u !== item.image)];
    return {
      ...item,
      category: enr.category,
      priceNum: parseUsd(item.price),
      compareAtNum: item.compareAtPrice ? parseUsd(item.compareAtPrice) : undefined,
      calories: enr.calories,
      protein: enr.protein,
      addedSugar: enr.addedSugar,
      dietaryTags: enr.dietaryTags,
      tagline: enr.tagline,
      description: enr.description,
      ingredients: enr.ingredients,
      gallery,
      accentBg: enr.accentBg,
    };
  });
}

export const BLAZE_ALL_PRODUCTS: readonly BlazeFullProduct[] = buildAllBlazeProducts();

export function normalizeBlazeCollection(raw?: string | null): BlazeCollectionKey {
  const s = (raw ?? "").trim().toLowerCase();
  if (s.includes("classic") || s.includes("original") || s.includes("cream")) return "classic";
  if (s.includes("protein") || s.includes("pro") || s.includes("high")) return "protein";
  if (s.includes("vegan") || s.includes("dairy") || s.includes("plant")) return "vegan";
  return "all";
}

export function findBlazeProductByHandle(handle: string): BlazeFullProduct {
  const clean = handle.trim().toLowerCase();
  const exact = BLAZE_ALL_PRODUCTS.find((p) => p.handle.toLowerCase() === clean);
  if (exact) return exact;
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return BLAZE_ALL_PRODUCTS[hash % BLAZE_ALL_PRODUCTS.length] ?? BLAZE_ALL_PRODUCTS[0]!;
}

export { BLAZE_CART_THEME };
