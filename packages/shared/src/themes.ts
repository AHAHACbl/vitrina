import { z } from "zod";

export const THEME_CODES = [
  "sever",
  "techno",
  "botanika",
  "urban",
  "klassika",
  "ignite",
  "impact",
  "prestige",
  "broadcast",
  "symmetry",
  "borders",
  "copenhagen",
  "beyours",
  "local",
  "pipeline",
] as const;
export type ThemeCode = (typeof THEME_CODES)[number];
export const themeCodeSchema = z.enum(THEME_CODES);

export const SHOPIFY_DEMO_KEYS: Readonly<Record<ThemeCode, string>> = {
  sever: "creative",
  techno: "bass",
  botanika: "camellia",
  urban: "blaze",
  klassika: "nuxio",
  ignite: "ignite",
  impact: "impact",
  prestige: "prestige",
  broadcast: "broadcast",
  symmetry: "symmetry",
  borders: "borders",
  copenhagen: "copenhagen",
  beyours: "beyours",
  local: "local",
  pipeline: "pipeline",
};

export const DEMO_STORE_SLUGS: Readonly<Record<ThemeCode, string>> = {
  sever: "creative-demo",
  techno: "bass-demo",
  klassika: "nuxio-demo",
  botanika: "camellia-demo",
  urban: "blaze-demo",
  ignite: "ignite-demo",
  impact: "impact-demo",
  prestige: "prestige-demo",
  broadcast: "broadcast-demo",
  symmetry: "symmetry-demo",
  borders: "borders-demo",
  copenhagen: "copenhagen-demo",
  beyours: "beyours-demo",
  local: "local-demo",
  pipeline: "pipeline-demo",
};

const LEGACY_DEMO_STORE_SLUGS: Readonly<Record<string, ThemeCode>> = {
  "dawn-demo": "sever",
  "warehouse-demo": "techno",
  "sense-demo": "botanika",
  "impulse-demo": "urban",
};

export function getDemoStoreSlug(code: ThemeCode): string {
  return DEMO_STORE_SLUGS[code];
}

export function getDemoThemeBySlug(slug: string): ThemeCode | null {
  const clean = slug.trim().toLowerCase();
  for (const code of THEME_CODES) {
    if (DEMO_STORE_SLUGS[code] === clean) return code;
  }
  return LEGACY_DEMO_STORE_SLUGS[clean] ?? null;
}

export const SECTION_TYPES = [
  "announcement_bar",
  "hero_banner",
  "category_grid",
  "featured_products",
  "promo_split",
  "benefits_strip",
  "marketplace_badges",
  "reviews_carousel",
  "faq_accordion",
  "newsletter_signup",
  "custom_html",
  "footer",
] as const;
export type SectionType = (typeof SECTION_TYPES)[number];
export const sectionTypeSchema = z.enum(SECTION_TYPES);

export const SECTION_TYPE_LABELS_RU: Readonly<Record<SectionType, string>> = {
  announcement_bar: "Верхняя полоса анонса",
  hero_banner: "Главный баннер",
  category_grid: "Сетка коллекций и категорий",
  featured_products: "Витрина избранных товаров",
  promo_split: "Промо-блок с фото и текстом",
  benefits_strip: "Преимущества магазина",
  marketplace_badges: "Бейджи Ozon / Wildberries / Яндекс Маркет",
  reviews_carousel: "Отзывы покупателей",
  faq_accordion: "Частые вопросы (FAQ)",
  newsletter_signup: "Подписка на новости",
  custom_html: "Пользовательский HTML-блок",
  footer: "Подвал сайта",
};

export const themeTokensSchema = z.object({
  colorBg: z.string().min(4).max(32),
  colorSurface: z.string().min(4).max(32),
  colorText: z.string().min(4).max(32),
  colorMuted: z.string().min(4).max(32),
  colorPrimary: z.string().min(4).max(32),
  colorPrimaryText: z.string().min(4).max(32),
  colorAccent: z.string().min(4).max(32),
  colorBorder: z.string().min(4).max(32),
  fontHeading: z.string().min(1).max(120),
  fontBody: z.string().min(1).max(120),
  radiusCard: z.enum(["0px", "4px", "8px", "12px", "16px", "24px"]),
  radiusButton: z.enum(["0px", "4px", "8px", "12px", "9999px"]),
  containerMaxWidth: z.enum(["1140px", "1240px", "1320px", "1440px"]),
  headerStyle: z.enum(["minimal", "centered", "split", "bold"]),
  cardAspectRatio: z.enum(["square", "portrait", "landscape"]),
});
export type ThemeTokens = z.infer<typeof themeTokensSchema>;

const baseSectionFields = {
  id: z.string().min(1).max(64),
  enabled: z.boolean().default(true),
};

export const announcementBarSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("announcement_bar"),
  settings: z.object({
    text: z.string().min(1).max(240),
    linkText: z.string().max(80).optional(),
    linkUrl: z.string().max(240).optional(),
    backgroundColor: z.string().max(32).optional(),
    textColor: z.string().max(32).optional(),
  }),
});

export const heroBannerSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("hero_banner"),
  settings: z.object({
    eyebrow: z.string().max(120).optional(),
    heading: z.string().min(1).max(200),
    subheading: z.string().max(400),
    primaryCtaText: z.string().min(1).max(80),
    primaryCtaUrl: z.string().min(1).max(240),
    secondaryCtaText: z.string().max(80).optional(),
    secondaryCtaUrl: z.string().max(240).optional(),
    imageUrl: z.string().max(500),
    layout: z.enum(["split", "cover", "poster", "frame", "device"]).optional(),
    overlayOpacity: z.number().min(0).max(0.85).default(0.35),
    alignment: z.enum(["left", "center"]).default("left"),
  }),
});

export const categoryGridSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("category_grid"),
  settings: z.object({
    heading: z.string().min(1).max(160),
    subheading: z.string().max(300).optional(),
    columns: z.union([z.literal(2), z.literal(3), z.literal(4)]).default(3),
    maxItems: z.number().int().min(1).max(12).default(6),
  }),
});

export const featuredProductsSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("featured_products"),
  settings: z.object({
    heading: z.string().min(1).max(160),
    subheading: z.string().max(300).optional(),
    collectionHandle: z.string().max(120).optional(),
    limit: z.number().int().min(2).max(24).default(8),
    columns: z.union([z.literal(2), z.literal(3), z.literal(4)]).default(4),
    showViewAllButton: z.boolean().default(true),
  }),
});

export const promoSplitSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("promo_split"),
  settings: z.object({
    badge: z.string().max(80).optional(),
    heading: z.string().min(1).max(200),
    body: z.string().min(1).max(800),
    ctaText: z.string().min(1).max(80),
    ctaUrl: z.string().min(1).max(240),
    imageUrl: z.string().max(500),
    imagePosition: z.enum(["left", "right"]).default("right"),
  }),
});

export const benefitsStripSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("benefits_strip"),
  settings: z.object({
    heading: z.string().max(160).optional(),
    items: z
      .array(
        z.object({
          icon: z.string().min(1).max(40),
          title: z.string().min(1).max(120),
          description: z.string().min(1).max(240),
        }),
      )
      .min(1)
      .max(6),
  }),
});

export const marketplaceBadgesSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("marketplace_badges"),
  settings: z.object({
    heading: z.string().min(1).max(180),
    subheading: z.string().max(320).optional(),
    badges: z
      .array(
        z.object({
          platform: z.enum(["ozon", "wildberries", "yandex_market"]),
          rating: z.string().max(16),
          reviewsText: z.string().max(80),
          url: z.string().max(300).optional(),
        }),
      )
      .min(1)
      .max(3),
  }),
});

export const reviewsCarouselSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("reviews_carousel"),
  settings: z.object({
    heading: z.string().min(1).max(160),
    subheading: z.string().max(300).optional(),
    maxItems: z.number().int().min(1).max(12).default(6),
  }),
});

export const faqAccordionSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("faq_accordion"),
  settings: z.object({
    heading: z.string().min(1).max(160),
    items: z
      .array(
        z.object({
          question: z.string().min(1).max(240),
          answer: z.string().min(1).max(1000),
        }),
      )
      .min(1)
      .max(12),
  }),
});

export const newsletterSignupSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("newsletter_signup"),
  settings: z.object({
    heading: z.string().min(1).max(180),
    subheading: z.string().max(320),
    placeholder: z.string().max(120).default("Ваш e-mail"),
    buttonText: z.string().max(80).default("Подписаться"),
    promoHint: z.string().max(160).optional(),
  }),
});

export const customHtmlSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("custom_html"),
  settings: z.object({
    title: z.string().max(120).optional(),
    html: z.string().max(12_000),
    fullWidth: z.boolean().default(false),
  }),
});

export const footerSectionSchema = z.object({
  ...baseSectionFields,
  type: z.literal("footer"),
  settings: z.object({
    aboutText: z.string().max(500),
    showLegalDetails: z.boolean().default(true),
    showPaymentBadges: z.boolean().default(true),
    copyrightText: z.string().max(200),
    telegramUrl: z.string().max(240).optional(),
    vkUrl: z.string().max(240).optional(),
  }),
});

export const themeSectionSchema = z.discriminatedUnion("type", [
  announcementBarSectionSchema,
  heroBannerSectionSchema,
  categoryGridSectionSchema,
  featuredProductsSectionSchema,
  promoSplitSectionSchema,
  benefitsStripSectionSchema,
  marketplaceBadgesSectionSchema,
  reviewsCarouselSectionSchema,
  faqAccordionSectionSchema,
  newsletterSignupSectionSchema,
  customHtmlSectionSchema,
  footerSectionSchema,
]);
export type ThemeSection = z.infer<typeof themeSectionSchema>;

export const themeConfigSchema = z.object({
  themeCode: themeCodeSchema,
  tokens: themeTokensSchema,
  header: z.object({
    logoText: z.string().min(1).max(80),
    logoUrl: z.string().max(400).optional(),
    showSearch: z.boolean().default(true),
    showAccount: z.boolean().default(true),
    showCart: z.boolean().default(true),
  }),
  seo: z.object({
    titleTemplate: z.string().min(1).max(160),
    defaultDescription: z.string().max(320),
    ogImageUrl: z.string().max(400).optional(),
  }),
  sections: z.array(themeSectionSchema).min(1).max(24),
});
export type ThemeConfig = z.infer<typeof themeConfigSchema>;

export interface ThemeCatalogEntry {
  code: ThemeCode;
  demoSlug: string;
  name: string;
  tagline: string;
  description: string;
  recommendedNiches: readonly string[];
  minPlan: "starter" | "basic" | "grow";
  previewImageUrl: string;
  previewPalette: readonly [string, string, string, string];
  defaultConfig: ThemeConfig;
}

type Layout = NonNullable<
  Extract<ThemeSection, { type: "hero_banner" }>["settings"]["layout"]
>;
export const BANNER_LAYOUTS: Record<Layout, string> = {
  split: "Текст и фото",
  cover: "Фото на всю ширину",
  frame: "Фото в арке",
  device: "Панорама",
  poster: "Плакат",
};
export const DEFAULT_LAYOUTS: Record<ThemeCode, Layout> = {
  sever: "split",
  klassika: "cover",
  botanika: "frame",
  urban: "poster",
  techno: "device",
  ignite: "device",
  impact: "poster",
  prestige: "cover",
  broadcast: "split",
  symmetry: "cover",
  borders: "frame",
  copenhagen: "frame",
  beyours: "split",
  local: "poster",
  pipeline: "cover",
};

const SANS_HEADING = "'Manrope', 'Inter', system-ui, sans-serif";
const GEOMETRIC_HEADING = "'Space Grotesk', 'Inter', system-ui, sans-serif";
const SERIF_HEADING = "'Cormorant Garamond', Georgia, serif";
const SANS_BODY = "'Inter', system-ui, sans-serif";

interface Preset {
  name: string;
  tagline: string;
  description: string;
  niches: readonly string[];
  minPlan: ThemeCatalogEntry["minPlan"];
  previewPalette: readonly [string, string, string, string];
  tokens: ThemeTokens;
  announcement: {
    text: string;
    backgroundColor: string;
    textColor: string;
    linkText?: string;
    linkUrl?: string;
  };
  hero: {
    imageUrl: string;
    eyebrow?: string;
    heading: string;
    subheading: string;
    primaryCtaText: string;
    secondaryCtaText?: string;
    secondaryCtaUrl?: string;
    overlayOpacity: number;
    alignment: "left" | "center";
  };
  featuredHeading: string;
  featuredColumns: 2 | 3 | 4;
  categoriesHeading: string;
  categoriesColumns: 2 | 3 | 4;
  categoriesMaxItems: number;
  sectionOrder: readonly ("featured" | "categories" | "promo")[];
  promo: {
    imageUrl: string;
    badge: string;
    heading: string;
    body: string;
    ctaText: string;
    imagePosition: "left" | "right";
  };
  footerAbout: string;
}

const presets: Record<ThemeCode, Preset> = {
  sever: {
    name: "Creative",
    tagline:
      "Архитектурный минимализм, терракотовые акценты и чистая портретная сетка",
    description:
      "Двухкадровая обложка во всю ширину, скруглённые карточки коллекций и спокойная подача повседневного гардероба из органического хлопка.",
    minPlan: "starter",
    niches: ["Одежда", "Обувь", "Аксессуары"],
    previewPalette: ["#FFFFFF", "#E88565", "#212121", "#F2F2F2"],
    tokens: {
      colorBg: "#FFFFFF",
      colorSurface: "#F2F2F2",
      colorText: "#212121",
      colorMuted: "#717171",
      colorPrimary: "#E88565",
      colorPrimaryText: "#FFFFFF",
      colorAccent: "#C00000",
      colorBorder: "#E5E5E5",
      fontHeading: SANS_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "8px",
      radiusButton: "9999px",
      containerMaxWidth: "1440px",
      headerStyle: "minimal",
      cardAspectRatio: "portrait",
    },
    announcement: {
      text: "Бесплатная доставка по России при заказе от 10 000 ₽ · Новая капсула CHALK",
      backgroundColor: "#212121",
      textColor: "#FFFFFF",
    },
    hero: {
      imageUrl: "/images/heroes/creative-hero-1.jpg",
      eyebrow: "КОЛЛЕКЦИЯ CHALK",
      heading: "Вневременной крой",
      subheading:
        "Мягкие куртки-рубашки и брюки из органического хлопка — как верхний или средний слой в любую погоду.",
      primaryCtaText: "Мужская коллекция",
      secondaryCtaText: "Распродажа",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.22,
      alignment: "left",
    },
    featuredHeading: "Новые поступления",
    featuredColumns: 4,
    categoriesHeading: "Категории гардероба",
    categoriesColumns: 3,
    categoriesMaxItems: 6,
    sectionOrder: ["featured", "categories", "promo"],
    promo: {
      imageUrl: "/images/heroes/creative-folded-shirts.jpg",
      badge: "ОРГАНИЧЕСКИЙ ХЛОПОК",
      heading: "Фактура, которая становится мягче с каждым сезоном",
      body: "Плотный саржевый хлопок 320 г/м², натуральное окрашивание в тёплых минеральных оттенках и свободная посадка.",
      ctaText: "Смотреть рубашки",
      imagePosition: "right",
    },
    footerAbout:
      "Базовый мужской гардероб из органического хлопка, шерсти мериноса и плотного денима.",
  },
  botanika: {
    name: "Camellia",
    tagline:
      "Редакционная антиква, нежно-розовый свет и контрастные бьюти-акценты",
    description:
      "Глянцевая журнальная подача клинической косметики с портретными карточками средств, акцентом на текстурах и наборах ухода.",
    minPlan: "grow",
    niches: ["Косметика", "Парфюмерия", "Уход"],
    previewPalette: ["#FFF6FC", "#E00087", "#000000", "#38EEA8"],
    tokens: {
      colorBg: "#FFF6FC",
      colorSurface: "#FFFFFF",
      colorText: "#111111",
      colorMuted: "#666666",
      colorPrimary: "#E00087",
      colorPrimaryText: "#FFFFFF",
      colorAccent: "#38EEA8",
      colorBorder: "#E6DCE3",
      fontHeading: SERIF_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "12px",
      radiusButton: "9999px",
      containerMaxWidth: "1320px",
      headerStyle: "centered",
      cardAspectRatio: "portrait",
    },
    announcement: {
      text: "Бесплатная доставка от 5 000 ₽ · Миниатюра сыворотки Nuvia в подарок к заказу",
      backgroundColor: "#111111",
      textColor: "#FFF6FC",
    },
    hero: {
      imageUrl: "/images/heroes/camellia-hero-portrait.jpg",
      eyebrow: "Увлажняющая линия Nuvia",
      heading: "Сияние и уверенность",
      subheading:
        "Клинические формулы с пептидами, церамидами и гиалуроновой кислотой тройного веса.",
      primaryCtaText: "В коллекцию",
      secondaryCtaText: "Подобрать уход",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.18,
      alignment: "center",
    },
    featuredHeading: "Бестселлеры Nuvia",
    featuredColumns: 4,
    categoriesHeading: "Ритуалы ухода",
    categoriesColumns: 3,
    categoriesMaxItems: 6,
    sectionOrder: ["promo", "featured", "categories"],
    promo: {
      imageUrl: "/images/heroes/camellia-bundle-macro.jpg",
      badge: "КЛИНИЧЕСКИЙ РИТУАЛ",
      heading: "Тройное увлажнение и защита барьера на 72 часа",
      body: "Комплекс биомиметических пептидов и ниацинамида выравнивает тон, возвращает упругость и естественное влажное сияние.",
      ctaText: "Собрать набор",
      imagePosition: "left",
    },
    footerAbout:
      "Клиническая уходовая косметика с пептидами, церамидами и активными растительными экстрактами.",
  },
  techno: {
    name: "Bass",
    tagline:
      "Индустриальная обсидиановая эстетика и сигнальный оранжевый акцент",
    description:
      "Глубокий тёмный интерфейс для флагманского аудио и техники: крупные инженерные рендеры, спецификации и быстрый поиск.",
    minPlan: "basic",
    niches: ["Электроника", "Аудио", "Гаджеты"],
    previewPalette: ["#0B0B0C", "#FF5A1F", "#EFECE7", "#1D1D20"],
    tokens: {
      colorBg: "#0B0B0C",
      colorSurface: "#141416",
      colorText: "#FAFAFA",
      colorMuted: "#A3A3A3",
      colorPrimary: "#FF5A1F",
      colorPrimaryText: "#0B0B0C",
      colorAccent: "#FF5A1F",
      colorBorder: "#26262A",
      fontHeading: GEOMETRIC_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "16px",
      radiusButton: "9999px",
      containerMaxWidth: "1440px",
      headerStyle: "split",
      cardAspectRatio: "square",
    },
    announcement: {
      text: "Официальная гарантия 2 года · Экспресс-доставка СДЭК от 15 000 ₽ · Промокод DEMO10",
      backgroundColor: "#141416",
      textColor: "#FAFAFA",
    },
    hero: {
      imageUrl: "/images/heroes/bass-hero-dark.jpg",
      eyebrow: "40 ММ БЕРИЛЛИЕВЫЕ ДРАЙВЕРЫ · ANC",
      heading: "ИНЖЕНЕРИЯ ЧИСТОГО ЗВУКА",
      subheading:
        "Флагманские наушники, смартфоны iPhone 16 Pro и студийная акустика.",
      primaryCtaText: "Смотреть линейку",
      secondaryCtaText: "Характеристики",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.25,
      alignment: "left",
    },
    featuredHeading: "Флагманская линейка",
    featuredColumns: 4,
    categoriesHeading: "Категории устройств",
    categoriesColumns: 4,
    categoriesMaxItems: 8,
    sectionOrder: ["categories", "featured", "promo"],
    promo: {
      imageUrl: "/images/heroes/bass-macro-dial.jpg",
      badge: "АКУСТИЧЕСКАЯ ТОЧНОСТЬ",
      heading: "Фрезерованный анодированный алюминий и тактильное управление",
      body: "Адаптивное шумоподавление до −48 дБ, кодек LDAC без потерь и 60 часов автономного звучания на одном заряде.",
      ctaText: "Открыть каталог",
      imagePosition: "right",
    },
    footerAbout:
      "Инженерное персональное аудио, флагманские смартфоны и студийная акустика.",
  },
  klassika: {
    name: "Nuxio",
    tagline:
      "Тёплый архитектурный интерьер, натуральный камень и фактурное букле",
    description:
      "Просторные интерьерные панорамы, мягкий известняковый фон карточек и выверенная типографика для дизайнерской мебели и света.",
    minPlan: "starter",
    niches: ["Мебель", "Дом", "Освещение"],
    previewPalette: ["#F0EFEC", "#1D190D", "#CB4515", "#FFFFFF"],
    tokens: {
      colorBg: "#FFFFFF",
      colorSurface: "#F0EFEC",
      colorText: "#1D190D",
      colorMuted: "#6A6558",
      colorPrimary: "#1D190D",
      colorPrimaryText: "#FFFFFF",
      colorAccent: "#CB4515",
      colorBorder: "#E2E0DA",
      fontHeading: SANS_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "8px",
      radiusButton: "4px",
      containerMaxWidth: "1440px",
      headerStyle: "centered",
      cardAspectRatio: "portrait",
    },
    announcement: {
      text: "Бережная доставка с подъёмом и сборкой по Москве, Санкт-Петербургу и всей России",
      backgroundColor: "#1D190D",
      textColor: "#F0EFEC",
    },
    hero: {
      imageUrl: "/images/heroes/nuxio-hero-living.jpg",
      eyebrow: "АРХИТЕКТУРА ДОМА",
      heading: "Дизайн, в котором хочется жить",
      subheading:
        "Модульные диваны букле, столы из римского травертина и мебель из массива белого дуба.",
      primaryCtaText: "Смотреть мебель",
      secondaryCtaText: "Коллекции",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.28,
      alignment: "center",
    },
    featuredHeading: "Предметы коллекции",
    featuredColumns: 4,
    categoriesHeading: "Пространства дома",
    categoriesColumns: 3,
    categoriesMaxItems: 6,
    sectionOrder: ["categories", "featured", "promo"],
    promo: {
      imageUrl: "/images/heroes/nuxio-interior-split.jpg",
      badge: "МАСТЕРСКАЯ NUXIO",
      heading: "Природный травертин, белый дуб и шерстяное букле",
      body: "Каждый предмет изготавливается малыми партиями из цельного массива дерева и натурального камня с ручной финишной обработкой.",
      ctaText: "Смотреть коллекцию",
      imagePosition: "right",
    },
    footerAbout:
      "Дизайнерская мебель из массива белого дуба, римского травертина и интерьерный свет.",
  },
  urban: {
    name: "Blaze",
    tagline:
      "Сочная гастрономическая палитра, крупная типографика и энергия D2C-бренда",
    description:
      "Контраст глубокого тила, сливочно-кремового фона и солнечных акцентов — для крафтовых продуктов, напитков и наборов по подписке.",
    minPlan: "grow",
    niches: ["Еда и напитки", "Велнес", "Подарочные наборы"],
    previewPalette: ["#0D3F48", "#FFDE5F", "#FFC1EA", "#FBF6E3"],
    tokens: {
      colorBg: "#FBF6E3",
      colorSurface: "#EEE9D8",
      colorText: "#0D3F48",
      colorMuted: "#2E595D",
      colorPrimary: "#0D3F48",
      colorPrimaryText: "#FBF6E3",
      colorAccent: "#FFDE5F",
      colorBorder: "#D4D4C4",
      fontHeading: SANS_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "16px",
      radiusButton: "9999px",
      containerMaxWidth: "1440px",
      headerStyle: "bold",
      cardAspectRatio: "square",
    },
    announcement: {
      text: "БЕСПЛАТНАЯ ДОСТАВКА В ТЕРМОБОКСАХ ОТ 3 500 ₽ · НАБОР ИЗ 4 ПИНТ СО СКИДКОЙ 20%",
      backgroundColor: "#0D3F48",
      textColor: "#FFDE5F",
    },
    hero: {
      imageUrl: "/images/heroes/blaze-hero-joy.jpg",
      eyebrow: "БЕЗ САХАРА · 18 Г БЕЛКА",
      heading: "ЧИСТАЯ РАДОСТЬ БЕЗ ЛАКТОЗЫ",
      subheading:
        "Крафтовое протеиновое джелато на растительном молоке — всего 125 ккал в пинте.",
      primaryCtaText: "Выбрать вкус",
      secondaryCtaText: "Наборы −20%",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.2,
      alignment: "left",
    },
    featuredHeading: "Любимые вкусы",
    featuredColumns: 4,
    categoriesHeading: "Вкусы и боксы",
    categoriesColumns: 3,
    categoriesMaxItems: 6,
    sectionOrder: ["featured", "promo", "categories"],
    promo: {
      imageUrl: "/images/heroes/blaze-lifestyle-pints.jpg",
      badge: "100% РАСТИТЕЛЬНЫЙ СОСТАВ",
      heading: "Сливочная текстура джелато и ноль добавленного сахара",
      body: "Сицилийская фисташка, спелое манго Альфонсо, лесная ежевика и бельгийское какао — доставляем замороженным за 60 минут.",
      ctaText: "Собрать бокс",
      imagePosition: "right",
    },
    footerAbout:
      "Крафтовое протеиновое джелато без сахара и лактозы с экспресс-доставкой в термобоксах.",
  },
  ignite: {
    name: "Ignite",
    tagline:
      "Флагманский гипермаркет электроники: смартфоны, ноутбуки и быстрый выбор конфигураций",
    description:
      "Плотная матрица товаров, мгновенные фильтры, карточки с характеристиками и сравнениями для магазинов техники и гаджетов.",
    minPlan: "starter",
    niches: ["Электроника", "Смартфоны", "Ноутбуки"],
    previewPalette: ["#F5F6F8", "#111827", "#2563EB", "#FFFFFF"],
    tokens: {
      colorBg: "#F5F6F8",
      colorSurface: "#FFFFFF",
      colorText: "#111827",
      colorMuted: "#6B7280",
      colorPrimary: "#2563EB",
      colorPrimaryText: "#FFFFFF",
      colorAccent: "#1D4ED8",
      colorBorder: "#E5E7EB",
      fontHeading: SANS_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "12px",
      radiusButton: "8px",
      containerMaxWidth: "1440px",
      headerStyle: "split",
      cardAspectRatio: "square",
    },
    announcement: {
      text: "Официальные поставки техники · СБП и чеки 54-ФЗ · Доставка СДЭК и Ozon по РФ",
      backgroundColor: "#111827",
      textColor: "#FFFFFF",
    },
    hero: {
      imageUrl: "/images/heroes/ignite-hero-tech.jpg",
      eyebrow: "IPHONE 16 PRO · MACBOOK PRO · IPAD M4",
      heading: "Технологии нового поколения",
      subheading:
        "Флагманские смартфоны, ноутбуки, OLED-планшеты и беспроводное аудио в наличии с гарантией.",
      primaryCtaText: "Открыть каталог",
      secondaryCtaText: "Все акции",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.2,
      alignment: "left",
    },
    featuredHeading: "Хиты электроники",
    featuredColumns: 4,
    categoriesHeading: "Категории техники",
    categoriesColumns: 4,
    categoriesMaxItems: 8,
    sectionOrder: ["categories", "featured", "promo"],
    promo: {
      imageUrl: "/images/heroes/bass-lineup-flatlay.jpg",
      badge: "ГАРАНТИЯ 24 МЕСЯЦА",
      heading: "Экосистема устройств для работы и творчества",
      body: "Титановые смартфоны, ноутбуки на Apple Silicon и студийные наушники с активным шумоподавлением.",
      ctaText: "Выбрать устройство",
      imagePosition: "right",
    },
    footerAbout:
      "Онлайн-гипермаркет оригинальной электроники, смартфонов, ноутбуков и аксессуаров.",
  },
  impact: {
    name: "Impact",
    tagline:
      "Контрастные цветовые блоки, смелая типографика и премиальная подача акустики",
    description:
      "Динамичные полноширинные секции, выразительные акценты и глубокий фокус на промышленном дизайне наушников и аудиосистем.",
    minPlan: "grow",
    niches: ["Аудио", "Гаджеты", "Дизайн"],
    previewPalette: ["#1A2C42", "#D97A5B", "#F5F3EF", "#111827"],
    tokens: {
      colorBg: "#F5F3EF",
      colorSurface: "#FFFFFF",
      colorText: "#1A2C42",
      colorMuted: "#5B6878",
      colorPrimary: "#1A2C42",
      colorPrimaryText: "#FFFFFF",
      colorAccent: "#D97A5B",
      colorBorder: "#E0DDD6",
      fontHeading: GEOMETRIC_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "12px",
      radiusButton: "9999px",
      containerMaxWidth: "1440px",
      headerStyle: "bold",
      cardAspectRatio: "square",
    },
    announcement: {
      text: "Тест-драйв акустики 30 дней · Бесплатная экспресс-доставка СДЭК по всей России",
      backgroundColor: "#1A2C42",
      textColor: "#FFFFFF",
    },
    hero: {
      imageUrl: "/images/heroes/impact-hero-audio.jpg",
      eyebrow: "IMPACT SOUND · HI-RES AUDIO",
      heading: "Звук в чистом цвете",
      subheading:
        "Беспроводные наушники из анодированного алюминия и акустика студийного класса.",
      primaryCtaText: "Слушать коллекцию",
      secondaryCtaText: "Все модели",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.22,
      alignment: "left",
    },
    featuredHeading: "Акустика и наушники",
    featuredColumns: 4,
    categoriesHeading: "Линейки звука",
    categoriesColumns: 3,
    categoriesMaxItems: 6,
    sectionOrder: ["featured", "promo", "categories"],
    promo: {
      imageUrl: "/images/products/prod-portable-hifi.jpg",
      badge: "АНОДИРОВАННЫЙ АЛЮМИНИЙ",
      heading: "Скульптурная акустика с объёмной сценой 360°",
      body: "Кастомные бериллиевые излучатели, 48 часов работы без подзарядки и мгновенное подключение.",
      ctaText: "В каталог",
      imagePosition: "left",
    },
    footerAbout:
      "Дизайнерские беспроводные наушники, портативные Hi-Fi колонки и персональное аудио.",
  },
  prestige: {
    name: "Prestige",
    tagline:
      "Парижский редакционный люкс, тонкие засечки и безупречная подача кожаных изделий",
    description:
      "Кинематографичные обложки, воздушные поля и журнальная вёрстка для домов моды, сумок ручной работы и ювелирных брендов.",
    minPlan: "grow",
    niches: ["Люкс", "Сумки", "Мода"],
    previewPalette: ["#F5F3EF", "#1C1B1A", "#8B5E3C", "#FFFFFF"],
    tokens: {
      colorBg: "#F5F3EF",
      colorSurface: "#FFFFFF",
      colorText: "#1C1B1A",
      colorMuted: "#6E6A64",
      colorPrimary: "#1C1B1A",
      colorPrimaryText: "#FFFFFF",
      colorAccent: "#8B5E3C",
      colorBorder: "#E2DED7",
      fontHeading: SERIF_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "0px",
      radiusButton: "0px",
      containerMaxWidth: "1440px",
      headerStyle: "centered",
      cardAspectRatio: "portrait",
    },
    announcement: {
      text: "Ручная работа из телячьей кожи · Подарочная упаковка Maison Allure к каждому заказу",
      backgroundColor: "#1C1B1A",
      textColor: "#F5F3EF",
    },
    hero: {
      imageUrl: "/images/heroes/prestige-hero-leather.jpg",
      eyebrow: "MAISON ALLURE · КОЛЛЕКЦИЯ ОСЕНЬ",
      heading: "Искусство кожевенного ремесла",
      subheading:
        "Структурные сумки ручной прошивки, двухслойный кашемир и вневременные силуэты.",
      primaryCtaText: "Открыть коллекцию",
      secondaryCtaText: "Сумки",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.24,
      alignment: "center",
    },
    featuredHeading: "Знаковые модели Дома",
    featuredColumns: 4,
    categoriesHeading: "Категории Дома",
    categoriesColumns: 3,
    categoriesMaxItems: 6,
    sectionOrder: ["featured", "promo", "categories"],
    promo: {
      imageUrl: "/images/products/prod-cognac-bag.jpg",
      badge: "СЕДЕЛЬНЫЙ ШОВ",
      heading: "Французская телячья кожа растительного дубления",
      body: "Каждая сумка собирается одним мастером в течение 18 часов и дополняется латунной фурнитурой.",
      ctaText: "Смотреть сумки",
      imagePosition: "right",
    },
    footerAbout:
      "Дом кожаных аксессуаров, верхней одежды из шерсти и кашемирового трикотажа.",
  },
  broadcast: {
    name: "Broadcast",
    tagline:
      "Скульптурный ювелирный дом, тёплый травертин и макро-подача золота 750 пробы",
    description:
      "Светлая ювелирная эстетика с быстрым выбором размеров колец, длины цепей и редакционными разворотами украшений.",
    minPlan: "basic",
    niches: ["Ювелирные украшения", "Золото и серебро", "Аксессуары"],
    previewPalette: ["#FAF8F5", "#231F1D", "#C5A888", "#FFFFFF"],
    tokens: {
      colorBg: "#FAF8F5",
      colorSurface: "#FFFFFF",
      colorText: "#231F1D",
      colorMuted: "#706A65",
      colorPrimary: "#231F1D",
      colorPrimaryText: "#FFFFFF",
      colorAccent: "#8C6D4F",
      colorBorder: "#E7E2DA",
      fontHeading: SANS_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "4px",
      radiusButton: "4px",
      containerMaxWidth: "1440px",
      headerStyle: "minimal",
      cardAspectRatio: "portrait",
    },
    announcement: {
      text: "Подарочный футляр к каждому украшению · Доставка СДЭК и Boxberry по России",
      backgroundColor: "#231F1D",
      textColor: "#FAF8F5",
    },
    hero: {
      imageUrl: "/images/heroes/broadcast-hero-jewelry.jpg",
      eyebrow: "КОЛЛЕКЦИЯ САМОЦВЕТОВ",
      heading: "Повседневная роскошь",
      subheading:
        "Скульптурные кольца-печатки, золотые колье-медальоны и браслеты из серебра 925 пробы.",
      primaryCtaText: "Смотреть украшения",
      secondaryCtaText: "Весь каталог",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.2,
      alignment: "left",
    },
    featuredHeading: "Знаковые украшения",
    featuredColumns: 4,
    categoriesHeading: "Ювелирные линии",
    categoriesColumns: 3,
    categoriesMaxItems: 6,
    sectionOrder: ["featured", "categories", "promo"],
    promo: {
      imageUrl: "/images/products/prod-gold-signet-ring.jpg",
      badge: "ЗОЛОТО 750 ПРОБЫ",
      heading: "Ручная чеканка и природные самоцветы огранки кабошон",
      body: "Каждое украшение отливается малыми партиями и полируется вручную в ювелирной мастерской.",
      ctaText: "Выбрать кольцо",
      imagePosition: "left",
    },
    footerAbout:
      "Ювелирный бренд скульптурных украшений из золота 750 пробы и стерлингового серебра.",
  },
  symmetry: {
    name: "Symmetry",
    tagline:
      "Солнечный курортный бутик, дизайнерские купальники и круизный шёлк",
    description:
      "Просторная модульная витрина для пляжных и курортных коллекций, лукбуков у бассейна и подбора идеальной посадки.",
    minPlan: "basic",
    niches: ["Купальники", "Круизная мода", "Бутик"],
    previewPalette: ["#FFFFFF", "#171717", "#D4C3AE", "#F6F5F2"],
    tokens: {
      colorBg: "#FFFFFF",
      colorSurface: "#F6F5F2",
      colorText: "#171717",
      colorMuted: "#6B6B6B",
      colorPrimary: "#171717",
      colorPrimaryText: "#FFFFFF",
      colorAccent: "#9E8466",
      colorBorder: "#E6E4DF",
      fontHeading: SERIF_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "0px",
      radiusButton: "0px",
      containerMaxWidth: "1440px",
      headerStyle: "centered",
      cardAspectRatio: "portrait",
    },
    announcement: {
      text: "Круизная коллекция уже онлайн · Бесплатная доставка от 7 000 ₽",
      backgroundColor: "#171717",
      textColor: "#FFFFFF",
    },
    hero: {
      imageUrl: "/images/heroes/symmetry-hero-swimwear.jpg",
      eyebrow: "RESORT & SWIM",
      heading: "Идеальная посадка под солнцем",
      subheading:
        "Скульптурные слитные купальники, раздельные комплекты халтер и пляжный лён.",
      primaryCtaText: "В каталог",
      secondaryCtaText: "Круизный лукбук",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.2,
      alignment: "center",
    },
    featuredHeading: "Избранные модели",
    featuredColumns: 4,
    categoriesHeading: "Разделы бутика",
    categoriesColumns: 3,
    categoriesMaxItems: 6,
    sectionOrder: ["categories", "featured", "promo"],
    promo: {
      imageUrl: "/images/products/prod-halter-swimsuit.jpg",
      badge: "ECONYL UPF 50+",
      heading: "Матовый итальянский бифлекс и безупречная поддержка",
      body: "Устойчивые к морской соли и солнцу ткани сохраняют насыщенность цвета и форму сезон за сезоном.",
      ctaText: "Открыть подборку",
      imagePosition: "right",
    },
    footerAbout:
      "Дизайнерский бутик курортных купальников, пляжного шёлка и летнего гардероба.",
  },
  borders: {
    name: "Borders",
    tagline:
      "Контрастная неоново-жёлтая сетка на чётких 1px-рамках для уличной моды",
    description:
      "Смелая графичная архитектура с 1px-линиями сетки и вертикальными карточками-обложками для стритвира и верхней одежды.",
    minPlan: "starter",
    niches: ["Стритвир", "Пуховики", "Трикотаж"],
    previewPalette: ["#FFF55B", "#141413", "#262627", "#FFFFFF"],
    tokens: {
      colorBg: "#FFF55B",
      colorSurface: "#FFFFFF",
      colorText: "#141413",
      colorMuted: "#4A493D",
      colorPrimary: "#141413",
      colorPrimaryText: "#FFF55B",
      colorAccent: "#141413",
      colorBorder: "#141413",
      fontHeading: GEOMETRIC_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "12px",
      radiusButton: "9999px",
      containerMaxWidth: "1440px",
      headerStyle: "minimal",
      cardAspectRatio: "portrait",
    },
    announcement: {
      text: "КОНЦЕПТ-СТОР BORDERS · ДОСТАВКА СДЭК И OZON ПО ВСЕЙ РОССИИ · ПРОМОКОД DEMO10",
      backgroundColor: "#141413",
      textColor: "#FFF55B",
    },
    hero: {
      imageUrl: "/images/heroes/borders-hero-puffer-dark.jpg",
      eyebrow: "ЗИМНЯЯ КАПСУЛА",
      heading: "ПУХОВИКИ И КУРТКИ",
      subheading:
        "Объёмные пуховики, жаккардовый трикотаж, плотные свитшоты и шапки-бини из мериноса.",
      primaryCtaText: "Смотреть коллекцию",
      secondaryCtaText: "Все разделы",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.18,
      alignment: "left",
    },
    featuredHeading: "Избранные модели",
    featuredColumns: 4,
    categoriesHeading: "Категории гардероба",
    categoriesColumns: 3,
    categoriesMaxItems: 6,
    sectionOrder: ["featured", "promo", "categories"],
    promo: {
      imageUrl: "/images/products/prod-puffer-jacket.jpg",
      badge: "ПЛОТНЫЙ ХЛОПОК И ПУХ",
      heading: "Утилитарный уличный крой и фактурные материалы",
      body: "Водоотталкивающий нейлон ripstop, футер 460 г/м² и объёмная шерстяная вязка.",
      ctaText: "Перейти в каталог",
      imagePosition: "left",
    },
    footerAbout:
      "Концепт-стор современной уличной одежды, верхней одежды и трикотажа.",
  },
  copenhagen: {
    name: "Copenhagen",
    tagline:
      "Скандинавское спокойствие, северный дневной свет и деликатная антиква",
    description:
      "Воздушная датская эстетика с тёплым каменным фоном и крупными фактурными фотографиями для брендов одежды и интерьера.",
    minPlan: "basic",
    niches: ["Сканди-мода", "Интерьер", "Минимализм"],
    previewPalette: ["#F7F5F0", "#1E1D1A", "#C8B89E", "#FFFFFF"],
    tokens: {
      colorBg: "#F7F5F0",
      colorSurface: "#FFFFFF",
      colorText: "#1E1D1A",
      colorMuted: "#6F6B63",
      colorPrimary: "#1E1D1A",
      colorPrimaryText: "#F7F5F0",
      colorAccent: "#9E8B70",
      colorBorder: "#E3DFD6",
      fontHeading: SERIF_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "4px",
      radiusButton: "4px",
      containerMaxWidth: "1440px",
      headerStyle: "minimal",
      cardAspectRatio: "portrait",
    },
    announcement: {
      text: "Северная коллекция · Натуральный лён, шерсть и кожа ручной выделки",
      backgroundColor: "#1E1D1A",
      textColor: "#F7F5F0",
    },
    hero: {
      imageUrl: "/images/heroes/copenhagen-hero-nordic.jpg",
      eyebrow: "COPENHAGEN STUDIO",
      heading: "Тихий северный свет",
      subheading:
        "Лаконичный гардероб и предметы дома, созданные для долгой жизни вне быстрых трендов.",
      primaryCtaText: "Смотреть коллекцию",
      secondaryCtaText: "О студии",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.2,
      alignment: "left",
    },
    featuredHeading: "Сезонный выбор",
    featuredColumns: 4,
    categoriesHeading: "Направления студии",
    categoriesColumns: 3,
    categoriesMaxItems: 6,
    sectionOrder: ["featured", "categories", "promo"],
    promo: {
      imageUrl: "/images/products/prod-nordic-pendant.jpg",
      badge: "ДАТСКИЙ ДИЗАЙН",
      heading: "Естественные оттенки песка, дуба и неотбелённого льна",
      body: "Тактильные поверхности и мягкая геометрия, создающие ощущение тишины и равновесия.",
      ctaText: "Открыть каталог",
      imagePosition: "right",
    },
    footerAbout:
      "Скандинавская студия минималистичной одежды, аксессуаров и предметов интерьера.",
  },
  beyours: {
    name: "Be Yours",
    tagline:
      "Ботаническая чистота, мягкая природная палитра и продуманные ритуалы ухода",
    description:
      "Органическая витрина для косметики и велнес-брендов с акцентом на ингредиенты, текстуры, до/после и подарочные наборы.",
    minPlan: "grow",
    niches: ["Натуральная косметика", "Уход", "Велнес"],
    previewPalette: ["#F9F6F0", "#22251E", "#6F7D65", "#FFFFFF"],
    tokens: {
      colorBg: "#F9F6F0",
      colorSurface: "#FFFFFF",
      colorText: "#22251E",
      colorMuted: "#686E62",
      colorPrimary: "#22251E",
      colorPrimaryText: "#FFFFFF",
      colorAccent: "#6F7D65",
      colorBorder: "#E5E0D5",
      fontHeading: SANS_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "12px",
      radiusButton: "9999px",
      containerMaxWidth: "1440px",
      headerStyle: "centered",
      cardAspectRatio: "portrait",
    },
    announcement: {
      text: "100% веганские формулы · Пробник гидрофильного масла к каждому заказу от 4 000 ₽",
      backgroundColor: "#22251E",
      textColor: "#F9F6F0",
    },
    hero: {
      imageUrl: "/images/heroes/beyours-hero-botanical.jpg",
      eyebrow: "БОТАНИЧЕСКИЙ УХОД",
      heading: "Бережная сила растений",
      subheading:
        "Энзимные пудры, масла холодного отжима и фитосыворотки для здорового барьера кожи.",
      primaryCtaText: "Подобрать уход",
      secondaryCtaText: "Бестселлеры",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.18,
      alignment: "left",
    },
    featuredHeading: "Ритуалы чистоты",
    featuredColumns: 4,
    categoriesHeading: "Этапы ухода",
    categoriesColumns: 3,
    categoriesMaxItems: 6,
    sectionOrder: ["featured", "promo", "categories"],
    promo: {
      imageUrl: "/images/products/prod-botanical-clay.jpg",
      badge: "ЧИСТЫЕ ФОРМУЛЫ",
      heading: "Экстракт центеллы, зелёная глина и сквалан из оливы",
      body: "Без силиконов, сульфатов и синтетических отдушек — дерматологически протестировано на чувствительной коже.",
      ctaText: "Смотреть средства",
      imagePosition: "left",
    },
    footerAbout:
      "Чистая ботаническая косметика на основе растительных экстрактов и биоферментов.",
  },
  local: {
    name: "Local",
    tagline:
      "Фермерский онлайн-маркет свежих фруктов, ремесленной пекарни и посуды для кухни",
    description:
      "Светлая и продуманная витрина с фильтрами по образу питания (Веган, Кето, Без глютена), выбором магазина самовывоза и быстрой покупкой.",
    minPlan: "basic",
    niches: ["Фермерские продукты", "Пекарня", "Товары для кухни"],
    previewPalette: ["#EFEFEA", "#1D1D1D", "#6F8A64", "#FFFFFF"],
    tokens: {
      colorBg: "#EFEFEA",
      colorSurface: "#FFFFFF",
      colorText: "#1D1D1D",
      colorMuted: "#5E6D63",
      colorPrimary: "#1D1D1D",
      colorPrimaryText: "#FFFFFF",
      colorAccent: "#6F8A64",
      colorBorder: "#DCDCD4",
      fontHeading: SANS_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "12px",
      radiusButton: "9999px",
      containerMaxWidth: "1440px",
      headerStyle: "split",
      cardAspectRatio: "square",
    },
    announcement: {
      text: "Скидка 20% по промокоду DEMO10 · Доставка свежих продуктов в день заказа",
      backgroundColor: "#1D1D1D",
      textColor: "#FFFFFF",
    },
    hero: {
      imageUrl: "/images/heroes/local-hero-fruit-basket.jpg",
      eyebrow: "★★★★★ 4.9 (589)",
      heading: "Свежее. Фермерское. К столу.",
      subheading:
        "Хлеб на живой закваске, спелые овощи и фрукты утреннего сбора, пицца из печи и посуда для дома.",
      primaryCtaText: "За покупками",
      secondaryCtaText: "Все категории",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.1,
      alignment: "left",
    },
    featuredHeading: "Свежая поставка дня",
    featuredColumns: 4,
    categoriesHeading: "Категории продуктов",
    categoriesColumns: 3,
    categoriesMaxItems: 6,
    sectionOrder: ["categories", "featured", "promo"],
    promo: {
      imageUrl: "/images/products/prod-artisan-bread.jpg",
      badge: "РЕМЕСЛЕННАЯ ПЕКАРНЯ",
      heading: "Хлеб Тартин 24-часовой холодной ферментации",
      body: "Выпекаем каждое утро в подовой печи из органической цельнозерновой муки жернового помола.",
      ctaText: "В пекарню",
      imagePosition: "right",
    },
    footerAbout:
      "Онлайн-маркет фермерских овощей и фруктов, ремесленного хлеба и товаров для кухни.",
  },
  pipeline: {
    name: "Pipeline",
    tagline:
      "Минималистичная верхняя одежда, кашемир и чистые полноэкранные панорамы",
    description:
      "Строгая модульная архитектура с параллакс-обложками и быстрой навигацией по коллекциям для брендов одежды и аутдора.",
    minPlan: "grow",
    niches: ["Верхняя одежда", "Кашемир", "Аутдор"],
    previewPalette: ["#F5F5F3", "#161817", "#4F5D53", "#FFFFFF"],
    tokens: {
      colorBg: "#F5F5F3",
      colorSurface: "#FFFFFF",
      colorText: "#161817",
      colorMuted: "#646966",
      colorPrimary: "#161817",
      colorPrimaryText: "#FFFFFF",
      colorAccent: "#4F5D53",
      colorBorder: "#E1E3E1",
      fontHeading: SANS_HEADING,
      fontBody: SANS_BODY,
      radiusCard: "4px",
      radiusButton: "4px",
      containerMaxWidth: "1440px",
      headerStyle: "minimal",
      cardAspectRatio: "portrait",
    },
    announcement: {
      text: "Мембранные парки и кашемировый слой · Бесплатная доставка по России от 10 000 ₽",
      backgroundColor: "#161817",
      textColor: "#F5F5F3",
    },
    hero: {
      imageUrl: "/images/heroes/pipeline-hero-outerwear.jpg",
      eyebrow: "PIPELINE OUTERWEAR",
      heading: "Создано для северного ветра",
      subheading:
        "Трёхслойные штормовые парки, утеплённые пуховики и базовый меринос.",
      primaryCtaText: "Смотреть экипировку",
      secondaryCtaText: "Кашемир",
      secondaryCtaUrl: "/catalog",
      overlayOpacity: 0.25,
      alignment: "center",
    },
    featuredHeading: "Ключевые слои сезона",
    featuredColumns: 4,
    categoriesHeading: "Система слоёв",
    categoriesColumns: 3,
    categoriesMaxItems: 6,
    sectionOrder: ["featured", "promo", "categories"],
    promo: {
      imageUrl: "/images/products/prod-puffer-jacket.jpg",
      badge: "ЗАЩИТА ОТ СТИХИИ",
      heading: "Герметичные швы и гусиный пух Fill Power 800+",
      body: "Минималистичный городской силуэт в сочетании с экспедиционной защитой от мокрого снега и штормового ветра.",
      ctaText: "Открыть коллекцию",
      imagePosition: "left",
    },
    footerAbout:
      "Техническая верхняя одежда, шерсть мериноса и функциональный минимализм.",
  },
};

function buildCatalogEntry(code: ThemeCode): ThemeCatalogEntry {
  const p = presets[code];
  const sectionsByKey: Record<Preset["sectionOrder"][number], ThemeSection> = {
    featured: {
      type: "featured_products",
      id: "feat-1",
      enabled: true,
      settings: {
        heading: p.featuredHeading,
        limit: p.featuredColumns * 2,
        columns: p.featuredColumns,
        showViewAllButton: true,
      },
    },
    categories: {
      type: "category_grid",
      id: "cat-1",
      enabled: true,
      settings: {
        heading: p.categoriesHeading,
        columns: p.categoriesColumns,
        maxItems: p.categoriesMaxItems,
      },
    },
    promo: {
      type: "promo_split",
      id: "promo-1",
      enabled: true,
      settings: {
        badge: p.promo.badge,
        heading: p.promo.heading,
        body: p.promo.body,
        ctaText: p.promo.ctaText,
        ctaUrl: "/catalog",
        imagePosition: p.promo.imagePosition,
        imageUrl: p.promo.imageUrl,
      },
    },
  };

  return {
    code,
    demoSlug: DEMO_STORE_SLUGS[code],
    name: p.name,
    tagline: p.tagline,
    description: p.description,
    recommendedNiches: p.niches,
    minPlan: p.minPlan,
    previewImageUrl: p.hero.imageUrl,
    previewPalette: p.previewPalette,
    defaultConfig: {
      themeCode: code,
      tokens: p.tokens,
      header: {
        logoText: p.name,
        showSearch: true,
        showAccount: true,
        showCart: true,
      },
      seo: {
        titleTemplate: `%s — ${p.name}`,
        defaultDescription: p.hero.subheading,
        ogImageUrl: p.hero.imageUrl,
      },
      sections: [
        {
          type: "announcement_bar",
          id: "ann-1",
          enabled: true,
          settings: {
            text: p.announcement.text,
            ...(p.announcement.linkText
              ? { linkText: p.announcement.linkText }
              : {}),
            ...(p.announcement.linkUrl
              ? { linkUrl: p.announcement.linkUrl }
              : {}),
            backgroundColor: p.announcement.backgroundColor,
            textColor: p.announcement.textColor,
          },
        },
        {
          type: "hero_banner",
          id: "hero-1",
          enabled: true,
          settings: {
            ...(p.hero.eyebrow ? { eyebrow: p.hero.eyebrow } : {}),
            heading: p.hero.heading,
            subheading: p.hero.subheading,
            primaryCtaText: p.hero.primaryCtaText,
            primaryCtaUrl: "/catalog",
            ...(p.hero.secondaryCtaText
              ? { secondaryCtaText: p.hero.secondaryCtaText }
              : {}),
            ...(p.hero.secondaryCtaUrl
              ? { secondaryCtaUrl: p.hero.secondaryCtaUrl }
              : {}),
            imageUrl: p.hero.imageUrl,
            layout: DEFAULT_LAYOUTS[code],
            overlayOpacity: p.hero.overlayOpacity,
            alignment: p.hero.alignment,
          },
        },
        ...p.sectionOrder.map((k) => sectionsByKey[k]),
        {
          type: "reviews_carousel",
          id: "rev-1",
          enabled: true,
          settings: { heading: "Отзывы покупателей", maxItems: 6 },
        },
        {
          type: "footer",
          id: "footer-1",
          enabled: true,
          settings: {
            aboutText: p.footerAbout,
            showLegalDetails: true,
            showPaymentBadges: true,
            copyrightText: `© ${p.name}`,
          },
        },
      ],
    },
  };
}

export const THEME_CATALOG: Readonly<Record<ThemeCode, ThemeCatalogEntry>> = {
  sever: buildCatalogEntry("sever"),
  techno: buildCatalogEntry("techno"),
  botanika: buildCatalogEntry("botanika"),
  klassika: buildCatalogEntry("klassika"),
  urban: buildCatalogEntry("urban"),
  ignite: buildCatalogEntry("ignite"),
  impact: buildCatalogEntry("impact"),
  prestige: buildCatalogEntry("prestige"),
  broadcast: buildCatalogEntry("broadcast"),
  symmetry: buildCatalogEntry("symmetry"),
  borders: buildCatalogEntry("borders"),
  copenhagen: buildCatalogEntry("copenhagen"),
  beyours: buildCatalogEntry("beyours"),
  local: buildCatalogEntry("local"),
  pipeline: buildCatalogEntry("pipeline"),
};

export const THEME_CATALOG_LIST: readonly ThemeCatalogEntry[] = THEME_CODES.map(
  (code) => THEME_CATALOG[code],
);

export function getThemeCatalogEntry(code: ThemeCode): ThemeCatalogEntry {
  return THEME_CATALOG[code];
}

/**
 * Returns a fresh deep-cloned ThemeConfig initialized with the store's name.
 */
export function getDefaultThemeConfig(
  themeCode: ThemeCode,
  storeName?: string,
): ThemeConfig {
  const base = structuredClone(THEME_CATALOG[themeCode].defaultConfig);
  if (storeName && storeName.trim().length > 0) {
    const cleanName = storeName.trim();
    base.header.logoText = cleanName.slice(0, 80);
    base.seo.titleTemplate = `%s — ${cleanName}`;
    for (const section of base.sections) {
      if (section.type === "footer") {
        section.settings.copyrightText = `© ${new Date().getFullYear()} ${cleanName}. Все права защищены.`;
      }
    }
  }
  return base;
}
