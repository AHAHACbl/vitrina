import type { BlazeFeatureIconKind } from "./blazeIcons";

export interface BlazeProductFeature {
  icon: BlazeFeatureIconKind;
  label: string;
}

export interface BlazeProductCardItem {
  handle: string;
  title: string;
  image: string;
  price: string;
  fromPrice?: boolean;
  compareAtPrice?: string;
  saveBadge?: string;
  onSale?: boolean;
  features: BlazeProductFeature[];
}

export interface BlazeHeroSlide {
  id: string;
  eyebrow: string;
  heading: string;
  ctaLabel: string;
  image: string;
  objectPosition?: string;
}

export interface BlazeIwtPanel {
  id: string;
  scheme: "bz-scheme-5" | "bz-scheme-3" | "bz-scheme-4";
  subheading: string;
  heading: string;
  inlineText: string;
  ctaLabel: string;
  collectionSlug: "classic" | "vegan" | "protein";
  image: string;
  maskShape: "stacked-ovals" | "tilted-ovals" | "pebble";
  circularStickerPos: "top-right" | "top-left" | "bottom-right";
  stickers: Array<{
    text: string;
    shape: "cloud" | "ellipse";
    colorType: "type-1" | "type-2" | "type-3";
    x: string;
    y: string;
    angle: string;
  }>;
}

export interface BlazeTestimonialSlide {
  id: string;
  video: string;
  poster: string;
  authorHandle: string;
  followers: string;
  quote: string;
  productHandle: string;
  productTitle: string;
  productImage: string;
  productPrice: string;
  productFrom?: boolean;
  productCompareAt?: string;
}

export interface BlazeMediaTabItem {
  id: string;
  icon: BlazeFeatureIconKind;
  title: string;
  description: string;
  image: string;
  maskShape: "pebble" | "butterfly" | "scallop" | "stacked-ovals";
}

export interface BlazeHotspotItem {
  id: string;
  x: string;
  y: string;
  cardSide: "right" | "left";
  icon: BlazeFeatureIconKind;
  title: string;
  description: string;
  productHandle: string;
}

export interface BlazeBlogPost {
  slug: string;
  tag: string;
  title: string;
  excerpt: string;
  image: string;
  readTime: string;
  fullText: string[];
}

export interface BlazeSocialPost {
  id: string;
  image: string;
  caption: string;
  handle: string;
  followers: string;
}

export const BLAZE_CART_THEME = {
  brandName: "Blaze",
  currencySymbol: "$",
  headingFont: '"Blaze Climate Crisis", "Climate Crisis", sans-serif',
  bodyFont: '"Blaze Mona Sans", "Mona Sans", sans-serif',
  bg: "#fbf6e3",
  surface: "#eee9d8",
  fg: "#0d3f48",
  accent: "#ffde5f",
  accentFg: "#0d3f48",
  border: "#d4d4c4",
  radius: "16px",
} as const;

export const BLAZE_STAGE1_DATA = {
  announcement: {
    text: "Buy any 3 products and save 20%",
    linkLabel: "Shop Now",
  },
  header: {
    logoDark: "/shopify-ref/blaze/logo-dark_8628a7.svg",
    logoLight: "/shopify-ref/blaze/logo_d11bfe.svg",
    circleDecor: "/shopify-ref/blaze/section--circle-decor_abbe23.svg",
    megaDefaultImage: "/shopify-ref/blaze/00-default_efe19e.jpg",
    megaLinks: [
      {
        key: "all",
        label: "All Products",
        hrefType: "catalog" as const,
        image: "/shopify-ref/blaze/01-all-products_4d1da1.jpg",
      },
      {
        key: "collections",
        label: "Collections",
        hrefType: "collections" as const,
        image: "/shopify-ref/blaze/02-collections_4da1f2.jpg",
        children: [
          { label: "View All", slug: "all" },
          { label: "Original", slug: "classic" },
          { label: "High Protein", slug: "protein" },
          { label: "Dairy Free", slug: "vegan" },
        ],
      },
      {
        key: "blog",
        label: "Blog",
        hrefType: "blog" as const,
        image: "/shopify-ref/blaze/03-blog_fa9cbb.jpg",
      },
      {
        key: "features",
        label: "Features",
        hrefType: "features" as const,
        image: "/shopify-ref/blaze/04-features_d6b320.jpg",
      },
    ],
  },
  heroSlides: [
    {
      id: "hero-1",
      eyebrow: "Made in United States",
      heading: "Get Healthy the Joyful Way",
      ctaLabel: "View Products",
      image: "/shopify-ref/blaze/01-hero_253f65.jpg",
      objectPosition: "25.6% 34.9%",
    },
    {
      id: "hero-2",
      eyebrow: "Made in United States",
      heading: "Date Night Needs Two Pints",
      ctaLabel: "View Products",
      image: "/shopify-ref/blaze/02-hero_9b1183.jpg",
      objectPosition: "50% 45%",
    },
    {
      id: "hero-3",
      eyebrow: "Made in United States",
      heading: "Win the Set Then Win Dessert",
      ctaLabel: "View Products",
      image: "/shopify-ref/blaze/03-hero_03a642.jpg",
      objectPosition: "31.4% 20.6%",
    },
  ] as BlazeHeroSlide[],
  brands: {
    heading: "As Featured In",
    logos: [
      { id: "l1", src: "/shopify-ref/blaze/logo-1_606b0a.png", alt: "Featured partner 1" },
      { id: "l2", src: "/shopify-ref/blaze/logo-2_a79a1e.png", alt: "Featured partner 2" },
      { id: "l3", src: "/shopify-ref/blaze/logo-3_f4ebb8.png", alt: "Featured partner 3" },
      { id: "l4", src: "/shopify-ref/blaze/logo-4_b73b7e.png", alt: "Featured partner 4" },
    ],
  },
  popularProducts: {
    heading: "Crowd-Pleaser",
    items: [
      {
        handle: "wild-strawberry-chill",
        title: "Wild Strawberry Chill",
        image: "/shopify-ref/blaze/1_481bb872-ee88-4fa3-b6b2-614f34701d00_295b10.webp",
        price: "$10.50",
        fromPrice: true,
        compareAtPrice: "$13.13",
        saveBadge: "Save 20%",
        onSale: true,
        features: [
          { icon: "kcal", label: "125 kcal / pint" },
          { icon: "leaf", label: "Dairy Free" },
          { icon: "noSugar", label: "No Added Sugar" },
        ],
      },
      {
        handle: "cinna-buns-of-steel",
        title: "Cinna-Buns of Steel",
        image: "/shopify-ref/blaze/1_6ac05608-365a-4f4d-8460-dd9633d19c37_fa5307.webp",
        price: "$12.00",
        features: [
          { icon: "protein", label: "42g Protein" },
          { icon: "kcal", label: "212 kcal / pint" },
          { icon: "noSugar", label: "No Added Sugar" },
        ],
      },
      {
        handle: "minty-coco-shiver",
        title: "Minty Coco Shiver",
        image: "/shopify-ref/blaze/1_35de7b6e-5f7b-443e-915b-484a6ac901d1_d108b2.webp",
        price: "$10.49",
        features: [
          { icon: "kcal", label: "130 kcal / pint" },
          { icon: "leaf", label: "Dairy Free" },
          { icon: "noSugar", label: "No Added Sugar" },
        ],
      },
      {
        handle: "pistachio-plot-twist",
        title: "Pistachio Plot Twist",
        image: "/shopify-ref/blaze/1_4e906f66-9d9c-4b69-9887-a19f0d339ff2_962cd0.webp",
        price: "$10.99",
        fromPrice: true,
        features: [
          { icon: "kcal", label: "387 kcal / pint" },
          { icon: "nuts", label: "Roasted Nuts" },
          { icon: "glutenFree", label: "Gluten Free" },
        ],
      },
      {
        handle: "pro-flare",
        title: "Pro-Flare",
        image: "/shopify-ref/blaze/1_59a0e139-501b-4a79-ab01-02d7d4cf481a_6a45b8.webp",
        price: "$12.00",
        compareAtPrice: "$15.00",
        saveBadge: "Save 20%",
        onSale: true,
        features: [
          { icon: "protein", label: "36g Protein" },
          { icon: "kcal", label: "192 kcal / pint" },
          { icon: "glutenFree", label: "Gluten Free" },
        ],
      },
      {
        handle: "sweet-salty-drama",
        title: "Sweet & Salty Drama",
        image: "/shopify-ref/blaze/1_fc53ea44-3f7d-4553-b3f5-1a8ff978561f_75e3ea.webp",
        price: "$9.00",
        fromPrice: true,
        compareAtPrice: "$11.25",
        saveBadge: "Save 20%",
        onSale: true,
        features: [
          { icon: "kcal", label: "395 kcal / pint" },
          { icon: "glutenFree", label: "Gluten Free" },
          { icon: "noSugar", label: "No Added Sugar" },
        ],
      },
      {
        handle: "vanilla-crush",
        title: "Vanilla Crush",
        image: "/shopify-ref/blaze/1_b2020af7-636e-4e33-a455-5cb2b4010764_83840b.webp",
        price: "$8.90",
        fromPrice: true,
        compareAtPrice: "$11.13",
        saveBadge: "Save 20%",
        onSale: true,
        features: [
          { icon: "kcal", label: "370 kcal / pint" },
          { icon: "glutenFree", label: "Gluten Free" },
          { icon: "noSugar", label: "No Added Sugar" },
        ],
      },
    ] as BlazeProductCardItem[],
  },
  imageWithTextPanels: [
    {
      id: "iwt-cream",
      scheme: "bz-scheme-5",
      subheading: "Pure Sweet Pleasure",
      heading: "100% Cream",
      inlineText: "Smooth, soft, and dangerously good",
      ctaLabel: "Shop Collection",
      collectionSlug: "classic",
      image: "/shopify-ref/blaze/01-collection_272c1e.jpg",
      maskShape: "stacked-ovals",
      circularStickerPos: "top-right",
      stickers: [
        { text: "No Sugar", shape: "cloud", colorType: "type-1", x: "10%", y: "48%", angle: "-14deg" },
        { text: "Gluten free", shape: "ellipse", colorType: "type-2", x: "86%", y: "98%", angle: "8deg" },
      ],
    },
    {
      id: "iwt-dairy-free",
      scheme: "bz-scheme-3",
      subheading: "Naturally Delicious",
      heading: "Dairy free",
      inlineText: "Smooth, soft, and dangerously good",
      ctaLabel: "Shop Collection",
      collectionSlug: "vegan",
      image: "/shopify-ref/blaze/02-collection_3bd79c.jpg",
      maskShape: "tilted-ovals",
      circularStickerPos: "top-left",
      stickers: [
        { text: "Vegan", shape: "cloud", colorType: "type-3", x: "14%", y: "66%", angle: "-14deg" },
        { text: "PURE JOY", shape: "ellipse", colorType: "type-2", x: "84%", y: "58%", angle: "16deg" },
      ],
    },
    {
      id: "iwt-protein",
      scheme: "bz-scheme-4",
      subheading: "Fuel Your Day",
      heading: "High protein",
      inlineText: "Smooth, soft, and dangerously good",
      ctaLabel: "Shop Collection",
      collectionSlug: "protein",
      image: "/shopify-ref/blaze/03-collection_487c3c.jpg",
      maskShape: "pebble",
      circularStickerPos: "bottom-right",
      stickers: [
        { text: "STAY STRONG", shape: "ellipse", colorType: "type-3", x: "14%", y: "98%", angle: "-14deg" },
        { text: "no Sugar", shape: "cloud", colorType: "type-1", x: "86%", y: "42%", angle: "16deg" },
      ],
    },
  ] as BlazeIwtPanel[],
  comparison: {
    subheading: "94% Come Back for More",
    heading: "See the difference",
    blazeLogo: "/shopify-ref/blaze/111Vector_6bbb2b.svg",
    rows: ["Protein", "Gluten-free", "Sugar-free", "Calories"],
    columns: [
      {
        name: "Blaze",
        featured: true,
        badge: "Best choice",
        values: ["8g", true, true, "100 kcal"] as Array<string | boolean>,
      },
      {
        name: "Classic Ice Cream",
        featured: false,
        values: ["3g", false, false, "250 kcal"] as Array<string | boolean>,
      },
      {
        name: "Other Desserts",
        featured: false,
        values: ["2g", false, false, "300 kcal"] as Array<string | boolean>,
      },
    ],
  },
  benefits: {
    image: "/shopify-ref/blaze/benefits_af9e09.jpg",
    sticker: "/shopify-ref/blaze/section--circle-decor_abbe23.svg",
    stats: [
      { value: "120", label: "kcal per serving" },
      { value: "0", label: "added sugar" },
      { value: "8", label: "grams of protein" },
    ],
  },
  mediaTestimonials: {
    badgeText: "Loved by 1,000+ Ice Cream lovers",
    avatars: [
      "/shopify-ref/blaze/avatar_1b7ecf.png",
      "/shopify-ref/blaze/avatar-1_e1ace4.png",
      "/shopify-ref/blaze/avatar-2_9e7e80.png",
      "/shopify-ref/blaze/avatar-3_61f926.png",
    ],
    headingAccent: "Love",
    headingRest: "at First Scoop",
    subtitle: "Tag #Blaze and show off your flavor",
    slides: [
      {
        id: "vid-1",
        video: "/shopify-ref/blaze/40af67ff89564e6389de56c54aa10b2d.HD-1080p-7.2Mbp_caa6e3.mp4",
        poster: "/shopify-ref/blaze/40af67ff89564e6389de56c54aa10b2d.thumbnail.00000_367a95.jpg",
        authorHandle: "@maya_lifts",
        followers: "1.45M Followers",
        quote:
          "Ate the whole pint after leg day and still hit my protein goal. Tastes like a cookie dough shake from a late-night diner 🍪 #ScoopLoud",
        productHandle: "pro-flare",
        productTitle: "Pro-Flare",
        productImage: "/shopify-ref/blaze/1_59a0e139-501b-4a79-ab01-02d7d4cf481a_6a45b8.webp",
        productPrice: "$12.00",
        productCompareAt: "$15.00",
      },
      {
        id: "vid-2",
        video: "/shopify-ref/blaze/d269dc7b9be34ba6904c2015c5b76be0.HD-1080p-7.2Mbp_efa0f5.mp4",
        poster: "/shopify-ref/blaze/d269dc7b9be34ba6904c2015c5b76be0.thumbnail.00000_1b5154.jpg",
        authorHandle: "@plantbased_jo",
        followers: "820K Followers",
        quote:
          "Plant-based for six years and I’d forgotten ice cream could be this creamy. The strawberry swirl tastes like real jam, not candy 🍓 #ScoopLoud",
        productHandle: "berry-crush-on",
        productTitle: "Berry Crush-On",
        productImage: "/shopify-ref/blaze/1_f7f6d83c-9f05-4cc8-820f-5b07d8c364fc_5ae4b0.webp",
        productPrice: "$10.00",
        productFrom: true,
      },
      {
        id: "vid-3",
        video: "/shopify-ref/blaze/a82655e86fc341f895569b1ba2fc0e20.HD-1080p-7.2Mbp_14ffae.mp4",
        poster: "/shopify-ref/blaze/a82655e86fc341f895569b1ba2fc0e20.thumbnail.00000_ae7d10.jpg",
        authorHandle: "@runwithtess",
        followers: "430K Followers",
        quote:
          "My Sunday ritual now: 10K run, cold shower, then fudge straight from the tub. Thick enough to stand a spoon in, honestly 🍫 #ScoopLoud",
        productHandle: "minty-coco-shiver",
        productTitle: "Minty Coco Shiver",
        productImage: "/shopify-ref/blaze/1_35de7b6e-5f7b-443e-915b-484a6ac901d1_d108b2.webp",
        productPrice: "$10.49",
      },
      {
        id: "vid-4",
        video: "/shopify-ref/blaze/e4e8b6a6832f4b969344224ded2b4dae.HD-1080p-7.2Mbp_ff1600.mp4",
        poster: "/shopify-ref/blaze/e4e8b6a6832f4b969344224ded2b4dae.thumbnail.00000_3a8de4.jpg",
        authorHandle: "@coachdre_",
        followers: "100K Followers",
        quote:
          "I tell my clients to keep this in the freezer. Crunchy caramel bits, real cream, and it keeps me full until dinner 💪 #ScoopLoud",
        productHandle: "blueberry-pro-boost",
        productTitle: "Blueberry Pro-Boost",
        productImage: "/shopify-ref/blaze/1_246756cf-b200-4028-9cc4-012491f8328b_432193.webp",
        productPrice: "$11.00",
        productFrom: true,
      },
      {
        id: "vid-5",
        video: "/shopify-ref/blaze/1466210d50a64d28a02ca2c434ba6156.HD-1080p-7.2Mbp_292ca6.mp4",
        poster: "/shopify-ref/blaze/1466210d50a64d28a02ca2c434ba6156.thumbnail.00000_82bdf7.jpg",
        authorHandle: "@sundaysnacker",
        followers: "180K Followers",
        quote:
          "Bought one pint to try, came back for a box of three. The vanilla has real bean flecks and none of that weird sweetener aftertaste ✨ #ScoopLoud",
        productHandle: "cinna-buns-of-steel",
        productTitle: "Cinna-Buns of Steel",
        productImage: "/shopify-ref/blaze/1_6ac05608-365a-4f4d-8460-dd9633d19c37_fa5307.webp",
        productPrice: "$12.00",
      },
    ] as BlazeTestimonialSlide[],
  },
  mediaTabs: {
    ratingValue: "4.9/5",
    ratingText: "10,000+ Happy Customers",
    tabs: [
      {
        id: "lactose-free",
        icon: "leaf",
        title: "Lactose Free",
        description:
          "We add lactase to real Vermont cream, so you get the full dairy richness without the bloat afterward.",
        image: "/shopify-ref/blaze/01-media-tab_506110.jpg",
        maskShape: "pebble",
      },
      {
        id: "gluten-free",
        icon: "glutenFree",
        title: "Gluten Free",
        description: "Even our cookie dough bites are made with rice flour, not wheat.",
        image: "/shopify-ref/blaze/02-media-tab_d211d3.jpg",
        maskShape: "butterfly",
      },
      {
        id: "no-added-sugar",
        icon: "noSugar",
        title: "No Added Sugar",
        description: "Sweetened with monk fruit and allulose, so no sugar crash later.",
        image: "/shopify-ref/blaze/03-media-tab_ed3495.jpg",
        maskShape: "scallop",
      },
      {
        id: "high-protein",
        icon: "protein",
        title: "High Protein",
        description:
          "Milk protein is blended right into the base, so one pint packs about as much as a post-workout shake.",
        image: "/shopify-ref/blaze/04-media-tab_97174d.jpg",
        maskShape: "stacked-ovals",
      },
    ] as BlazeMediaTabItem[],
  },
  hotspots: {
    laurelText: "Our №1 Best-Sellers",
    heading: "Sweetest Crush",
    image: "/shopify-ref/blaze/hotspot_d9f55e.jpg",
    items: [
      {
        id: "hs-1",
        x: "43%",
        y: "30%",
        cardSide: "right",
        icon: "sparkle",
        title: "Pink & proud",
        description: "Real raspberry tang, white choc crunch. Tastes like summer.",
        productHandle: "berry-crush-on",
      },
      {
        id: "hs-2",
        x: "61%",
        y: "35%",
        cardSide: "left",
        icon: "cookie",
        title: "Healthy Snack",
        description: "I don’t even know how to explain this… it looks so perfect.",
        productHandle: "pro-flare",
      },
      {
        id: "hs-3",
        x: "33%",
        y: "53%",
        cardSide: "right",
        icon: "cone",
        title: "Swirl power",
        description: "Tastes like a warm cinnamon roll, cream cheese glaze and all.",
        productHandle: "cinna-buns-of-steel",
      },
      {
        id: "hs-4",
        x: "52%",
        y: "67%",
        cardSide: "left",
        icon: "noSugar",
        title: "Feeling blue?",
        description: "Purple tongue, full stomach, zero regrets after leg day.",
        productHandle: "blueberry-pro-boost",
      },
    ] as BlazeHotspotItem[],
  },
  blog: {
    heading: "Bite Me, I’m Delicious",
    ctaLabel: "View Blog",
    posts: [
      {
        slug: "strawberry-or-pistachio-pick-a-side",
        tag: "Tips",
        title: "Strawberry or Pistachio? Pick a Side",
        excerpt:
          "Wild berry swirls in one hand, crushed nuts in the other. The easy way to settle the flavor debate once and for all.",
        image: "/shopify-ref/blaze/11-post_abee430e-28f4-47f9-910a-efe2db343844_6ce4e4.webp",
        readTime: "3 min read",
        fullText: [
          "Every freezer has two kinds of people: the fruit-swirl loyalists who want bright tart berry energy, and the nutty-creamy devotees who swear roasted Sicilian pistachio is peak dessert.",
          "With Wild Strawberry Chill coming in at just 125 kcal per pint (dairy free and zero added sugar) and Pistachio Plot Twist bringing slow-roasted crushed pistachios in velvety gluten-free cream, you don't actually have to pick sides — keep one spoon in each.",
        ],
      },
      {
        slug: "one-scoop-zero-rules",
        tag: "Lifestyle",
        title: "One Scoop, Zero Rules",
        excerpt:
          "Bright berry ice cream, a handful of candy-coated bits, and a waffle cone melting faster than you can eat it.",
        image: "/shopify-ref/blaze/10-post_9835e669-00aa-4707-8312-bf131830e3d2_170e5c.webp",
        readTime: "4 min read",
        fullText: [
          "Dessert shouldn't require math or guilt. We formulated Blaze using real Vermont cream treated with lactase, plant-derived monk fruit, and allulose so it scoops like classic parlor ice cream right out of the freezer.",
          "Top it with crushed berries, fold it into a warm waffle cone, or eat it straight from the pint at midnight — every spoonful is built for pure joy.",
        ],
      },
      {
        slug: "slow-summers-start-with-a-spoon",
        tag: "Lifestyle",
        title: "Slow Summers Start With a Spoon",
        excerpt:
          "A cinnamon pint, a deck chair, and nowhere to be. Why our cinnamon bun flavor works just as well in July as it does in October.",
        image: "/shopify-ref/blaze/09-post_9c45b871-4503-4911-80ef-cc6f873bda7b_59fc1b.webp",
        readTime: "3 min read",
        fullText: [
          "Cinna-Buns of Steel started as a wild winter test batch and instantly became our year-round bestseller. Warm Ceylon cinnamon ribbons meet cream-cheese frosting swirls and 42 grams of protein per pint.",
          "Pair it with iced cold brew on a sunny afternoon and thank us later.",
        ],
      },
      {
        slug: "the-post-game-pint-settled",
        tag: "Lifestyle",
        title: "The Post-Game Pint, Settled",
        excerpt:
          "After the final whistle, a mint pint with crispy chocolate bits brings the protein without tasting like a supplement.",
        image: "/shopify-ref/blaze/08-post_3e6f3f60-9b84-45fa-bfa1-f91bea7121a8_41dd77.webp",
        readTime: "4 min read",
        fullText: [
          "Chalky protein shakes are officially retired. Whether you just wrapped a 3-set tennis match or finished heavy squats, cold real-ingredient ice cream hits different.",
          "Our High Protein line blends ultra-filtered milk protein directly into the custard before slow-churning, giving you 36–42g of protein with zero chalkiness.",
        ],
      },
      {
        slug: "mint-berries-and-a-very-good-afternoon",
        tag: "Lifestyle",
        title: "Mint, Berries, and a Very Good Afternoon",
        excerpt:
          "Coconut milk mint with dark chocolate swirls meets a blueberry pint piled with whipped cream and fresh fruit.",
        image: "/shopify-ref/blaze/07-post_c398ec90-7cbe-4e66-8b89-bceaaa12520c_103259.webp",
        readTime: "3 min read",
        fullText: [
          "Hosting friends? Skip the fussy plated desserts and build a pint tasting bar. Put out Minty Coco Shiver, Blueberry Pro-Boost, and Wild Strawberry Chill with bowls of fresh mint, dark cacao nibs, and flaky sea salt.",
        ],
      },
      {
        slug: "cinnamon-buns-frozen-on-purpose",
        tag: "News",
        title: "Cinnamon Buns, Frozen on Purpose",
        excerpt:
          "Warm cinnamon ribbons and a cream cheese glaze, churned into a pint at 212 calories. The story behind our most requested pint.",
        image: "/shopify-ref/blaze/06-post_d0498441-ebc4-447a-b777-07f913de2454_37781c.webp",
        readTime: "5 min read",
        fullText: [
          "It took 47 kitchen trials to nail the exact swirl viscosity so our cinnamon-glaze ribbon stays soft and gooey at 0°F without a single gram of refined cane sugar.",
        ],
      },
    ] as BlazeBlogPost[],
  },
  socialMedia: {
    headingPrefix: "Share your",
    headingAccent: "#Blaze",
    subtitle: "Because your feed deserves a little chill",
    posts: [
      {
        id: "soc-1",
        image: "/shopify-ref/blaze/01-social_b57d47.jpg",
        caption: "Strawberry or pistachio? I refuse to choose. #BlazeScoops",
        handle: "@pintsandpolos",
        followers: "48K followers",
      },
      {
        id: "soc-2",
        image: "/shopify-ref/blaze/02-social_3a79ea.jpg",
        caption: "Raspberry with white cocoa flakes is my whole personality now. #BlazeScoops",
        handle: "@scoopdiary",
        followers: "126K followers",
      },
      {
        id: "soc-3",
        image: "/shopify-ref/blaze/03-social_22080d.jpg",
        caption: "Cinnamon bun pint, deck chair, zero plans. Perfect Saturday. #BlazeScoops",
        handle: "@slowsundays",
        followers: "12K followers",
      },
      {
        id: "soc-4",
        image: "/shopify-ref/blaze/04-social_978ed8.jpg",
        caption: "Pool day dessert, sorted. Pink, cold and gone in five minutes. #BlazeScoops",
        handle: "@poolsidepints",
        followers: "89K followers",
      },
      {
        id: "soc-5",
        image: "/shopify-ref/blaze/05-social_8e2cc9.jpg",
        caption: "Movie night upgrade: a blueberry pint and a spoon. #BlazeScoops",
        handle: "@couchcritic",
        followers: "31K followers",
      },
      {
        id: "soc-6",
        image: "/shopify-ref/blaze/06-social_48e3d3.jpg",
        caption: "Post-game protein that tastes like dessert. Mint Pro-Crunch wins again. #BlazeScoops",
        handle: "@courtsidecravings",
        followers: "204K followers",
      },
    ] as BlazeSocialPost[],
  },
  footer: {
    giantWordmark: "/shopify-ref/blaze/1Vector_2fc8b3.png",
    circleSticker: "/shopify-ref/blaze/section--circle-decor_abbe23.svg",
    newsletterHeading: "Sweet Drops Await — Creamy Club",
    newsletterSub: "Delicious surprises, insider perks, and moments made to share.",
    storeLinks: [
      { label: "All Products", target: "catalog" },
      { label: "Collections", target: "collections" },
      { label: "New Arrivals", target: "catalog" },
      { label: "About Us", target: "about" },
      { label: "Blog", target: "blog" },
    ],
    infoLinks: [
      { label: "Contact", target: "contact" },
      { label: "FAQs", target: "faq" },
      { label: "Terms of Services", target: "faq" },
      { label: "Privacy Policy", target: "faq" },
      { label: "Refund Policy", target: "faq" },
    ],
  },
} as const;
