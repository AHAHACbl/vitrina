/* ==========================================================================
   BORDERS (Raw) — Stage-1 Extracted Shopify Theme Data
   Source: https://borders-theme-main.myshopify.com/
   All assets self-hosted under /shopify-ref/borders/* and /fonts/borders/*
   ========================================================================== */

export interface BordersColorSwatch {
  name: string;
  hex: string;
}

export interface BordersProductItem {
  id: string;
  handle: string;
  title: string;
  price: string;
  compareAtPrice?: string;
  rating: string;
  badges: Array<{
    label: string;
    variant: "sale" | "soldout";
  }>;
  soldOut?: boolean;
  primaryImage: string;
  secondaryImage: string;
  sizes: string[];
  colors: BordersColorSwatch[];
  collectionHint: string;
}

export interface BordersHeroSlide {
  id: string;
  indexLabel: string;
  titleLines: [string, string];
  ctaLabel: string;
  ctaCollection: string;
  image: string;
  objectPosition: string;
  overlayOpacity: number;
}

export type BordersImageShape =
  | "arch-top"
  | "arch-right"
  | "arch-left"
  | "rounded"
  | "arch-bottom"
  | "circle";

export interface BordersCategoryTile {
  id: string;
  label: string;
  collectionHandle: string;
  image: string;
  shape: BordersImageShape;
}

export interface BordersExploreRow {
  id: string;
  title: string;
  count: string;
  collectionHandle: string;
  image: string;
}

export interface BordersPopularCategoryCard {
  id: string;
  title: string;
  collectionHandle: string;
  image: string;
  shape: BordersImageShape;
  objectPosition: string;
  overlayOpacity: number;
}

export interface BordersTestimonialItem {
  id: string;
  quote: string;
  fullQuote?: string;
  author: string;
  role: string;
  hasReadMore?: boolean;
}

export interface BordersValuePropItem {
  id: string;
  icon: "star" | "globe" | "shield" | "tag";
  title: string;
  body: string;
}

const IMG = (file: string) => `/shopify-ref/borders/${file}`;

export const BORDERS_STAGE1_DATA = {
  brandName: "BORDERS",
  storeTitle: "Borders Theme Raw",
  logo: {
    src: IMG("BORDERS_b7f7a30c-e1d2-4b02-b67d-c177c82a92d6_2be020.png"),
    alt: "BORDERS",
    width: 441,
    height: 74,
  },

  /* 1. Header & Navigation + Mega Menu + Search Drawer */
  header: {
    megaMenu: {
      triggerLabel: "Shop",
      columns: [
        {
          heading: "Autumn",
          links: [
            { label: "Knitwear", collection: "knitwear" },
            { label: "Embroidery", collection: "embroidery" },
            { label: "Outerwear", collection: "outerwear" },
            { label: "Accessories", collection: "accessories" },
            { label: "Bottoms", collection: "bottoms" },
          ],
        },
        {
          heading: "Summer",
          links: [
            { label: "T-Shirts", collection: "t-shirts" },
            { label: "Shirts", collection: "shirts" },
            { label: "Sweatshirts", collection: "sweatshirts" },
            { label: "Embroidery", collection: "embroidery" },
          ],
        },
      ],
      promos: [
        {
          title: "Vibrant Hues",
          ctaLabel: "Learn more",
          hrefType: "collection" as const,
          target: "new-arrivals",
          image: IMG("Rectangle_690_da9c00.jpg"),
          aspectRatio: "2 / 3",
        },
        {
          title: "'City Trail' AW 2025",
          ctaLabel: "Learn more",
          hrefType: "product" as const,
          target: "bomber-jacket",
          image: IMG("Mega_promo_1_f933a0d2-e1dd-4804-b058-67cb74be69c_c259e5.jpg"),
          aspectRatio: "1224 / 1480",
        },
      ],
    },
    topLinks: [
      { label: "New Arrivals", type: "collection" as const, target: "new-arrivals" },
      { label: "About Us", type: "page" as const, target: "about-us" },
      { label: "Contacts", type: "page" as const, target: "contact" },
      { label: "News", type: "page" as const, target: "news" },
    ],
    searchPopular: [
      { label: "Bottoms", collection: "bottoms" },
      { label: "Embroidery", collection: "embroidery" },
      { label: "Outerwear", collection: "outerwear" },
      { label: "Shirts", collection: "shirts" },
    ],
    mobileSocial: ["Discord", "Email", "Facebook", "Instagram"],
    currencies: [
      { code: "US", label: "United States", currency: "USD $" },
      { code: "EU", label: "European Union", currency: "EUR €" },
      { code: "DK", label: "Denmark", currency: "DKK kr" },
      { code: "GB", label: "United Kingdom", currency: "GBP £" },
    ],
    languages: [
      "English",
      "Deutsch",
      "Français",
      "Italiano",
      "Español",
      "Nederlands",
      "日本語",
      "Português (brasil)",
    ],
  },

  /* 5. Vertical Sticky Hero Slider (3 slides) */
  heroSlides: [
    {
      id: "hero-1",
      indexLabel: "1 / 3",
      titleLines: ["PUFFER", "JACKETS"],
      ctaLabel: "Go get it!",
      ctaCollection: "knitwear",
      image: IMG("hero3_borders_3e666a0a-3b2c-458d-8b9a-c9d341bebc_587c0c.jpg"),
      objectPosition: "58.87% 51.53%",
      overlayOpacity: 0,
    },
    {
      id: "hero-2",
      indexLabel: "2 / 3",
      titleLines: ["AZTEK", "PATTERNS"],
      ctaLabel: "VISIT COLLECTION",
      ctaCollection: "shirts",
      image: IMG("hero_borders_9ecac658-80cb-4ae6-b056-f1ec5ac6dbb_9ee620.jpg"),
      objectPosition: "70.73% 47.25%",
      overlayOpacity: 0,
    },
    {
      id: "hero-3",
      indexLabel: "3 / 3",
      titleLines: ["CREWNECK", "SWEATSHIRTS"],
      ctaLabel: "EXPLORE",
      ctaCollection: "outerwear",
      image: IMG("hero2_borders_e10616.jpg"),
      objectPosition: "61.13% 40.53%",
      overlayOpacity: 0,
    },
  ] satisfies BordersHeroSlide[],

  /* 6. Shop by category (6 shaped cards) */
  shopByCategory: {
    heading: "Shop by category",
    items: [
      {
        id: "cat-tshirts",
        label: "T-shirts",
        collectionHandle: "t-shirts",
        image: IMG("promo_new2_mob_b20346.jpg"),
        shape: "arch-top",
      },
      {
        id: "cat-jackets",
        label: "Jackets",
        collectionHandle: "outerwear",
        image: IMG("1_4c377697-3c5a-47a5-bdf3-1a31ad73bc93_477e14.jpg"),
        shape: "arch-right",
      },
      {
        id: "cat-pants",
        label: "Pants",
        collectionHandle: "bottoms",
        image: IMG("P04-1_388665.jpg"),
        shape: "arch-left",
      },
      {
        id: "cat-fleeces",
        label: "Fleeces",
        collectionHandle: "sweatshirts",
        image: IMG("P29-1_e8f7d6.jpg"),
        shape: "rounded",
      },
      {
        id: "cat-basics",
        label: "Basics",
        collectionHandle: "all",
        image: IMG("P17-1_556f2b.jpg"),
        shape: "arch-bottom",
      },
      {
        id: "cat-shirts",
        label: "Shirts",
        collectionHandle: "shirts",
        image: IMG("8_20437c.jpg"),
        shape: "circle",
      },
    ] satisfies BordersCategoryTile[],
  },

  /* 7. Rich Text Statement #1 (Dark Inverted) */
  statementDark: {
    beforeEmphasis:
      "REVOLUTION - A PROMINENT SCANDINAVIAN STREETWEAR BRAND, CONTINUING TO EMBRACE EVOLVING TRENDS WHILE STAYING TRUE TO ",
    emphasis: "ITS CORE",
    afterEmphasis: " IDENTITY AND HERITAGE.",
  },

  /* 8. Scrolling Text Marquee */
  marquee: {
    text: "FINAL AUTUMN SALE",
    ctaLabel: "GRAB IT!",
    ctaCollection: "on-sale",
  },

  /* 9. Featured Products (12 items, 4-col desktop grid) */
  featuredProducts: {
    heading: "Featured Products",
    ctaLabel: "View all products",
    ctaCollection: "all",
    products: [
      {
        id: "8750960836897",
        handle: "utility-overshirt-1",
        title: "Utility Overshirt",
        price: "$89.95",
        rating: "4.8",
        badges: [],
        primaryImage: IMG("P18-1_c99e813b-7c77-4012-b9f4-ffcf947f2380_98f105.jpg"),
        secondaryImage: IMG("P18-4-1_cd1b4a.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [
          { name: "Brown", hex: "#8B4513" },
          { name: "Dark Olive Green", hex: "#556B2F" },
          { name: "Dark grey", hex: "#5A5A5A" },
          { name: "Navy", hex: "#1B2A4A" },
        ],
        collectionHint: "shirts",
      },
      {
        id: "8751015526689",
        handle: "shirts",
        title: "Shirts",
        price: "$89.95",
        rating: "5.0",
        badges: [],
        primaryImage: IMG("P04-1_388665.jpg"),
        secondaryImage: IMG("P04-3_da68e8.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [
          { name: "Brown", hex: "#8B4513" },
          { name: "Dark Olive Green", hex: "#556B2F" },
          { name: "Dark grey", hex: "#5A5A5A" },
          { name: "Navy", hex: "#1B2A4A" },
        ],
        collectionHint: "shirts",
      },
      {
        id: "8750932820257",
        handle: "utility-overshirt",
        title: "Utility Overshirt",
        price: "$89.95",
        rating: "4.8",
        badges: [],
        primaryImage: IMG("P13-1_6be06b.jpg"),
        secondaryImage: IMG("P13-3_1944ea.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [
          { name: "Sandy Brown", hex: "#D29B6B" },
          { name: "Dark Olive Green", hex: "#556B2F" },
          { name: "Dark Grey", hex: "#5A5A5A" },
          { name: "Navy", hex: "#1B2A4A" },
        ],
        collectionHint: "shirts",
      },
      {
        id: "8751011234081",
        handle: "terry-cuban-shirt",
        title: "Terry Cuban Shirt",
        price: "$69.95",
        rating: "4.6",
        badges: [],
        primaryImage: IMG("P03-1_e20e05.jpg"),
        secondaryImage: IMG("P03-3_fb3f53.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [
          { name: "Light Green", hex: "#90C890" },
          { name: "Navy", hex: "#1B2A4A" },
          { name: "Brown", hex: "#8B4513" },
        ],
        collectionHint: "shirts",
      },
      {
        id: "8754452988193",
        handle: "loose-t-shirt-2",
        title: "Loose t-shirt",
        price: "$39.95",
        compareAtPrice: "$50.00",
        rating: "5.0",
        badges: [{ label: "-20%", variant: "sale" }],
        primaryImage: IMG("P21-1_9bb09e.jpg"),
        secondaryImage: IMG("P21-2_9b4a12.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [],
        collectionHint: "t-shirts",
      },
      {
        id: "8754972885281",
        handle: "loose-knit-cardigan",
        title: "Loose Knit Cardigan",
        price: "$99.95",
        compareAtPrice: "$135.00",
        rating: "4.8",
        badges: [{ label: "-26%", variant: "sale" }],
        primaryImage: IMG("P14-1_2a2623.jpg"),
        secondaryImage: IMG("P14-3_b81eb1.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [
          { name: "Olive", hex: "#6B7034" },
          { name: "Dark Grey", hex: "#4A4A4A" },
        ],
        collectionHint: "knitwear",
      },
      {
        id: "8751004778785",
        handle: "zipped-overshirt",
        title: "Zipped Overshirt",
        price: "$89.95",
        rating: "5.0",
        badges: [],
        primaryImage: IMG("P02-1_75f0fb.jpg"),
        secondaryImage: IMG("P02-3_537480.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [],
        collectionHint: "outerwear",
      },
      {
        id: "8751002026273",
        handle: "utility-overshirt-2",
        title: "Utility Overshirt",
        price: "$89.95",
        rating: "4.6",
        badges: [],
        primaryImage: IMG("P01-1_f957f9.jpg"),
        secondaryImage: IMG("P01-2_47ae63.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [],
        collectionHint: "shirts",
      },
      {
        id: "8794108756257",
        handle: "loose-knit-vest",
        title: "Loose Knit Vest",
        price: "$69.95",
        compareAtPrice: "$105.00",
        rating: "5.0",
        badges: [{ label: "-33%", variant: "sale" }],
        primaryImage: IMG("P38-1_ed4d39.jpg"),
        secondaryImage: IMG("P38-2_46eb99.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [],
        collectionHint: "knitwear",
      },
      {
        id: "8751044460833",
        handle: "bomber-jacket",
        title: "Bomber Jacket",
        price: "$169.95",
        compareAtPrice: "$200.00",
        rating: "5.0",
        soldOut: true,
        badges: [
          { label: "Sold Out", variant: "soldout" },
          { label: "-15%", variant: "sale" },
        ],
        primaryImage: IMG("P07-1_df48db.jpg"),
        secondaryImage: IMG("P07-2_fdcd06.jpg"),
        sizes: ["S", "M", "L", "XL"],
        colors: [],
        collectionHint: "outerwear",
      },
      {
        id: "8751038136609",
        handle: "overshirt-zip",
        title: "Overshirt Zip",
        price: "$139.95",
        rating: "4.8",
        badges: [],
        primaryImage: IMG("P05-1_d6bb92.jpg"),
        secondaryImage: IMG("P05-3_90a877.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [
          { name: "Khaki", hex: "#B8A882" },
          { name: "Dark Green", hex: "#1E4620" },
          { name: "Black", hex: "#151515" },
        ],
        collectionHint: "outerwear",
      },
      {
        id: "8752415899937",
        handle: "long-puffer-jacket",
        title: "Long Puffer Jacket",
        price: "$279.95",
        compareAtPrice: "$320.00",
        rating: "4.7",
        badges: [{ label: "-13%", variant: "sale" }],
        primaryImage: IMG("P01-1_490729cd-8d02-4280-a565-343b3a485dff_c3fe2c.jpg"),
        secondaryImage: IMG("P01-2_7bc78a72-358f-48c0-b08c-506c6f5a7d04_c7449f.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [],
        collectionHint: "outerwear",
      },
    ] satisfies BordersProductItem[],
  },

  /* 10. Explore Interactive Collection List */
  explore: {
    heading: "Explore",
    ctaLabel: "All Collections",
    rows: [
      {
        id: "exp-tshirts",
        title: "T-Shirts",
        count: "07",
        collectionHandle: "t-shirts",
        image: IMG("P20-1_c92627.jpg"),
      },
      {
        id: "exp-accessories",
        title: "Accessories",
        count: "05",
        collectionHandle: "accessories",
        image: IMG("P08-1_02faed.jpg"),
      },
      {
        id: "exp-shirts",
        title: "Shirts",
        count: "07",
        collectionHandle: "shirts",
        image: IMG("8_20437c.jpg"),
      },
      {
        id: "exp-outerwear",
        title: "Outerwear",
        count: "25",
        collectionHandle: "outerwear",
        image: IMG("4_f09d67.jpg"),
      },
      {
        id: "exp-bottoms",
        title: "Bottoms",
        count: "05",
        collectionHandle: "bottoms",
        image: IMG("P24-6_254a50.jpg"),
      },
      {
        id: "exp-sweatshirts",
        title: "Sweatshirts",
        count: "04",
        collectionHandle: "sweatshirts",
        image: IMG("P32-2_c52314.jpg"),
      },
    ] satisfies BordersExploreRow[],
  },

  /* 11. Popular Categories (3 shaped promo cards) */
  popularCategories: {
    heading: "Popular Categories",
    cards: [
      {
        id: "pop-knitwear",
        title: "KNITWEAR",
        collectionHandle: "knitwear",
        image: IMG("image_119_5007c0.jpg"),
        shape: "arch-top",
        objectPosition: "50.45% 4.25%",
        overlayOpacity: 0.2,
      },
      {
        id: "pop-beanies",
        title: "BENIES",
        collectionHandle: "knitwear",
        image: IMG("promo222_0c8a35.jpg"),
        shape: "arch-right",
        objectPosition: "50.81% 97.5%",
        overlayOpacity: 0.18,
      },
      {
        id: "pop-accessories",
        title: "ACCESSORIES",
        collectionHandle: "accessories",
        image: IMG("P33-1_19fd68.jpg"),
        shape: "rounded",
        objectPosition: "50% 50%",
        overlayOpacity: 0.3,
      },
    ] satisfies BordersPopularCategoryCard[],
  },

  /* 12. Rich Text Statement #2 (Yellow) */
  statementLight: {
    beforeEmphasis: "SITUATED IN JUTLAND, DENMARK, ",
    emphasis: "REVOLUTION",
    afterEmphasis:
      " HAVE BEEN MAKING CONSCIOUS STREETWEAR BASED ON A SLOW FASHION PRINCIPLE SINCE 1995.",
  },

  /* 13. On Sale! Horizontal Product Slider (8 items) */
  onSaleProducts: {
    heading: "On Sale!",
    ctaLabel: "View all products",
    ctaCollection: "on-sale",
    products: [
      {
        id: "8751044460833",
        handle: "bomber-jacket",
        title: "Bomber Jacket",
        price: "$169.95",
        compareAtPrice: "$200.00",
        rating: "5.0",
        soldOut: true,
        badges: [
          { label: "Sold Out", variant: "soldout" },
          { label: "-15%", variant: "sale" },
        ],
        primaryImage: IMG("P07-1_df48db.jpg"),
        secondaryImage: IMG("P07-2_fdcd06.jpg"),
        sizes: ["S", "M", "L", "XL"],
        colors: [],
        collectionHint: "outerwear",
      },
      {
        id: "8754668568865",
        handle: "loose-crewneck",
        title: "Loose Crewneck",
        price: "$89.95",
        compareAtPrice: "$120.00",
        rating: "5.0",
        badges: [{ label: "-25%", variant: "sale" }],
        primaryImage: IMG("P29-1_e8f7d6.jpg"),
        secondaryImage: IMG("P29-3_fab569.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [{ name: "Khaki", hex: "#B8A882" }],
        collectionHint: "sweatshirts",
      },
      {
        id: "8752415899937",
        handle: "long-puffer-jacket",
        title: "Long Puffer Jacket",
        price: "$279.95",
        compareAtPrice: "$320.00",
        rating: "4.7",
        badges: [{ label: "-13%", variant: "sale" }],
        primaryImage: IMG("P01-1_490729cd-8d02-4280-a565-343b3a485dff_c3fe2c.jpg"),
        secondaryImage: IMG("P01-2_7bc78a72-358f-48c0-b08c-506c6f5a7d04_c7449f.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [],
        collectionHint: "outerwear",
      },
      {
        id: "8754625937697",
        handle: "terry-shorts",
        title: "Terry Shorts",
        price: "$49.95",
        compareAtPrice: "$65.00",
        rating: "4.8",
        badges: [{ label: "-23%", variant: "sale" }],
        primaryImage: IMG("P27-5_2cd5a0.jpg"),
        secondaryImage: IMG("P27-2_3f0d2d.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [
          { name: "Orange", hex: "#E07020" },
          { name: "Navy", hex: "#1B2A4A" },
          { name: "Light Green", hex: "#90C890" },
        ],
        collectionHint: "bottoms",
      },
      {
        id: "8750916043041",
        handle: "fisherman-beanie",
        title: "Fisherman Beanie",
        price: "$29.95",
        rating: "4.8",
        badges: [{ label: "On Sale", variant: "sale" }],
        primaryImage: IMG("P18-1_4b49d7.jpg"),
        secondaryImage: IMG("P18-2_a02daf.jpg"),
        sizes: [],
        colors: [
          { name: "Black", hex: "#151515" },
          { name: "Navy", hex: "#1B2A4A" },
          { name: "Azure", hex: "#4D8EC8" },
          { name: "Grey", hex: "#8A8A8A" },
        ],
        collectionHint: "accessories",
      },
      {
        id: "8751046754593",
        handle: "brand-sock",
        title: "Brand Sock",
        price: "$10.00",
        compareAtPrice: "$15.00",
        rating: "4.8",
        badges: [{ label: "-33%", variant: "sale" }],
        primaryImage: IMG("P08-3_f085e836-7f5f-48f7-a358-a0c5f036f975_ab0ab4.jpg"),
        secondaryImage: IMG("P08-4_f7a10cb2-6edf-4427-a1d2-67b37613cbd3_cca0a2.jpg"),
        sizes: [],
        colors: [],
        collectionHint: "accessories",
      },
      {
        id: "8752590979361",
        handle: "regular-t-shirt",
        title: "Regular T-shirt",
        price: "$39.95",
        compareAtPrice: "$50.00",
        rating: "5.0",
        badges: [{ label: "-20%", variant: "sale" }],
        primaryImage: IMG("P16-4_4e0f6e.jpg"),
        secondaryImage: IMG("P16-3_8e86cd.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [
          { name: "Purple", hex: "#6A3A8A" },
          { name: "Navy", hex: "#1B2A4A" },
          { name: "Light Green", hex: "#90C890" },
        ],
        collectionHint: "t-shirts",
      },
      {
        id: "8754521538849",
        handle: "casual-trousers-herr",
        title: "Casual Trousers Herr",
        price: "$89.95",
        compareAtPrice: "$125.00",
        rating: "5.0",
        badges: [{ label: "-28%", variant: "sale" }],
        primaryImage: IMG("P24-1_d84a27.jpg"),
        secondaryImage: IMG("P24-2_440a7e.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [
          { name: "Light Brown", hex: "#A8825E" },
          { name: "Navy", hex: "#1B2A4A" },
          { name: "Dark Grey", hex: "#4A4A4A" },
        ],
        collectionHint: "bottoms",
      },
    ] satisfies BordersProductItem[],
  },

  /* 14. Split Dark Editorial Feature (By REVOLUTION) */
  editorialSplit: {
    eyebrowPrefix: "By ",
    eyebrowBrand: "REVOLUTION",
    headline:
      "THE NEW FALL COLLECTION IS FOCUSED ON DURABILITY AND FUNCTIONALITY IN BOTH DAILY LIFE AND NATURE ADVENTURES.",
    ctaLabel: "Learn more",
    image: IMG("hwwhh_d088b9.jpg"),
  },

  /* 15. Goes Well Together — Shop The Look */
  shopTheLook: {
    heading: "Goes Well Together",
    overlayHeading: "MIX & MATCH",
    image: IMG("Rectangle_690_da9c00.jpg"),
    ctaLabel: "BUY ALL",
    products: [
      {
        id: "8754668568865",
        handle: "loose-crewneck",
        title: "Loose Crewneck",
        price: "$89.95",
        compareAtPrice: "$120.00",
        rating: "5.0",
        badges: [{ label: "-25%", variant: "sale" }],
        primaryImage: IMG("P29-1_e8f7d6.jpg"),
        secondaryImage: IMG("P29-3_fab569.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [{ name: "Khaki", hex: "#B8A882" }],
        collectionHint: "sweatshirts",
      },
      {
        id: "8754674106657",
        handle: "loose-crewneck-2",
        title: "Loose Crewneck",
        price: "$89.95",
        rating: "5.0",
        badges: [],
        primaryImage: IMG("P31-1_b5dd7d.jpg"),
        secondaryImage: IMG("P31-4_fe7c5a.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [{ name: "Grey", hex: "#8A8A8A" }],
        collectionHint: "sweatshirts",
      },
      {
        id: "8751044460833",
        handle: "bomber-jacket",
        title: "Bomber Jacket",
        price: "$169.95",
        compareAtPrice: "$200.00",
        rating: "5.0",
        soldOut: true,
        badges: [
          { label: "Sold Out", variant: "soldout" },
          { label: "-15%", variant: "sale" },
        ],
        primaryImage: IMG("P07-1_df48db.jpg"),
        secondaryImage: IMG("P07-2_fdcd06.jpg"),
        sizes: ["S", "M", "L", "XL"],
        colors: [],
        collectionHint: "outerwear",
      },
      {
        id: "8751038136609",
        handle: "overshirt-zip",
        title: "Overshirt Zip",
        price: "$139.95",
        rating: "4.8",
        badges: [],
        primaryImage: IMG("P05-1_d6bb92.jpg"),
        secondaryImage: IMG("P05-3_90a877.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [
          { name: "Khaki", hex: "#B8A882" },
          { name: "Dark Green", hex: "#1E4620" },
          { name: "Black", hex: "#151515" },
        ],
        collectionHint: "outerwear",
      },
      {
        id: "8752415899937",
        handle: "long-puffer-jacket",
        title: "Long Puffer Jacket",
        price: "$279.95",
        compareAtPrice: "$320.00",
        rating: "4.7",
        badges: [{ label: "-13%", variant: "sale" }],
        primaryImage: IMG("P01-1_490729cd-8d02-4280-a565-343b3a485dff_c3fe2c.jpg"),
        secondaryImage: IMG("P01-2_7bc78a72-358f-48c0-b08c-506c6f5a7d04_c7449f.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [],
        collectionHint: "outerwear",
      },
      {
        id: "8751015526689",
        handle: "shirts",
        title: "Shirts",
        price: "$89.95",
        rating: "5.0",
        badges: [],
        primaryImage: IMG("P04-1_388665.jpg"),
        secondaryImage: IMG("P04-3_da68e8.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [
          { name: "Brown", hex: "#8B4513" },
          { name: "Dark Olive Green", hex: "#556B2F" },
          { name: "Dark grey", hex: "#5A5A5A" },
          { name: "Navy", hex: "#1B2A4A" },
        ],
        collectionHint: "shirts",
      },
      {
        id: "8751011234081",
        handle: "terry-cuban-shirt",
        title: "Terry Cuban Shirt",
        price: "$69.95",
        rating: "4.6",
        badges: [],
        primaryImage: IMG("P03-1_e20e05.jpg"),
        secondaryImage: IMG("P03-3_fb3f53.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [
          { name: "Light Green", hex: "#90C890" },
          { name: "Navy", hex: "#1B2A4A" },
          { name: "Brown", hex: "#8B4513" },
        ],
        collectionHint: "shirts",
      },
      {
        id: "8754436833569",
        handle: "loose-t-shirt-1",
        title: "Loose t-shirt",
        price: "$39.95",
        compareAtPrice: "$50.00",
        rating: "4.7",
        badges: [{ label: "-20%", variant: "sale" }],
        primaryImage: IMG("P17-1_556f2b.jpg"),
        secondaryImage: IMG("P17-2_142a68.jpg"),
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: [
          { name: "Light Green", hex: "#90C890" },
          { name: "White", hex: "#F7F7F5" },
        ],
        collectionHint: "t-shirts",
      },
    ] satisfies BordersProductItem[],
  },

  /* 16. Testimonials Slider ("What They Say") */
  testimonials: {
    heading: "What They Say",
    items: [
      {
        id: "t-1",
        quote:
          "“This is really amazing shop, super smooth buying experience but it has a small issue, I get a discount even if I don’t want it!”",
        author: "JOHN SMITH",
        role: "Amazing Creator",
      },
      {
        id: "t-2",
        quote:
          "“I recently had the pleasure of shopping at RAW, and I must say it was a fantastic experience from start to finish. I couldn't be happier with the quality of their products and the overall shopping...",
        fullQuote:
          "“I recently had the pleasure of shopping at RAW, and I must say it was a fantastic experience from start to finish. I couldn't be happier with the quality of their products and the overall shopping experience — heavyweight fabrics, clean Scandinavian cuts, and lightning-fast delivery.”",
        author: "SAM HILL",
        role: "Smart Developer",
        hasReadMore: true,
      },
      {
        id: "t-3",
        quote:
          "An extraordinary opportunity to work with some amazing people in some really incredible jobs!",
        author: "JANE SUSAN",
        role: "Hapiness Hero",
      },
      {
        id: "t-4",
        quote:
          "Add customer reviews and testimonials to showcase your store's happy customers.",
        author: "Author",
        role: "Customer",
      },
      {
        id: "t-5",
        quote:
          "Add customer reviews and testimonials to showcase your store's happy customers.",
        author: "Author",
        role: "Customer",
      },
    ] satisfies BordersTestimonialItem[],
  },

  /* 17. Full-Bleed RAW Graphic Banner */
  rawBanner: {
    image: IMG("RAW_ead7c7b4-d33d-4756-80bf-d86624ddcdd2_f2a616.png"),
    alt: "RAW",
  },

  /* 18. Newsletter Banner (Dark) */
  newsletter: {
    heading: "HEY YOU! JOIN US NOW!",
    placeholder: "Enter your email",
    helper: "Be the first to know about new collections and exclusive offers.",
  },

  /* 19. 4-Column Text With Icons (Dark) */
  valueProps: [
    {
      id: "vp-1",
      icon: "star",
      title: "Conscious Organization",
      body: "We feel immensely responsible and morally obligated when it comes to the social and environmental areas our business influences.",
    },
    {
      id: "vp-2",
      icon: "globe",
      title: "Ethical Production",
      body: "Our overall design goal is to create longlasting products - both in terms of expression and durability.",
    },
    {
      id: "vp-3",
      icon: "shield",
      title: "Sustainable Assortment",
      body: "We address organic and/or recycled fibers used at factories, which has perfect working conditions.",
    },
    {
      id: "vp-4",
      icon: "tag",
      title: "Scandinavian Streetwear",
      body: "Revolution continues to explore trends while holding on to the core identity and heritage of the brand.",
    },
  ] satisfies BordersValuePropItem[],

  /* 20. Rotating Lookbook Images (8 images) */
  rotatingImages: [
    IMG("1_9e3ebe.jpg"),
    IMG("5_d68e8c.jpg"),
    IMG("4_f09d67.jpg"),
    IMG("2_cf07fe.jpg"),
    IMG("3_75b39e.jpg"),
    IMG("8_20437c.jpg"),
    IMG("7_f8c19c.jpg"),
    IMG("6_945f1d.jpg"),
  ],

  /* 21. Huge Social Pill Buttons (Dark) */
  socialButtons: [
    "Instagram",
    "Facebook",
    "Tik Tok",
    "Youtube",
    "Pinterest",
    "linkedIn",
  ],

  /* 22 & 23. Bordered Footer + Bottom Bar (Dark) */
  footer: {
    infoHeading: "Information",
    quickLinksHeading: "Quick Links",
    quickLinks: [
      { label: "Embroidery", collection: "embroidery" },
      { label: "Accessories", collection: "accessories" },
      { label: "Knitwear", collection: "knitwear" },
      { label: "Outerwear", collection: "outerwear" },
      { label: "Shirts", collection: "shirts" },
    ],
    socialHeading: "Follow us on social media",
    socialLinks: ["Discord", "Email", "Facebook", "Instagram"],
    paymentHeading: "Supported payment methods",
    copyrightText: "Copyright © 2026 Borders Theme Raw.",
    poweredBy: "Powered by Shopify",
  },

  /* Cart Drawer Spotlight (Section 03) */
  cartSpotlight: {
    label: "NEW PRODUCT",
    title: "Fisherman Beanie",
    handle: "fisherman-beanie",
    price: "On Sale from $29.95",
    image: IMG("P36-1_e80379.jpg"),
  },

  /* Editorial News Posts for /pages/news */
  newsPosts: [
    {
      id: "news-1",
      tag: "AW 2025 Lookbook",
      date: "October 14, 2025",
      title: "'City Trail' AW 2025 — Built for Nordic Weather",
      excerpt:
        "Weatherproof recycled nylon puffers, brushed heavyweight overshirts, and organic cotton fleece engineered in Jutland.",
      image: IMG("Mega_promo_1_f933a0d2-e1dd-4804-b058-67cb74be69c_c259e5.jpg"),
      collection: "outerwear",
    },
    {
      id: "news-2",
      tag: "Slow Fashion",
      date: "September 28, 2025",
      title: "Organic & Recycled Fibers: Inside Our 1995 Heritage",
      excerpt:
        "How Revolution crafts long-lasting streetwear silhouettes with audited partner mills and zero seasonal waste.",
      image: IMG("hwwhh_d088b9.jpg"),
      collection: "knitwear",
    },
    {
      id: "news-3",
      tag: "Styling Edit",
      date: "September 09, 2025",
      title: "Mix & Match — Layering Overshirts Over Heavy Terry",
      excerpt:
        "Six effortless combinations pairing our relaxed utility overshirts with heavyweight crewneck sweatshirts and loose tees.",
      image: IMG("Rectangle_690_da9c00.jpg"),
      collection: "shirts",
    },
  ],
};
