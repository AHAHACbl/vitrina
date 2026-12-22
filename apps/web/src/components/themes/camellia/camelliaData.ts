/* ==========================================================================
   CAMELLIA (Nuvia Beauty) — Stage 1 Extracted Shopify Demo Data
   Source: https://nuvia-fmhzi1xu.myshopify.com/
   All asset paths verified locally under /shopify-ref/camellia/*
   ========================================================================== */

export interface CamelliaProductCardItem {
  handle: string;
  title: string;
  vendor: string;
  badge?: string;
  price: string;
  compareAtPrice?: string;
  unitPrice: string;
  primaryImage: string;
  secondaryImage: string;
  gallery: string[];
}

export interface CamelliaBundleOption {
  label: string;
  shortLabel: string;
  priceNum: number;
  priceFormatted: string;
  unitPrice: string;
}

export interface CamelliaBundleRowItem {
  handle: string;
  title: string;
  vendor: string;
  image: string;
  secondaryImage: string;
  compareAtPrice?: string;
  options: CamelliaBundleOption[];
}

export interface CamelliaSequenceStep {
  handle: string;
  step: string;
  title: string;
  description: string;
  cardBg: string;
  image: string;
  btnText: string;
}

export interface CamelliaFeatureTab {
  tabLabel: string;
  headingLines: [string, string];
  sublabel: string;
  body: string;
  image: string;
  roleLabel: string;
  roleTitle: string;
  roleDesc: string;
  specs: Array<{ label: string; value: string }>;
}

export interface CamelliaCollectionColumnItem {
  handle: string;
  title: string;
  price: string;
  compareAtPrice?: string;
  unitPrice: string;
  image: string;
}

export interface CamelliaCollectionColumn {
  title: string;
  collectionSlug: string;
  items: CamelliaCollectionColumnItem[];
}

export interface CamelliaConcernTip {
  title: string;
  defaultIcon: string;
  hoverIcon: string;
}

export interface CamelliaConcernCard {
  eyebrow: string;
  title: string;
  collectionSlug: string;
  image: string;
  tips: CamelliaConcernTip[];
}

export interface CamelliaStoryCard {
  id: string;
  kind: "story" | "product" | "video" | "editorial";
  widthDesktop: number;
  heightDesktop: number;
  offsetTopDesktop: number;
  tag?: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  price?: string;
  compareAtPrice?: string;
  handle?: string;
  image?: string;
  icon?: string;
  videoPoster?: string;
  videoSrc?: string;
}

export interface CamelliaBlogStory {
  slug: string;
  tagline: string;
  title: string;
  meta: string;
  desktopImage: string;
  mobileImage: string;
  excerpt: string;
  body: string[];
}

export interface CamelliaVideoReel {
  id: string;
  poster: string;
  videoPoster: string;
  videoSrc: string;
  caption: string;
}

export const CAMELLIA_DATA = {
  header: {
    logo: "/shopify-ref/camellia/camellia-logo_771d80.svg",
    brandAlt: "Nuvia",
    navItems: [
      { label: "Shop", href: "/catalog" },
      { label: "Collection", href: "/collections/serums" },
      { label: "Journal", href: "/pages/blog" },
    ],
    searchHeading: "What are you looking for?",
    searchProducts: [
      {
        handle: "barrier-luxe-cream",
        title: "Barrier Luxe Cream",
        vendor: "Nuvia",
        price: "$320.00",
        unitPrice: "$32.00 per oz",
        image: "/shopify-ref/camellia/Group_1484583091_473a27.jpg",
      },
      {
        handle: "cloud-hydration-cream",
        title: "Cloud Hydration Cream",
        vendor: "Nuvia",
        price: "$250.00",
        unitPrice: "$25.00 per oz",
        image: "/shopify-ref/camellia/Group_1484583092_21089f.jpg",
      },
      {
        handle: "daily-balance-cleanser",
        title: "Daily Balance Cleanser",
        vendor: "Nuvia",
        price: "$299.00",
        unitPrice: "$29.90 per oz",
        image: "/shopify-ref/camellia/Group_1484583095_5d175c.jpg",
      },
      {
        handle: "daily-radiance-cream",
        title: "Daily Radiance Cream",
        vendor: "Nuvia",
        price: "$349.00",
        unitPrice: "$34.90 per oz",
        image: "/shopify-ref/camellia/Group_1484583090_495df7.jpg",
      },
    ],
    searchCollections: [
      {
        title: "Moisturizers",
        slug: "moisturizers",
        image: "/shopify-ref/camellia/Moisturizers-collection_89f575.jpg",
      },
      {
        title: "Serums",
        slug: "serums",
        image: "/shopify-ref/camellia/serums-collection-img_d1dba5.jpg",
      },
      {
        title: "Face Oils",
        slug: "face-oils",
        image: "/shopify-ref/camellia/face-oil-collection_63d58b.jpg",
      },
      {
        title: "Eye Care",
        slug: "eye-care",
        image: "/shopify-ref/camellia/eye-care-collection_c6651a.jpg",
      },
    ],
  },

  hero: {
    topoSvg: "/shopify-ref/camellia/banner-line_542ee5.svg",
    backdropLineA: "Luxury You Can Feel",
    backdropLineB: "Love Your Skin",
    portraitDefault:
      "/shopify-ref/camellia/image_232_a5fd0b14-785e-43af-aaee-cd30865bf991_092d65.png",
    portraitHover:
      "/shopify-ref/camellia/image_233_297dfe3c-fd5b-450f-aacc-1df81363ec7d_f780c1.png",
    tagline: "Miami Split Hydrating Cream",
    heading: "Shine with Confidence",
    primaryCta: "Shop Collection",
    secondaryCta: "Explore Products",
    featuredSlider: [
      {
        handle: "barrier-luxe-cream",
        vendor: "Nuvia",
        title: "Barrier Luxe Cream",
        tags: "Anti-Aging • Firming • Hydrating",
        image: "/shopify-ref/camellia/Group_1484583091_473a27.jpg",
      },
      {
        handle: "cloud-hydration-cream",
        vendor: "Nuvia",
        title: "Cloud Hydration Cream",
        tags: "Anti-Aging • Cloud • Hydrating",
        image: "/shopify-ref/camellia/Group_1484583092_21089f.jpg",
      },
      {
        handle: "daily-balance-cleanser",
        vendor: "Nuvia",
        title: "Daily Balance Cleanser",
        tags: "Purifying • Balancing • Refreshing",
        image: "/shopify-ref/camellia/Group_1484583095_5d175c.jpg",
      },
      {
        handle: "daily-radiance-cream",
        vendor: "Nuvia",
        title: "Daily Radiance Cream",
        tags: "Brightening • Glowing • Nourishing",
        image: "/shopify-ref/camellia/Group_1484583090_495df7.jpg",
      },
    ],
  },

  featuredCollection1: {
    tagline: "AWARD-WINNING",
    heading: "Premium Skin Care Products",
    description: "100% Natural Skin Care Locations",
    products: [
      {
        handle: "daily-radiance-elixir",
        title: "Daily Radiance Elixir",
        vendor: "Nuvia",
        badge: "20% Off",
        price: "$120.00",
        compareAtPrice: "$150.00",
        unitPrice: "$12.00 per oz",
        primaryImage: "/shopify-ref/camellia/daily-elixir_2e9199.png",
        secondaryImage: "/shopify-ref/camellia/image174_065291.jpg",
        gallery: [
          "/shopify-ref/camellia/daily-elixir_2e9199.png",
          "/shopify-ref/camellia/image174_065291.jpg",
          "/shopify-ref/camellia/image175_370e0a.jpg",
          "/shopify-ref/camellia/image173_c5f180.jpg",
          "/shopify-ref/camellia/Group_1484583051_a7b978.jpg",
        ],
      },
      {
        handle: "peptide-lift-serum",
        title: "Peptide Lift Serum",
        vendor: "Nuvia",
        badge: "9% Off",
        price: "$199.00",
        compareAtPrice: "$219.00",
        unitPrice: "$19.90 per oz",
        primaryImage: "/shopify-ref/camellia/peptide_98b9ee.jpg",
        secondaryImage: "/shopify-ref/camellia/image89_ec4ad5.jpg",
        gallery: [
          "/shopify-ref/camellia/peptide_98b9ee.jpg",
          "/shopify-ref/camellia/image89_ec4ad5.jpg",
          "/shopify-ref/camellia/image90_1cba52.jpg",
          "/shopify-ref/camellia/image91_828928.jpg",
          "/shopify-ref/camellia/Gemini_Generated_Image_fjt9b0fjt9b0fjt9_ac89c1.jpg",
        ],
      },
      {
        handle: "lumiere-glow-serum",
        title: "Lumière Glow Serum",
        vendor: "Nuvia",
        badge: "12% Off",
        price: "$220.00",
        compareAtPrice: "$250.00",
        unitPrice: "$22.00 per oz",
        primaryImage: "/shopify-ref/camellia/Group_1484583104_2ca54d.jpg",
        secondaryImage: "/shopify-ref/camellia/image85_92e8af.jpg",
        gallery: [
          "/shopify-ref/camellia/Group_1484583104_2ca54d.jpg",
          "/shopify-ref/camellia/image85_92e8af.jpg",
          "/shopify-ref/camellia/image87_70e642.jpg",
          "/shopify-ref/camellia/image88_93759a.jpg",
          "/shopify-ref/camellia/Gemini_Generated_Image_24dpiy24dpiy24dp_b75d90.jpg",
        ],
      },
      {
        handle: "hydra-silk-serum",
        title: "Hydra Silk Serum",
        vendor: "Nuvia",
        badge: "13% Off",
        price: "$199.00",
        compareAtPrice: "$229.00",
        unitPrice: "$19.90 per oz",
        primaryImage: "/shopify-ref/camellia/Group_1484583105_5996fb.jpg",
        secondaryImage: "/shopify-ref/camellia/Group1484583035_566d62.jpg",
        gallery: [
          "/shopify-ref/camellia/Group_1484583105_5996fb.jpg",
          "/shopify-ref/camellia/Group1484583035_566d62.jpg",
          "/shopify-ref/camellia/Group1484583036_ebd858.jpg",
          "/shopify-ref/camellia/Group1484583034_68ddcf.jpg",
          "/shopify-ref/camellia/Gemini_Generated_Image_8y0yb58y0yb58y0y_17e385.jpg",
        ],
      },
      {
        handle: "velvet-renewal-serum",
        title: "Velvet Renewal Serum",
        vendor: "Nuvia",
        badge: "18% Off",
        price: "$180.00",
        compareAtPrice: "$220.00",
        unitPrice: "$18.00 per oz",
        primaryImage: "/shopify-ref/camellia/Group_1484583106_6983d6.jpg",
        secondaryImage: "/shopify-ref/camellia/image82_17f5f9.jpg",
        gallery: [
          "/shopify-ref/camellia/Group_1484583106_6983d6.jpg",
          "/shopify-ref/camellia/image82_17f5f9.jpg",
          "/shopify-ref/camellia/image83_171f00.jpg",
          "/shopify-ref/camellia/image84_9e17fb.jpg",
        ],
      },
      {
        handle: "radiance-elixir",
        title: "Radiance Elixir",
        vendor: "Nuvia",
        badge: "20% Off",
        price: "$120.00",
        compareAtPrice: "$150.00",
        unitPrice: "$12.00 per oz",
        primaryImage: "/shopify-ref/camellia/Group_1484583051_a7b978.jpg",
        secondaryImage: "/shopify-ref/camellia/image174_065291.jpg",
        gallery: [
          "/shopify-ref/camellia/Group_1484583051_a7b978.jpg",
          "/shopify-ref/camellia/image174_065291.jpg",
          "/shopify-ref/camellia/image175_370e0a.jpg",
          "/shopify-ref/camellia/image173_c5f180.jpg",
        ],
      },
    ] as CamelliaProductCardItem[],
  },

  bundleProducts: {
    eyebrow: "Mix & Match/Complete the Look",
    heading: "Build Your Package",
    description:
      "Select pieces to complete your collection. Curated pairings for every occasion.",
    blobArtwork: "/shopify-ref/camellia/67dbeba158707fa1cd5e5e45_blobs_footer_1_054f2c.png",
    lifestyleImage: "/shopify-ref/camellia/bundke_f6d090.jpg",
    ctaLabel: "Add Package to Cart",
    items: [
      {
        handle: "daily-radiance-cream",
        title: "Daily Radiance Cream",
        vendor: "Nuvia",
        image: "/shopify-ref/camellia/Group_1484583090_495df7.jpg",
        secondaryImage: "/shopify-ref/camellia/image169_c2c5ba.jpg",
        options: [
          {
            label: "Weight: 30g",
            shortLabel: "30g",
            priceNum: 349,
            priceFormatted: "$349.00",
            unitPrice: "$34.90 per oz",
          },
          {
            label: "Weight: 50g",
            shortLabel: "50g",
            priceNum: 399,
            priceFormatted: "$399.00",
            unitPrice: "$39.90 per oz",
          },
        ],
      },
      {
        handle: "gentle-foam-cleanser",
        title: "Gentle Foam Cleanser",
        vendor: "Nuvia",
        image: "/shopify-ref/camellia/Group_1484583096_34a009.jpg",
        secondaryImage:
          "/shopify-ref/camellia/Gemini_Generated_Image_o2kieno2kieno2ki_08bac3.jpg",
        options: [
          {
            label: "ML: 200",
            shortLabel: "200ml",
            priceNum: 249,
            priceFormatted: "$249.00",
            unitPrice: "$24.90 per oz",
          },
          {
            label: "ML: 350",
            shortLabel: "350ml",
            priceNum: 289,
            priceFormatted: "$289.00",
            unitPrice: "$28.90 per oz",
          },
        ],
      },
      {
        handle: "lumiere-glow-serum",
        title: "Lumière Glow Serum",
        vendor: "Nuvia",
        image: "/shopify-ref/camellia/Group_1484583104_2ca54d.jpg",
        secondaryImage:
          "/shopify-ref/camellia/Gemini_Generated_Image_24dpiy24dpiy24dp_b75d90.jpg",
        compareAtPrice: "$250.00",
        options: [
          {
            label: "ML: 50",
            shortLabel: "50ml",
            priceNum: 220,
            priceFormatted: "$220.00",
            unitPrice: "$22.00 per oz",
          },
          {
            label: "ML: 100",
            shortLabel: "100ml",
            priceNum: 260,
            priceFormatted: "$260.00",
            unitPrice: "$26.00 per oz",
          },
        ],
      },
      {
        handle: "silk-veil-moisturizer",
        title: "Silk Veil Moisturizer",
        vendor: "Nuvia",
        image: "/shopify-ref/camellia/Group_1484583093_538ff5.jpg",
        secondaryImage: "/shopify-ref/camellia/image153_325dce.jpg",
        options: [
          {
            label: "WT: 30g",
            shortLabel: "30g",
            priceNum: 349,
            priceFormatted: "$349.00",
            unitPrice: "$34.90 per oz",
          },
          {
            label: "WT: 50g",
            shortLabel: "50g",
            priceNum: 389,
            priceFormatted: "$389.00",
            unitPrice: "$38.90 per oz",
          },
        ],
      },
    ] as CamelliaBundleRowItem[],
  },

  productSequence: {
    heading: "Create Your Perfect Routine",
    description:
      "Four simple steps to cleanse, treat, hydrate, and nourish your skin.",
    steps: [
      {
        handle: "daily-balance-cleanser",
        step: "Step #1 - CLEANSE",
        title: "Daily Balance Cleanser",
        description:
          "Gently cleanse away impurities and prepare your skin for the ritual ahead.",
        cardBg: "#fff6fc",
        image: "/shopify-ref/camellia/d-balance_1acf29.png",
        btnText: "Add to Bag",
      },
      {
        handle: "barrier-luxe-cream",
        step: "Step #2 - TREAT",
        title: "Barrier Luxe Cream",
        description:
          "Restore your skin's natural pH and prime every layer for deeper absorption.",
        cardBg: "#f7fff6",
        image: "/shopify-ref/camellia/b-tonner_edbbf6.png",
        btnText: "Add to Bag",
      },
      {
        handle: "radiance-elixir",
        step: "Step #3 - HYDRATE",
        title: "Radiance Elixir",
        description:
          "Deliver concentrated botanical actives and luminous multi-depth hydration.",
        cardBg: "#fffff6",
        image: "/shopify-ref/camellia/r-exilir_6c5682.png",
        btnText: "Add to Bag",
      },
      {
        handle: "silk-veil-moisturizer",
        step: "Step #4 - NOURISH",
        title: "Silk Veil Moisturizer",
        description:
          "Seal in lasting moisture with a feather-light botanical lipid barrier veil.",
        cardBg: "#f9f6ff",
        image: "/shopify-ref/camellia/silk_0c4136.png",
        btnText: "Add to Bag",
      },
    ] as CamelliaSequenceStep[],
  },

  featureTabs: {
    tagline: "AWARD-WINNING",
    heading: "Skin Care Essentials",
    description:
      "Explore our carefully curated skincare essentials, each designed to target a specific skin need.",
    tabs: [
      {
        tabLabel: "Hydrate",
        headingLines: ["Hyaluronic", "Acide"],
        sublabel: "Biotechnological",
        body: "Derived through advanced bio-fermentation, this active molecule penetrates deep into the dermal layers to restore moisture balance, enhance elasticity, and fortify the skin's natural moisture barrier for a lasting, dewy finish. By continuously locking in essential hydration and protecting against daily environmental stressors, it helps smooth uneven texture, revitalizes tired skin, and promotes a visibly firmer, more resilient complexion over time.",
        image: "/shopify-ref/camellia/hydrated_280ca8.png",
        roleLabel: "01 - Role",
        roleTitle: "Deep Hydration",
        roleDesc:
          "Binds up to 1000x its weight in moisture, instantly plumping fine lines and maintaining all-day skin comfort. By drawing environmental humidity into the deeper epidermal layers, it creates a continuous moisture reservoir that combats dryness, smooths skin texture, and enhances natural radiance.",
        specs: [
          { label: "Source", value: "Biotechnological" },
          { label: "Benefit", value: "Plump & smooth skin" },
          { label: "Concentration", value: "2%" },
        ],
      },
      {
        tabLabel: "Brighten",
        headingLines: ["Radiance", "Elixir"],
        sublabel: "Botanical Extract",
        body: "Harvested from potent natural sources and refined with precision, this botanical extract infuses the skin with rich antioxidants and vital nutrients to brighten dullness, neutralize free radicals, and revitalize cellular turnover for a luminous, healthy glow. By working in harmony with the skin's natural lipid layer, it gently targets hyperpigmentation, smooths uneven micro-relief, and shields against daily environmental aggressors.",
        image: "/shopify-ref/camellia/r-exilir_6c5682.png",
        roleLabel: "02 - Role",
        roleTitle: "Radiance Boost",
        roleDesc:
          "A potent antioxidant that fades dark spots, evens skin tone, and restores a naturally luminous glow. By neutralizing environmental free radicals and stimulating natural collagen synthesis, it targets stubborn hyperpigmentation at the source and refines skin texture.",
        specs: [
          { label: "Source", value: "Botanical Extract" },
          { label: "Benefit", value: "Even, radiant tone" },
          { label: "Concentration", value: "15%" },
        ],
      },
      {
        tabLabel: "Review",
        headingLines: ["Pure", "Cloud"],
        sublabel: "Hydrating Cleanser",
        body: "A gentle, ultra-nourishing cream cleanser that melts away impurities and makeup without stripping the skin's essential moisture barrier. Infused with soothing botanical extracts and hydrating actives, it leaves the complexion feeling impeccably clean, soft, and refreshed while maintaining optimal daily pH balance.",
        image: "/shopify-ref/camellia/pure-gold_f5e94c.png",
        roleLabel: "03 - Role",
        roleTitle: "Visible Renewal",
        roleDesc:
          "Supports collagen production to smooth fine lines, firm skin texture, and reveal a refreshed complexion. By stimulating deep structural renewal and defending against daily oxidative stress, it enhances skin elasticity and promotes an intensely revitalized, youthful radiance.",
        specs: [
          { label: "Source", value: "Bio-Fermented" },
          { label: "Benefit", value: "Firmer, smoother texture" },
          { label: "Concentration", value: "3%" },
        ],
      },
      {
        tabLabel: "Repair",
        headingLines: ["Daily Balance", "Cleanser"],
        sublabel: "Daily Balance",
        body: "A harmonious, skin-restoring cleanser designed to purify the complexion while regulating natural oil production and maintaining optimal barrier health. Infused with balancing botanical extracts and gentle clarifying agents, it gently sweeps away daily impurities, refines pore texture, and soothes surface irritation.",
        image: "/shopify-ref/camellia/Daily-Balance_7f67b7.png",
        roleLabel: "04 - Role",
        roleTitle: "Barrier Repair",
        roleDesc:
          "Replenishes the skin's natural lipid barrier, locking in moisture and defending against daily environmental stress. By reinforcing intercellular cohesion with essential fatty acids and biomimetic lipids, it prevents transepidermal water loss and soothes chronic dryness.",
        specs: [
          { label: "Source", value: "Lipid-Based" },
          { label: "Benefit", value: "Strengthens skin barrier" },
          { label: "Concentration", value: "5%" },
        ],
      },
    ] as CamelliaFeatureTab[],
  },

  collectionList: {
    heading: "Explore the collection",
    description:
      "Four simple steps to cleanse, treat, hydrate, and nourish your skin.",
    columns: [
      {
        title: "Eye Care",
        collectionSlug: "eye-care",
        items: [
          {
            handle: "depuffing-eye-cream-copy",
            title: "Protect & Perfect Night Cream",
            price: "$1,099.00",
            compareAtPrice: "$1,199.00",
            unitPrice: "$109.90 per oz",
            image:
              "/shopify-ref/camellia/Mask_group_c058ef75-70f5-42b9-9532-d154ca115d6d_6e2c3e.png",
          },
          {
            handle: "depuffing-eye-cream",
            title: "Depuffing Eye Cream",
            price: "$1,099.00",
            compareAtPrice: "$1,199.00",
            unitPrice: "$109.90 per oz",
            image: "/shopify-ref/camellia/Group1484583229_39e14b.jpg",
          },
          {
            handle: "cooling-eye-gel",
            title: "Cooling Eye Gel",
            price: "$799.00",
            compareAtPrice: "$999.00",
            unitPrice: "$79.90 per oz",
            image: "/shopify-ref/camellia/Group1484583225_b86fbe.jpg",
          },
          {
            handle: "under-eye-recovery-cream",
            title: "Under-Eye Recovery Cream",
            price: "$599.00",
            compareAtPrice: "$799.00",
            unitPrice: "$59.90 per oz",
            image: "/shopify-ref/camellia/Group1484583220_f56a9b.jpg",
          },
          {
            handle: "firming-eye-cream",
            title: "Firming Eye Cream",
            price: "$899.00",
            compareAtPrice: "$1,099.00",
            unitPrice: "$89.90 per oz",
            image: "/shopify-ref/camellia/Group1484583214_5577a4.jpg",
          },
        ],
      },
      {
        title: "Cleanser",
        collectionSlug: "cleanser",
        items: [
          {
            handle: "rose-cream-cleanser",
            title: "Rose Cream Cleanser",
            price: "$199.00",
            unitPrice: "$19.90 per oz",
            image: "/shopify-ref/camellia/Group_1484583094_a4cd91.jpg",
          },
          {
            handle: "daily-balance-cleanser",
            title: "Daily Balance Cleanser",
            price: "$299.00",
            unitPrice: "$29.90 per oz",
            image: "/shopify-ref/camellia/Group_1484583095_5d175c.jpg",
          },
          {
            handle: "gentle-foam-cleanser",
            title: "Gentle Foam Cleanser",
            price: "$249.00",
            unitPrice: "$24.90 per oz",
            image: "/shopify-ref/camellia/Group_1484583096_34a009.jpg",
          },
          {
            handle: "pure-cloud-cleanser",
            title: "Pure Cloud Cleanser",
            price: "$120.00",
            compareAtPrice: "$150.00",
            unitPrice: "$12.00 per oz",
            image: "/shopify-ref/camellia/Group_1484583097_2bd585.jpg",
          },
          {
            handle: "velvet-milk-cleanser",
            title: "Velvet Milk Cleanser",
            price: "$249.00",
            unitPrice: "$24.90 per oz",
            image: "/shopify-ref/camellia/Group_1484583098_68aa93.jpg",
          },
        ],
      },
      {
        title: "Moisturizers",
        collectionSlug: "moisturizers",
        items: [
          {
            handle: "daily-radiance-cream",
            title: "Daily Radiance Cream",
            price: "$349.00",
            unitPrice: "$34.90 per oz",
            image: "/shopify-ref/camellia/Group_1484583090_495df7.jpg",
          },
          {
            handle: "velvet-recovery-cream",
            title: "Velvet Recovery Cream",
            price: "$399.00",
            unitPrice: "$39.90 per oz",
            image: "/shopify-ref/camellia/image164_9ad285.jpg",
          },
          {
            handle: "cloud-hydration-cream",
            title: "Cloud Hydration Cream",
            price: "$250.00",
            unitPrice: "$25.00 per oz",
            image: "/shopify-ref/camellia/Group_1484583092_21089f.jpg",
          },
          {
            handle: "silk-veil-moisturizer",
            title: "Silk Veil Moisturizer",
            price: "$349.00",
            unitPrice: "$34.90 per oz",
            image: "/shopify-ref/camellia/Group_1484583093_538ff5.jpg",
          },
          {
            handle: "barrier-luxe-cream",
            title: "Barrier Luxe Cream",
            price: "$320.00",
            unitPrice: "$32.00 per oz",
            image: "/shopify-ref/camellia/Group_1484583091_473a27.jpg",
          },
        ],
      },
    ] as CamelliaCollectionColumn[],
  },

  shopByConcern: {
    heading: "Shop By Concern",
    description:
      "Four simple steps to cleanse, treat, hydrate, and nourish your skin.",
    topoSvg: "/shopify-ref/camellia/new-lines-full_3d1ae6.svg",
    cards: [
      {
        eyebrow: "Simple Tips for Combating",
        title: "Dry Skin",
        collectionSlug: "moisturizers",
        image: "/shopify-ref/camellia/dry_b58b06.jpg",
        tips: [
          {
            title: "Use Cream with Hyaluronic Acid",
            defaultIcon: "/shopify-ref/camellia/cream-scg_8e51ba.svg",
            hoverIcon: "/shopify-ref/camellia/Group_1484583110_a4a9ab.svg",
          },
          {
            title: "Drink More Water",
            defaultIcon:
              "/shopify-ref/camellia/material-symbols_water-loss-outline_03845e.svg",
            hoverIcon:
              "/shopify-ref/camellia/material-symbols_water-loss-outline_932f0baf-607_513fcc.svg",
          },
          {
            title: "Use Moisturizing Masks",
            defaultIcon: "/shopify-ref/camellia/Vector_Stroke_c26fc2.svg",
            hoverIcon: "/shopify-ref/camellia/icon-park-solid_mask-one_2a99af.svg",
          },
          {
            title: "Protect Your Skin From Sun",
            defaultIcon: "/shopify-ref/camellia/mingcute_sun-line_d7dfef.svg",
            hoverIcon:
              "/shopify-ref/camellia/mingcute_sun-line_a3aa88be-eb4e-42e3-9369-c0cbc2_4f7634.svg",
          },
        ],
      },
      {
        eyebrow: "Simple Tips for Combating",
        title: "Oily Skin",
        collectionSlug: "face-oils",
        image: "/shopify-ref/camellia/oily-skin_29acdc.jpg",
        tips: [
          {
            title: "Use A Mattifying Oil-Control Primer",
            defaultIcon:
              "/shopify-ref/camellia/icon-park-outline_facial-cleanser_bd4d73.svg",
            hoverIcon:
              "/shopify-ref/camellia/icon-park-outline_facial-cleanser-1_a95c7f.svg",
          },
          {
            title: "Avoid Alcohol & Spicy Foods",
            defaultIcon: "/shopify-ref/camellia/bx_droplet_af9346.svg",
            hoverIcon: "/shopify-ref/camellia/bx_droplet-1_ea1468.svg",
          },
          {
            title: "Use Clay-Based Pore Masks",
            defaultIcon:
              "/shopify-ref/camellia/streamline-ultimate_rain-umbrella-sun_584762.svg",
            hoverIcon:
              "/shopify-ref/camellia/streamline-ultimate_rain-umbrella-sun-1_b5d39e.svg",
          },
          {
            title: "Choose a Lightweight SPF 30+ Sunscreen",
            defaultIcon:
              "/shopify-ref/camellia/covid_personal-hygiene-hand-wash_75ae47.svg",
            hoverIcon:
              "/shopify-ref/camellia/covid_personal-hygiene-hand-wash-1_ce6dca.svg",
          },
        ],
      },
      {
        eyebrow: "Simple Tips for Combating",
        title: "Sensitive Skin",
        collectionSlug: "moisturizers",
        image: "/shopify-ref/camellia/2234_b5b3f6.jpg",
        tips: [
          {
            title: "Choose Gentle Skincare Products",
            defaultIcon:
              "/shopify-ref/camellia/Vector_Stroke_c354ec14-0928-45a1-8376-c57db1f036_27b2bb.svg",
            hoverIcon: "/shopify-ref/camellia/reicon_heart-hand_01d6b5.svg",
          },
          {
            title: "Avoid Harsh Fragrances",
            defaultIcon: "/shopify-ref/camellia/Vector_a81e77.svg",
            hoverIcon: "/shopify-ref/camellia/solar_perfume-outline_586bfd.svg",
          },
          {
            title: "Keep Your Routine Simple",
            defaultIcon: "/shopify-ref/camellia/Vector-1_785de7.svg",
            hoverIcon: "/shopify-ref/camellia/icon-park-solid_mask-one_2a99af.svg",
          },
          {
            title: "Always Patch Test New Products",
            defaultIcon: "/shopify-ref/camellia/Vector-2_dc08b3.svg",
            hoverIcon:
              "/shopify-ref/camellia/fluent_add-starburst-24-regular_849fae.svg",
          },
        ],
      },
      {
        eyebrow: "Simple Tips for Combating",
        title: "Acne-Prone",
        collectionSlug: "cleanser",
        image: "/shopify-ref/camellia/image_230_5886d4.jpg",
        tips: [
          {
            title: "Cleanse Your Skin Gently",
            defaultIcon: "/shopify-ref/camellia/Vector_Stroke_-2_272457.svg",
            hoverIcon:
              "/shopify-ref/camellia/icon-park-outline_facial-cleanser-1_a95c7f.svg",
          },
          {
            title: "Use Non-Comedogenic Products",
            defaultIcon:
              "/shopify-ref/camellia/Vector_965a5f8a-be0a-41e9-a13d-3cc5b806bdc5_6e4e1d.svg",
            hoverIcon: "/shopify-ref/camellia/Group_1484583111_776282.svg",
          },
          {
            title: "Avoid Touching Your Face",
            defaultIcon:
              "/shopify-ref/camellia/Vector_Stroke_d4fe2884-931a-4c07-aa4a-67caca3f30_58e841.svg",
            hoverIcon: "/shopify-ref/camellia/Group_1484583112_6ff2b8.svg",
          },
          {
            title: "Keep Your Pillowcases Clean",
            defaultIcon: "/shopify-ref/camellia/Vector_Stroke_-1_bae083.svg",
            hoverIcon: "/shopify-ref/camellia/Group_1484583113_e51c38.svg",
          },
        ],
      },
      {
        eyebrow: "Simple Tips for Combating",
        title: "Dull Skin",
        collectionSlug: "serums",
        image: "/shopify-ref/camellia/image_2291111_602e5f.jpg",
        tips: [
          {
            title: "Add Vitamin C to Your Routine",
            defaultIcon: "/shopify-ref/camellia/Group_1484583081_d2cc25.svg",
            hoverIcon: "/shopify-ref/camellia/Group_1484583117_1d3b28.svg",
          },
          {
            title: "Exfoliate 1–2 Times a Week",
            defaultIcon:
              "/shopify-ref/camellia/Vector_73d47b49-5e01-41cb-b94a-49bb60b6f4bd_a07735.svg",
            hoverIcon: "/shopify-ref/camellia/Group_1484583118_fc3c65.svg",
          },
          {
            title: "Keep Your Skin Hydrated",
            defaultIcon:
              "/shopify-ref/camellia/Vector-1_d2e58252-445c-447c-b82e-dc4c02f8c45d_a8e055.svg",
            hoverIcon: "/shopify-ref/camellia/Group_1484583119_0943e3.svg",
          },
          {
            title: "Never Skip Sunscreen",
            defaultIcon:
              "/shopify-ref/camellia/Vector-2_6e5d14eb-3914-4497-a094-33595744e9ce_ec9138.svg",
            hoverIcon: "/shopify-ref/camellia/Group_1484583120_945ca7.svg",
          },
        ],
      },
    ] as CamelliaConcernCard[],
  },

  storySlider: {
    topoSvg: "/shopify-ref/camellia/storu-line_09b470.svg",
    icon: "/shopify-ref/camellia/stroy-icon_884ece.png",
    tagline: "the question",
    heading: "why does skincare that works feel so joyless?",
    description: "100% Natural Skin Care Locations",
    cards: [
      {
        id: "story_2",
        kind: "story",
        widthDesktop: 360,
        heightDesktop: 340,
        offsetTopDesktop: 16,
        title: "If You Have This",
        subtitle: "18 months before the first product shipped",
        image: "/shopify-ref/camellia/1_9e3ebe.jpg",
      },
      {
        id: "product_1",
        kind: "product",
        widthDesktop: 420,
        heightDesktop: 290,
        offsetTopDesktop: 84,
        tag: "Use This",
        title: "Protect & Perfect Night Cream",
        price: "$1,099.00",
        compareAtPrice: "$1,199.00",
        handle: "depuffing-eye-cream-copy",
        image:
          "/shopify-ref/camellia/Mask_group_c058ef75-70f5-42b9-9532-d154ca115d6d_6e2c3e.png",
      },
      {
        id: "story_4",
        kind: "story",
        widthDesktop: 340,
        heightDesktop: 340,
        offsetTopDesktop: 20,
        title: "If You Have This",
        subtitle: "18 months before the first product shipped",
        image: "/shopify-ref/camellia/1234_d14088.jpg",
      },
      {
        id: "product_2",
        kind: "product",
        widthDesktop: 300,
        heightDesktop: 310,
        offsetTopDesktop: 88,
        tag: "Use This",
        title: "Velvet Recovery Cream",
        price: "$399.00",
        handle: "velvet-recovery-cream",
        image: "/shopify-ref/camellia/image164_9ad285.jpg",
      },
      {
        id: "video_1",
        kind: "video",
        widthDesktop: 460,
        heightDesktop: 300,
        offsetTopDesktop: 0,
        title: "No7 Protect Night Cream 50ml",
        subtitle: "18 months before the first product shipped",
        videoPoster:
          "/shopify-ref/camellia/b1f89374099449cc8a8f8b99eedcd004.thumbnail.00000_7ba9f9.jpg",
        videoSrc:
          "/shopify-ref/camellia/b1f89374099449cc8a8f8b99eedcd004.HD-1080p-4.8Mbp_ed33f7.mp4",
      },
      {
        id: "story_6",
        kind: "story",
        widthDesktop: 360,
        heightDesktop: 300,
        offsetTopDesktop: 24,
        title: "If You Have This",
        subtitle: "18 months before the first product shipped",
        image: "/shopify-ref/camellia/33344_312a73.jpg",
      },
      {
        id: "story_7",
        kind: "story",
        widthDesktop: 420,
        heightDesktop: 380,
        offsetTopDesktop: 96,
        title: "Radiance Elixir",
        subtitle: "$120.00",
        handle: "radiance-elixir",
        image: "/shopify-ref/camellia/fffffff_be351a.jpg",
      },
      {
        id: "story_8",
        kind: "editorial",
        widthDesktop: 390,
        heightDesktop: 300,
        offsetTopDesktop: 48,
        icon: "/shopify-ref/camellia/imgi_13_Group-8_5_98f575.png",
        eyebrow: "The Breakthrough",
        title: "The formula that started everything.",
        subtitle:
          "Triple weight Hyaluronic Acid. Clinical-grade Ceramides. Rosehip from the Andes. Every ingredient earned its place or it didn't make it in.",
      },
    ] as CamelliaStoryCard[],
  },

  mediaBanner: {
    posterImage: "/shopify-ref/camellia/Group_7_6bab9e.jpg",
    videoPoster:
      "/shopify-ref/camellia/ab93f497b43d4247a7c8cd421e6d9b89.thumbnail.00000_21a681.jpg",
    videoSrc:
      "/shopify-ref/camellia/ab93f497b43d4247a7c8cd421e6d9b89.HD-1080p-7.2Mbp_9d8f82.mp4",
    quote:
      "We create thoughtful skincare experiences designed for healthy, radiant looking skin. From daily essentials to targeted treatments, every product is carefully crafted to nourish, protect, and elevate your routine. Effective formulas, beautiful textures, and ingredients your skin will love everything working together for results you can feel and see.",
  },

  mediaWithContent: {
    topoSvg: "/shopify-ref/camellia/new-lines-full_3d1ae6.svg",
    tagline: "Discover",
    heading: "Latest Stories & Insights",
    description:
      "Explore expert tips, skincare advice, helpful insights, and everything you need to know about beauty, ingredients, routines, and simple everyday habits to help you make better choices for your skin and feel confident in your natural glow.",
    ctaLabel: "View All Blogs",
    stories: [
      {
        slug: "small-changes-better-skin",
        tagline: "Alberta Rockies",
        title: "Small Changes, Better Skin",
        meta: "Jul 12–19 2026 · 4 Comments",
        desktopImage: "/shopify-ref/camellia/image_235_d169ab.jpg",
        mobileImage: "/shopify-ref/camellia/Group_13_2493c9.jpg",
        excerpt:
          "Why consistent micro-rituals—temperature-balanced cleansing, damp-skin layering, and barrier lipids—outperform complex 12-step shelves.",
        body: [
          "Healthy, luminous skin rarely arrives from dramatic overnight resets. In clinical observation across high-altitude dry climates, small daily consistency shifts produce measurable barrier recovery within 14 days.",
          "Start by lowering water temperature during evening cleansing so delicate intercellular lipids remain intact. Follow immediately on damp skin with triple-weight hyaluronic serum to draw moisture deep into the epidermis.",
          "Lock hydration in with a ceramide-rich cream before sleep so transepidermal water loss stays minimal until morning.",
        ],
      },
      {
        slug: "matcha-green-spot-cream",
        tagline: "Cha cha",
        title: "Matcha green Spot Cream",
        meta: "May 12–19 2025 · 6 Comments",
        desktopImage: "/shopify-ref/camellia/image_234_baad4c.jpg",
        mobileImage: "/shopify-ref/camellia/image_234_baad4c.jpg",
        excerpt:
          "How shade-grown Japanese matcha polyphenols calm visible redness while balancing excess sebum without drying delicate skin.",
        body: [
          "Ceremonial-grade green tea catechins deliver concentrated EGCG antioxidants that quiet reactive redness and shield skin from urban oxidative stress.",
          "Paired with niacinamide and cold-pressed botanical squalane, targeted spot care calms congestion without flaking or barrier disruption.",
        ],
      },
      {
        slug: "peach-kiss-body-lotion",
        tagline: "Body Lotion",
        title: "Peach Kiss",
        meta: "Jun 12–19 2025 · 2 Comments",
        desktopImage: "/shopify-ref/camellia/image_86_1c2331.jpg",
        mobileImage: "/shopify-ref/camellia/image_86_1c2331.jpg",
        excerpt:
          "Velvety stone-fruit lipids and fermented nectar extracts that leave skin satin-soft with zero sticky residue.",
        body: [
          "Inspired by sunlit orchards and botanical apothecaries, Peach Kiss blends peach kernel oil with bio-fermented humectants for fast-absorbing whole-body radiance.",
          "Apply within three minutes of stepping out of the shower to seal water into the skin barrier for 24-hour comfort.",
        ],
      },
    ] as CamelliaBlogStory[],
  },

  featuredCollection2: {
    tagline: "AWARD-WINNING",
    heading: "Hot Products",
    description: "100% Natural Skin Care Locations",
    products: [
      {
        handle: "daily-radiance-elixir",
        title: "Daily Radiance Elixir",
        vendor: "Nuvia",
        badge: "20% Off",
        price: "$120.00",
        compareAtPrice: "$150.00",
        unitPrice: "$12.00 per oz",
        primaryImage: "/shopify-ref/camellia/daily-elixir_2e9199.png",
        secondaryImage: "/shopify-ref/camellia/image174_065291.jpg",
        gallery: [
          "/shopify-ref/camellia/daily-elixir_2e9199.png",
          "/shopify-ref/camellia/image174_065291.jpg",
          "/shopify-ref/camellia/image175_370e0a.jpg",
          "/shopify-ref/camellia/image173_c5f180.jpg",
        ],
      },
      {
        handle: "daily-radiance-cream",
        title: "Daily Radiance Cream",
        vendor: "Nuvia",
        price: "$349.00",
        unitPrice: "$34.90 per oz",
        primaryImage: "/shopify-ref/camellia/Group_1484583090_495df7.jpg",
        secondaryImage: "/shopify-ref/camellia/image169_c2c5ba.jpg",
        gallery: [
          "/shopify-ref/camellia/Group_1484583090_495df7.jpg",
          "/shopify-ref/camellia/image169_c2c5ba.jpg",
          "/shopify-ref/camellia/image171_12221d.jpg",
          "/shopify-ref/camellia/image172_59095f.jpg",
          "/shopify-ref/camellia/image145_dc9d49.jpg",
        ],
      },
      {
        handle: "velvet-recovery-cream",
        title: "Velvet Recovery Cream",
        vendor: "Nuvia",
        price: "$399.00",
        unitPrice: "$39.90 per oz",
        primaryImage: "/shopify-ref/camellia/image164_9ad285.jpg",
        secondaryImage: "/shopify-ref/camellia/image165_7f76d8.jpg",
        gallery: [
          "/shopify-ref/camellia/image164_9ad285.jpg",
          "/shopify-ref/camellia/image165_7f76d8.jpg",
          "/shopify-ref/camellia/image167_d8d9c9.jpg",
          "/shopify-ref/camellia/image168_6b160d.jpg",
        ],
      },
      {
        handle: "barrier-luxe-cream",
        title: "Barrier Luxe Cream",
        vendor: "Nuvia",
        price: "$320.00",
        unitPrice: "$32.00 per oz",
        primaryImage: "/shopify-ref/camellia/Group_1484583091_473a27.jpg",
        secondaryImage: "/shopify-ref/camellia/image149_27e3d2.jpg",
        gallery: [
          "/shopify-ref/camellia/Group_1484583091_473a27.jpg",
          "/shopify-ref/camellia/image149_27e3d2.jpg",
          "/shopify-ref/camellia/image150_6868ca.jpg",
          "/shopify-ref/camellia/image151_9a8196.jpg",
        ],
      },
      {
        handle: "daily-balance-cleanser",
        title: "Daily Balance Cleanser",
        vendor: "Nuvia",
        price: "$299.00",
        unitPrice: "$29.90 per oz",
        primaryImage: "/shopify-ref/camellia/Group_1484583095_5d175c.jpg",
        secondaryImage: "/shopify-ref/camellia/image123_18c271.jpg",
        gallery: [
          "/shopify-ref/camellia/Group_1484583095_5d175c.jpg",
          "/shopify-ref/camellia/image123_18c271.jpg",
          "/shopify-ref/camellia/image124_4adf99.jpg",
          "/shopify-ref/camellia/image125_18c445.jpg",
        ],
      },
      {
        handle: "gentle-foam-cleanser",
        title: "Gentle Foam Cleanser",
        vendor: "Nuvia",
        price: "$249.00",
        unitPrice: "$24.90 per oz",
        primaryImage: "/shopify-ref/camellia/Group_1484583096_34a009.jpg",
        secondaryImage: "/shopify-ref/camellia/image119_faad85.jpg",
        gallery: [
          "/shopify-ref/camellia/Group_1484583096_34a009.jpg",
          "/shopify-ref/camellia/image119_faad85.jpg",
          "/shopify-ref/camellia/image120_cb339f.jpg",
          "/shopify-ref/camellia/image121_d236ef.jpg",
        ],
      },
      {
        handle: "velvet-milk-cleanser",
        title: "Velvet Milk Cleanser",
        vendor: "Nuvia",
        price: "$249.00",
        unitPrice: "$24.90 per oz",
        primaryImage: "/shopify-ref/camellia/Group_1484583098_68aa93.jpg",
        secondaryImage: "/shopify-ref/camellia/image110_c0c5b6.jpg",
        gallery: [
          "/shopify-ref/camellia/Group_1484583098_68aa93.jpg",
          "/shopify-ref/camellia/image110_c0c5b6.jpg",
          "/shopify-ref/camellia/image111_287a5f.jpg",
          "/shopify-ref/camellia/image112_fbb1ab.jpg",
        ],
      },
      {
        handle: "peptide-lift-serum",
        title: "Peptide Lift Serum",
        vendor: "Nuvia",
        badge: "9% Off",
        price: "$199.00",
        compareAtPrice: "$219.00",
        unitPrice: "$19.90 per oz",
        primaryImage: "/shopify-ref/camellia/peptide_98b9ee.jpg",
        secondaryImage: "/shopify-ref/camellia/image89_ec4ad5.jpg",
        gallery: [
          "/shopify-ref/camellia/peptide_98b9ee.jpg",
          "/shopify-ref/camellia/image89_ec4ad5.jpg",
          "/shopify-ref/camellia/image90_1cba52.jpg",
          "/shopify-ref/camellia/image91_828928.jpg",
        ],
      },
    ] as CamelliaProductCardItem[],
  },

  newsletter: {
    heading: "Join Our Community",
    description: "Get the latest news & offers.",
    placeholder: "Enter your email address",
    buttonLabel: "Subscribe",
    saleHeadingLines: ["Sales", "80% OFF"] as [string, string],
    saleCta: "Shop All Sale Items",
    saleImage:
      "/shopify-ref/camellia/image_94_5be45480-d0ea-4206-8afc-8160bff74719_9e0c50.png",
  },

  videoReels: {
    heading: "Catch us on Social",
    socials: [
      {
        handle: "@nuviagood",
        icon: "/shopify-ref/camellia/tik-tok_f8d56d.svg",
      },
      {
        handle: "@nuviagood",
        icon: "/shopify-ref/camellia/instagram_719979.svg",
      },
      {
        handle: "Nuvia Good Beauty",
        icon: "/shopify-ref/camellia/facebook_3948ec.svg",
      },
    ],
    reels: [
      {
        id: "reel-1",
        poster: "/shopify-ref/camellia/111-576x768_jpg_0be6ae.jpg",
        videoPoster:
          "/shopify-ref/camellia/822eb059705246b2afc5609f667e6fff.thumbnail.00000_1aa993.jpg",
        videoSrc:
          "/shopify-ref/camellia/822eb059705246b2afc5609f667e6fff.HD-1080p-7.2Mbp_96c81a.mp4",
        caption: "Morning Glow Ritual",
      },
      {
        id: "reel-2",
        poster: "/shopify-ref/camellia/roll-512x768_jpg_427f3a.jpg",
        videoPoster:
          "/shopify-ref/camellia/f55ebb92c9ba4a43a4f6a761034fbda2.thumbnail.00000_fe7f88.jpg",
        videoSrc:
          "/shopify-ref/camellia/f55ebb92c9ba4a43a4f6a761034fbda2.HD-1080p-4.8Mbp_f09d7c.mp4",
        caption: "Sculpt & Roll Technique",
      },
      {
        id: "reel-3",
        poster: "/shopify-ref/camellia/IMG_9591-1-2-512x768_jpg_b634e8.jpg",
        videoPoster:
          "/shopify-ref/camellia/f037abd9da764727b742031de13bcaf5.thumbnail.00000_7c6100.jpg",
        videoSrc:
          "/shopify-ref/camellia/f037abd9da764727b742031de13bcaf5.HD-1080p-4.8Mbp_6d0119.mp4",
        caption: "Barrier Serum Layering",
      },
      {
        id: "reel-4",
        poster: "/shopify-ref/camellia/D1_86_1_586365.jpg",
        videoPoster:
          "/shopify-ref/camellia/84e1986f1437428caf379acba38b26ef.thumbnail.00000_49eeec.jpg",
        videoSrc:
          "/shopify-ref/camellia/84e1986f1437428caf379acba38b26ef.HD-1080p-2.5Mbp_8a4240.mp4",
        caption: "Evening Recovery Routine",
      },
      {
        id: "reel-5",
        poster:
          "/shopify-ref/camellia/eb2c08d017344bcfb096057e3b3100fe.thumbnail.00000_9d5155.jpg",
        videoPoster:
          "/shopify-ref/camellia/eb2c08d017344bcfb096057e3b3100fe.thumbnail.00000_e3a56d.jpg",
        videoSrc:
          "/shopify-ref/camellia/eb2c08d017344bcfb096057e3b3100fe.HD-1080p-3.3Mbp_714e85.mp4",
        caption: "Dewy Finish Elixir",
      },
    ] as CamelliaVideoReel[],
  },

  scrollingBanner: {
    items: [
      "All Days available",
      "hello@nuviagoodbeauty.com",
      "+1 (234) 66687-9",
    ],
  },

  footerTop: {
    topoSvg: "/shopify-ref/camellia/media-with-content_1160c5.svg",
    sideProductImage: "/shopify-ref/camellia/footer-product-img_470aff.png",
    centerBannerImage: "/shopify-ref/camellia/footer-image-new_2ad822.png",
    centerBadgeLogo: "/shopify-ref/camellia/nuvia1111_35a05e.png",
    followHeading: "Follow On",
    socialLinks: ["Instagram", "Linkedin", "Facebook", "YouTube", "Twitter"],
    tickerLogos: [
      "/shopify-ref/camellia/Vector_35f921.png",
      "/shopify-ref/camellia/Group_1484582471_c63781.png",
      "/shopify-ref/camellia/Group_1484582468_e4f66e.png",
      "/shopify-ref/camellia/Group_1484582469_e05c29.png",
      "/shopify-ref/camellia/Group_1484582470_fd4e57.png",
      "/shopify-ref/camellia/Group_1484582472_4ac42f.png",
    ],
  },

  footer: {
    logo: "/shopify-ref/camellia/footer-logo-new-1_14f4b1.svg",
    menuLinks: [
      { label: "Shop", path: "/catalog" },
      { label: "Merch", path: "/collections/moisturizers" },
      { label: "Collection", path: "/collections/serums" },
      { label: "Journal", path: "/pages/blog" },
      { label: "About", path: "/pages/o-nas" },
      { label: "Sale", path: "/collections/sale" },
      { label: "Contact Us", path: "/pages/dostavka-i-oplata" },
      { label: "Faq’s", path: "/pages/dostavka-i-oplata" },
    ],
    featuredProduct: {
      handle: "depuffing-eye-cream-copy",
      title: "Protect & Perfect Night Cream",
      price: "$1,099.00",
      compareAtPrice: "$1,199.00",
      unitPrice: "$109.90 per oz",
      image:
        "/shopify-ref/camellia/Mask_group_c058ef75-70f5-42b9-9532-d154ca115d6d_6e2c3e.png",
    },
    copyright: "© 2026, Nuvia",
  },
} as const;
