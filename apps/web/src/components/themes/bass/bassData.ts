export interface BassColorSwatch {
  label: string;
  hex: string;
  image: string;
}

export interface BassProductCardItem {
  handle: string;
  title: string;
  price: string;
  badge?: string;
  primaryImage: string;
  hoverImage: string;
  swatches: BassColorSwatch[];
}

export interface BassHeroSlide {
  id: string;
  layout: "split" | "statement" | "top";
  desktopImage: string;
  mobileImage: string;
  thumbImage: string;
  alt: string;
  headingLines?: string[];
  body?: string;
  statementParts?: { plain: string; em: string };
  specs?: { label: string; value: string }[];
  primaryCta: {
    label: string;
    price?: string;
    handle: string;
  };
  secondaryCta?: {
    label: string;
    handle: string;
  };
}

export interface BassProductSlideItem {
  index: string;
  detailImage: string;
  headingLines: string[];
  captionTop: string;
  captionBottom: string;
  eyebrow: string;
  handle: string;
  title: string;
  description: string;
  price: string;
  swatches: BassColorSwatch[];
}

export interface BassBentoTile {
  index: string;
  label: string;
  size: "large" | "small" | "wide";
  variant: "surface" | "accent" | "outline";
  image?: string;
  overlayOpacity?: number;
  value?: string;
  title: string;
  body: string;
  hrefPage?: string;
}

export type BassLineUpPanel =
  | { type: "product"; product: BassProductCardItem }
  | { type: "image"; image: string; caption: string }
  | { type: "end"; label: string; buttonLabel: string };

export interface BassHotspotItem {
  id: string;
  handle: string;
  title: string;
  price: string;
  image: string;
  xPercent: number;
  yPercent: number;
  labelPlacement: "top" | "bottom";
  shortSpec: string;
}

export interface BassBundleItem {
  handle: string;
  title: string;
  priceNum: number;
  price: string;
  defaultIncluded: boolean;
  options: {
    label: string;
    hex: string;
    image: string;
  }[];
}

export interface BassReviewItem {
  stars: number;
  title: string;
  quote: string;
  author: string;
  meta: string;
  productTitle: string;
  productHandle: string;
  productImage: string;
}

export interface BassBlogPost {
  slug: string;
  date: string;
  isoDate: string;
  title: string;
  excerpt: string;
  image: string;
  imageAlt: string;
  readTime: string;
  body: string[];
}

export const BASS_SWATCH_HEX: Record<string, string> = {
  Carbon: "#1B1B1D",
  Bone: "#E9E5DC",
  Ember: "#D9541E",
  Walnut: "#6A472F",
  Aluminium: "#C5C7CA",
};

const M = (filename: string) => `/shopify-ref/bass/${filename}`;

export const BASS_STAGE1_DATA = {
  promotionBar: [
    "Free 2-day shipping on orders over $99",
    "30-night home trial on everything",
  ],

  header: {
    logoWhite: M("bass-logo-white_8fb3b5.png"),
    navItems: [
      { label: "Shop", key: "shop", collection: "all" },
      { label: "Headphones", key: "headphones", collection: "headphones" },
      { label: "Speakers", key: "speakers", collection: "speakers" },
      { label: "Hi-fi", key: "hi-fi", collection: "hi-fi" },
      { label: "Best sellers", key: "best-sellers", collection: "best-sellers" },
    ],
    megaCategories: [
      { label: "Headphones", collection: "headphones", image: M("bass-cat-headphones_d058a8.jpg") },
      { label: "Earbuds", collection: "earbuds", image: M("bass-cat-earbuds_0bef5b.jpg") },
      { label: "Speakers", collection: "speakers", image: M("bass-cat-speakers_7301f3.jpg") },
      { label: "Home audio", collection: "home-audio", image: M("bass-cat-home-audio_5ed141.jpg") },
      { label: "Hi-fi", collection: "hi-fi", image: M("bass-cat-hi-fi_3870d4.jpg") },
      { label: "Accessories", collection: "accessories", image: M("bass-cat-accessories_a73e90.jpg") },
    ],
    megaBanners: [
      {
        eyebrow: "New this season",
        heading: "Hi-fi at home",
        collection: "hi-fi",
        image: M("bass-cat-hi-fi_3870d4.jpg"),
      },
      {
        eyebrow: "Take it outside",
        heading: "Sale",
        collection: "speakers",
        image: M("bass-ed-outdoor_eedf64.jpg"),
      },
    ],
    searchPlaceholders: ["Headphones", "Earbuds", "Speakers", "Turntables"],
  },

  heroSlides: [
    {
      id: "hero-bass-one",
      layout: "split",
      desktopImage: M("bass-hero-1-d_3dbbd3.jpg"),
      mobileImage: M("bass-hero-1-m_3adcd7.jpg"),
      thumbImage: M("bass-hero-1-d_3dbbd3.jpg"),
      alt: "Sound with weight.",
      headingLines: ["Sound", "with weight."],
      body: "Bass One. Wireless over-ear headphones with noise cancelling, 60 hours of battery and one dial for everything.",
      primaryCta: {
        label: "Shop Bass One",
        price: "$349.00",
        handle: "bass-one",
      },
    },
    {
      id: "hero-bass-shelf",
      layout: "statement",
      desktopImage: M("bass-hero-2-d_32bb38.jpg"),
      mobileImage: M("bass-hero-2-m_c57cd7.jpg"),
      thumbImage: M("bass-hero-2-d_32bb38.jpg"),
      alt: "Bass Shelf active stereo system",
      statementParts: {
        plain: "Two speakers, an amp inside, and a phono input for the deck. ",
        em: "Bass Shelf is the whole system.",
      },
      primaryCta: {
        label: "Shop Bass Shelf",
        handle: "bass-shelf",
      },
      secondaryCta: {
        label: "Add the Deck",
        handle: "bass-deck",
      },
    },
    {
      id: "hero-bass-go",
      layout: "top",
      desktopImage: M("bass-hero-3-d_d9293f.jpg"),
      mobileImage: M("bass-hero-3-m_0d5e45.jpg"),
      thumbImage: M("bass-hero-3-d_d9293f.jpg"),
      alt: "Take the low end outside.",
      headingLines: ["Take the low", "end outside."],
      specs: [
        { label: "Battery", value: "20 h" },
        { label: "Weight", value: "540 g" },
        { label: "Colours", value: "Carbon / Bone / Ember" },
      ],
      primaryCta: {
        label: "Shop Bass Go",
        price: "$129.00",
        handle: "bass-go",
      },
    },
  ] satisfies BassHeroSlide[],

  marqueeItems: [
    { label: "40 mm beryllium drivers", hrefType: "product" as const, target: "bass-one" },
    { label: "60 h battery", hrefType: "product" as const, target: "bass-one" },
    { label: "Bluetooth 5.4 multipoint", hrefType: "collection" as const, target: "wireless" },
    { label: "28 Hz low end", hrefType: "product" as const, target: "bass-sub" },
    { label: "Repairable by design", hrefType: "collection" as const, target: "accessories" },
  ],

  waveBand: {
    eyebrow: "The Bass sound",
    headingLines: ["Sound", "with weight."],
    body: "Every Bass product is tuned to the same curve: a low end you can feel, a midrange that stays honest and treble that never bites.",
    readouts: [
      { label: "Low end", value: "28 Hz" },
      { label: "Top end", value: "40 kHz" },
      { label: "Distortion", value: "0.05 %" },
      { label: "Peak level", value: "112 dB" },
    ],
    ctaLabel: "Explore the range",
    ctaCollection: "best-sellers",
  },

  categoryGallery: [
    { label: "Headphones", collection: "headphones", image: M("bass-cat-headphones_d058a8.jpg") },
    { label: "Earbuds", collection: "earbuds", image: M("bass-cat-earbuds_0bef5b.jpg") },
    { label: "Speakers", collection: "speakers", image: M("bass-cat-speakers_7301f3.jpg") },
    { label: "Home audio", collection: "home-audio", image: M("bass-cat-home-audio_5ed141.jpg") },
    { label: "Hi-fi", collection: "hi-fi", image: M("bass-cat-hi-fi_3870d4.jpg") },
  ],

  collectionTabs: [
    {
      id: "best-sellers",
      label: "Best sellers",
      collection: "best-sellers",
      products: [
        {
          handle: "bass-one",
          title: "Bass One",
          price: "$349.00",
          primaryImage: M("bass-p-bass-one-carbon_4692f7.jpg"),
          hoverImage: M("bass-p-bass-one-carbon-v2_559a7e.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-one-carbon_4692f7.jpg") },
            { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-one-bone_fda996.jpg") },
            { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-one-ember_8a4e82.jpg") },
          ],
        },
        {
          handle: "bass-buds",
          title: "Bass Buds",
          price: "$179.00",
          primaryImage: M("bass-p-bass-buds-carbon_b38c19.jpg"),
          hoverImage: M("bass-p-bass-buds-carbon-v2_68b290.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-buds-carbon_b38c19.jpg") },
            { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-buds-bone_48fd04.jpg") },
            { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-buds-ember_e6aef7.jpg") },
          ],
        },
        {
          handle: "bass-go",
          title: "Bass Go",
          price: "$129.00",
          primaryImage: M("bass-p-bass-go-carbon_0b0f58.jpg"),
          hoverImage: M("bass-p-bass-go-carbon-v2_df3241.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-go-carbon_0b0f58.jpg") },
            { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-go-bone_4d911c.jpg") },
            { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-go-ember_bda328.jpg") },
          ],
        },
        {
          handle: "bass-shelf",
          title: "Bass Shelf",
          price: "$549.00",
          primaryImage: M("bass-p-bass-shelf-carbon_5fb27f.jpg"),
          hoverImage: M("bass-p-bass-shelf-carbon-v2_613546.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-shelf-carbon_5fb27f.jpg") },
            { label: "Walnut", hex: BASS_SWATCH_HEX.Walnut!, image: M("bass-p-bass-shelf-walnut_5b4091.jpg") },
          ],
        },
        {
          handle: "bass-bar",
          title: "Bass Bar",
          price: "$449.00",
          primaryImage: M("bass-p-bass-bar-carbon_bc8eaa.jpg"),
          hoverImage: M("bass-p-bass-bar-carbon-v2_f70364.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-bar-carbon_bc8eaa.jpg") },
          ],
        },
        {
          handle: "bass-deck",
          title: "Bass Deck",
          price: "$429.00",
          primaryImage: M("bass-p-bass-deck-carbon_8676da.jpg"),
          hoverImage: M("bass-p-bass-deck-carbon-v2_22a35b.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-deck-carbon_8676da.jpg") },
            { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-deck-bone_7f30ce.jpg") },
          ],
        },
      ] satisfies BassProductCardItem[],
    },
    {
      id: "wireless",
      label: "Wireless",
      collection: "wireless",
      products: [
        {
          handle: "bass-one",
          title: "Bass One",
          price: "$349.00",
          primaryImage: M("bass-p-bass-one-carbon_4692f7.jpg"),
          hoverImage: M("bass-p-bass-one-carbon-v2_559a7e.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-one-carbon_4692f7.jpg") },
            { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-one-bone_fda996.jpg") },
            { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-one-ember_8a4e82.jpg") },
          ],
        },
        {
          handle: "bass-buds",
          title: "Bass Buds",
          price: "$179.00",
          primaryImage: M("bass-p-bass-buds-carbon_b38c19.jpg"),
          hoverImage: M("bass-p-bass-buds-carbon-v2_68b290.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-buds-carbon_b38c19.jpg") },
            { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-buds-bone_48fd04.jpg") },
            { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-buds-ember_e6aef7.jpg") },
          ],
        },
        {
          handle: "bass-buds-sport",
          title: "Bass Buds Sport",
          price: "$149.00",
          primaryImage: M("bass-p-bass-buds-sport-carbon_b964ff.jpg"),
          hoverImage: M("bass-p-bass-buds-sport-bone_dbcc6c.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-buds-sport-carbon_b964ff.jpg") },
            { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-buds-sport-bone_dbcc6c.jpg") },
          ],
        },
        {
          handle: "bass-go",
          title: "Bass Go",
          price: "$129.00",
          primaryImage: M("bass-p-bass-go-carbon_0b0f58.jpg"),
          hoverImage: M("bass-p-bass-go-carbon-v2_df3241.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-go-carbon_0b0f58.jpg") },
            { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-go-bone_4d911c.jpg") },
            { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-go-ember_bda328.jpg") },
          ],
        },
        {
          handle: "bass-room",
          title: "Bass Room",
          price: "$299.00",
          primaryImage: M("bass-p-bass-room-carbon_39dc0d.jpg"),
          hoverImage: M("bass-p-bass-room-carbon-v2_bf3537.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-room-carbon_39dc0d.jpg") },
            { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-room-bone_4664ee.jpg") },
          ],
        },
      ] satisfies BassProductCardItem[],
    },
    {
      id: "hi-fi",
      label: "Hi-fi",
      collection: "hi-fi",
      products: [
        {
          handle: "bass-shelf",
          title: "Bass Shelf",
          price: "$549.00",
          primaryImage: M("bass-p-bass-shelf-carbon_5fb27f.jpg"),
          hoverImage: M("bass-p-bass-shelf-carbon-v2_613546.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-shelf-carbon_5fb27f.jpg") },
            { label: "Walnut", hex: BASS_SWATCH_HEX.Walnut!, image: M("bass-p-bass-shelf-walnut_5b4091.jpg") },
          ],
        },
        {
          handle: "bass-deck",
          title: "Bass Deck",
          price: "$429.00",
          primaryImage: M("bass-p-bass-deck-carbon_8676da.jpg"),
          hoverImage: M("bass-p-bass-deck-carbon-v2_22a35b.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-deck-carbon_8676da.jpg") },
            { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-deck-bone_7f30ce.jpg") },
          ],
        },
        {
          handle: "bass-amp",
          title: "Bass Amp",
          price: "$249.00",
          primaryImage: M("bass-p-bass-amp-carbon_b8268f.jpg"),
          hoverImage: M("bass-p-bass-amp-carbon-v2_e523a1.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-amp-carbon_b8268f.jpg") },
            { label: "Aluminium", hex: BASS_SWATCH_HEX.Aluminium!, image: M("bass-p-bass-amp-aluminium_cee90a.jpg") },
          ],
        },
      ] satisfies BassProductCardItem[],
    },
  ],

  productSlides: [
    {
      index: "01",
      detailImage: M("bass-dt-dial_3f4f6f.jpg"),
      headingLines: ["One dial.", "No menus."],
      captionTop: "Detail 01",
      captionBottom: "Control dial",
      eyebrow: "Headphones",
      handle: "bass-one",
      title: "Bass One",
      description: "Wireless over-ear, noise cancelling, 60 hours.",
      price: "$349.00",
      swatches: [
        { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-one-carbon_4692f7.jpg") },
        { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-one-bone_fda996.jpg") },
        { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-one-ember_8a4e82.jpg") },
      ],
    },
    {
      index: "02",
      detailImage: M("bass-dt-needle_3cb94d.jpg"),
      headingLines: ["Drop", "the needle."],
      captionTop: "Detail 02",
      captionBottom: "Cartridge",
      eyebrow: "Turntables",
      handle: "bass-deck",
      title: "Bass Deck",
      description: "Belt drive, built-in phono stage, Bluetooth out.",
      price: "$429.00",
      swatches: [
        { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-deck-carbon_8676da.jpg") },
        { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-deck-bone_7f30ce.jpg") },
      ],
    },
    {
      index: "03",
      detailImage: M("bass-dt-fabric_d0868f.jpg"),
      headingLines: ["Fabric you", "hear through."],
      captionTop: "Detail 03",
      captionBottom: "Acoustic weave",
      eyebrow: "Speakers",
      handle: "bass-room",
      title: "Bass Room",
      description: "A wireless speaker that tunes itself to the room.",
      price: "$299.00",
      swatches: [
        { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-room-carbon_39dc0d.jpg") },
        { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-room-bone_4664ee.jpg") },
      ],
    },
    {
      index: "04",
      detailImage: M("bass-dt-knob_26a745.jpg"),
      headingLines: ["A knob", "with weight."],
      captionTop: "Detail 04",
      captionBottom: "Volume knob",
      eyebrow: "Amplifiers",
      handle: "bass-amp",
      title: "Bass Amp",
      description: "Desktop DAC and headphone amp.",
      price: "$249.00",
      swatches: [
        { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-amp-carbon_b8268f.jpg") },
        { label: "Aluminium", hex: BASS_SWATCH_HEX.Aluminium!, image: M("bass-p-bass-amp-aluminium_cee90a.jpg") },
      ],
    },
  ] satisfies BassProductSlideItem[],

  bentoGrid: {
    eyebrow: "Why Bass",
    headingLines: ["Engineered,", "not decorated."],
    body: "Six decisions that you hear, and feel, every day.",
    tiles: [
      {
        index: "01",
        label: "Drivers",
        size: "large",
        variant: "surface",
        image: M("bass-ed-exploded_3fa81a.jpg"),
        overlayOpacity: 0.45,
        title: "40 mm, beryllium coated",
        body: "Stiff, light and fast. The driver stops when the music stops.",
      },
      {
        index: "02",
        label: "Battery",
        size: "small",
        variant: "accent",
        value: "60 h",
        title: "On one charge",
        body: "Five minutes on the cable gives five more hours.",
      },
      {
        index: "03",
        label: "Noise cancelling",
        size: "small",
        variant: "surface",
        value: "8 mics",
        title: "Adaptive",
        body: "Reads the room a thousand times a second.",
      },
      {
        index: "04",
        label: "Wireless",
        size: "wide",
        variant: "outline",
        value: "aptX Lossless",
        title: "Bluetooth 5.4, two devices at once",
        body: "Laptop and phone stay connected. The call wins, then the music comes back.",
      },
      {
        index: "05",
        label: "Controls",
        size: "wide",
        variant: "surface",
        image: M("bass-dt-dial_3f4f6f.jpg"),
        overlayOpacity: 0.5,
        title: "A dial you find without looking",
        body: "Machined aluminium, 64 steps, one click to pause.",
      },
      {
        index: "06",
        label: "Repair",
        size: "small",
        variant: "surface",
        value: "11 screws",
        title: "No glue",
        body: "Pads, battery and drivers are sold as parts.",
        hrefPage: "warranty",
      },
      {
        index: "07",
        label: "Warranty",
        size: "small",
        variant: "outline",
        value: "2 yr",
        title: "On everything",
        body: "Parts stay available for seven years.",
        hrefPage: "warranty",
      },
    ] satisfies BassBentoTile[],
  },

  fullscreenVideoProduct: {
    desktopVideo: M("3d2572656d63401fa5f8dca6c2230a2b.HD-720p-4.5Mbps_d20176.mp4"),
    desktopPoster: M("3d2572656d63401fa5f8dca6c2230a2b.thumbnail.00000_350b77.jpg"),
    mobileVideo: M("97a216b0f724499abaca00ddf5707638.HD-1080p-7.2Mbp_22f6bd.mp4"),
    mobilePoster: M("97a216b0f724499abaca00ddf5707638.thumbnail.00000_5f7b73.jpg"),
    eyebrow: "Bass One",
    heading: "Quiet when you want it",
    body: "Eight microphones read the room a thousand times a second, so the world steps back and the music stays.",
    product: {
      handle: "bass-one",
      title: "Bass One",
      price: "$349.00",
      primaryImage: M("bass-p-bass-one-carbon_4692f7.jpg"),
      hoverImage: M("bass-p-bass-one-carbon-v2_559a7e.jpg"),
      swatches: [
        { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-one-carbon_4692f7.jpg") },
        { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-one-bone_fda996.jpg") },
        { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-one-ember_8a4e82.jpg") },
      ],
    } satisfies BassProductCardItem,
  },

  lineUp: {
    eyebrow: "The line-up",
    heading: "Every room, covered.",
    body: "From the pocket to the living room: one sound, tuned by the same people.",
    panels: [
      {
        type: "product",
        product: {
          handle: "bass-one",
          title: "Bass One",
          price: "$349.00",
          primaryImage: M("bass-p-bass-one-carbon_4692f7.jpg"),
          hoverImage: M("bass-p-bass-one-carbon-v2_559a7e.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-one-carbon_4692f7.jpg") },
            { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-one-bone_fda996.jpg") },
            { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-one-ember_8a4e82.jpg") },
          ],
        },
      },
      { type: "image", image: M("bass-ed-living_dfe658.jpg"), caption: "Living room" },
      {
        type: "product",
        product: {
          handle: "bass-shelf",
          title: "Bass Shelf",
          price: "$549.00",
          primaryImage: M("bass-p-bass-shelf-carbon_5fb27f.jpg"),
          hoverImage: M("bass-p-bass-shelf-carbon-v2_613546.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-shelf-carbon_5fb27f.jpg") },
            { label: "Walnut", hex: BASS_SWATCH_HEX.Walnut!, image: M("bass-p-bass-shelf-walnut_5b4091.jpg") },
          ],
        },
      },
      {
        type: "product",
        product: {
          handle: "bass-deck",
          title: "Bass Deck",
          price: "$429.00",
          primaryImage: M("bass-p-bass-deck-carbon_8676da.jpg"),
          hoverImage: M("bass-p-bass-deck-carbon-v2_22a35b.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-deck-carbon_8676da.jpg") },
            { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-deck-bone_7f30ce.jpg") },
          ],
        },
      },
      { type: "image", image: M("bass-ed-desk_7221b1.jpg"), caption: "Desk" },
      {
        type: "product",
        product: {
          handle: "bass-amp",
          title: "Bass Amp",
          price: "$249.00",
          primaryImage: M("bass-p-bass-amp-carbon_b8268f.jpg"),
          hoverImage: M("bass-p-bass-amp-carbon-v2_e523a1.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-amp-carbon_b8268f.jpg") },
            { label: "Aluminium", hex: BASS_SWATCH_HEX.Aluminium!, image: M("bass-p-bass-amp-aluminium_cee90a.jpg") },
          ],
        },
      },
      {
        type: "product",
        product: {
          handle: "bass-go",
          title: "Bass Go",
          price: "$129.00",
          primaryImage: M("bass-p-bass-go-carbon_0b0f58.jpg"),
          hoverImage: M("bass-p-bass-go-carbon-v2_df3241.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-go-carbon_0b0f58.jpg") },
            { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-go-bone_4d911c.jpg") },
            { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-go-ember_bda328.jpg") },
          ],
        },
      },
      { type: "image", image: M("bass-ed-film_5514bb.jpg"), caption: "Movie night" },
      {
        type: "product",
        product: {
          handle: "bass-bar",
          title: "Bass Bar",
          price: "$449.00",
          primaryImage: M("bass-p-bass-bar-carbon_bc8eaa.jpg"),
          hoverImage: M("bass-p-bass-bar-carbon-v2_f70364.jpg"),
          swatches: [
            { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-bar-carbon_bc8eaa.jpg") },
          ],
        },
      },
      { type: "end", label: "All gear", buttonLabel: "Shop everything" },
    ] satisfies BassLineUpPanel[],
  },

  shopTheLineup: {
    eyebrow: "Shop the line-up",
    heading: "One sound. Four ways to carry it.",
    body: "Tap a product to see it, or add the whole set.",
    bgImage: M("bass-ed-lineup_219c32.jpg"),
    hotspots: [
      {
        id: "hs-buds",
        handle: "bass-buds",
        title: "Bass Buds",
        price: "$179.00",
        image: M("bass-p-bass-buds-carbon_b38c19.jpg"),
        xPercent: 21,
        yPercent: 60,
        labelPlacement: "top",
        shortSpec: "11 mm dynamic · ANC · 36 h total",
      },
      {
        id: "hs-go",
        handle: "bass-go",
        title: "Bass Go",
        price: "$129.00",
        image: M("bass-p-bass-go-carbon_0b0f58.jpg"),
        xPercent: 39,
        yPercent: 61,
        labelPlacement: "bottom",
        shortSpec: "IP67 waterproof · 20 h · 540 g",
      },
      {
        id: "hs-one",
        handle: "bass-one",
        title: "Bass One",
        price: "$349.00",
        image: M("bass-p-bass-one-carbon_4692f7.jpg"),
        xPercent: 60,
        yPercent: 52,
        labelPlacement: "top",
        shortSpec: "40 mm beryllium · 8-mic ANC · 60 h",
      },
      {
        id: "hs-room",
        handle: "bass-room",
        title: "Bass Room",
        price: "$299.00",
        image: M("bass-p-bass-room-carbon_39dc0d.jpg"),
        xPercent: 77,
        yPercent: 54,
        labelPlacement: "bottom",
        shortSpec: "Wi-Fi & AirPlay 2 · Auto room EQ",
      },
    ] satisfies BassHotspotItem[],
  },

  stats: {
    eyebrow: "By the numbers",
    heading: "Engineered, then measured",
    items: [
      { value: "60", affix: "h", label: "Battery", description: "Bass One on a single charge" },
      { value: "28", affix: "Hz", label: "Low end", description: "Where Bass Sub starts" },
      { value: "8", affix: "", label: "Microphones", description: "Adaptive noise cancelling" },
      { value: "2", affix: "yr", label: "Warranty", description: "On everything we make" },
    ],
  },

  worksWith: {
    heading: "Works with",
    brands: [
      { name: "Nordvolt", image: M("bass-brand-nordvolt_a3de54.png") },
      { name: "Tessel", image: M("bass-brand-tessel_4d5cc7.png") },
      { name: "Ohmworks", image: M("bass-brand-ohmworks_7cc26e.png") },
      { name: "Kiloherz", image: M("bass-brand-kiloherz_062a75.png") },
      { name: "Halden Audio", image: M("bass-brand-halden_42215f.png") },
      { name: "Fonograf", image: M("bass-brand-fonograf_c59c7b.png") },
      { name: "Prisma", image: M("bass-brand-prisma_c5713c.png") },
      { name: "Aural Dept.", image: M("bass-brand-aural_6b23ee.png") },
    ],
  },

  comparison: {
    eyebrow: "Compare",
    heading: "Which Bass is yours?",
    columns: [
      { title: "Bass One", handle: "bass-one", highlight: true },
      { title: "Bass One Studio", handle: "bass-one-studio", highlight: false },
      { title: "Bass Buds", handle: "bass-buds", highlight: false },
    ],
    rows: [
      {
        feature: "Best for",
        values: ["Travel and the office", "Mixing and long sessions", "Every day"],
      },
      {
        feature: "Drivers",
        values: ["40 mm dynamic", "50 mm planar", "11 mm dynamic"],
      },
      {
        feature: "Noise cancelling",
        values: [true, false, true],
      },
      {
        feature: "Wireless",
        detail: "Bluetooth 5.4",
        values: [true, false, true],
      },
      {
        feature: "Battery",
        values: ["60 h", "Wired", "9 h, 36 h with case"],
      },
      {
        feature: "Weight",
        values: ["268 g", "312 g", "5.2 g per bud"],
      },
      {
        feature: "Price",
        values: ["$349", "$279", "$179"],
      },
    ],
    ctaLabel: "Shop headphones",
    ctaCollection: "headphones",
  },

  preorderSpotlight: {
    headingLine1: "The low end",
    headingLine2Plain: "is ",
    headingLine2Highlight: "almost here",
    body: "Bass Sub reaches down to 28 Hz and pairs in one tap. Reserve yours now and be the first to feel it.",
    ctaLabel: "Pre-order",
    bgImage: M("bass-ed-film_5514bb.jpg"),
    product: {
      handle: "bass-sub",
      title: "Bass Sub",
      price: "$399.00",
      badge: "Pre-order",
      primaryImage: M("bass-p-bass-sub-carbon_7ef2f6.jpg"),
      hoverImage: M("bass-p-bass-sub-carbon_7ef2f6.jpg"),
      swatches: [
        { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-sub-carbon_7ef2f6.jpg") },
      ],
    } satisfies BassProductCardItem,
  },

  bundleBuilder: {
    heading: "Better together",
    body: "Build your setup and save when the pieces ship together.",
    discountPercent: 20,
    summaryTitle: "4 pieces, one checkout",
    ctaLabel: "Add the selected",
    items: [
      {
        handle: "bass-one",
        title: "Bass One",
        priceNum: 349,
        price: "$349.00",
        defaultIncluded: true,
        options: [
          { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-one-carbon_4692f7.jpg") },
          { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-one-bone_fda996.jpg") },
          { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-one-ember_8a4e82.jpg") },
        ],
      },
      {
        handle: "bass-stand",
        title: "Bass Stand",
        priceNum: 59,
        price: "$59.00",
        defaultIncluded: true,
        options: [
          { label: "Aluminium", hex: BASS_SWATCH_HEX.Aluminium!, image: M("bass-p-bass-stand-aluminium_d84013.jpg") },
        ],
      },
      {
        handle: "bass-case",
        title: "Bass Case",
        priceNum: 39,
        price: "$39.00",
        defaultIncluded: true,
        options: [
          { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-case-carbon_1b17aa.jpg") },
        ],
      },
      {
        handle: "bass-cable",
        title: "Bass Cable",
        priceNum: 29,
        price: "$29.00",
        defaultIncluded: true,
        options: [
          { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-cable-carbon_a3aed1.jpg") },
          { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-cable-carbon_a3aed1.jpg") },
        ],
      },
    ] satisfies BassBundleItem[],
  },

  beforeAfter: {
    heading: "Carbon or bone",
    body: "The same sound in two finishes. Drag the line to compare, then pick the one that suits your desk.",
    ctaLabel: "Shop Bass One",
    ctaHandle: "bass-one",
    beforeLabel: "Obsidian",
    afterLabel: "Oxblood",
    beforeImage: M("bass-p-bass-one-carbon_4692f7.jpg"),
    afterImage: M("bass-p-bass-one-bone_fda996.jpg"),
  },

  reviews: {
    heading: "Rated by the people who listen",
    score: "4.9",
    subtitle: "Based on 2,140 reviews",
    items: [
      {
        stars: 5,
        title: "The quiet is unreal",
        quote: "Trains, open offices, a long flight: all of it just drops away. The battery lasted my whole week away.",
        author: "Clara V.",
        meta: "Verified buyer · Berlin",
        productTitle: "Bass One",
        productHandle: "bass-one",
        productImage: M("bass-p-bass-one-carbon_4692f7.jpg"),
      },
      {
        stars: 5,
        title: "Small speaker, big room",
        quote: "I bought it for the balcony and it now follows me everywhere. It survived a full dunk in the lake.",
        author: "Noah P.",
        meta: "Verified buyer · Amsterdam",
        productTitle: "Bass Go",
        productHandle: "bass-go",
        productImage: M("bass-p-bass-go-carbon_0b0f58.jpg"),
      },
      {
        stars: 5,
        title: "Set up in ten minutes",
        quote: "Plugged the turntable into the speakers and that was it. Warm, detailed and far better than the price suggests.",
        author: "Mei L.",
        meta: "Verified buyer · Singapore",
        productTitle: "Bass Shelf",
        productHandle: "bass-shelf",
        productImage: M("bass-p-bass-shelf-carbon_5fb27f.jpg"),
      },
      {
        stars: 4,
        title: "They never fall out",
        quote: "I run five days a week and these have not moved once. Calls are clear even in the wind.",
        author: "Jonas K.",
        meta: "Verified buyer · Copenhagen",
        productTitle: "Bass Buds Sport",
        productHandle: "bass-buds-sport",
        productImage: M("bass-p-bass-buds-sport-carbon_b964ff.jpg"),
      },
    ] satisfies BassReviewItem[],
  },

  faq: {
    eyebrow: "Support",
    heading: "Questions, answered.",
    groups: [
      {
        title: "Sound and setup",
        items: [
          {
            q: "Do I need an app?",
            a: "No. Everything pairs from the device itself. The Bass app adds an equaliser, room tuning and firmware updates if you want them.",
          },
          {
            q: "Can I connect a turntable?",
            a: "Yes. Bass Shelf has a phono input, and Bass Deck has a phono stage built in, so it plugs into any Bass speaker.",
          },
          {
            q: "Will two speakers play in stereo?",
            a: "Two Bass Room or two Bass Go speakers pair as a stereo set in one tap.",
          },
        ],
      },
      {
        title: "Orders and warranty",
        items: [
          {
            q: "How long is the home trial?",
            a: "30 nights from the day your order arrives. Return shipping is free.",
          },
          {
            q: "What does the warranty cover?",
            a: "Two years on everything we make, batteries included. Parts stay available for seven years.",
          },
          {
            q: "When will my order ship?",
            a: "Orders placed before 2 pm ship the same day. Delivery takes two working days.",
          },
        ],
      },
    ],
  },

  blogPosts: [
    {
      slug: "desk-audio",
      date: "December 9, 2026",
      isoDate: "2026-12-09",
      title: "Desk audio: small space, proper sound",
      excerpt: "A DAC, a headphone amp and open-back headphones turn a desk into a listening room.",
      image: M("bass-ed-desk_7221b1.jpg"),
      imageAlt: "Headphone amplifier and headphones on a wooden desk",
      readTime: "4 min read",
      body: [
        "Most desktop listening compromises twice: tiny laptop converters starve low-impedance drivers, while noisy USB buses raise the noise floor before music even begins.",
        "Start with a dedicated DAC and Class-A headphone amplifier like Bass Amp. A machined 64-step volume potentiometer gives clean channel balance even at whisper-quiet late-night levels.",
        "Pair it with neutral over-ear monitors — Bass One wired over USB-C lossless or Bass One Studio planar drivers — and place them on an anodised Bass Stand so your workspace stays uncluttered and intentional.",
      ],
    },
    {
      slug: "inside-bass-one",
      date: "December 9, 2026",
      isoDate: "2026-12-09",
      title: "Inside Bass One: built to be opened",
      excerpt: "Eleven screws, no glue. Why we designed our headphones to come apart.",
      image: M("bass-ed-exploded_3fa81a.jpg"),
      imageAlt: "Exploded view of a headphone ear cup",
      readTime: "5 min read",
      body: [
        "Headphone batteries age long before acoustic transducers do. Yet almost every modern wireless headphone seals its cell behind ultrasonic welds and permanent adhesive.",
        "Bass One is held together by eleven Torx T6 fasteners. Magnetic lambskin-alternative cushions lift off in one second; beneath them, the battery module unplugs on a standard JST connector.",
        "Every replacement pad, headband cushion, lithium cell and 40 mm beryllium driver assembly stays stocked for seven years from the product's final production run.",
      ],
    },
    {
      slug: "first-vinyl-setup",
      date: "December 9, 2026",
      isoDate: "2026-12-09",
      title: "A first vinyl setup that will not hold you back",
      excerpt: "A turntable, a pair of active speakers and one cable. That is all it takes to start.",
      image: M("bass-dt-needle_3cb94d.jpg"),
      imageAlt: "Close view of a stylus on a record",
      readTime: "3 min read",
      body: [
        "Getting into records does not require a tower of separates. All a clean analogue signal path needs is accurate platter speed, a well-aligned moving-magnet cartridge and an honest phono preamplifier.",
        "Bass Deck isolates its die-cast aluminium platter with a silicone belt drive and houses a switchable RIAA phono stage inside its damped plinth. Connect one shielded RCA lead straight into Bass Shelf and press play.",
        "When you want late-night listening without disturbing the flat, flip the rear switch to broadcast lossless Bluetooth 5.4 straight to Bass One.",
      ],
    },
  ] satisfies BassBlogPost[],

  footer: {
    helpLinks: [
      { label: "Shipping and returns", page: "shipping-returns" },
      { label: "Warranty and repairs", page: "warranty" },
      { label: "Contact", page: "contact" },
      { label: "Search", page: "search" },
    ],
    companyLinks: [
      { label: "About", page: "about" },
      { label: "Journal", page: "journal" },
      { label: "Stockists", page: "stockists" },
      { label: "Contact", page: "contact" },
    ],
    newsletterHeading: "Stay in the loop",
    newsletterText: "New releases, firmware notes and the occasional playlist.",
    wordmark: "BASS",
    copyright: "© 2026 Bass.",
    countries: [
      "Netherlands (USD $)",
      "United States (USD $)",
      "United Kingdom (USD $)",
      "Germany (USD $)",
      "Denmark (USD $)",
      "Japan (USD $)",
    ],
    payments: ["Visa", "Mastercard", "American Express", "PayPal", "Diners Club", "Discover"],
  },
} as const;
