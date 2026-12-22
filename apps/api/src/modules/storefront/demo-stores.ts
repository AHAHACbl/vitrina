import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  and,
  collections,
  eq,
  getDb,
  paymentProviderConfigs,
  productCollections,
  productReviews,
  products,
  productVariants,
  promoCodes,
  storeMenus,
  storePages,
  stores,
  subscriptions,
  users,
  type ProductImageJson,
  type ProductOptionJson,
  type StoreMenuItemJson,
  type VitrinaDb,
} from "@vitrina/db";
import {
  DEMO_STORE_SLUGS,
  getDemoThemeBySlug,
  hashPassword,
  PAYMENT_PROVIDERS_CATALOG,
  SHOPIFY_DEMO_KEYS,
  THEME_CODES,
  type ThemeCode,
} from "@vitrina/shared";
import { provisionStore } from "../stores/routes.js";

export const DEMO_SYSTEM_USER_EMAIL = "demo-system@vitrina.internal";
export const DEMO_SYSTEM_USER_NAME = "Витрина Demo System";

export const LEGACY_DEMO_STORE_SLUG_LIST = [
  "dawn-demo",
  "warehouse-demo",
  "sense-demo",
  "impulse-demo",
] as const;

export const DEMO_STORE_SLUG_LIST: readonly string[] = [
  ...new Set([
    ...THEME_CODES.map((code) => DEMO_STORE_SLUGS[code]),
    ...LEGACY_DEMO_STORE_SLUG_LIST,
  ]),
];

type DbExecutor = Pick<VitrinaDb, "select" | "insert" | "update" | "delete">;

interface DemoCollectionSeed {
  handle: string;
  title: string;
  description: string;
  imageUrl: string;
}

interface DemoVariantSeed {
  title: string;
  sku: string;
  optionValues: Record<string, string>;
  priceKopecks: number;
  compareAtPriceKopecks?: number;
  inventoryQty?: number;
  weightGrams?: number;
  imageUrl?: string;
}

interface DemoProductSeed {
  handle: string;
  title: string;
  subtitle: string;
  description: string;
  vendor: string;
  productType: string;
  tags: string[];
  collectionHandles: string[];
  images: ProductImageJson[];
  options: ProductOptionJson[];
  attributes: Record<string, string>;
  variants: DemoVariantSeed[];
}

interface DemoReviewSeed {
  productHandle: string;
  authorName: string;
  authorCity: string;
  rating: number;
  title: string;
  body: string;
  merchantReply?: string;
}

interface DemoStoreBlueprint {
  themeCode: ThemeCode;
  name: string;
  city: string;
  freeShippingThresholdKopecks: number;
  description: string;
  contactEmail: string;
  contactPhone: string;
  supportTelegram: string;
  legalName: string;
  inn: string;
  ogrn: string;
  legalAddress: string;
  aboutPageTitle: string;
  aboutPageMarkdown: string;
  headerMenu: StoreMenuItemJson[];
  footerShopMenu: StoreMenuItemJson[];
  footerInfoMenu: StoreMenuItemJson[];
  collections: DemoCollectionSeed[];
  products: DemoProductSeed[];
  reviews: DemoReviewSeed[];
}

function menuItems(
  entries: ReadonlyArray<{ id: string; label: string; url: string }>,
): StoreMenuItemJson[] {
  return entries.map((entry) => ({
    id: entry.id,
    label: entry.label,
    url: entry.url,
    openInNewTab: false,
  }));
}

function dualImg(
  primaryUrl: string,
  hoverUrl: string,
  alt: string,
): ProductImageJson[] {
  return [
    { url: primaryUrl, alt, position: 0 },
    { url: hoverUrl, alt: `${alt} — вид 2`, position: 1 },
  ];
}

// ============================================================================
// 5 Flagship 1:1 Curated Demo Store Blueprints (Indexed by ThemeCode)
// ============================================================================

function buildQuickBlueprint(cfg: {
  themeCode: ThemeCode;
  name: string;
  city: string;
  freeShippingThresholdKopecks: number;
  description: string;
  emailDomain: string;
  phone: string;
  telegram: string;
  legalName: string;
  inn: string;
  ogrn: string;
  collections: DemoCollectionSeed[];
  items: Array<{
    handle: string;
    title: string;
    subtitle: string;
    vendor: string;
    productType: string;
    priceKopecks: number;
    compareAtPriceKopecks?: number;
    img1: string;
    img2: string;
    optName: string;
    optValues: string[];
    skuPrefix: string;
    weightGrams?: number;
  }>;
}): DemoStoreBlueprint {
  const colHandles = cfg.collections.map((c) => c.handle);
  return {
    themeCode: cfg.themeCode,
    name: cfg.name,
    city: cfg.city,
    freeShippingThresholdKopecks: cfg.freeShippingThresholdKopecks,
    description: cfg.description,
    contactEmail: `hello@${cfg.emailDomain}`,
    contactPhone: cfg.phone,
    supportTelegram: cfg.telegram,
    legalName: cfg.legalName,
    inn: cfg.inn,
    ogrn: cfg.ogrn,
    legalAddress: `125009, г. ${cfg.city}, ул. Большая Никитская, д. 14, стр. 2`,
    aboutPageTitle: `О бренде ${cfg.name}`,
    aboutPageMarkdown: `## ${cfg.name}\n\n${cfg.description}\n\nМы отправляем заказы по всей России службами СДЭК, Ozon Доставка, Boxberry и Яндекс Доставка с официальной фискализацией чеков по 54-ФЗ.`,
    headerMenu: menuItems([
      { id: "h-cat", label: "Каталог", url: "/catalog" },
      ...cfg.collections.slice(0, 3).map((c, idx) => ({
        id: `h-c-${idx}`,
        label: c.title,
        url: `/collections/${c.handle}`,
      })),
      { id: "h-about", label: "О бренде", url: "/pages/o-nas" },
    ]),
    footerShopMenu: menuItems([
      { id: "fs-all", label: "Весь каталог", url: "/catalog" },
      ...cfg.collections.slice(0, 3).map((c, idx) => ({
        id: `fs-c-${idx}`,
        label: c.title,
        url: `/collections/${c.handle}`,
      })),
    ]),
    footerInfoMenu: menuItems([
      { id: "fi-about", label: "О нас", url: "/pages/o-nas" },
      {
        id: "fi-ship",
        label: "Доставка и оплата",
        url: "/pages/dostavka-i-oplata",
      },
    ]),
    collections: cfg.collections,
    products: cfg.items.map((item, idx) => ({
      handle: item.handle,
      title: item.title,
      subtitle: item.subtitle,
      description: `${item.title} — ${item.subtitle}. Оригинальная продукция ${item.vendor} с быстрой доставкой по всей России и гарантией качества.`,
      vendor: item.vendor,
      productType: item.productType,
      tags: [item.productType, item.vendor],
      collectionHandles: [colHandles[idx % colHandles.length]!],
      images: dualImg(item.img1, item.img2, item.title),
      options: [{ name: item.optName, values: item.optValues }],
      attributes: {
        Бренд: item.vendor,
        Категория: item.productType,
        Доставка: "СДЭК, Ozon, Boxberry по РФ",
      },
      variants: item.optValues.map((val, vIdx) => ({
        title: val,
        sku: `${item.skuPrefix}-${idx + 1}-${vIdx + 1}`,
        optionValues: { [item.optName]: val },
        priceKopecks: item.priceKopecks,
        ...(item.compareAtPriceKopecks
          ? { compareAtPriceKopecks: item.compareAtPriceKopecks }
          : {}),
        inventoryQty: 24,
        weightGrams: item.weightGrams ?? 650,
      })),
    })),
    reviews: cfg.items.slice(0, 4).map((item, rIdx) => ({
      productHandle: item.handle,
      authorName:
        ["Алексей Морозов", "Екатерина Соколова", "Дмитрий Волков", "Мария Лебедева"][
          rIdx % 4
        ]!,
      authorCity: ["Москва", "Санкт-Петербург", "Казань", "Екатеринбург"][rIdx % 4]!,
      rating: 5,
      title: "Отличное качество и быстрая доставка",
      body: `Заказывали «${item.title}» с доставкой в ПВЗ СДЭК. Упаковка безупречная, всё полностью соответствует описанию и фотографиям.`,
    })),
  };
}

const EXTRA_10_BLUEPRINTS: Record<
  Exclude<ThemeCode, "sever" | "botanika" | "techno" | "klassika" | "urban">,
  DemoStoreBlueprint
> = {
  ignite: buildQuickBlueprint({
    themeCode: "ignite",
    name: "IGNITE",
    city: "Москва",
    freeShippingThresholdKopecks: 15_000_00,
    description:
      "Флагманский онлайн-гипермаркет смартфонов Apple iPhone 16 Pro, ноутбуков MacBook, OLED-планшетов и беспроводного Hi-Res аудио.",
    emailDomain: "ignite-tech.ru",
    phone: "+7 (495) 740-18-90",
    telegram: "@ignite_electronics",
    legalName: "ООО «Игнайт Технолоджис»",
    inn: "7704891234",
    ogrn: "1237700412890",
    collections: [
      {
        handle: "smartfony",
        title: "Смартфоны",
        description: "Флагманские смартфоны Apple iPhone 16 Pro и аксессуары.",
        imageUrl: "/images/products/prod-iphone-pro.jpg",
      },
      {
        handle: "noutbuki-i-planshety",
        title: "Ноутбуки и планшеты",
        description: "MacBook Pro, MacBook Air M3 и iPad Pro M4 OLED.",
        imageUrl: "/images/products/prod-laptop-pro.jpg",
      },
      {
        handle: "audio-i-anc",
        title: "Наушники и аудио",
        description: "Беспроводные наушники с активным шумоподавлением.",
        imageUrl: "/images/products/prod-airpods-max.jpg",
      },
    ],
    items: [
      {
        handle: "iphone-16-pro-titanium",
        title: "Apple iPhone 16 Pro 256 ГБ Натуральный титан",
        subtitle: "Чип A18 Pro · титановый корпус · экран 120 Гц ProMotion",
        vendor: "Apple",
        productType: "Смартфоны",
        priceKopecks: 124_990_00,
        compareAtPriceKopecks: 136_990_00,
        img1: "/images/products/prod-iphone-pro.jpg",
        img2: "/images/products/prod-iphone-ultramarine.jpg",
        optName: "Память",
        optValues: ["256 ГБ", "512 ГБ"],
        skuPrefix: "IG-IP16P",
      },
      {
        handle: "macbook-pro-14-m3",
        title: "Ноутбук Apple MacBook Pro 14\" M3 Pro 18/512 ГБ",
        subtitle: "Дисплей Liquid Retina XDR · до 18 часов автономной работы",
        vendor: "Apple",
        productType: "Ноутбуки",
        priceKopecks: 189_990_00,
        compareAtPriceKopecks: 209_990_00,
        img1: "/images/products/prod-laptop-pro.jpg",
        img2: "/images/heroes/ignite-hero-tech.jpg",
        optName: "Цвет",
        optValues: ["Space Black", "Silver"],
        skuPrefix: "IG-MBP14",
        weightGrams: 1600,
      },
      {
        handle: "ipad-pro-13-m4-oled",
        title: "Планшет Apple iPad Pro 13\" M4 Ultra Retina XDR",
        subtitle: "Тандемный OLED-экран · ультратонкий алюминиевый корпус 5.1 мм",
        vendor: "Apple",
        productType: "Планшеты",
        priceKopecks: 134_990_00,
        compareAtPriceKopecks: 148_990_00,
        img1: "/images/products/prod-tablet-oled.jpg",
        img2: "/images/heroes/ignite-hero-tech.jpg",
        optName: "Память",
        optValues: ["256 ГБ Wi-Fi", "512 ГБ Wi-Fi"],
        skuPrefix: "IG-IPAD",
      },
      {
        handle: "sony-wh-1000xm5-anc",
        title: "Беспроводные наушники Sony WH-1000XM5 ANC",
        subtitle: "8 микрофонов шумоподавления · кодек Hi-Res LDAC · 30 ч работы",
        vendor: "Sony",
        productType: "Наушники",
        priceKopecks: 35_990_00,
        compareAtPriceKopecks: 41_990_00,
        img1: "/images/products/prod-anc-headphones.jpg",
        img2: "/images/products/prod-bass-bone-headphones.jpg",
        optName: "Цвет",
        optValues: ["Чёрный", "Платиновый"],
        skuPrefix: "IG-XM5",
      },
      {
        handle: "iphone-16-ultramarine",
        title: "Apple iPhone 16 256 ГБ Ультрамарин",
        subtitle: "Процессор A18 · кнопка Camera Control · камера 48 МП",
        vendor: "Apple",
        productType: "Смартфоны",
        priceKopecks: 89_990_00,
        compareAtPriceKopecks: 98_990_00,
        img1: "/images/products/prod-iphone-ultramarine.jpg",
        img2: "/images/products/prod-iphone-pro.jpg",
        optName: "Память",
        optValues: ["128 ГБ", "256 ГБ"],
        skuPrefix: "IG-IP16",
      },
      {
        handle: "ultrasharp-34-oled-monitor",
        title: "Изогнутый монитор 34\" UltraSharp 4K OLED Thunderbolt",
        subtitle: "Панель QD-OLED 120 Гц · Thunderbolt 4 90W · 99.3% DCI-P3",
        vendor: "Ignite Pro",
        productType: "Мониторы",
        priceKopecks: 94_990_00,
        compareAtPriceKopecks: 109_990_00,
        img1: "/images/products/prod-curved-monitor-4k.jpg",
        img2: "/images/heroes/ignite-hero-tech.jpg",
        optName: "Диагональ",
        optValues: ["34\" UWQHD OLED"],
        skuPrefix: "IG-MON",
        weightGrams: 6400,
      },
      {
        handle: "apple-watch-ultra-2-ti",
        title: "Умные часы Apple Watch Ultra 2 49 мм Titanium",
        subtitle: "Корпус из титана · сапфировое стекло · экран 3000 нит",
        vendor: "Apple",
        productType: "Умные часы",
        priceKopecks: 84_990_00,
        compareAtPriceKopecks: 92_990_00,
        img1: "/images/products/prod-smartwatch-ultra.jpg",
        img2: "/images/heroes/bass-lineup-flatlay.jpg",
        optName: "Ремешок",
        optValues: ["Trail Loop", "Ocean Band"],
        skuPrefix: "IG-AWU2",
      },
      {
        handle: "keychron-q1-pro-wireless",
        title: "Механическая клавиатура Q1 Pro CNC Aluminum",
        subtitle: "Цельнофрезерованный алюминий · Hot-Swap · Bluetooth 5.1",
        vendor: "Keychron",
        productType: "Периферия",
        priceKopecks: 19_490_00,
        compareAtPriceKopecks: 22_990_00,
        img1: "/images/products/prod-mech-keyboard.jpg",
        img2: "/images/heroes/ignite-hero-tech.jpg",
        optName: "Переключатели",
        optValues: ["Tactile", "Linear"],
        skuPrefix: "IG-KBD",
      },
    ],
  }),

  impact: buildQuickBlueprint({
    themeCode: "impact",
    name: "IMPACT",
    city: "Москва",
    freeShippingThresholdKopecks: 10_000_00,
    description:
      "Дизайнерские беспроводные наушники, портативные Hi-Fi колонки и студийная акустика в смелых архитектурных цветах.",
    emailDomain: "impact-sound.ru",
    phone: "+7 (495) 612-44-09",
    telegram: "@impact_sound",
    legalName: "ООО «Импакт Аудио Рус»",
    inn: "7714908123",
    ogrn: "1237700589120",
    collections: [
      {
        handle: "naushniki-anc",
        title: "Наушники ANC",
        description: "Полноразмерные и внутриканальные наушники с шумоподавлением.",
        imageUrl: "/images/products/prod-airpods-max.jpg",
      },
      {
        handle: "portativnaya-akustika",
        title: "Портативный Hi-Fi",
        description: "Беспроводные колонки с объёмным звучанием 360°.",
        imageUrl: "/images/products/prod-portable-hifi.jpg",
      },
      {
        handle: "istochniki-i-smartfony",
        title: "Смартфоны и ЦАП",
        description: "Флагманские устройства для стриминга звука без потерь.",
        imageUrl: "/images/products/prod-iphone-pro.jpg",
      },
    ],
    items: [
      {
        handle: "airpods-max-usbc",
        title: "Apple AirPods Max (USB-C)",
        subtitle: "Акустический алюминий · эталонное ANC · Digital Crown",
        vendor: "Apple",
        productType: "Наушники",
        priceKopecks: 61_990_00,
        compareAtPriceKopecks: 67_990_00,
        img1: "/images/products/prod-airpods-max.jpg",
        img2: "/images/heroes/impact-hero-audio.jpg",
        optName: "Цвет",
        optValues: ["Синий кобальт", "Тёмная ночь"],
        skuPrefix: "IM-APM",
      },
      {
        handle: "bass-one-bone-anc",
        title: "Impact Reference One Wireless ANC",
        subtitle: "40 мм бериллиевые драйверы · 60 ч автономности · USB-C DAC",
        vendor: "IMPACT",
        productType: "Наушники",
        priceKopecks: 44_990_00,
        compareAtPriceKopecks: 52_990_00,
        img1: "/images/products/prod-bass-bone-headphones.jpg",
        img2: "/images/heroes/bass-macro-dial.jpg",
        optName: "Отделка",
        optValues: ["Warm Bone", "Carbon"],
        skuPrefix: "IM-ONE",
      },
      {
        handle: "sony-wh-1000xm5",
        title: "Sony WH-1000XM5 Wireless ANC",
        subtitle: "Двойной процессор шумоподавления · кодек LDAC",
        vendor: "Sony",
        productType: "Наушники",
        priceKopecks: 35_990_00,
        compareAtPriceKopecks: 41_990_00,
        img1: "/images/products/prod-anc-headphones.jpg",
        img2: "/images/heroes/bass-hero-dark.jpg",
        optName: "Цвет",
        optValues: ["Чёрный", "Серебристый"],
        skuPrefix: "IM-XM5",
      },
      {
        handle: "portable-hifi-speaker",
        title: "Портативная акустика Impact Pulse 360",
        subtitle: "Акустический текстиль · защита IP67 · стереопара TWS",
        vendor: "IMPACT",
        productType: "Акустика",
        priceKopecks: 27_990_00,
        compareAtPriceKopecks: 31_990_00,
        img1: "/images/products/prod-portable-hifi.jpg",
        img2: "/images/products/prod-bt-speaker.jpg",
        optName: "Цвет",
        optValues: ["Графит", "Песочный"],
        skuPrefix: "IM-PLS",
      },
      {
        handle: "bass-studio-monitors",
        title: "Активные студийные мониторы Impact M2 (Пара)",
        subtitle: "Би-ампинг 140 Вт · встроенный ЦАП 24 бит / 192 кГц",
        vendor: "IMPACT",
        productType: "Акустика",
        priceKopecks: 54_990_00,
        compareAtPriceKopecks: 62_990_00,
        img1: "/images/products/prod-bass-speakers.jpg",
        img2: "/images/heroes/impact-hero-audio.jpg",
        optName: "Комплект",
        optValues: ["Стереопара"],
        skuPrefix: "IM-MON",
      },
      {
        handle: "airpods-pro-2-usbc",
        title: "Apple AirPods Pro 2 (USB-C)",
        subtitle: "Чип H2 · адаптивный звук · кейс MagSafe с динамиком",
        vendor: "Apple",
        productType: "Наушники",
        priceKopecks: 24_990_00,
        compareAtPriceKopecks: 28_990_00,
        img1: "/images/products/prod-earbuds-pro.jpg",
        img2: "/images/products/prod-airpods-max.jpg",
        optName: "Модель",
        optValues: ["USB-C"],
        skuPrefix: "IM-APP2",
      },
      {
        handle: "iphone-16-pro",
        title: "Apple iPhone 16 Pro",
        subtitle: "Титан Grade 5 · USB 3 Lossless Audio · A18 Pro",
        vendor: "Apple",
        productType: "Смартфоны",
        priceKopecks: 124_990_00,
        compareAtPriceKopecks: 134_990_00,
        img1: "/images/products/prod-iphone-pro.jpg",
        img2: "/images/products/prod-iphone-ultramarine.jpg",
        optName: "Память",
        optValues: ["256 ГБ", "512 ГБ"],
        skuPrefix: "IM-IP16P",
      },
      {
        handle: "anker-prime-140w-gan",
        title: "Зарядная станция GaN 140W PD 3.1",
        subtitle: "Одновременное питание ноутбука, смартфона и наушников",
        vendor: "Anker",
        productType: "Аксессуары",
        priceKopecks: 11_990_00,
        compareAtPriceKopecks: 14_490_00,
        img1: "/images/products/prod-gan-charger.jpg",
        img2: "/images/products/prod-portable-hifi.jpg",
        optName: "Мощность",
        optValues: ["140 Вт"],
        skuPrefix: "IM-GAN",
      },
    ],
  }),

  prestige: buildQuickBlueprint({
    themeCode: "prestige",
    name: "ALLURE",
    city: "Москва",
    freeShippingThresholdKopecks: 20_000_00,
    description:
      "Дом кожаных сумок ручной работы, двухслойных пальто из шерсти с кашемиром и классической обуви.",
    emailDomain: "maison-allure.ru",
    phone: "+7 (495) 920-77-15",
    telegram: "@maison_allure",
    legalName: "ООО «Мэзон Аллюр»",
    inn: "7703781920",
    ogrn: "1227700718293",
    collections: [
      {
        handle: "sumki",
        title: "Кожаные сумки",
        description: "Сумки ручной сборки из французской телячьей кожи.",
        imageUrl: "/images/products/prod-cognac-bag.jpg",
      },
      {
        handle: "palto-i-kashemir",
        title: "Пальто и кашемир",
        description: "Верхняя одежда и трикотаж из натурального кашемира.",
        imageUrl: "/images/products/prod-wool-coat.jpg",
      },
      {
        handle: "obuv",
        title: "Обувь Дома",
        description: "Кожаная обувь ручной работы.",
        imageUrl: "/images/products/prod-architectural-shoes.jpg",
      },
    ],
    items: [
      {
        handle: "sac-allure-cognac",
        title: "Структурная сумка-сэтчел Allure из кожи коньяк",
        subtitle: "Телячья кожа растительного дубления · латунный замок",
        vendor: "ALLURE",
        productType: "Сумки",
        priceKopecks: 64_900_00,
        compareAtPriceKopecks: 74_000_00,
        img1: "/images/products/prod-cognac-bag.jpg",
        img2: "/images/heroes/prestige-hero-leather.jpg",
        optName: "Цвет",
        optValues: ["Коньяк", "Чёрный нуар"],
        skuPrefix: "PR-SAC",
      },
      {
        handle: "grand-cabas-tote",
        title: "Большой шоппер Cabas из зернистой кожи",
        subtitle: "Вмещает ноутбук 14\" · замшевая подкладка",
        vendor: "ALLURE",
        productType: "Сумки",
        priceKopecks: 58_500_00,
        img1: "/images/products/prod-leather-tote.jpg",
        img2: "/images/products/prod-cognac-bag.jpg",
        optName: "Цвет",
        optValues: ["Эспрессо", "Песочный"],
        skuPrefix: "PR-CAB",
      },
      {
        handle: "mini-dalia-crossbody",
        title: "Мини-сумка Dalia на ремне ручной прошивки",
        subtitle: "Седельный шов · съёмный плечевой ремень",
        vendor: "ALLURE",
        productType: "Сумки",
        priceKopecks: 42_900_00,
        compareAtPriceKopecks: 48_500_00,
        img1: "/images/products/prod-crossbody-bag.jpg",
        img2: "/images/heroes/prestige-hero-leather.jpg",
        optName: "Цвет",
        optValues: ["Нуар", "Коньяк"],
        skuPrefix: "PR-DAL",
      },
      {
        handle: "manteau-double-wool",
        title: "Двубортное пальто из двухслойной шерсти и кашемира",
        subtitle: "Ручная вспушка бортов · пояс в комплекте",
        vendor: "ALLURE",
        productType: "Верхняя одежда",
        priceKopecks: 79_000_00,
        compareAtPriceKopecks: 89_000_00,
        img1: "/images/products/prod-wool-coat.jpg",
        img2: "/images/heroes/symmetry-hero-boutique.jpg",
        optName: "Размер",
        optValues: ["S", "M", "L"],
        skuPrefix: "PR-MNT",
      },
      {
        handle: "pull-pur-cachemire",
        title: "Свитер из 100% монгольского кашемира",
        subtitle: "Пряжа первого вычеса · плотность 12 gauge",
        vendor: "ALLURE",
        productType: "Трикотаж",
        priceKopecks: 34_500_00,
        img1: "/images/products/prod-cashmere-sweater.jpg",
        img2: "/images/heroes/broadcast-hero-studio.jpg",
        optName: "Размер",
        optValues: ["S", "M", "L"],
        skuPrefix: "PR-CSH",
      },
      {
        handle: "souliers-atelier-cuir",
        title: "Туфли-дерби ручной работы на кожаной подошве",
        subtitle: "Конструкция Goodyear Welted · итальянская кожа",
        vendor: "ALLURE",
        productType: "Обувь",
        priceKopecks: 39_900_00,
        compareAtPriceKopecks: 45_000_00,
        img1: "/images/products/prod-architectural-shoes.jpg",
        img2: "/images/heroes/prestige-hero.jpg",
        optName: "Размер",
        optValues: ["39", "40", "41", "42"],
        skuPrefix: "PR-SHU",
      },
      {
        handle: "chemise-lin-europeen",
        title: "Свободная рубашка из норманнского льна",
        subtitle: "Перламутровые пуговицы · мягкая энзимная стирка",
        vendor: "ALLURE",
        productType: "Рубашки",
        priceKopecks: 21_900_00,
        img1: "/images/products/prod-linen-shirt.jpg",
        img2: "/images/heroes/impulse-linen-hero.jpg",
        optName: "Размер",
        optValues: ["S", "M", "L"],
        skuPrefix: "PR-LIN",
      },
      {
        handle: "pantalon-plisse-sable",
        title: "Широкие брюки со стрелками из шерсти-фреско",
        subtitle: "Высокая посадка · дышащее кручение нити",
        vendor: "ALLURE",
        productType: "Брюки",
        priceKopecks: 26_400_00,
        compareAtPriceKopecks: 31_000_00,
        img1: "/images/products/prod-creative-pants.jpg",
        img2: "/images/heroes/broadcast-hero-studio.jpg",
        optName: "Размер",
        optValues: ["36", "38", "40"],
        skuPrefix: "PR-PNT",
      },
    ],
  }),

  broadcast: buildQuickBlueprint({
    themeCode: "broadcast",
    name: "BROADCAST",
    city: "Санкт-Петербург",
    freeShippingThresholdKopecks: 15_000_00,
    description:
      "Ювелирный дом скульптурных украшений из золота 750 пробы, природных изумрудов и стерлингового серебра 925.",
    emailDomain: "broadcast-jewelry.ru",
    phone: "+7 (812) 409-33-21",
    telegram: "@broadcast_jewelry",
    legalName: "ООО «Бродкаст Ювелирная Студия»",
    inn: "7813654901",
    ogrn: "1237800192834",
    collections: [
      {
        handle: "koltsa-i-pechatki",
        title: "Кольца и печатки",
        description: "Скульптурные печатки из жёлтого золота 750 пробы с самоцветами.",
        imageUrl: "/images/products/prod-gold-signet-ring.jpg",
      },
      {
        handle: "kole-i-podveski",
        title: "Колье и медальоны",
        description: "Тонкие золотые цепи и медальоны ручной чеканки.",
        imageUrl: "/images/products/prod-gold-pendant-necklace.jpg",
      },
      {
        handle: "sergi-i-braslety",
        title: "Серьги и браслеты",
        description: "Объёмные серьги-капли и архитектурные серебряные каффы.",
        imageUrl: "/images/products/prod-sculptural-earrings.jpg",
      },
    ],
    items: [
      {
        handle: "miro-emerald-signet-ring",
        title: "Золотое кольцо-печатка Miro 750 пробы с изумрудом",
        subtitle: "Жёлтое золото 18 карат · природный изумруд кабошон",
        vendor: "BROADCAST",
        productType: "Кольца",
        priceKopecks: 48_900_00,
        compareAtPriceKopecks: 56_500_00,
        img1: "/images/products/prod-gold-signet-ring.jpg",
        img2: "/images/heroes/broadcast-hero-jewelry.jpg",
        optName: "Размер",
        optValues: ["16.5", "17.0", "17.5", "18.0"],
        skuPrefix: "BR-RNG",
        weightGrams: 90,
      },
      {
        handle: "amphora-gold-pendant-necklace",
        title: "Колье-медальон Amphora из жёлтого золота 750 пробы",
        subtitle: "Ручная фактурная ковка · якорное плетение цепи",
        vendor: "BROADCAST",
        productType: "Колье и подвески",
        priceKopecks: 54_500_00,
        compareAtPriceKopecks: 62_900_00,
        img1: "/images/products/prod-gold-pendant-necklace.jpg",
        img2: "/images/heroes/broadcast-hero-jewelry.jpg",
        optName: "Длина цепи",
        optValues: ["45 см", "50 см"],
        skuPrefix: "BR-NCK",
        weightGrams: 110,
      },
      {
        handle: "sculptural-gold-drop-earrings",
        title: "Скульптурные серьги-капли Solis из золота 750 пробы",
        subtitle: "Полая облегчённая конструкция · зеркальная полировка",
        vendor: "BROADCAST",
        productType: "Серьги",
        priceKopecks: 39_900_00,
        compareAtPriceKopecks: 45_900_00,
        img1: "/images/products/prod-sculptural-earrings.jpg",
        img2: "/images/heroes/broadcast-hero-jewelry.jpg",
        optName: "Исполнение",
        optValues: ["Жёлтое золото"],
        skuPrefix: "BR-EAR",
        weightGrams: 80,
      },
      {
        handle: "sterling-architectural-cuff",
        title: "Архитектурный браслет-кафф Ellsworth из серебра 925",
        subtitle: "Массивное стерлинговое серебро · родиевое покрытие",
        vendor: "BROADCAST",
        productType: "Браслеты",
        priceKopecks: 26_900_00,
        compareAtPriceKopecks: 31_500_00,
        img1: "/images/products/prod-silver-cuff-bracelet.jpg",
        img2: "/images/heroes/broadcast-hero-jewelry.jpg",
        optName: "Размер",
        optValues: ["S/M", "M/L"],
        skuPrefix: "BR-CUF",
        weightGrams: 140,
      },
      {
        handle: "sonder-gold-band-ring",
        title: "Скульптурное кольцо Sonder из матового золота 750",
        subtitle: "Плавная асимметричная шинка · сатиновая шлифовка",
        vendor: "BROADCAST",
        productType: "Кольца",
        priceKopecks: 36_500_00,
        compareAtPriceKopecks: 42_000_00,
        img1: "/images/products/prod-gold-signet-ring.jpg",
        img2: "/images/products/prod-silver-cuff-bracelet.jpg",
        optName: "Размер",
        optValues: ["16.0", "17.0", "18.0"],
        skuPrefix: "BR-SND",
        weightGrams: 85,
      },
      {
        handle: "lumen-fine-chain-necklace",
        title: "Тонкое золотое колье Lumen с фактурным звеном",
        subtitle: "Жёлтое золото 750 пробы · карабин ручной сборки",
        vendor: "BROADCAST",
        productType: "Колье и подвески",
        priceKopecks: 44_900_00,
        compareAtPriceKopecks: 51_000_00,
        img1: "/images/products/prod-gold-pendant-necklace.jpg",
        img2: "/images/products/prod-sculptural-earrings.jpg",
        optName: "Длина",
        optValues: ["42 см", "48 см"],
        skuPrefix: "BR-LMN",
        weightGrams: 95,
      },
      {
        handle: "aura-mini-hoop-earrings",
        title: "Серьги-кольца Aura из полированного золота 750",
        subtitle: "Бесшовный замок-кликер · невесомая посадка",
        vendor: "BROADCAST",
        productType: "Серьги",
        priceKopecks: 31_900_00,
        compareAtPriceKopecks: 36_900_00,
        img1: "/images/products/prod-sculptural-earrings.jpg",
        img2: "/images/products/prod-gold-signet-ring.jpg",
        optName: "Диаметр",
        optValues: ["18 мм", "24 мм"],
        skuPrefix: "BR-AUR",
        weightGrams: 75,
      },
      {
        handle: "ophidian-silver-bangle",
        title: "Литой браслет Ophidian из стерлингового серебра 925",
        subtitle: "Ручная зеркальная полировка · гипоаллергенный сплав",
        vendor: "BROADCAST",
        productType: "Браслеты",
        priceKopecks: 22_500_00,
        compareAtPriceKopecks: 26_500_00,
        img1: "/images/products/prod-silver-cuff-bracelet.jpg",
        img2: "/images/products/prod-gold-pendant-necklace.jpg",
        optName: "Размер",
        optValues: ["S/M", "M/L"],
        skuPrefix: "BR-OPH",
        weightGrams: 130,
      },
    ],
  }),

  symmetry: buildQuickBlueprint({
    themeCode: "symmetry",
    name: "SYMMETRY",
    city: "Москва",
    freeShippingThresholdKopecks: 7_000_00,
    description:
      "Дизайнерский бутик курортных купальников, пляжного шёлка и круизного льняного гардероба.",
    emailDomain: "symmetry-resort.ru",
    phone: "+7 (495) 532-19-84",
    telegram: "@symmetry_swim",
    legalName: "ООО «Симметрия Резорт»",
    inn: "7707823419",
    ogrn: "1227700912345",
    collections: [
      {
        handle: "kupalniki",
        title: "Купальники",
        description: "Слитные и раздельные дизайнерские купальники с защитой UPF 50+.",
        imageUrl: "/images/products/prod-halter-swimsuit.jpg",
      },
      {
        handle: "kruiznyy-garderob",
        title: "Пляж и круиз",
        description: "Льняные рубашки-туники и шёлковые платья для отдыха.",
        imageUrl: "/images/products/prod-silk-midi-dress.jpg",
      },
      {
        handle: "novaya-kollektsiya",
        title: "Летняя капсула",
        description: "Главные образы курортного сезона.",
        imageUrl: "/images/heroes/symmetry-hero-swimwear.jpg",
      },
    ],
    items: [
      {
        handle: "serengeti-halter-bikini",
        title: "Раздельный купальник-халтер Serengeti Терракота",
        subtitle: "Итальянский матовый бифлекс Econyl · защита UPF 50+",
        vendor: "SYMMETRY",
        productType: "Купальники",
        priceKopecks: 16_900_00,
        compareAtPriceKopecks: 19_900_00,
        img1: "/images/products/prod-halter-swimsuit.jpg",
        img2: "/images/heroes/symmetry-hero-swimwear.jpg",
        optName: "Размер",
        optValues: ["XS", "S", "M", "L"],
        skuPrefix: "SY-BKN",
        weightGrams: 240,
      },
      {
        handle: "monolith-onepiece-swimsuit",
        title: "Слитный скульптурный купальник Côte d'Azur Noir",
        subtitle: "Квадратный вырез каре · моделирующая двойная подкладка",
        vendor: "SYMMETRY",
        productType: "Купальники",
        priceKopecks: 19_500_00,
        compareAtPriceKopecks: 23_400_00,
        img1: "/images/products/prod-onepiece-swimwear.jpg",
        img2: "/images/heroes/symmetry-hero-swimwear.jpg",
        optName: "Размер",
        optValues: ["XS", "S", "M", "L"],
        skuPrefix: "SY-ONE",
        weightGrams: 280,
      },
      {
        handle: "coastal-silk-midi-dress",
        title: "Пляжное платье-миди из шёлка и органического хлопка",
        subtitle: "Воздушная драпировка · оттенок тёплого песка",
        vendor: "SYMMETRY",
        productType: "Круизная коллекция",
        priceKopecks: 22_900_00,
        compareAtPriceKopecks: 26_900_00,
        img1: "/images/products/prod-silk-midi-dress.jpg",
        img2: "/images/heroes/symmetry-hero-swimwear.jpg",
        optName: "Размер",
        optValues: ["XS/S", "M/L"],
        skuPrefix: "SY-DRS",
        weightGrams: 320,
      },
      {
        handle: "resort-linen-overshirt",
        title: "Курортная рубашка-туника из невесомого льна",
        subtitle: "100% европейский лён · перламутровые пуговицы",
        vendor: "SYMMETRY",
        productType: "Круизная коллекция",
        priceKopecks: 15_900_00,
        compareAtPriceKopecks: 18_500_00,
        img1: "/images/products/prod-linen-shirt.jpg",
        img2: "/images/heroes/impulse-linen-hero.jpg",
        optName: "Размер",
        optValues: ["S", "M", "L"],
        skuPrefix: "SY-LIN",
        weightGrams: 290,
      },
      {
        handle: "mojave-highwaist-bikini",
        title: "Купальный комплект Mojave с высокой посадкой",
        subtitle: "Фактурный бифлекс · съёмные бретели",
        vendor: "SYMMETRY",
        productType: "Купальники",
        priceKopecks: 17_400_00,
        compareAtPriceKopecks: 20_500_00,
        img1: "/images/products/prod-halter-swimsuit.jpg",
        img2: "/images/products/prod-onepiece-swimwear.jpg",
        optName: "Размер",
        optValues: ["XS", "S", "M", "L"],
        skuPrefix: "SY-MJV",
        weightGrams: 240,
      },
      {
        handle: "rhythm-asymmetrical-maillot",
        title: "Асимметричный слитный купальник Rhythm на одно плечо",
        subtitle: "Быстросохнущая ткань UPF 50+ · устойчива к морской соли",
        vendor: "SYMMETRY",
        productType: "Купальники",
        priceKopecks: 20_900_00,
        compareAtPriceKopecks: 24_500_00,
        img1: "/images/products/prod-onepiece-swimwear.jpg",
        img2: "/images/products/prod-halter-swimsuit.jpg",
        optName: "Размер",
        optValues: ["XS", "S", "M", "L"],
        skuPrefix: "SY-RHM",
        weightGrams: 270,
      },
      {
        handle: "riviera-palazzo-resort-pants",
        title: "Курортные брюки-палаццо Riviera из мытого льна",
        subtitle: "Свободный пояс на кулиске · прохладное полотно",
        vendor: "SYMMETRY",
        productType: "Круизная коллекция",
        priceKopecks: 17_900_00,
        compareAtPriceKopecks: 21_000_00,
        img1: "/images/products/prod-creative-pants.jpg",
        img2: "/images/heroes/symmetry-hero-swimwear.jpg",
        optName: "Размер",
        optValues: ["XS", "S", "M", "L"],
        skuPrefix: "SY-PAL",
        weightGrams: 340,
      },
      {
        handle: "capri-beach-cabas-tote",
        title: "Круизная сумка-шоппер Capri для пляжа и города",
        subtitle: "Натуральная кожаная отделка · внутренний несессер",
        vendor: "SYMMETRY",
        productType: "Аксессуары",
        priceKopecks: 24_900_00,
        compareAtPriceKopecks: 28_900_00,
        img1: "/images/products/prod-leather-tote.jpg",
        img2: "/images/heroes/symmetry-hero-swimwear.jpg",
        optName: "Цвет",
        optValues: ["Песочный эспрессо"],
        skuPrefix: "SY-TOT",
        weightGrams: 520,
      },
    ],
  }),

  borders: buildQuickBlueprint({
    themeCode: "borders",
    name: "BORDERS",
    city: "Москва",
    freeShippingThresholdKopecks: 10_000_00,
    description:
      "Концепт-стор уличной верхней одежды, объёмных пуховиков, фактурного трикотажа и плотного органического хлопка.",
    emailDomain: "borders-streetwear.ru",
    phone: "+7 (495) 880-21-47",
    telegram: "@borders_streetwear",
    legalName: "ООО «Бордерс Концепт»",
    inn: "7709128374",
    ogrn: "1237700817263",
    collections: [
      {
        handle: "pukhoviki-i-kurtki",
        title: "Пуховики и куртки",
        description: "Объёмные пуховики, флисовые куртки и утилитарные овершоты.",
        imageUrl: "/images/products/prod-puffer-jacket.jpg",
      },
      {
        handle: "trikotazh-i-svitshoty",
        title: "Трикотаж и свитшоты",
        description: "Жаккардовые кардиганы, свитшоты и плотные футболки.",
        imageUrl: "/images/products/prod-crewneck-sweatshirt.jpg",
      },
      {
        handle: "bryuki-i-aksessuary",
        title: "Брюки и шапки",
        description: "Широкие брюки из твила и шапки-бини из мериноса.",
        imageUrl: "/images/products/prod-ribbed-beanie.jpg",
      },
    ],
    items: [
      {
        handle: "down-technical-parka",
        title: "Объёмный пуховик-бомбер из матового нейлона",
        subtitle: "Водоотталкивающий нейлон ripstop · утеплитель 750 FP",
        vendor: "BORDERS",
        productType: "Пуховики и куртки",
        priceKopecks: 31_900_00,
        compareAtPriceKopecks: 38_500_00,
        img1: "/images/products/prod-puffer-jacket.jpg",
        img2: "/images/heroes/borders-hero-puffer-dark.jpg",
        optName: "Размер",
        optValues: ["S", "M", "L", "XL"],
        skuPrefix: "BD-PUF",
      },
      {
        handle: "shearling-fleece-jacket",
        title: "Флисовая куртка на молнии с нейлоновым карманом",
        subtitle: "Высоковорсовый шерпа-флис 420 г/м² · фурнитура YKK",
        vendor: "BORDERS",
        productType: "Верхняя одежда",
        priceKopecks: 21_500_00,
        compareAtPriceKopecks: 25_900_00,
        img1: "/images/products/prod-fleece-jacket.jpg",
        img2: "/images/heroes/borders-hero-streetwear-dark.jpg",
        optName: "Размер",
        optValues: ["S", "M", "L", "XL"],
        skuPrefix: "BD-FLC",
      },
      {
        handle: "merino-crewneck-knit",
        title: "Фактурный кардиган-свитер свободного плетения",
        subtitle: "Объёмная пряжа из шерсти мериноса · спущенное плечо",
        vendor: "BORDERS",
        productType: "Трикотаж",
        priceKopecks: 19_500_00,
        compareAtPriceKopecks: 23_900_00,
        img1: "/images/products/prod-cashmere-sweater.jpg",
        img2: "/images/heroes/borders-hero-knitwear-dark.jpg",
        optName: "Размер",
        optValues: ["S", "M", "L"],
        skuPrefix: "BD-KNT",
      },
      {
        handle: "atelier-cotton-overshirt",
        title: "Утилитарная куртка-рубашка из плотного канваса",
        subtitle: "Накладные карманы · японский хлопок 360 г/м²",
        vendor: "BORDERS",
        productType: "Рубашки",
        priceKopecks: 17_900_00,
        compareAtPriceKopecks: 21_900_00,
        img1: "/images/products/prod-linen-shirt.jpg",
        img2: "/images/heroes/creative-folded-shirts.jpg",
        optName: "Размер",
        optValues: ["S", "M", "L", "XL"],
        skuPrefix: "BD-OVR",
      },
      {
        handle: "organic-heavyweight-tee",
        title: "Футболка оверсайз из органического хлопка 280 г/м²",
        subtitle: "Свободная посадка boxy fit · плотный воротник в рубчик",
        vendor: "BORDERS",
        productType: "Футболки",
        priceKopecks: 6_400_00,
        compareAtPriceKopecks: 7_900_00,
        img1: "/images/products/prod-cotton-tshirt.jpg",
        img2: "/images/products/prod-crewneck-sweatshirt.jpg",
        optName: "Размер",
        optValues: ["S", "M", "L", "XL"],
        skuPrefix: "BD-TEE",
      },
      {
        handle: "loopback-crewneck-sweatshirt",
        title: "Свитшот Heavyweight из плотного футера",
        subtitle: "100% хлопок 460 г/м² · винтажная энзимная стирка",
        vendor: "BORDERS",
        productType: "Свитшоты",
        priceKopecks: 12_900_00,
        compareAtPriceKopecks: 15_900_00,
        img1: "/images/products/prod-crewneck-sweatshirt.jpg",
        img2: "/images/heroes/borders-hero-streetwear-dark.jpg",
        optName: "Размер",
        optValues: ["S", "M", "L", "XL"],
        skuPrefix: "BD-SWT",
      },
      {
        handle: "fisherman-merino-beanie",
        title: "Шапка-бини Fisherman в рубчик из шерсти мериноса",
        subtitle: "Двойной отворот · мягкая итальянская пряжа",
        vendor: "BORDERS",
        productType: "Аксессуары",
        priceKopecks: 5_200_00,
        compareAtPriceKopecks: 6_400_00,
        img1: "/images/products/prod-ribbed-beanie.jpg",
        img2: "/images/heroes/borders-hero-puffer-dark.jpg",
        optName: "Размер",
        optValues: ["One Size"],
        skuPrefix: "BD-BNE",
      },
      {
        handle: "pleated-organic-trousers",
        title: "Широкие брюки из плотного хлопкового твила",
        subtitle: "Глубокие защипы у пояса · расслабленный крой",
        vendor: "BORDERS",
        productType: "Брюки",
        priceKopecks: 15_900_00,
        compareAtPriceKopecks: 19_500_00,
        img1: "/images/products/prod-creative-pants.jpg",
        img2: "/images/heroes/creative-hero-1.jpg",
        optName: "Размер",
        optValues: ["30", "32", "34", "36"],
        skuPrefix: "BD-TRS",
      },
    ],
  }),

  copenhagen: buildQuickBlueprint({
    themeCode: "copenhagen",
    name: "COPENHAGEN",
    city: "Санкт-Петербург",
    freeShippingThresholdKopecks: 9_000_00,
    description:
      "Скандинавский женский гардероб: шёлковые платья-миди, широкие льняные кюлоты, трикотажные жилеты и кожаные шопперы.",
    emailDomain: "copenhagen-studio.ru",
    phone: "+7 (812) 501-82-19",
    telegram: "@copenhagen_nordic",
    legalName: "ООО «Копенгаген Студио»",
    inn: "7840918273",
    ogrn: "1237800541290",
    collections: [
      {
        handle: "platya",
        title: "Платья и силуэты",
        description: "Платья-миди в натуральных скандинавских оттенках.",
        imageUrl: "/images/products/prod-silk-midi-dress.jpg",
      },
      {
        handle: "bryuki-i-trikotazh",
        title: "Кюлоты и трикотаж",
        description: "Льняные кюлоты, рубашки и жилеты из мериноса.",
        imageUrl: "/images/products/prod-creative-pants.jpg",
      },
      {
        handle: "sumki",
        title: "Плетёные и кожаные сумки",
        description: "Тоуты минималистичной формы.",
        imageUrl: "/images/products/prod-leather-tote.jpg",
      },
    ],
    items: [
      {
        handle: "strap-silk-midi-dress",
        title: "Платье-миди со сборкой на талии из шёлка-сырца",
        subtitle: "Матовый органический шёлк с хлопком · оттенок шампань",
        vendor: "COPENHAGEN",
        productType: "Платья",
        priceKopecks: 24_900_00,
        compareAtPriceKopecks: 29_500_00,
        img1: "/images/products/prod-silk-midi-dress.jpg",
        img2: "/images/heroes/copenhagen-hero-nordic.jpg",
        optName: "Размер",
        optValues: ["XS", "S", "M", "L"],
        skuPrefix: "CP-DRS",
      },
      {
        handle: "tailored-linen-culottes",
        title: "Широкие кюлоты со складками у пояса",
        subtitle: "Смесь органического хлопка и льна",
        vendor: "COPENHAGEN",
        productType: "Брюки",
        priceKopecks: 17_800_00,
        compareAtPriceKopecks: 21_500_00,
        img1: "/images/products/prod-creative-pants.jpg",
        img2: "/images/heroes/impulse-linen-hero.jpg",
        optName: "Размер",
        optValues: ["36", "38", "40"],
        skuPrefix: "CP-CUL",
      },
      {
        handle: "sleeveless-merino-vest",
        title: "Трикотажный топ-жилет из мериноса и кашемира",
        subtitle: "Мягкая фактурная резинка",
        vendor: "COPENHAGEN",
        productType: "Трикотаж",
        priceKopecks: 18_900_00,
        compareAtPriceKopecks: 22_900_00,
        img1: "/images/products/prod-cashmere-sweater.jpg",
        img2: "/images/heroes/broadcast-hero-studio.jpg",
        optName: "Размер",
        optValues: ["S", "M", "L"],
        skuPrefix: "CP-VST",
      },
      {
        handle: "collared-normandy-shirt",
        title: "Рубашка свободного силуэта из норманнского льна",
        subtitle: "100% европейский лён · оттенок морской соли",
        vendor: "COPENHAGEN",
        productType: "Рубашки",
        priceKopecks: 15_900_00,
        compareAtPriceKopecks: 18_900_00,
        img1: "/images/products/prod-linen-shirt.jpg",
        img2: "/images/heroes/copenhagen-hero-nordic.jpg",
        optName: "Размер",
        optValues: ["S", "M", "L"],
        skuPrefix: "CP-LIN",
      },
      {
        handle: "oversized-utility-tote",
        title: "Большой кожаный шоппер Vesterbro ручной плетки",
        subtitle: "Цельнокроеные ручки · внутренний картхолдер",
        vendor: "COPENHAGEN",
        productType: "Сумки",
        priceKopecks: 32_900_00,
        compareAtPriceKopecks: 38_500_00,
        img1: "/images/products/prod-leather-tote.jpg",
        img2: "/images/products/prod-cognac-bag.jpg",
        optName: "Цвет",
        optValues: ["Тёмный эспрессо", "Коньяк"],
        skuPrefix: "CP-TOT",
      },
      {
        handle: "nordic-tailored-wool-coat",
        title: "Пальто прямого скандинавского кроя из шерсти",
        subtitle: "Плотная скандинавская шерсть 580 г/м²",
        vendor: "COPENHAGEN",
        productType: "Верхняя одежда",
        priceKopecks: 49_900_00,
        compareAtPriceKopecks: 57_000_00,
        img1: "/images/products/prod-wool-coat.jpg",
        img2: "/images/heroes/copenhagen-hero-nordic.jpg",
        optName: "Размер",
        optValues: ["XS", "S", "M", "L"],
        skuPrefix: "CP-COT",
      },
      {
        handle: "frederiksberg-organic-tee",
        title: "Базовая футболка Frederiksberg из органического хлопка",
        subtitle: "Мягкий гребенной хлопок 220 г/м²",
        vendor: "COPENHAGEN",
        productType: "Топы",
        priceKopecks: 6_900_00,
        compareAtPriceKopecks: 8_200_00,
        img1: "/images/products/prod-cotton-tshirt.jpg",
        img2: "/images/heroes/copenhagen-hero-nordic.jpg",
        optName: "Размер",
        optValues: ["XS", "S", "M", "L"],
        skuPrefix: "CP-TEE",
      },
      {
        handle: "osterbro-saddle-bag",
        title: "Компактная сумка Østerbro из кожи растительного дубления",
        subtitle: "Регулируемый плечевой ремень · латунная пряжка",
        vendor: "COPENHAGEN",
        productType: "Сумки",
        priceKopecks: 28_900_00,
        compareAtPriceKopecks: 33_500_00,
        img1: "/images/products/prod-cognac-bag.jpg",
        img2: "/images/products/prod-crossbody-bag.jpg",
        optName: "Цвет",
        optValues: ["Коньяк", "Нуар"],
        skuPrefix: "CP-BAG",
      },
    ],
  }),

  beyours: buildQuickBlueprint({
    themeCode: "beyours",
    name: "BE YOURS",
    city: "Москва",
    freeShippingThresholdKopecks: 4_500_00,
    description:
      "Чистая ботаническая косметика с энзимами, растительными церамидами и маслами холодного отжима.",
    emailDomain: "beyours-botanical.ru",
    phone: "+7 (495) 664-12-38",
    telegram: "@beyours_beauty",
    legalName: "ООО «Би Йорс Ботаникалс»",
    inn: "7725819204",
    ogrn: "1237700654321",
    collections: [
      {
        handle: "ochishchenie",
        title: "Очищение и тоники",
        description: "Мягкие гели, гидрофильные масла и энзимы.",
        imageUrl: "/images/products/prod-cleansing-oil.jpg",
      },
      {
        handle: "syvorotki",
        title: "Фитосыворотки",
        description: "Концентрированные активы для сияния и упругости.",
        imageUrl: "/images/products/prod-botanical-serum.jpg",
      },
      {
        handle: "kremy-i-maski",
        title: "Кремы и маски",
        description: "Питание, глиняные детокс-маски и защита барьера.",
        imageUrl: "/images/products/prod-botanical-clay.jpg",
      },
    ],
    items: [
      {
        handle: "daily-balance-cleanser",
        title: "Энзимный очищающий гель с папаином и зелёным чаем",
        subtitle: "Мягкое обновление без сухости · pH 5.4",
        vendor: "BE YOURS",
        productType: "Очищение",
        priceKopecks: 2_900_00,
        compareAtPriceKopecks: 3_400_00,
        img1: "/images/products/prod-camellia-cleanser.jpg",
        img2: "/images/heroes/beyours-hero-botanical.jpg",
        optName: "Объём",
        optValues: ["150 мл"],
        skuPrefix: "BY-CLN",
      },
      {
        handle: "camellia-cleansing-oil",
        title: "Питательное гидрофильное масло жожоба и камелии",
        subtitle: "Растворяет SPF и макияж за 20 секунд",
        vendor: "BE YOURS",
        productType: "Очищение",
        priceKopecks: 3_600_00,
        img1: "/images/products/prod-cleansing-oil.jpg",
        img2: "/images/heroes/beyours-hero-botanical.jpg",
        optName: "Объём",
        optValues: ["150 мл"],
        skuPrefix: "BY-OIL",
      },
      {
        handle: "lumiere-glow-serum",
        title: "Ботаническая сыворотка-эликсир Vitamin C + Облепиха",
        subtitle: "Антиоксидантная защита и ровный тон",
        vendor: "BE YOURS",
        productType: "Сыворотки",
        priceKopecks: 4_500_00,
        compareAtPriceKopecks: 5_200_00,
        img1: "/images/products/prod-botanical-serum.jpg",
        img2: "/images/heroes/sense-hero.jpg",
        optName: "Объём",
        optValues: ["30 мл"],
        skuPrefix: "BY-VIT",
      },
      {
        handle: "botanical-detox-clay-mask",
        title: "Успокаивающая маска из французской зелёной глины",
        subtitle: "Центелла азиатская и ниацинамид 4%",
        vendor: "BE YOURS",
        productType: "Маски",
        priceKopecks: 3_900_00,
        compareAtPriceKopecks: 4_500_00,
        img1: "/images/products/prod-botanical-clay.jpg",
        img2: "/images/heroes/beyours-hero-botanical.jpg",
        optName: "Объём",
        optValues: ["75 мл"],
        skuPrefix: "BY-MSK",
      },
      {
        handle: "barrier-luxe-cream",
        title: "Крем-бальзам с фитоцерамидами и скваланом",
        subtitle: "Глубокое восстановление липидного слоя",
        vendor: "BE YOURS",
        productType: "Кремы",
        priceKopecks: 4_900_00,
        img1: "/images/products/prod-barrier-cream.jpg",
        img2: "/images/products/prod-camellia-lime-jar.jpg",
        optName: "Объём",
        optValues: ["50 мл"],
        skuPrefix: "BY-CRM",
      },
      {
        handle: "peptide-lift-serum",
        title: "Ночной фитоконцентрат с бакучиолом 2%",
        subtitle: "Растительная альтернатива ретинолу без раздражения",
        vendor: "BE YOURS",
        productType: "Сыворотки",
        priceKopecks: 5_300_00,
        compareAtPriceKopecks: 6_100_00,
        img1: "/images/products/prod-botanical-serum.jpg",
        img2: "/images/heroes/camellia-dewy-skin.jpg",
        optName: "Объём",
        optValues: ["30 мл"],
        skuPrefix: "BY-BAK",
      },
      {
        handle: "silk-veil-moisturizer",
        title: "Лёгкий дневной флюид с алоэ и бета-глюканом",
        subtitle: "Невесомое увлажнение на 24 часа",
        vendor: "BE YOURS",
        productType: "Кремы",
        priceKopecks: 4_100_00,
        img1: "/images/products/prod-camellia-lime-jar.jpg",
        img2: "/images/products/prod-barrier-cream.jpg",
        optName: "Объём",
        optValues: ["50 мл"],
        skuPrefix: "BY-FLD",
      },
      {
        handle: "glass-skin-discovery-set",
        title: "Ботанический сет из 3 средств «Чистый барьер»",
        subtitle: "Очищение + сыворотка + крем в льняном мешочке",
        vendor: "BE YOURS",
        productType: "Наборы",
        priceKopecks: 9_900_00,
        compareAtPriceKopecks: 12_300_00,
        img1: "/images/heroes/beyours-hero-botanical.jpg",
        img2: "/images/heroes/camellia-bundle-macro.jpg",
        optName: "Набор",
        optValues: ["3 полноразмерных средства"],
        skuPrefix: "BY-SET",
      },
    ],
  }),

  local: buildQuickBlueprint({
    themeCode: "local",
    name: "LOCAL",
    city: "Москва",
    freeShippingThresholdKopecks: 3_500_00,
    description:
      "Фермерский онлайн-маркет свежих овощей и фруктов, ремесленного хлеба на закваске, готовой пиццы из печи и посуды для кухни.",
    emailDomain: "local-market.ru",
    phone: "+7 (495) 310-55-42",
    telegram: "@local_organic_market",
    legalName: "ООО «Локал Органик Маркет»",
    inn: "7701982345",
    ogrn: "1237700293847",
    collections: [
      {
        handle: "khleb-i-vypechka",
        title: "Хлеб и выпечка",
        description: "Ремесленный хлеб на живой закваске и органическая мука.",
        imageUrl: "/images/products/prod-artisan-bread.jpg",
      },
      {
        handle: "frukty-i-ovoshchi",
        title: "Фрукты и овощи",
        description: "Спелые фермерские овощи, ягоды, зелень и авокадо утреннего сбора.",
        imageUrl: "/images/products/prod-fresh-fruits-veg.jpg",
      },
      {
        handle: "gotovye-blyuda-i-kukhnya",
        title: "Кухня и готовые блюда",
        description: "Неаполитанская пицца, фреши, гранола и чугунная посуда.",
        imageUrl: "/images/products/prod-woodfired-pizza.jpg",
      },
    ],
    items: [
      {
        handle: "artisan-sourdough-bread",
        title: "Ремесленный хлеб Тартин на живой закваске",
        subtitle: "24 часа холодной ферментации · хрустящая корочка",
        vendor: "Фермерская пекарня",
        productType: "Хлеб и выпечка",
        priceKopecks: 390_00,
        compareAtPriceKopecks: 480_00,
        img1: "/images/products/prod-artisan-bread.jpg",
        img2: "/images/products/prod-flour-grains.jpg",
        optName: "Вес",
        optValues: ["650 г · Свежая выпечка"],
        skuPrefix: "LC-BRD",
      },
      {
        handle: "organic-fruits-vegetables",
        title: "Корзина фермерских овощей, авокадо и спелых ягод",
        subtitle: "Томаты на ветке, авокадо Хасс, клубника, голубика и зелень",
        vendor: "ЭкоФерма",
        productType: "Фрукты и овощи",
        priceKopecks: 1_890_00,
        compareAtPriceKopecks: 2_290_00,
        img1: "/images/products/prod-fresh-fruits-veg.jpg",
        img2: "/images/heroes/local-hero-fruit-basket.jpg",
        optName: "Набор",
        optValues: ["2.5 кг · Сбор утра"],
        skuPrefix: "LC-FRT",
        weightGrams: 2500,
      },
      {
        handle: "neapolitan-margherita-pizza",
        title: "Неаполитанская пицца Маргарита из дровяной печи",
        subtitle: "Тесто 48 ч созревания · томаты Сан-Марцано · моцарелла и базилик",
        vendor: "Кухня Local",
        productType: "Готовые блюда и пицца",
        priceKopecks: 890_00,
        compareAtPriceKopecks: 1_090_00,
        img1: "/images/products/prod-woodfired-pizza.jpg",
        img2: "/images/products/prod-artisan-pasta.jpg",
        optName: "Размер",
        optValues: ["30 см"],
        skuPrefix: "LC-PZA",
      },
      {
        handle: "cold-pressed-orange-juice",
        title: "Фреш холодного отжима Апельсин и спелое манго",
        subtitle: "100% прямой холодный отжим без воды и сахара",
        vendor: "Local Press",
        productType: "Напитки",
        priceKopecks: 490_00,
        compareAtPriceKopecks: 590_00,
        img1: "/images/products/prod-organic-juice.jpg",
        img2: "/images/products/prod-fresh-fruits-veg.jpg",
        optName: "Объём",
        optValues: ["500 мл · Стекло"],
        skuPrefix: "LC-JCE",
      },
      {
        handle: "superfood-oat-granola",
        title: "Запечённая гранола с миндалём, пеканом и ягодами",
        subtitle: "Цельные овсяные хлопья, орехи и сублимированная малина",
        vendor: "Local Pantry",
        productType: "Суперфуды и снеки",
        priceKopecks: 740_00,
        compareAtPriceKopecks: 890_00,
        img1: "/images/products/prod-superfood-granola.jpg",
        img2: "/images/products/prod-artisan-honey.jpg",
        optName: "Вес",
        optValues: ["400 г"],
        skuPrefix: "LC-GRN",
      },
      {
        handle: "stone-ground-baking-flour",
        title: "Органическая цельнозерновая мука жернового помола",
        subtitle: "Каменные жернова · высокое содержание белка 13.5%",
        vendor: "Мельница Local",
        productType: "Мука и всё для выпечки",
        priceKopecks: 340_00,
        compareAtPriceKopecks: 420_00,
        img1: "/images/products/prod-flour-grains.jpg",
        img2: "/images/products/prod-artisan-bread.jpg",
        optName: "Вес",
        optValues: ["1 кг"],
        skuPrefix: "LC-FLR",
        weightGrams: 1000,
      },
      {
        handle: "cast-iron-skillet-set",
        title: "Чугунная эмалированная сковорода 26 см и доска из ореха",
        subtitle: "Равномерный прогрев · подходит для индукции и духовки",
        vendor: "Local Home",
        productType: "Кухня и посуда",
        priceKopecks: 6_490_00,
        compareAtPriceKopecks: 7_900_00,
        img1: "/images/products/prod-kitchenware-skillet.jpg",
        img2: "/images/heroes/local-hero-pantry.jpg",
        optName: "Комплект",
        optValues: ["Сковорода Ø26 см + доска"],
        skuPrefix: "LC-SKL",
        weightGrams: 2900,
      },
      {
        handle: "cold-pressed-olive-oil",
        title: "Фермерское оливковое масло Extra Virgin холодного отжима",
        subtitle: "Кислотность 0.2% · сбор оливок вручную · тёмное стекло",
        vendor: "Local Pantry",
        productType: "Бакалея",
        priceKopecks: 1_990_00,
        compareAtPriceKopecks: 2_390_00,
        img1: "/images/products/prod-artisan-olive-oil.jpg",
        img2: "/images/heroes/local-hero-pantry.jpg",
        optName: "Объём",
        optValues: ["500 мл"],
        skuPrefix: "LC-OLV",
      },
      {
        handle: "wildflower-mountain-honey",
        title: "Алтайский горный цветочный мёд с пасеки",
        subtitle: "Непастеризованный сбор разнотравья",
        vendor: "Пасека Local",
        productType: "Фермерские деликатесы",
        priceKopecks: 1_190_00,
        compareAtPriceKopecks: 1_450_00,
        img1: "/images/products/prod-artisan-honey.jpg",
        img2: "/images/heroes/local-hero-pantry.jpg",
        optName: "Вес",
        optValues: ["380 г"],
        skuPrefix: "LC-HNY",
      },
      {
        handle: "single-origin-espresso-beans",
        title: "Свежеобжаренный кофе в зёрнах Эфиопия Иргачефф",
        subtitle: "Ноты бергамота, жасмина и спелого персика · SCA 87.5",
        vendor: "Local Roasters",
        productType: "Кофе и чай",
        priceKopecks: 1_490_00,
        compareAtPriceKopecks: 1_790_00,
        img1: "/images/products/prod-specialty-espresso.jpg",
        img2: "/images/heroes/local-hero-pantry.jpg",
        optName: "Вес",
        optValues: ["250 г · Зерно"],
        skuPrefix: "LC-COF",
      },
    ],
  }),

  pipeline: buildQuickBlueprint({
    themeCode: "pipeline",
    name: "PIPELINE",
    city: "Москва",
    freeShippingThresholdKopecks: 10_000_00,
    description:
      "Ателье монгольского кашемира, двубортных шерстяных жакетов, шёлковых платьев и расслабленного трикотажа.",
    emailDomain: "mezzo-cashmere.ru",
    phone: "+7 (495) 799-04-61",
    telegram: "@mezzo_cashmere",
    legalName: "ООО «Меццо Кашемир»",
    inn: "7718923041",
    ogrn: "1237700981234",
    collections: [
      {
        handle: "kashemir",
        title: "Кашемир и кардиганы",
        description: "100% монгольский кашемир первого вычеса.",
        imageUrl: "/images/products/prod-cashmere-sweater.jpg",
      },
      {
        handle: "palto-i-zhakety",
        title: "Пальто и жакеты",
        description: "Двухслойная шерсть с кашемиром.",
        imageUrl: "/images/products/prod-wool-coat.jpg",
      },
      {
        handle: "platya-i-bryuki",
        title: "Платья и брюки",
        description: "Шёлковые платья-миди и фланелевые брюки-палаццо.",
        imageUrl: "/images/products/prod-silk-midi-dress.jpg",
      },
    ],
    items: [
      {
        handle: "luxe-cashmere-knit-sweater",
        title: "Кашемировый джемпер Pure Mongolian 12 Gauge",
        subtitle: "Невесомая пряжа из пуха кашемировых коз · ручная кеттлёвка",
        vendor: "MEZZO",
        productType: "Кашемир",
        priceKopecks: 32_900_00,
        compareAtPriceKopecks: 38_900_00,
        img1: "/images/products/prod-cashmere-sweater.jpg",
        img2: "/images/heroes/broadcast-hero-studio.jpg",
        optName: "Размер",
        optValues: ["XS", "S", "M", "L"],
        skuPrefix: "PL-CSH",
      },
      {
        handle: "cashmere-wool-shacket",
        title: "Двубортное пальто-жакет из шерсти и кашемира",
        subtitle: "Бесподкладочная технология double-face",
        vendor: "MEZZO",
        productType: "Верхняя одежда",
        priceKopecks: 58_900_00,
        compareAtPriceKopecks: 67_500_00,
        img1: "/images/products/prod-wool-coat.jpg",
        img2: "/images/heroes/pipeline-hero-outerwear.jpg",
        optName: "Размер",
        optValues: ["S", "M", "L"],
        skuPrefix: "PL-COT",
      },
      {
        handle: "silk-gathered-midi-dress",
        title: "Платье-миди из матового шёлка оттенка шампань",
        subtitle: "Струящийся крой по косой · регулируемые бретели",
        vendor: "MEZZO",
        productType: "Платья",
        priceKopecks: 27_900_00,
        compareAtPriceKopecks: 32_500_00,
        img1: "/images/products/prod-silk-midi-dress.jpg",
        img2: "/images/heroes/dawn-hero.jpg",
        optName: "Размер",
        optValues: ["XS", "S", "M", "L"],
        skuPrefix: "PL-DRS",
      },
      {
        handle: "relaxed-wool-trousers",
        title: "Брюки-палаццо из мягкой фланели с кашемиром",
        subtitle: "Высокая посадка · мягкая драпировка",
        vendor: "MEZZO",
        productType: "Брюки",
        priceKopecks: 22_500_00,
        compareAtPriceKopecks: 26_500_00,
        img1: "/images/products/prod-creative-pants.jpg",
        img2: "/images/heroes/creative-hero-2.jpg",
        optName: "Размер",
        optValues: ["36", "38", "40"],
        skuPrefix: "PL-PNT",
      },
      {
        handle: "organic-linen-top",
        title: "Расслабленная рубашка из мытого льна и хлопка",
        subtitle: "Натуральный перламутр · мягкий воротник",
        vendor: "MEZZO",
        productType: "Рубашки",
        priceKopecks: 16_900_00,
        compareAtPriceKopecks: 19_900_00,
        img1: "/images/products/prod-linen-shirt.jpg",
        img2: "/images/heroes/impulse-linen-hero.jpg",
        optName: "Размер",
        optValues: ["S", "M", "L"],
        skuPrefix: "PL-LIN",
      },
      {
        handle: "shearling-lounge-cardigan",
        title: "Уютный жакет из фактурного букле и мериноса",
        subtitle: "Тёплый промежуточный слой на прохладный сезон",
        vendor: "MEZZO",
        productType: "Трикотаж",
        priceKopecks: 29_500_00,
        compareAtPriceKopecks: 34_900_00,
        img1: "/images/products/prod-fleece-jacket.jpg",
        img2: "/images/heroes/pipeline-hero-outerwear.jpg",
        optName: "Размер",
        optValues: ["XS", "S", "M", "L"],
        skuPrefix: "PL-CRD",
      },
      {
        handle: "organic-cotton-layer-tee",
        title: "Базовый лонгслив-футболка из хлопка Pima",
        subtitle: "Шелковистое длинноволокнистое полотно",
        vendor: "MEZZO",
        productType: "Топы",
        priceKopecks: 7_900_00,
        compareAtPriceKopecks: 9_400_00,
        img1: "/images/products/prod-cotton-tshirt.jpg",
        img2: "/images/heroes/broadcast-hero-studio.jpg",
        optName: "Размер",
        optValues: ["XS", "S", "M", "L"],
        skuPrefix: "PL-TEE",
      },
      {
        handle: "merino-ribbed-winter-hat",
        title: "Кашемировая шапка в мелкий рубчик",
        subtitle: "100% монгольский кашемир двойной вязки",
        vendor: "MEZZO",
        productType: "Аксессуары",
        priceKopecks: 9_500_00,
        compareAtPriceKopecks: 11_500_00,
        img1: "/images/products/prod-ribbed-beanie.jpg",
        img2: "/images/products/prod-cashmere-sweater.jpg",
        optName: "Размер",
        optValues: ["One Size"],
        skuPrefix: "PL-HAT",
      },
    ],
  }),
};

const BASE_5_BLUEPRINTS: Readonly<
  Record<"sever" | "botanika" | "techno" | "klassika" | "urban", DemoStoreBlueprint>
> = {
  // 1. sever -> Creative (CHALK — minimalist organic menswear & essentials)
  sever: {
    themeCode: "sever",
    name: "CHALK",
    city: "Москва",
    freeShippingThresholdKopecks: 10_000_00,
    description:
      "Минималистичный мужской гардероб из органического саржевого хлопка, европейского льна и шерсти мериноса.",
    contactEmail: "studio@chalk-demo.ru",
    contactPhone: "+7 (495) 981-34-12",
    supportTelegram: "@chalk_garments",
    legalName: "ООО «Чолк Гарментс Москва»",
    inn: "7709451823",
    ogrn: "1227700194812",
    legalAddress: "105064, г. Москва, Нижний Сусальный пер., д. 5, стр. 10",
    aboutPageTitle: "О марке CHALK",
    aboutPageMarkdown: [
      "# CHALK — вневременной крой и чистая фактура",
      "",
      "Мы создаём повседневный мужской гардероб малыми сериями из сертифицированного органического хлопка GOTS плотностью 320 г/м², мытого европейского льна и мериносовой шерсти.",
      "",
      "## Принципы студии",
      "- **Органические ткани** — неокрашенный и минерально окрашенный саржевый твил, который становится мягче после каждой стирки.",
      "- **Архитектурная посадка** — свободный силуэт овершотов и брюк с двойными защипами для многослойных образов в любую погоду.",
      "- **Честный цикл** — бесплатный ремонт фурнитуры и швов на протяжении всего срока службы вещи.",
    ].join("\n"),
    headerMenu: menuItems([
      { id: "cr-h-new", label: "Новинки", url: "/catalog" },
      {
        id: "cr-h-over",
        label: "Куртки и овершоты",
        url: "/collections/kurtki-rubashki",
      },
      {
        id: "cr-h-pants",
        label: "Брюки с защипами",
        url: "/collections/bryuki",
      },
      {
        id: "cr-h-cotton",
        label: "Органический хлопок",
        url: "/collections/trikotazh",
      },
      { id: "cr-h-about", label: "О марке", url: "/pages/o-nas" },
    ]),
    footerShopMenu: menuItems([
      {
        id: "cr-fs-over",
        label: "Куртки и овершоты",
        url: "/collections/kurtki-rubashki",
      },
      {
        id: "cr-fs-pants",
        label: "Брюки с защипами",
        url: "/collections/bryuki",
      },
      {
        id: "cr-fs-cotton",
        label: "Органический хлопок",
        url: "/collections/trikotazh",
      },
      { id: "cr-fs-all", label: "Весь каталог", url: "/catalog" },
    ]),
    footerInfoMenu: menuItems([
      { id: "cr-fi-about", label: "О марке CHALK", url: "/pages/o-nas" },
      {
        id: "cr-fi-delivery",
        label: "Доставка и оплата",
        url: "/pages/dostavka-i-oplata",
      },
      { id: "cr-fi-returns", label: "Обмен и возврат", url: "/pages/vozvrat" },
      { id: "cr-fi-track", label: "Отследить заказ", url: "/track" },
    ]),
    collections: [
      {
        handle: "kurtki-rubashki",
        title: "Куртки и овершоты",
        description:
          "Плотные куртки-рубашки из органического твила, рабочие пальто из мериноса и стёганые лайнеры.",
        imageUrl: "/images/heroes/creative-hero-1.jpg",
      },
      {
        handle: "bryuki",
        title: "Брюки с защипами",
        description:
          "Свободные брюки с двойными защипами из хлопкового твила и повседневная обувь.",
        imageUrl: "/images/products/prod-creative-pants.jpg",
      },
      {
        handle: "trikotazh",
        title: "Органический хлопок",
        description:
          "Тяжёлые свитшоты реглан 460 г/м², рубашки из мытого льна и фактурные джемперы.",
        imageUrl: "/images/heroes/creative-folded-shirts.jpg",
      },
    ],
    products: [
      {
        handle: "organic-twill-overshirt-olive",
        title: "Куртка-рубашка Organic Twill Olive",
        subtitle: "Органический саржевый хлопок 320 г/м² · минеральное окрашивание",
        description:
          "Знаковый овершот CHALK из плотного органического твила диагонального переплетения. Работает как самостоятельная лёгкая куртка весной и летом или как тёплый средний слой под шерстяное пальто.",
        vendor: "CHALK Studio",
        productType: "Овершоты",
        tags: ["Органический хлопок", "Овершот", "Бестселлер"],
        collectionHandles: ["kurtki-rubashki", "trikotazh"],
        images: dualImg(
          "/images/heroes/creative-hero-1.jpg",
          "/images/products/prod-linen-shirt.jpg",
          "Куртка-рубашка Organic Twill Olive",
        ),
        options: [{ name: "Размер", values: ["S", "M", "L", "XL"] }],
        attributes: {
          Состав: "100% органический хлопок GOTS (320 г/м²)",
          Пуговицы: "Натуральный орех корозо",
          Посадка: "Свободный прямой крой Boxy Fit",
        },
        variants: ["S", "M", "L", "XL"].map((size) => ({
          title: size,
          sku: `CK-TWILL-OLV-${size}`,
          optionValues: { Размер: size },
          priceKopecks: 14_900_00,
          compareAtPriceKopecks: 18_500_00,
          inventoryQty: 22,
          weightGrams: 620,
        })),
      },
      {
        handle: "double-pleated-pant-khaki",
        title: "Брюки с двумя защипами Khaki Twill",
        subtitle: "Двойная складка у пояса · мягко зауженный к низу силуэт",
        description:
          "Свободные брюки из энзимно-мытого хлопкового твила оттенка хаки с двумя глубокими защипами, высокой посадкой и роговыми пуговицами.",
        vendor: "CHALK Studio",
        productType: "Брюки",
        tags: ["Брюки", "Твил", "Защипы"],
        collectionHandles: ["bryuki"],
        images: dualImg(
          "/images/products/prod-creative-pants.jpg",
          "/images/heroes/creative-folded-shirts.jpg",
          "Брюки с двумя защипами Khaki Twill",
        ),
        options: [{ name: "Размер", values: ["30", "32", "34", "36"] }],
        attributes: {
          Состав: "100% органический хлопок Peached Twill",
          Крой: "Relaxed Tapered с двумя защипами",
          Фурнитура: "Молния YKK латунь + пуговица корозо",
        },
        variants: ["30", "32", "34", "36"].map((size) => ({
          title: `W${size}`,
          sku: `CK-PANT-KHK-${size}`,
          optionValues: { Размер: size },
          priceKopecks: 12_400_00,
          inventoryQty: 20,
          weightGrams: 580,
        })),
      },
      {
        handle: "linen-overshirt-sand",
        title: "Рубашка из европейского льна Sand",
        subtitle: "100% бельгийский мытый лён · перламутровые пуговицы",
        description:
          "Дышащая рубашка свободного кроя из плотного бельгийского льна с фабричным смягчением Garment-Washed в тёплом песочном оттенке.",
        vendor: "CHALK Studio",
        productType: "Рубашки",
        tags: ["Лён", "Лето"],
        collectionHandles: ["kurtki-rubashki", "trikotazh"],
        images: dualImg(
          "/images/products/prod-linen-shirt.jpg",
          "/images/heroes/creative-folded-shirts.jpg",
          "Рубашка из европейского льна Sand",
        ),
        options: [{ name: "Размер", values: ["S", "M", "L", "XL"] }],
        attributes: {
          Состав: "100% европейский лён European Flax (190 г/м²)",
          Обработка: "Garment-Washed (без усадки после стирки)",
        },
        variants: ["S", "M", "L", "XL"].map((size) => ({
          title: size,
          sku: `CK-LINEN-SND-${size}`,
          optionValues: { Размер: size },
          priceKopecks: 11_900_00,
          inventoryQty: 24,
          weightGrams: 360,
        })),
      },
      {
        handle: "heavyweight-raglan-charcoal",
        title: "Свитшот реглан Heavyweight Charcoal",
        subtitle: "Плотный футер French Terry 460 г/м² · рукав реглан",
        description:
          "Тяжёлый свитшот из сухого петельного хлопка French Terry с конструкцией рукава реглан, плотной горловиной в рубчик и пигментным окрашиванием оттенка мокрого графита.",
        vendor: "CHALK Studio",
        productType: "Свитшоты",
        tags: ["Органический хлопок", "Heavyweight"],
        collectionHandles: ["trikotazh"],
        images: dualImg(
          "/images/heroes/creative-hero-2.jpg",
          "/images/products/prod-cashmere-sweater.jpg",
          "Свитшот реглан Heavyweight Charcoal",
        ),
        options: [{ name: "Размер", values: ["S", "M", "L", "XL"] }],
        attributes: {
          Состав: "100% органический хлопок French Terry 460 г/м²",
          Окрашивание: "Garment-Dyed угольный пигмент",
        },
        variants: ["S", "M", "L", "XL"].map((size) => ({
          title: size,
          sku: `CK-RAGLAN-CHR-${size}`,
          optionValues: { Размер: size },
          priceKopecks: 9_800_00,
          compareAtPriceKopecks: 12_200_00,
          inventoryQty: 25,
          weightGrams: 690,
        })),
      },
      {
        handle: "merino-chore-coat",
        title: "Пальто рабочее Merino Graphite",
        subtitle: "Шерсть мериноса двойного переплетения · накладные карманы",
        description:
          "Архитектурное укороченное пальто в эстетике французской рабочей куртки из валяной мериносовой шерсти оттенка графита.",
        vendor: "CHALK Studio",
        productType: "Пальто",
        tags: ["Меринос", "Верхняя одежда"],
        collectionHandles: ["kurtki-rubashki"],
        images: dualImg(
          "/images/products/prod-wool-coat.jpg",
          "/images/heroes/creative-hero-1.jpg",
          "Пальто рабочее Merino Graphite",
        ),
        options: [{ name: "Размер", values: ["S", "M", "L"] }],
        attributes: {
          Состав: "90% австралийский меринос, 10% кашемир",
          Плотность: "580 г/м²",
        },
        variants: ["S", "M", "L"].map((size) => ({
          title: size,
          sku: `CK-CHORE-GRP-${size}`,
          optionValues: { Размер: size },
          priceKopecks: 28_900_00,
          inventoryQty: 14,
          weightGrams: 1250,
        })),
      },
      {
        handle: "quilted-liner-olive",
        title: "Куртка стёганая Stone Olive",
        subtitle: "Матовый рипстоп из переработанного нейлона · утеплитель Ecodown",
        description:
          "Лёгкая стёганая куртка-лайнер с водоотталкивающей пропиткой DWR и вельветовой окантовкой бортов.",
        vendor: "CHALK Studio",
        productType: "Куртки",
        tags: ["Лайнер", "Демисезон"],
        collectionHandles: ["kurtki-rubashki"],
        images: dualImg(
          "/images/products/prod-puffer-jacket.jpg",
          "/images/heroes/creative-folded-shirts.jpg",
          "Куртка стёганая Stone Olive",
        ),
        options: [{ name: "Размер", values: ["S", "M", "L"] }],
        attributes: {
          Верх: "Матовый нейлон Ripstop с DWR без фторуглеродов",
          "Температурный режим": "от +12 °C до −5 °C",
        },
        variants: ["S", "M", "L"].map((size) => ({
          title: size,
          sku: `CK-LINER-OLV-${size}`,
          optionValues: { Размер: size },
          priceKopecks: 19_500_00,
          compareAtPriceKopecks: 24_900_00,
          inventoryQty: 18,
          weightGrams: 720,
        })),
      },
      {
        handle: "oatmeal-knit-crew",
        title: "Джемпер фактурной вязки Oatmeal",
        subtitle: "Неокрашенный органический хлопок и шерсть · оттенок овсяного молока",
        description:
          "Джемпер рельефной жемчужной вязки со спущенным плечом, который комфортно носить прямо на тело без базовой футболки.",
        vendor: "CHALK Studio",
        productType: "Трикотаж",
        tags: ["Трикотаж", "Oatmeal"],
        collectionHandles: ["trikotazh"],
        images: dualImg(
          "/images/products/prod-cashmere-sweater.jpg",
          "/images/heroes/creative-hero-2.jpg",
          "Джемпер фактурной вязки Oatmeal",
        ),
        options: [{ name: "Размер", values: ["S", "M", "L"] }],
        attributes: {
          Состав: "70% органический хлопок, 30% тонкий меринос",
          Вязка: "Жемчужная английская резинка 7 класса",
        },
        variants: ["S", "M", "L"].map((size) => ({
          title: size,
          sku: `CK-CREW-OAT-${size}`,
          optionValues: { Размер: size },
          priceKopecks: 13_500_00,
          inventoryQty: 20,
          weightGrams: 540,
        })),
      },
      {
        handle: "canvas-court-sneaker",
        title: "Кеды кожа и канвас Off-White",
        subtitle: "Вулканизированная подошва из натурального каучука · вощёный канвас",
        description:
          "Минималистичные низкие кеды из сочетания гладкой телячьей кожи, плотного японского канваса 14 oz и ортопедической пробковой стельки.",
        vendor: "CHALK Footwear",
        productType: "Обувь",
        tags: ["Кеды", "Обувь"],
        collectionHandles: ["bryuki"],
        images: dualImg(
          "/images/products/prod-street-sneakers.jpg",
          "/images/products/prod-architectural-shoes.jpg",
          "Кеды кожа и канвас Off-White",
        ),
        options: [{ name: "Размер", values: ["41", "42", "43", "44"] }],
        attributes: {
          Верх: "Гладкая кожа + органический канвас 14 oz",
          Подошва: "Натуральный каучук Margom (Италия)",
        },
        variants: ["41", "42", "43", "44"].map((size) => ({
          title: `EU ${size}`,
          sku: `CK-SNK-OW-${size}`,
          optionValues: { Размер: size },
          priceKopecks: 14_200_00,
          inventoryQty: 16,
          weightGrams: 920,
        })),
      },
    ],
    reviews: [
      {
        productHandle: "organic-twill-overshirt-olive",
        authorName: "Андрей Савельев",
        authorCity: "Москва",
        rating: 5,
        title: "Идеальный плотный твил, ношу не снимая",
        body: "Ткань держит форму как лёгкая куртка, а оттенок оливы сочетается буквально со всем гардеробом. На рост 183 взял L — села свободно, как на модели.",
      },
      {
        productHandle: "double-pleated-pant-khaki",
        authorName: "Никита Фомин",
        authorCity: "Санкт-Петербург",
        rating: 5,
        title: "Лучшая посадка брюк с защипами",
        body: "Наконец-то правильная ширина бедра и аккуратное сужение книзу. Твил бархатистый и плотный.",
      },
      {
        productHandle: "heavyweight-raglan-charcoal",
        authorName: "Павел Ермаков",
        authorCity: "Екатеринбург",
        rating: 5,
        title: "Настоящие 460 грамм сухого хлопка",
        body: "Горловина плотная, не растягивается, после стирки цвет стал ещё интереснее.",
      },
      {
        productHandle: "linen-overshirt-sand",
        authorName: "Роман Крылов",
        authorCity: "Казань",
        rating: 5,
        title: "Лён совершенно не колется",
        body: "Доставили в СДЭК за два дня, рубашка упакована без пластика в крафтовый конверт.",
      },
    ],
  },

  // 2. botanika -> Camellia (Nuvia — luxury clinical skincare)
  botanika: {
    themeCode: "botanika",
    name: "Nuvia",
    city: "Санкт-Петербург",
    freeShippingThresholdKopecks: 5_000_00,
    description:
      "Клиническая уходовая космецевтика с биомиметическими пептидами, церамидами и гиалуроновой кислотой тройного молекулярного веса.",
    contactEmail: "concierge@nuvia-demo.ru",
    contactPhone: "+7 (812) 409-52-18",
    supportTelegram: "@nuvia_clinical",
    legalName: "ООО «Нувиа Клиникал Скин Лаб»",
    inn: "7813649201",
    ogrn: "1217800159234",
    legalAddress: "197101, г. Санкт-Петербург, Петроградская наб., д. 18",
    aboutPageTitle: "Лаборатория Nuvia",
    aboutPageMarkdown: [
      "# Nuvia — клиническое сияние и наука о кожном барьере",
      "",
      "Формулы Nuvia объединяют дерматологическую эффективность пептидов-матрикинов и ламеллярных церамидов с чувственными шелковистыми текстурами.",
      "",
      "## Клинические стандарты Nuvia",
      "- **Доказанные концентрации** — сигнальные пептиды, стабилизированный витамин С, ниацинамид фармакопейной чистоты и 5 биоидентичных церамидов.",
      "- **72 часа увлажнения** — каскад из трёх молекулярных весов гиалуроновой кислоты и полиглутаминовой кислоты.",
      "- **Дерматологически протестировано** — 0% отдушек-аллергенов, силиконов и спирта.",
    ].join("\n"),
    headerMenu: menuItems([
      { id: "nv-h-serums", label: "Сыворотки", url: "/collections/syvorotki" },
      {
        id: "nv-h-cleanse",
        label: "Очищение",
        url: "/collections/ochishchenie",
      },
      {
        id: "nv-h-creams",
        label: "Увлажнение и барьер",
        url: "/collections/kremy",
      },
      { id: "nv-h-all", label: "Все средства", url: "/catalog" },
      { id: "nv-h-about", label: "Лаборатория", url: "/pages/o-nas" },
    ]),
    footerShopMenu: menuItems([
      { id: "nv-fs-serums", label: "Сыворотки", url: "/collections/syvorotki" },
      {
        id: "nv-fs-cleanse",
        label: "Очищение",
        url: "/collections/ochishchenie",
      },
      {
        id: "nv-fs-creams",
        label: "Увлажнение и барьер",
        url: "/collections/kremy",
      },
      { id: "nv-fs-all", label: "Все средства Nuvia", url: "/catalog" },
    ]),
    footerInfoMenu: menuItems([
      { id: "nv-fi-about", label: "О формулах Nuvia", url: "/pages/o-nas" },
      {
        id: "nv-fi-delivery",
        label: "Доставка и оплата",
        url: "/pages/dostavka-i-oplata",
      },
      { id: "nv-fi-returns", label: "Возврат", url: "/pages/vozvrat" },
      { id: "nv-fi-track", label: "Отследить заказ", url: "/track" },
    ]),
    collections: [
      {
        handle: "syvorotki",
        title: "Сыворотки",
        description:
          "Эликсиры влажного сияния, пептидные лифтинг-концентраты и ночные комплексы обновления.",
        imageUrl: "/images/products/prod-botanical-serum.jpg",
      },
      {
        handle: "ochishchenie",
        title: "Очищение",
        description:
          "Балансирующие гель-пенки с аминокислотами и гидрофильные масла без нарушения pH.",
        imageUrl: "/images/products/prod-camellia-cleanser.jpg",
      },
      {
        handle: "kremy",
        title: "Увлажнение и барьер",
        description:
          "Ламеллярные барьерные кремы с церамидами и невесомые дневные эмульсии-вуали.",
        imageUrl: "/images/products/prod-camellia-lime-jar.jpg",
      },
    ],
    products: [
      {
        handle: "daily-radiance-elixir",
        title: "Эликсир сияния Daily Radiance",
        subtitle: "Стабилизированный витамин С 15% + феруловая кислота + ниацинамид",
        description:
          "Флагманская антиоксидантная сыворотка Nuvia мгновенно придаёт коже эффект влажного стеклянного свечения, выравнивает пигментацию и защищает от оксидативного стресса мегаполиса.",
        vendor: "Nuvia",
        productType: "Сыворотки",
        tags: ["Сияние", "Витамин C", "Бестселлер"],
        collectionHandles: ["syvorotki"],
        images: dualImg(
          "/images/products/prod-botanical-serum.jpg",
          "/images/heroes/camellia-dewy-skin.jpg",
          "Эликсир сияния Daily Radiance",
        ),
        options: [{ name: "Объём", values: ["30 мл"] }],
        attributes: {
          "Активный комплекс": "3-O-Ethyl Ascorbic Acid 15%, Ferulic Acid 0.5%, Niacinamide 5%",
          pH: "5.3",
          Результат: "Видимое сияние и ровный тон за 14 дней",
        },
        variants: [
          {
            title: "30 мл",
            sku: "NV-RADIANCE-30",
            optionValues: { Объём: "30 мл" },
            priceKopecks: 4_800_00,
            compareAtPriceKopecks: 6_000_00,
            inventoryQty: 30,
            weightGrams: 170,
          },
        ],
      },
      {
        handle: "daily-balance-cleanser",
        title: "Гель-пенка Daily Balance",
        subtitle: "Шёлковые аминокислоты овса + пребиотик инулин · pH 5.4",
        description:
          "Ультрамягкий очищающий гель на кокосовых и овсяных аминокислотах бережно удаляет загрязнения и макияж, сохраняя гидролипидную мантию без малейшего чувства стянутости.",
        vendor: "Nuvia",
        productType: "Очищение",
        tags: ["Очищение", "Пребиотики", "pH 5.4"],
        collectionHandles: ["ochishchenie"],
        images: dualImg(
          "/images/products/prod-camellia-cleanser.jpg",
          "/images/heroes/camellia-bundle-macro.jpg",
          "Гель-пенка Daily Balance",
        ),
        options: [{ name: "Объём", values: ["150 мл"] }],
        attributes: {
          "Активный комплекс": "Аминокислоты овса, инулин, пантенол 2%, аллантоин",
          ПАВ: "0% SLS / SLES / мыла",
        },
        variants: [
          {
            title: "150 мл",
            sku: "NV-CLEANSE-150",
            optionValues: { Объём: "150 мл" },
            priceKopecks: 3_200_00,
            compareAtPriceKopecks: 3_900_00,
            inventoryQty: 35,
            weightGrams: 260,
          },
        ],
      },
      {
        handle: "barrier-luxe-cream",
        title: "Крем-барьер Barrier Luxe",
        subtitle: "Ламеллярный комплекс 5 церамидов + эктоин + сквалан",
        description:
          "Насыщенный, но мгновенно тающий ламеллярный крем восстанавливает повреждённый защитный барьер за одну ночь, блокирует трансэпидермальную потерю влаги на 72 часа и успокаивает реактивную кожу.",
        vendor: "Nuvia",
        productType: "Кремы",
        tags: ["Церамиды", "Барьер", "Бестселлер"],
        collectionHandles: ["kremy"],
        images: dualImg(
          "/images/products/prod-camellia-lime-jar.jpg",
          "/images/heroes/camellia-dewy-skin.jpg",
          "Крем-барьер Barrier Luxe",
        ),
        options: [{ name: "Объём", values: ["50 мл"] }],
        attributes: {
          "Активный комплекс": "Ceramide NP/AP/EOP/NS/AS 3%, Ectoin 1%, фитостеролы",
          Текстура: "Взбитая ламеллярная эмульсия",
        },
        variants: [
          {
            title: "50 мл",
            sku: "NV-BARRIER-50",
            optionValues: { Объём: "50 мл" },
            priceKopecks: 5_400_00,
            compareAtPriceKopecks: 6_500_00,
            inventoryQty: 28,
            weightGrams: 220,
          },
        ],
      },
      {
        handle: "peptide-lift-serum",
        title: "Лифтинг-сыворотка Peptide Lift",
        subtitle: "Комплекс 6 биомиметических пептидов + трипептид меди",
        description:
          "Интенсивная антивозрастная сыворотка стимулирует синтез коллагена I и III типов, повышает плотность дермы и разглаживает мимические линии без утяжеления.",
        vendor: "Nuvia",
        productType: "Сыворотки",
        tags: ["Пептиды", "Лифтинг"],
        collectionHandles: ["syvorotki"],
        images: dualImg(
          "/images/products/prod-botanical-serum.jpg",
          "/images/heroes/camellia-hero-portrait.jpg",
          "Лифтинг-сыворотка Peptide Lift",
        ),
        options: [{ name: "Объём", values: ["30 мл"] }],
        attributes: {
          "Активный комплекс": "Matrixyl 3000, Argireline, Copper Tripeptide-1",
          "Тип кожи": "Все типы кожи, профилактика и коррекция потери упругости",
        },
        variants: [
          {
            title: "30 мл",
            sku: "NV-PEPTIDE-30",
            optionValues: { Объём: "30 мл" },
            priceKopecks: 5_900_00,
            compareAtPriceKopecks: 6_800_00,
            inventoryQty: 25,
            weightGrams: 175,
          },
        ],
      },
      {
        handle: "silk-veil-moisturizer",
        title: "Крем-вуаль Silk Veil",
        subtitle: "Тройная гиалуроновая кислота + полиглутаминовая кислота",
        description:
          "Невесомый дневной крем-флюид создаёт гладкое сатиновое полотно, удерживает влагу в глубоких слоях эпидермиса и служит безупречной базой под SPF и макияж.",
        vendor: "Nuvia",
        productType: "Кремы",
        tags: ["Увлажнение", "Гиалуроновая кислота"],
        collectionHandles: ["kremy"],
        images: dualImg(
          "/images/products/prod-barrier-cream.jpg",
          "/images/products/prod-camellia-lime-jar.jpg",
          "Крем-вуаль Silk Veil",
        ),
        options: [{ name: "Объём", values: ["50 мл"] }],
        attributes: {
          "Активный комплекс": "3D Hyaluronic Acid, Polyglutamic Acid, бета-глюкан",
          Финиш: "Шелковистый dewy-сатин без жирного блеска",
        },
        variants: [
          {
            title: "50 мл",
            sku: "NV-SILK-50",
            optionValues: { Объём: "50 мл" },
            priceKopecks: 5_100_00,
            compareAtPriceKopecks: 6_000_00,
            inventoryQty: 26,
            weightGrams: 210,
          },
        ],
      },
      {
        handle: "botanical-cleansing-oil",
        title: "Гидрофильное масло Lumière",
        subtitle: "Масло семян камелии японской + сквалан + витамин E",
        description:
          "Первый этап вечернего очищения: растворяет водостойкий SPF и стойкий пигмент за 20 секунд, при добавлении воды превращаясь в нежную эмульсию.",
        vendor: "Nuvia",
        productType: "Очищение",
        tags: ["Камелия", "Демакияж"],
        collectionHandles: ["ochishchenie"],
        images: dualImg(
          "/images/products/prod-cleansing-oil.jpg",
          "/images/products/prod-camellia-cleanser.jpg",
          "Гидрофильное масло Lumière",
        ),
        options: [{ name: "Объём", values: ["150 мл"] }],
        attributes: {
          "Активный комплекс": "Масло камелии цубаки, сахарный сквалан, бисаболол",
          Некомедогенно: "Не забивает поры, смывается без плёнки",
        },
        variants: [
          {
            title: "150 мл",
            sku: "NV-OIL-150",
            optionValues: { Объём: "150 мл" },
            priceKopecks: 3_600_00,
            compareAtPriceKopecks: 4_200_00,
            inventoryQty: 30,
            weightGrams: 270,
          },
        ],
      },
      {
        handle: "velvet-night-recovery",
        title: "Ночной концентрат Velvet Renewal",
        subtitle: "Инкапсулированный ретиналь 0.05% + бакучиол + мадекассосид",
        description:
          "Ночной крем-концентрат нового поколения ускоряет клеточное обновление без шелушений и покраснений благодаря липосомальной доставке ретиналя и успокаивающей центелле.",
        vendor: "Nuvia",
        productType: "Сыворотки",
        tags: ["Ретиналь", "Ночной уход"],
        collectionHandles: ["syvorotki", "kremy"],
        images: dualImg(
          "/images/heroes/camellia-bundle-macro.jpg",
          "/images/products/prod-camellia-lime-jar.jpg",
          "Ночной концентрат Velvet Renewal",
        ),
        options: [{ name: "Объём", values: ["50 мл"] }],
        attributes: {
          "Активный комплекс": "Liposomal Retinal 0.05%, Bakuchiol 1%, Madecassoside",
          Применение: "Вечером на сухую кожу 3–5 раз в неделю",
        },
        variants: [
          {
            title: "50 мл",
            sku: "NV-VELVET-50",
            optionValues: { Объём: "50 мл" },
            priceKopecks: 6_400_00,
            compareAtPriceKopecks: 7_800_00,
            inventoryQty: 22,
            weightGrams: 225,
          },
        ],
      },
      {
        handle: "nuvia-ritual-bundle",
        title: "Полный ритуал Nuvia (4 ступени)",
        subtitle: "Гель-пенка + Эликсир Daily Radiance + Peptide Lift + Крем Barrier Luxe",
        description:
          "Комплексная четырёхступенчатая клиническая система Nuvia в фирменном подарочном футляре со скидкой 21% относительно покупки средств по отдельности.",
        vendor: "Nuvia",
        productType: "Наборы",
        tags: ["Набор", "Выгода", "Подарок"],
        collectionHandles: ["syvorotki", "ochishchenie", "kremy"],
        images: dualImg(
          "/images/heroes/camellia-bundle-macro.jpg",
          "/images/heroes/camellia-dewy-skin.jpg",
          "Полный ритуал Nuvia (4 ступени)",
        ),
        options: [{ name: "Комплектация", values: ["4 полноразмерных средства"] }],
        attributes: {
          Состав: "Daily Balance 150 мл + Daily Radiance 30 мл + Peptide Lift 30 мл + Barrier Luxe 50 мл",
          Упаковка: "Подарочный магнитный бокс Nuvia",
        },
        variants: [
          {
            title: "4 полноразмерных средства",
            sku: "NV-BUNDLE-4",
            optionValues: { Комплектация: "4 полноразмерных средства" },
            priceKopecks: 16_900_00,
            compareAtPriceKopecks: 21_400_00,
            inventoryQty: 18,
            weightGrams: 840,
          },
        ],
      },
    ],
    reviews: [
      {
        productHandle: "daily-radiance-elixir",
        authorName: "Анастасия Морозова",
        authorCity: "Москва",
        rating: 5,
        title: "Эффект холёной сияющей кожи уже через неделю",
        body: "Текстура шелковистая, не окисляется и не оставляет липкости. Коллеги спрашивают, какую процедуру я сделала у косметолога!",
      },
      {
        productHandle: "barrier-luxe-cream",
        authorName: "Дарья Литвинова",
        authorCity: "Санкт-Петербург",
        rating: 5,
        title: "Восстановил кожу после пилинга за две ночи",
        body: "Баночка выглядит как предмет искусства на полке, а сама ламеллярная эмульсия снимает стянутость моментально.",
      },
      {
        productHandle: "daily-balance-cleanser",
        authorName: "Евгения Соколова",
        authorCity: "Казань",
        rating: 5,
        title: "Мягчайшее умывание без сухости",
        body: "Даже с нашей жёсткой водой после умывания лицо спокойное и увлажнённое. Расход минимальный.",
      },
      {
        productHandle: "peptide-lift-serum",
        authorName: "Марина Волкова",
        authorCity: "Новосибирск",
        rating: 5,
        title: "Кожа стала заметно плотнее",
        body: "Использую в паре с Barrier Luxe второй месяц — овал лица подтянулся, заломы на лбу смягчились.",
      },
    ],
  },

  // 3. techno -> Bass (BASS — industrial audio & real flagship Apple/Sony/Anker electronics)
  techno: {
    themeCode: "techno",
    name: "BASS",
    city: "Москва",
    freeShippingThresholdKopecks: 15_000_00,
    description:
      "Инженерное персональное аудио, флагманские смартфоны Apple iPhone 16 Pro, студийные мониторы и техника с официальной гарантией.",
    contactEmail: "support@bass-demo.ru",
    contactPhone: "+7 (495) 120-48-90",
    supportTelegram: "@bass_audio_ru",
    legalName: "ООО «Басс Аудио и Электроника»",
    inn: "7704891205",
    ogrn: "1217700481920",
    legalAddress: "119019, г. Москва, ул. Новый Арбат, д. 21, стр. 1",
    aboutPageTitle: "Инженерия звука и техники BASS",
    aboutPageMarkdown: [
      "# BASS — инженерия чистого звука и флагманская техника",
      "",
      "В шоуруме и онлайн-витрине BASS собраны собственные акустические разработки марки с 40-мм бериллиевыми драйверами наряду с актуальными флагманами Apple, Sony и Anker.",
      "",
      "## Стандарты BASS",
      "- **100% оригинальная техника** — проверка серийного номера до оплаты и электронный чек 54-ФЗ.",
      "- **Расширенная гарантия 24 месяца** — собственный авторизованный сервис в Москве и бесплатная логистика через СДЭК.",
      "- **Экспресс-отгрузка в день заказа** — бесплатная доставка по всей России от 15 000 ₽.",
    ].join("\n"),
    headerMenu: menuItems([
      { id: "bs-h-all", label: "Все устройства", url: "/catalog" },
      { id: "bs-h-hp", label: "Наушники", url: "/collections/naushniki" },
      { id: "bs-h-phones", label: "Смартфоны", url: "/collections/smartfony" },
      {
        id: "bs-h-hifi",
        label: "Акустика и Hi-Fi",
        url: "/collections/akustika",
      },
      {
        id: "bs-h-mac",
        label: "Ноутбуки",
        url: "/collections/kompyutery",
      },
      {
        id: "bs-h-delivery",
        label: "Доставка и оплата",
        url: "/pages/dostavka-i-oplata",
      },
    ]),
    footerShopMenu: menuItems([
      { id: "bs-fs-hp", label: "Наушники ANC", url: "/collections/naushniki" },
      { id: "bs-fs-phones", label: "Смартфоны", url: "/collections/smartfony" },
      {
        id: "bs-fs-hifi",
        label: "Акустика и Hi-Fi",
        url: "/collections/akustika",
      },
      {
        id: "bs-fs-mac",
        label: "Ноутбуки и аксессуары",
        url: "/collections/kompyutery",
      },
      { id: "bs-fs-all", label: "Весь каталог", url: "/catalog" },
    ]),
    footerInfoMenu: menuItems([
      {
        id: "bs-fi-delivery",
        label: "Доставка и оплата",
        url: "/pages/dostavka-i-oplata",
      },
      { id: "bs-fi-returns", label: "Гарантия и возврат", url: "/pages/vozvrat" },
      { id: "bs-fi-about", label: "О бренде BASS", url: "/pages/o-nas" },
      { id: "bs-fi-track", label: "Отследить заказ", url: "/track" },
    ]),
    collections: [
      {
        handle: "naushniki",
        title: "Наушники",
        description:
          "Флагманские наушники с активным шумоподавлением Bass One, Apple AirPods Max и Sony WH-1000XM5.",
        imageUrl: "/images/products/prod-bass-bone-headphones.jpg",
      },
      {
        handle: "smartfony",
        title: "Смартфоны",
        description:
          "Актуальная линейка Apple iPhone 16 Pro в титане и iPhone 16 Ultramarine с официальной гарантией.",
        imageUrl: "/images/products/prod-iphone-pro.jpg",
      },
      {
        handle: "akustika",
        title: "Акустика и Hi-Fi",
        description:
          "Активные студийные мониторы ближнего поля с кевларовыми диффузорами и ЦАП 24 бит / 192 кГц.",
        imageUrl: "/images/products/prod-bass-speakers.jpg",
      },
      {
        handle: "kompyutery",
        title: "Ноутбуки и аксессуары",
        description:
          "Ноутбуки Apple MacBook Air M3, титановые часы Apple Watch Ultra 2 и станции зарядки Anker 140W GaN.",
        imageUrl: "/images/products/prod-laptop-pro.jpg",
      },
    ],
    products: [
      {
        handle: "bass-one-bone",
        title: "Bass One Wireless ANC · Bone Edition",
        subtitle: "40 мм бериллиевые драйверы · ANC до −48 дБ · 60 ч автономности",
        description:
          "Флагманские полноразмерные наушники Bass One в матовом исполнении Bone Edition. Фрезерованные чашки из анодированного алюминия, тактильное колёсико громкости, кодеки aptX Lossless / LDAC и амбушюры с пеной с эффектом памяти.",
        vendor: "Bass",
        productType: "Наушники",
        tags: ["Bass", "ANC", "Бериллий", "LDAC", "Флагман"],
        collectionHandles: ["naushniki"],
        images: dualImg(
          "/images/products/prod-bass-bone-headphones.jpg",
          "/images/heroes/bass-macro-dial.jpg",
          "Bass One Wireless ANC · Bone Edition",
        ),
        options: [{ name: "Исполнение", values: ["Bone Edition", "Obsidian Black"] }],
        attributes: {
          Драйверы: "40 мм с бериллиевым напылением купола (5 – 40 000 Гц)",
          Шумоподавление: "Гибридное адаптивное ANC до −48 дБ (8 микрофонов)",
          Кодеки: "LDAC, aptX Adaptive / Lossless, AAC, USB-C DAC 24-bit/96kHz",
          Автономность: "До 60 ч с ANC (быстрая зарядка 10 мин = 8 ч)",
          Материалы: "Анодированный алюминий CNC, сталь, протеиновая кожа",
        },
        variants: [
          {
            title: "Bone Edition",
            sku: "BS-ONE-BONE",
            optionValues: { Исполнение: "Bone Edition" },
            priceKopecks: 34_990_00,
            compareAtPriceKopecks: 39_990_00,
            inventoryQty: 25,
            weightGrams: 720,
          },
          {
            title: "Obsidian Black",
            sku: "BS-ONE-OBS",
            optionValues: { Исполнение: "Obsidian Black" },
            priceKopecks: 34_990_00,
            compareAtPriceKopecks: 39_990_00,
            inventoryQty: 25,
            weightGrams: 720,
          },
        ],
      },
      {
        handle: "iphone-16-pro",
        title: "Apple iPhone 16 Pro",
        subtitle: "Титановый корпус Grade 5 · чип A18 Pro · дисплей ProMotion 120 Гц",
        description:
          "Флагманский смартфон Apple iPhone 16 Pro в корпусе из титана Grade 5. Оснащён процессором A18 Pro, дисплеем Super Retina XDR 6.3 дюйма с частотой 120 Гц, кнопкой Camera Control и тройной системой камер 48 МП с записью 4K 120 кадров/с в Dolby Vision.",
        vendor: "Apple",
        productType: "Смартфоны",
        tags: ["iPhone", "Apple", "Флагман", "Титан", "5G"],
        collectionHandles: ["smartfony"],
        images: dualImg(
          "/images/products/prod-iphone-pro.jpg",
          "/images/products/prod-iphone-ultramarine.jpg",
          "Apple iPhone 16 Pro",
        ),
        options: [
          {
            name: "Память и цвет",
            values: [
              "256 ГБ · Натуральный титан",
              "512 ГБ · Натуральный титан",
              "256 ГБ · Чёрный титан",
            ],
          },
        ],
        attributes: {
          Процессор: "Apple A18 Pro (3 нм, 16-ядерный Neural Engine)",
          Дисплей: "6.3\" Super Retina XDR OLED, ProMotion 120 Гц",
          Камеры: "48 МП Fusion + 48 МП ультраширокая + 12 МП 5× телефото",
          Корпус: "Титан Grade 5, Ceramic Shield, защита IP68",
          Интерфейс: "USB-C (USB 3 до 10 Гбит/с), MagSafe 25 Вт",
        },
        variants: [
          {
            title: "256 ГБ · Натуральный титан",
            sku: "BS-IP16P-256-NT",
            optionValues: { "Память и цвет": "256 ГБ · Натуральный титан" },
            priceKopecks: 124_990_00,
            compareAtPriceKopecks: 134_990_00,
            inventoryQty: 25,
            weightGrams: 420,
          },
          {
            title: "512 ГБ · Натуральный титан",
            sku: "BS-IP16P-512-NT",
            optionValues: { "Память и цвет": "512 ГБ · Натуральный титан" },
            priceKopecks: 146_990_00,
            compareAtPriceKopecks: 156_990_00,
            inventoryQty: 25,
            weightGrams: 420,
          },
          {
            title: "256 ГБ · Чёрный титан",
            sku: "BS-IP16P-256-BT",
            optionValues: { "Память и цвет": "256 ГБ · Чёрный титан" },
            priceKopecks: 124_990_00,
            compareAtPriceKopecks: 134_990_00,
            inventoryQty: 25,
            weightGrams: 420,
          },
        ],
      },
      {
        handle: "airpods-max-usbc",
        title: "Apple AirPods Max (USB-C)",
        subtitle: "Анодированный алюминий · эталонное ANC · пространственное аудио",
        description:
          "Полноразмерные беспроводные наушники Apple AirPods Max с разъёмом USB-C, поддержкой Lossless Audio по кабелю, активным шумоподавлением студийного класса и колесом Digital Crown.",
        vendor: "Apple",
        productType: "Наушники",
        tags: ["Apple", "AirPods Max", "ANC"],
        collectionHandles: ["naushniki"],
        images: dualImg(
          "/images/products/prod-airpods-max.jpg",
          "/images/heroes/bass-lineup-flatlay.jpg",
          "Apple AirPods Max (USB-C)",
        ),
        options: [{ name: "Цвет", values: ["Тёмная ночь", "Сияющая звезда"] }],
        attributes: {
          Чипы: "2 × Apple H1 (по одному в каждой чашке)",
          Шумоподавление: "Активное ANC + Прозрачный режим",
          Автономность: "До 20 часов с включённым ANC",
          Разъём: "USB-C",
        },
        variants: [
          {
            title: "Тёмная ночь",
            sku: "BS-APM-USBC-MID",
            optionValues: { Цвет: "Тёмная ночь" },
            priceKopecks: 61_990_00,
            compareAtPriceKopecks: 67_990_00,
            inventoryQty: 25,
            weightGrams: 850,
          },
          {
            title: "Сияющая звезда",
            sku: "BS-APM-USBC-STR",
            optionValues: { Цвет: "Сияющая звезда" },
            priceKopecks: 61_990_00,
            inventoryQty: 25,
            weightGrams: 850,
          },
        ],
      },
      {
        handle: "sony-wh-1000xm5",
        title: "Sony WH-1000XM5 Wireless ANC",
        subtitle: "Два процессора QN1 + V1 · 8 микрофонов · Hi-Res LDAC",
        description:
          "Беспроводные наушники Sony WH-1000XM5 с интеллектуальным адаптивным шумоподавлением Auto NC Optimizer, сверхлёгким оголовьем 250 г и 30 часами работы.",
        vendor: "Sony",
        productType: "Наушники",
        tags: ["Sony", "ANC", "LDAC"],
        collectionHandles: ["naushniki"],
        images: dualImg(
          "/images/products/prod-anc-headphones.jpg",
          "/images/heroes/bass-hero-dark.jpg",
          "Sony WH-1000XM5 Wireless ANC",
        ),
        options: [{ name: "Цвет", values: ["Чёрный", "Платиновый серебристый"] }],
        attributes: {
          Процессоры: "HD Noise Cancelling Processor QN1 + V1",
          Кодеки: "LDAC, AAC, SBC",
          Автономность: "До 30 часов с ANC",
          Вес: "250 г",
        },
        variants: [
          {
            title: "Чёрный",
            sku: "BS-SNY-XM5-BLK",
            optionValues: { Цвет: "Чёрный" },
            priceKopecks: 35_990_00,
            compareAtPriceKopecks: 41_990_00,
            inventoryQty: 25,
            weightGrams: 680,
          },
          {
            title: "Платиновый серебристый",
            sku: "BS-SNY-XM5-SLV",
            optionValues: { Цвет: "Платиновый серебристый" },
            priceKopecks: 35_990_00,
            compareAtPriceKopecks: 41_990_00,
            inventoryQty: 25,
            weightGrams: 680,
          },
        ],
      },
      {
        handle: "bass-studio-monitors",
        title: "Bass Studio Active Monitors (Пара)",
        subtitle: "Би-ампинг класса AB/D 140 Вт · ЦАП 24 бит / 192 кГц · балансные TRS",
        description:
          "Пара активных двухполосных студийных мониторов ближнего поля Bass Studio с 5-дюймовыми арамидными НЧ-динамиками, шёлковыми купольными твитерами и встроенным USB-C ЦАП + Bluetooth aptX HD.",
        vendor: "Bass",
        productType: "Акустика",
        tags: ["Bass", "Мониторы", "Hi-Fi"],
        collectionHandles: ["akustika"],
        images: dualImg(
          "/images/products/prod-bass-speakers.jpg",
          "/images/heroes/bass-macro-dial.jpg",
          "Bass Studio Active Monitors (Пара)",
        ),
        options: [{ name: "Комплект", values: ["Стереопара (2 монитора)"] }],
        attributes: {
          Мощность: "2 × 70 Вт RMS (би-ампинг НЧ + ВЧ)",
          Входы: "USB-C 24/192, Optical TOSLINK, Balanced 6.3 мм TRS, RCA, Bluetooth 5.3",
          Частоты: "42 – 22 000 Гц (±2 дБ)",
        },
        variants: [
          {
            title: "Стереопара (2 монитора)",
            sku: "BS-MON-PAIR",
            optionValues: { Комплект: "Стереопара (2 монитора)" },
            priceKopecks: 54_990_00,
            inventoryQty: 14,
            weightGrams: 6800,
          },
        ],
      },
      {
        handle: "iphone-16",
        title: "Apple iPhone 16 Ultramarine",
        subtitle: "Чип A18 · кнопка Camera Control · камера 48 МП Fusion",
        description:
          "Apple iPhone 16 в глубоком оттенке Ultramarine с процессором A18, кнопкой управления камерой Camera Control, Action Button и дисплеем Super Retina XDR.",
        vendor: "Apple",
        productType: "Смартфоны",
        tags: ["iPhone", "Apple", "Ultramarine"],
        collectionHandles: ["smartfony"],
        images: dualImg(
          "/images/products/prod-iphone-ultramarine.jpg",
          "/images/products/prod-iphone-pro.jpg",
          "Apple iPhone 16 Ultramarine",
        ),
        options: [
          {
            name: "Память",
            values: ["128 ГБ · Ультрамарин", "256 ГБ · Ультрамарин"],
          },
        ],
        attributes: {
          Процессор: "Apple A18 (3 нм)",
          Дисплей: "6.1\" Super Retina XDR OLED",
          SIM: "nano-SIM + eSIM",
        },
        variants: [
          {
            title: "128 ГБ · Ультрамарин",
            sku: "BS-IP16-128-ULT",
            optionValues: { Память: "128 ГБ · Ультрамарин" },
            priceKopecks: 89_990_00,
            compareAtPriceKopecks: 96_990_00,
            inventoryQty: 25,
            weightGrams: 390,
          },
          {
            title: "256 ГБ · Ультрамарин",
            sku: "BS-IP16-256-ULT",
            optionValues: { Память: "256 ГБ · Ультрамарин" },
            priceKopecks: 101_990_00,
            inventoryQty: 25,
            weightGrams: 390,
          },
        ],
      },
      {
        handle: "macbook-air-13-m3",
        title: "Apple MacBook Air 13\" M3",
        subtitle: "Чип Apple M3 · 16 ГБ памяти · бесшумный алюминиевый корпус",
        description:
          "Ультрабук Apple MacBook Air 13.6\" на чипе M3 с 16 ГБ объединённой памяти, дисплеем Liquid Retina, зарядкой MagSafe 3 и автономностью до 18 часов.",
        vendor: "Apple",
        productType: "Ноутбуки",
        tags: ["Apple", "MacBook Air", "M3"],
        collectionHandles: ["kompyutery"],
        images: dualImg(
          "/images/products/prod-laptop-pro.jpg",
          "/images/heroes/bass-lineup-flatlay.jpg",
          "Apple MacBook Air 13 M3",
        ),
        options: [
          {
            name: "Конфигурация",
            values: [
              "16 ГБ / 256 ГБ · Серебристый",
              "16 ГБ / 512 ГБ · Серебристый",
            ],
          },
        ],
        attributes: {
          Процессор: "Apple M3 (8 ядер CPU, до 10 ядер GPU)",
          Экран: "13.6\" Liquid Retina (2560×1664), 500 нит",
          Вес: "1.24 кг",
        },
        variants: [
          {
            title: "16 ГБ / 256 ГБ · Серебристый",
            sku: "BS-MBA13-256",
            optionValues: { Конфигурация: "16 ГБ / 256 ГБ · Серебристый" },
            priceKopecks: 129_990_00,
            inventoryQty: 20,
            weightGrams: 1950,
          },
          {
            title: "16 ГБ / 512 ГБ · Серебристый",
            sku: "BS-MBA13-512",
            optionValues: { Конфигурация: "16 ГБ / 512 ГБ · Серебристый" },
            priceKopecks: 149_990_00,
            inventoryQty: 18,
            weightGrams: 1950,
          },
        ],
      },
      {
        handle: "apple-watch-ultra-2",
        title: "Apple Watch Ultra 2 49 мм Titanium",
        subtitle: "Титан 49 мм · сапфировое стекло · экран 3000 нит",
        description:
          "Экстремально прочные смарт-часы Apple Watch Ultra 2 в титановом корпусе 49 мм с двухчастотным GPS L1 + L5 и водозащитой до 100 метров.",
        vendor: "Apple",
        productType: "Смарт-часы",
        tags: ["Apple Watch", "Ultra 2", "Титан"],
        collectionHandles: ["kompyutery"],
        images: dualImg(
          "/images/products/prod-smartwatch-ultra.jpg",
          "/images/heroes/bass-lineup-flatlay.jpg",
          "Apple Watch Ultra 2 49 мм Titanium",
        ),
        options: [{ name: "Ремешок", values: ["Alpine Loop Olive"] }],
        attributes: {
          Корпус: "Натуральный титан 49 мм, сапфировое стекло",
          Автономность: "До 36 часов (до 72 ч в энергосбережении)",
        },
        variants: [
          {
            title: "Alpine Loop Olive",
            sku: "BS-AWU2-OLV",
            optionValues: { Ремешок: "Alpine Loop Olive" },
            priceKopecks: 84_990_00,
            inventoryQty: 20,
            weightGrams: 380,
          },
        ],
      },
      {
        handle: "airpods-pro-2",
        title: "Apple AirPods Pro 2 (USB-C)",
        subtitle: "Чип Apple H2 · адаптивное аудио · футляр MagSafe USB-C",
        description:
          "Беспроводные наушники Apple AirPods Pro 2 с обновлённым кейсом USB-C, защитой IP54 и активным шумоподавлением нового поколения.",
        vendor: "Apple",
        productType: "Наушники",
        tags: ["Apple", "AirPods Pro", "TWS"],
        collectionHandles: ["naushniki"],
        images: dualImg(
          "/images/products/prod-earbuds-pro.jpg",
          "/images/heroes/bass-lineup-flatlay.jpg",
          "Apple AirPods Pro 2 (USB-C)",
        ),
        options: [{ name: "Версия", values: ["MagSafe Case (USB-C)"] }],
        attributes: {
          Чип: "Apple H2",
          Автономность: "До 6 часов (до 30 часов с футляром)",
        },
        variants: [
          {
            title: "MagSafe Case (USB-C)",
            sku: "BS-APP2-USBC",
            optionValues: { Версия: "MagSafe Case (USB-C)" },
            priceKopecks: 24_490_00,
            compareAtPriceKopecks: 27_990_00,
            inventoryQty: 30,
            weightGrams: 240,
          },
        ],
      },
      {
        handle: "anker-prime-140w",
        title: "Anker Prime 140W GaN USB-C",
        subtitle: "GaNPrime 140 Вт · PD 3.1 · 2 × USB-C + USB-A",
        description:
          "Компактный сетевой адаптер Anker Prime 140W на нитриде галлия для одновременной быстрой зарядки MacBook, iPhone и наушников.",
        vendor: "Anker",
        productType: "Аксессуары",
        tags: ["Anker", "GaN", "140W"],
        collectionHandles: ["kompyutery"],
        images: dualImg(
          "/images/products/prod-gan-charger.jpg",
          "/images/heroes/bass-lineup-flatlay.jpg",
          "Anker Prime 140W GaN USB-C",
        ),
        options: [{ name: "Вилка", values: ["EU (Европейская)"] }],
        attributes: {
          Мощность: "До 140 Вт Power Delivery 3.1",
          Кабель: "USB-C 240 Вт (1.5 м) в комплекте",
        },
        variants: [
          {
            title: "EU (Европейская)",
            sku: "BS-ANK-140W",
            optionValues: { Вилка: "EU (Европейская)" },
            priceKopecks: 10_490_00,
            compareAtPriceKopecks: 12_490_00,
            inventoryQty: 30,
            weightGrams: 390,
          },
        ],
      },
    ],
    reviews: [
      {
        productHandle: "bass-one-bone",
        authorName: "Игорь Медведев",
        authorCity: "Москва",
        rating: 5,
        title: "Бериллиевые драйверы звучат на уровне проводного Hi-Fi",
        body: "Металлическое колёсико громкости с чётким кликом — отдельный восторг. По USB-C с MacBook играют Lossless без задержки, заряд реально держат больше недели.",
      },
      {
        productHandle: "iphone-16-pro",
        authorName: "Алексей Громов",
        authorCity: "Москва",
        rating: 5,
        title: "Оригинал в заводских пломбах, чек 54-ФЗ сразу после СБП",
        body: "Пробил серийник до активации — чистый, официальная гарантия пошла с момента включения. Натуральный титан вживую выглядит супер.",
      },
      {
        productHandle: "airpods-max-usbc",
        authorName: "Илья Сафонов",
        authorCity: "Санкт-Петербург",
        rating: 5,
        title: "Лучший прозрачный режим и наконец-то USB-C",
        body: "Доставили в ПВЗ СДЭК за два дня, упаковка двойная противоударная. В экосистеме Apple работают безупречно.",
      },
      {
        productHandle: "sony-wh-1000xm5",
        authorName: "Дмитрий Ковалёв",
        authorCity: "Казань",
        rating: 5,
        title: "Тишина в самолёте и невесомая посадка",
        body: "За 6-часовой перелёт уши вообще не устали, шумодав отсекает гул двигателей полностью.",
      },
    ],
  },

  // 4. klassika -> Nuxio (Nuxio — warm architectural furniture & living)
  klassika: {
    themeCode: "klassika",
    name: "Nuxio",
    city: "Москва",
    freeShippingThresholdKopecks: 25_000_00,
    description:
      "Архитектурная мебель из массива белого дуба, столы из римского травертина, мягкие формы букле и камерный интерьерный свет.",
    contactEmail: "atelier@nuxio-demo.ru",
    contactPhone: "+7 (495) 740-19-20",
    supportTelegram: "@nuxio_living",
    legalName: "ООО «Нуксио Интерьер Ателье»",
    inn: "7703419082",
    ogrn: "1207700392841",
    legalAddress: "125009, г. Москва, Столешников пер., д. 11",
    aboutPageTitle: "Мастерская Nuxio",
    aboutPageMarkdown: [
      "# Nuxio — архитектура тёплого дома",
      "",
      "Предметы Nuxio проектируются в сотрудничестве с предметными архитекторами и изготавливаются из натурального необработанного травертина, радиального шпона и массива европейского белого дуба, а также плотного шерстяного букле.",
      "",
      "## Сервис и доставка",
      "- **Бережная доставка с заносом и сборкой** — собственная служба сервиса в Москве и Санкт-Петербурге, отправка в жёсткой обрешётке по всей России.",
      "- **Образцы материалов** — высылаем бокс с выкрасами дуба, спилами травертина и тканями букле перед заказом крупных предметов.",
    ].join("\n"),
    headerMenu: menuItems([
      {
        id: "nx-h-seating",
        label: "Кресла и диваны",
        url: "/collections/kresla-i-divany",
      },
      { id: "nx-h-tables", label: "Столы из камня", url: "/collections/stoly" },
      {
        id: "nx-h-light",
        label: "Комоды и свет",
        url: "/collections/khranenie-i-svet",
      },
      { id: "nx-h-all", label: "Все предметы", url: "/catalog" },
      { id: "nx-h-about", label: "Мастерская", url: "/pages/o-nas" },
    ]),
    footerShopMenu: menuItems([
      {
        id: "nx-fs-seating",
        label: "Кресла и диваны",
        url: "/collections/kresla-i-divany",
      },
      { id: "nx-fs-tables", label: "Столы из камня", url: "/collections/stoly" },
      {
        id: "nx-fs-light",
        label: "Комоды и свет",
        url: "/collections/khranenie-i-svet",
      },
      { id: "nx-fs-all", label: "Вся коллекция", url: "/catalog" },
    ]),
    footerInfoMenu: menuItems([
      { id: "nx-fi-about", label: "О мастерской", url: "/pages/o-nas" },
      {
        id: "nx-fi-delivery",
        label: "Доставка и сборка",
        url: "/pages/dostavka-i-oplata",
      },
      { id: "nx-fi-returns", label: "Гарантия и возврат", url: "/pages/vozvrat" },
      { id: "nx-fi-track", label: "Статус заказа", url: "/track" },
    ]),
    collections: [
      {
        handle: "kresla-i-divany",
        title: "Кресла и диваны",
        description:
          "Поворотные лаунж-кресла, модульные диваны букле и текстиль из мериноса и кашемира.",
        imageUrl: "/images/products/prod-nuxio-armchair.jpg",
      },
      {
        handle: "stoly",
        title: "Столы из камня",
        description:
          "Журнальные и обеденные столы из цельного римского травертина с открытой природной порой.",
        imageUrl: "/images/products/prod-nuxio-table.jpg",
      },
      {
        handle: "khranenie-i-svet",
        title: "Комоды и свет",
        description:
          "Реечные креденцы из массива белого дуба, настольные лампы из бронзы и кожаные аксессуары.",
        imageUrl: "/images/products/prod-nuxio-sideboard.jpg",
      },
    ],
    products: [
      {
        handle: "veneto-swivel-armchair",
        title: "Поворотное кресло Veneto Bouclé",
        subtitle: "Плавный поворотный механизм 360° · бельгийское шерстяное букле",
        description:
          "Скульптурное лаунж-кресло Veneto с обволакивающей округлой спинкой, скрытым стальным поворотным основанием с автовозвратом и обивкой из фактурного шерстяного букле оттенка тёплого известняка.",
        vendor: "Sep Home",
        productType: "Кресла",
        tags: ["Букле", "Кресло", "Гостиная"],
        collectionHandles: ["kresla-i-divany"],
        images: dualImg(
          "/images/products/prod-nuxio-armchair.jpg",
          "/images/heroes/nuxio-hero-living.jpg",
          "Поворотное кресло Veneto Bouclé",
        ),
        options: [{ name: "Обивка", values: ["Букле Ivoire", "Букле Песочный"] }],
        attributes: {
          Обивка: "72% новозеландская шерсть, 18% хлопок, 10% лён (60 000 циклов Martindale)",
          Каркас: "Берёзовая фанера + стальной поворотный механизм 360°",
          Габариты: "84 × 81 × 74 см (высота посадки 42 см)",
        },
        variants: [
          {
            title: "Букле Ivoire",
            sku: "NX-VENETO-IVR",
            optionValues: { Обивка: "Букле Ivoire" },
            priceKopecks: 89_000_00,
            compareAtPriceKopecks: 104_000_00,
            inventoryQty: 10,
            weightGrams: 18_500,
          },
          {
            title: "Букле Песочный",
            sku: "NX-VENETO-SND",
            optionValues: { Обивка: "Букле Песочный" },
            priceKopecks: 89_000_00,
            compareAtPriceKopecks: 104_000_00,
            inventoryQty: 8,
            weightGrams: 18_500,
          },
        ],
      },
      {
        handle: "roman-travertine-table",
        title: "Журнальный стол Roman Travertine",
        subtitle: "Цельный итальянский травертин Тиволи · матовая пропитка от пятен",
        description:
          "Монолитный журнальный стол из натурального римского травертина с живой слоистой текстурой камня, скруглённой фаской ручной шлифовки и гидрофобной защитой от вина и кофе.",
        vendor: "Sep Home",
        productType: "Столы",
        tags: ["Травертин", "Камень", "Стол"],
        collectionHandles: ["stoly"],
        images: dualImg(
          "/images/products/prod-nuxio-table.jpg",
          "/images/heroes/nuxio-interior-split.jpg",
          "Журнальный стол Roman Travertine",
        ),
        options: [{ name: "Диаметр", values: ["95 см"] }],
        attributes: {
          Материал: "100% натуральный травертин Tivoli Classico (Италия)",
          Финиш: "Матовый хонингованный с защитным силером",
          Габариты: "Ø 95 см, высота 36 см",
        },
        variants: [
          {
            title: "Ø 95 см",
            sku: "NX-TRAV-95",
            optionValues: { Диаметр: "95 см" },
            priceKopecks: 74_000_00,
            inventoryQty: 9,
            weightGrams: 32_000,
          },
        ],
      },
      {
        handle: "slatted-oak-credenza",
        title: "Комод реечный Белый дуб 180 см",
        subtitle: "Массив европейского белого дуба · плавные раздвижные фасады-жалюзи",
        description:
          "Низкая архитектурная креденца со скруглёнными боковинами и бесшумными реечными фасадами тамбурного типа, которые плавно заезжают внутрь корпуса. Предусмотрены скрытые кабель-каналы для медиасистемы.",
        vendor: "Sep Home",
        productType: "Хранение",
        tags: ["Белый дуб", "Комод", "Креденца"],
        collectionHandles: ["khranenie-i-svet"],
        images: dualImg(
          "/images/products/prod-nuxio-sideboard.jpg",
          "/images/heroes/nuxio-interior-split.jpg",
          "Комод реечный Белый дуб 180 см",
        ),
        options: [{ name: "Тонировка", values: ["Натуральный белый дуб", "Копчёный дуб"] }],
        attributes: {
          Материал: "Массив и радиальный шпон европейского белого дуба, масло Osmo",
          Габариты: "180 × 45 × 62 см",
        },
        variants: [
          {
            title: "Натуральный белый дуб",
            sku: "NX-CRED-OAK",
            optionValues: { Тонировка: "Натуральный белый дуб" },
            priceKopecks: 118_000_00,
            compareAtPriceKopecks: 135_000_00,
            inventoryQty: 7,
            weightGrams: 42_000,
          },
          {
            title: "Копчёный дуб",
            sku: "NX-CRED-SMK",
            optionValues: { Тонировка: "Копчёный дуб" },
            priceKopecks: 118_000_00,
            compareAtPriceKopecks: 135_000_00,
            inventoryQty: 6,
            weightGrams: 42_000,
          },
        ],
      },
      {
        handle: "pleated-bronze-lamp",
        title: "Настольная лампа Плиссе и бронза",
        subtitle: "Патинированная литая латунь · абажур из льняного плиссе · диммер",
        description:
          "Камерная настольная лампа с точёным основанием из тёмной сатинированной бронзы, абажуром ручной плиссировки из неотбелённого льна и тёплым диммируемым свечением 2700K.",
        vendor: "Sep Home",
        productType: "Освещение",
        tags: ["Лампа", "Свет", "Бронза"],
        collectionHandles: ["khranenie-i-svet"],
        images: dualImg(
          "/images/products/prod-nuxio-lamp.jpg",
          "/images/heroes/nuxio-hero-living.jpg",
          "Настольная лампа Плиссе и бронза",
        ),
        options: [{ name: "Модель", values: ["2700K с сенсорным диммером"] }],
        attributes: {
          Материалы: "Литая латунь в бронзовой патине, натуральный лён",
          Кабель: "Текстильная оплётка 2.2 м с поворотным диммером",
          Высота: "46 см, диаметр абажура 34 см",
        },
        variants: [
          {
            title: "2700K с диммером",
            sku: "NX-LAMP-BRZ",
            optionValues: { Модель: "2700K с сенсорным диммером" },
            priceKopecks: 26_500_00,
            inventoryQty: 18,
            weightGrams: 2_800,
          },
        ],
      },
      {
        handle: "aurelia-modular-sofa",
        title: "Модульный диван Aurelia Bouclé",
        subtitle: "Трёхместная композиция с оттоманкой · гусиный пух и пена Memory",
        description:
          "Глубокий модульный диван Aurelia с низким архитектурным профилем, скрытыми стальными зацепами между секциями и многослойным наполнением с верхним периновым слоем.",
        vendor: "Sep Home",
        productType: "Диваны",
        tags: ["Диван", "Букле", "Модульный"],
        collectionHandles: ["kresla-i-divany"],
        images: dualImg(
          "/images/heroes/nuxio-hero-living.jpg",
          "/images/products/prod-nuxio-armchair.jpg",
          "Модульный диван Aurelia Bouclé",
        ),
        options: [{ name: "Конфигурация", values: ["280 см · Левая оттоманка"] }],
        attributes: {
          Габариты: "280 × 104 / 165 × 72 см",
          Наполнение: "Высокоэластичный ППУ HR + камера с пухом/пером",
        },
        variants: [
          {
            title: "280 см · Левая оттоманка",
            sku: "NX-SOFA-AUR",
            optionValues: { Конфигурация: "280 см · Левая оттоманка" },
            priceKopecks: 245_000_00,
            compareAtPriceKopecks: 279_000_00,
            inventoryQty: 5,
            weightGrams: 78_000,
          },
        ],
      },
      {
        handle: "athora-dining-set",
        title: "Обеденный стол Travertine Ø130",
        subtitle: "Коническое подстолье · на 4–6 персон",
        description:
          "Круглый обеденный стол диаметром 130 см с центральной скульптурной колонной, которая оставляет максимум свободного пространства для кресел по всему периметру.",
        vendor: "Sep Home",
        productType: "Столы",
        tags: ["Обеденный стол", "Травертин"],
        collectionHandles: ["stoly"],
        images: dualImg(
          "/images/heroes/nuxio-interior-split.jpg",
          "/images/products/prod-nuxio-table.jpg",
          "Обеденный стол Travertine Ø130",
        ),
        options: [{ name: "Размер", values: ["Ø 130 × 75 см"] }],
        attributes: {
          Материал: "Травертин + армированное внутреннее ядро",
          Вместимость: "Комфортная посадка 4–6 гостей",
        },
        variants: [
          {
            title: "Ø 130 × 75 см",
            sku: "NX-DINE-130",
            optionValues: { Размер: "Ø 130 × 75 см" },
            priceKopecks: 142_000_00,
            inventoryQty: 5,
            weightGrams: 64_000,
          },
        ],
      },
      {
        handle: "cashmere-throw-sand",
        title: "Интерьерный плед Меринос и кашемир",
        subtitle: "Двустороннее жаккардовое плетение 140 × 200 см",
        description:
          "Тёплый интерьерный плед для дивана или спальни из неокрашенной шерсти мериноса и монгольского кашемира с мягкой бахромой.",
        vendor: "Sep Home",
        productType: "Текстиль",
        tags: ["Плед", "Кашемир", "Текстиль"],
        collectionHandles: ["kresla-i-divany"],
        images: dualImg(
          "/images/products/prod-cashmere-sweater.jpg",
          "/images/heroes/nuxio-hero-living.jpg",
          "Интерьерный плед Меринос и кашемир",
        ),
        options: [{ name: "Размер", values: ["140 × 200 см"] }],
        attributes: {
          Состав: "80% тонкая шерсть мериноса, 20% кашемир",
          Размер: "140 × 200 см",
        },
        variants: [
          {
            title: "140 × 200 см",
            sku: "NX-THROW-SND",
            optionValues: { Размер: "140 × 200 см" },
            priceKopecks: 24_000_00,
            inventoryQty: 20,
            weightGrams: 950,
          },
        ],
      },
      {
        handle: "saddle-leather-tray",
        title: "Кожаный аксессуар L'Atelier Cognac",
        subtitle: "Седельная кожа растительного дубления · ручная прошивка",
        description:
          "Интерьерный настольный органайзер-поднос из формованной седельной кожи коньячного оттенка для журнального столика, ключей и часов.",
        vendor: "Sep Home",
        productType: "Декор",
        tags: ["Кожа", "Декор"],
        collectionHandles: ["khranenie-i-svet"],
        images: dualImg(
          "/images/products/prod-cognac-bag.jpg",
          "/images/heroes/nuxio-interior-split.jpg",
          "Кожаный аксессуар L'Atelier Cognac",
        ),
        options: [{ name: "Оттенок", values: ["Cognac"] }],
        attributes: {
          Материал: "100% седельная кожа толщиной 2.4 мм",
          Подкладка: "Натуральная замша на основании против царапин на камне",
        },
        variants: [
          {
            title: "Cognac",
            sku: "NX-TRAY-CGN",
            optionValues: { Оттенок: "Cognac" },
            priceKopecks: 19_500_00,
            inventoryQty: 22,
            weightGrams: 640,
          },
        ],
      },
    ],
    reviews: [
      {
        productHandle: "veneto-swivel-armchair",
        authorName: "Кристина Демидова",
        authorCity: "Москва",
        rating: 5,
        title: "Главный акцент нашей новой гостиной",
        body: "Букле очень плотное и тактильное, поворотный механизм вращается совершенно бесшумно и мягко возвращает кресло в исходный угол.",
      },
      {
        productHandle: "roman-travertine-table",
        authorName: "Михаил Лазарев",
        authorCity: "Санкт-Петербург",
        rating: 5,
        title: "Живой натуральный камень музейного качества",
        body: "Привезли в деревянном кофре, занесли и собрали за 15 минут. Защитная пропитка реально работает — капли кофе стираются обычной салфеткой.",
      },
      {
        productHandle: "slatted-oak-credenza",
        authorName: "Ольга Архипова",
        authorCity: "Москва",
        rating: 5,
        title: "Безупречная столярная работа",
        body: "Реечные дверцы скользят как по маслу, запах натурального дуба под маслом невероятный. Вся техника и роутер спрятались внутри без видимых проводов.",
      },
      {
        productHandle: "pleated-bronze-lamp",
        authorName: "Сергей Власов",
        authorCity: "Екатеринбург",
        rating: 5,
        title: "Уютнейший вечерний свет",
        body: "Тяжёлое бронзовое основание и очень мягкое рассеивание через льняное плиссе.",
      },
    ],
  },

  // 5. urban -> Blaze (blaze — playful high-protein vegan gelato)
  urban: {
    themeCode: "urban",
    name: "blaze",
    city: "Москва",
    freeShippingThresholdKopecks: 3_500_00,
    description:
      "Крафтовое протеиновое джелато на растительном молоке без белого сахара и лактозы — всего 125 ккал и 18 г белка в каждой пинте.",
    contactEmail: "hello@blaze-demo.ru",
    contactPhone: "+7 (495) 215-70-44",
    supportTelegram: "@blaze_gelato",
    legalName: "ООО «Блейз Фуд Лаб»",
    inn: "7714982104",
    ogrn: "1227700581029",
    legalAddress:
      "127015, г. Москва, ул. Новодмитровская, д. 1, стр. 6 (Хлебозавод)",
    aboutPageTitle: "Состав и КБЖУ джелато blaze",
    aboutPageMarkdown: [
      "# blaze — сливочное джелато, которое можно каждый вечер",
      "",
      "Мы взбиваем джелато малыми партиями на миндально-кокосовых сливках с изолятом горохового и рисового белка, пребиотической клетчаткой цикория и настоящими ореховыми пастами и ягодами.",
      "",
      "## Честная математика одной пинты (330 г)",
      "- **125 ккал на пинту** — в 5 раз легче классического пломбира.",
      "- **18 г растительного белка** — полноценный аминокислотный профиль без сывороточного привкуса.",
      "- **0 г белого сахара и 0% лактозы** — низкий гликемический индекс и доставка с сухим льдом в термобоксах до −18 °C.",
    ].join("\n"),
    headerMenu: menuItems([
      { id: "bz-h-pints", label: "Хиты вкусов", url: "/collections/pinty" },
      { id: "bz-h-boxes", label: "Боксы −20%", url: "/collections/nabory" },
      {
        id: "bz-h-vegan",
        label: "Протеин + Веган",
        url: "/collections/bez-sakhara",
      },
      { id: "bz-h-all", label: "Все вкусы", url: "/catalog" },
      { id: "bz-h-about", label: "Состав и КБЖУ", url: "/pages/o-nas" },
    ]),
    footerShopMenu: menuItems([
      { id: "bz-fs-pints", label: "Хиты вкусов", url: "/collections/pinty" },
      {
        id: "bz-fs-boxes",
        label: "Боксы со скидкой 20%",
        url: "/collections/nabory",
      },
      {
        id: "bz-fs-vegan",
        label: "Протеин + Веган",
        url: "/collections/bez-sakhara",
      },
      { id: "bz-fs-all", label: "Все вкусы", url: "/catalog" },
    ]),
    footerInfoMenu: menuItems([
      { id: "bz-fi-about", label: "Состав и КБЖУ", url: "/pages/o-nas" },
      {
        id: "bz-fi-delivery",
        label: "Доставка в термобоксах",
        url: "/pages/dostavka-i-oplata",
      },
      { id: "bz-fi-returns", label: "Гарантия свежести", url: "/pages/vozvrat" },
      { id: "bz-fi-track", label: "Отследить заказ", url: "/track" },
    ]),
    collections: [
      {
        handle: "pinty",
        title: "Хиты вкусов",
        description:
          "Сицилийская фисташка, клубнично-малиновый сорбет, манго Альфонсо и бельгийский шоколад.",
        imageUrl: "/images/products/prod-blaze-pistachio.jpg",
      },
      {
        handle: "nabory",
        title: "Боксы −20%",
        description:
          "Дегустационные наборы из 2, 4 и 8 пинт в многоразовом термобоксе с сухим льдом.",
        imageUrl: "/images/heroes/blaze-lifestyle-pints.jpg",
      },
      {
        handle: "bez-sakhara",
        title: "Протеин + Веган",
        description:
          "18 г растительного белка, 125 ккал на баночку, 0% лактозы и ноль добавленного белого сахара.",
        imageUrl: "/images/products/prod-blaze-berry.jpg",
      },
    ],
    products: [
      {
        handle: "pistachio-dark-chip",
        title: "Фисташка и тёмный шоколад",
        subtitle: "Паста обжаренной сицилийской фисташки + крошка шоколада 85%",
        description:
          "Безусловный бестселлер blaze: густое сливочное джелато на натуральной 100% фисташковой пасте Бронте с хрустящими осколками ремесленного тёмного шоколада на аллюлозе.",
        vendor: "blaze gelato",
        productType: "Джелато",
        tags: ["18 г белка", "Без сахара", "Хит №1"],
        collectionHandles: ["pinty", "bez-sakhara"],
        images: dualImg(
          "/images/products/prod-blaze-pistachio.jpg",
          "/images/heroes/blaze-lifestyle-pints.jpg",
          "Фисташка и тёмный шоколад",
        ),
        options: [{ name: "Формат", values: ["Пинта 330 г"] }],
        attributes: {
          Калорийность: "125 ккал / пинта",
          Белок: "18 г растительного белка",
          Состав: "Без лактозы · 0 г белого сахара",
        },
        variants: [
          {
            title: "Пинта 330 г",
            sku: "BZ-PIST-1",
            optionValues: { Формат: "Пинта 330 г" },
            priceKopecks: 690_00,
            compareAtPriceKopecks: 850_00,
            inventoryQty: 60,
            weightGrams: 380,
          },
        ],
      },
      {
        handle: "strawberry-raspberry-swirl",
        title: "Клубника и малиновый сорбет",
        subtitle: "Двухслойное сливочное джелато с лентой лесной малины",
        description:
          "Нежная ванильно-клубничная база на кокосовых сливках, пронизанная яркими лентами кисло-сладкого малинового кули прямого холодного протирания.",
        vendor: "blaze gelato",
        productType: "Джелато",
        tags: ["Ягоды", "18 г белка", "Веган"],
        collectionHandles: ["pinty", "bez-sakhara"],
        images: dualImg(
          "/images/products/prod-blaze-berry.jpg",
          "/images/heroes/blaze-hero-joy.jpg",
          "Клубника и малиновый сорбет",
        ),
        options: [{ name: "Формат", values: ["Пинта 330 г"] }],
        attributes: {
          Калорийность: "125 ккал / пинта",
          Белок: "18 г растительного белка",
          Состав: "Без лактозы · 0 г белого сахара",
        },
        variants: [
          {
            title: "Пинта 330 г",
            sku: "BZ-BERRY-1",
            optionValues: { Формат: "Пинта 330 г" },
            priceKopecks: 690_00,
            compareAtPriceKopecks: 850_00,
            inventoryQty: 55,
            weightGrams: 380,
          },
        ],
      },
      {
        handle: "mango-passion-vanilla",
        title: "Манго, маракуйя и бурбонская ваниль",
        subtitle: "Пюре индийского манго Альфонсо + стручковая ваниль Мадагаскара",
        description:
          "Солнечный тропический вкус спелого манго Альфонсо с кислинкой маракуйи и семенами натуральной бурбонской ванили.",
        vendor: "blaze gelato",
        productType: "Джелато",
        tags: ["Манго", "Тропики", "Веган"],
        collectionHandles: ["pinty", "bez-sakhara"],
        images: dualImg(
          "/images/products/prod-blaze-mango.jpg",
          "/images/heroes/blaze-lifestyle-pints.jpg",
          "Манго, маракуйя и бурбонская ваниль",
        ),
        options: [{ name: "Формат", values: ["Пинта 330 г"] }],
        attributes: {
          Калорийность: "125 ккал / пинта",
          Белок: "18 г растительного белка",
          Состав: "Без лактозы · 0 г белого сахара",
        },
        variants: [
          {
            title: "Пинта 330 г",
            sku: "BZ-MANGO-1",
            optionValues: { Формат: "Пинта 330 г" },
            priceKopecks: 690_00,
            compareAtPriceKopecks: 850_00,
            inventoryQty: 50,
            weightGrams: 380,
          },
        ],
      },
      {
        handle: "belgian-choco-hazelnut",
        title: "Бельгийский шоколад и фундук",
        subtitle: "Алкализованное какао + пралине из пьемонтского фундука",
        description:
          "Насыщенное трюфельное джелато для настоящих шокоголиков с бархатным пралине из обжаренного фундука и морской солью Флёр-де-Сель.",
        vendor: "blaze gelato",
        productType: "Джелато",
        tags: ["Шоколад", "Фундук", "Протеин"],
        collectionHandles: ["pinty", "bez-sakhara"],
        images: dualImg(
          "/images/products/prod-blaze-choco.jpg",
          "/images/heroes/blaze-lifestyle-pints.jpg",
          "Бельгийский шоколад и фундук",
        ),
        options: [{ name: "Формат", values: ["Пинта 330 г"] }],
        attributes: {
          Калорийность: "125 ккал / пинта",
          Белок: "18 г растительного белка",
          Состав: "Без лактозы · 0 г белого сахара",
        },
        variants: [
          {
            title: "Пинта 330 г",
            sku: "BZ-CHOCO-1",
            optionValues: { Формат: "Пинта 330 г" },
            priceKopecks: 720_00,
            compareAtPriceKopecks: 890_00,
            inventoryQty: 50,
            weightGrams: 380,
          },
        ],
      },
      {
        handle: "creamy-club-4pack",
        title: "Бокс Creamy Club (4 пинты)",
        subtitle: "Все 4 флагманских вкуса в термобоксе со скидкой 20%",
        description:
          "Идеальный стартовый набор для знакомства с blaze: Фисташка, Клубника-малина, Манго-ваниль и Бельгийский шоколад с фундуком.",
        vendor: "blaze gelato",
        productType: "Наборы",
        tags: ["Бокс −20%", "Хит"],
        collectionHandles: ["nabory", "bez-sakhara"],
        images: dualImg(
          "/images/heroes/blaze-lifestyle-pints.jpg",
          "/images/products/prod-blaze-pistachio.jpg",
          "Бокс Creamy Club (4 пинты)",
        ),
        options: [{ name: "Комплектация", values: ["4 пинты × 330 г"] }],
        attributes: {
          Калорийность: "125 ккал / пинта",
          Белок: "18 г растительного белка",
          Состав: "Без лактозы · 0 г белого сахара",
        },
        variants: [
          {
            title: "4 пинты × 330 г",
            sku: "BZ-BOX-4",
            optionValues: { Комплектация: "4 пинты × 330 г" },
            priceKopecks: 2_390_00,
            compareAtPriceKopecks: 2_990_00,
            inventoryQty: 40,
            weightGrams: 1650,
          },
        ],
      },
      {
        handle: "berry-pistachio-duo",
        title: "Дуэт Клубника + Фисташка (2 пинты)",
        subtitle: "Два самых популярных вкуса для вечера вдвоём",
        description:
          "Сет из двух самых любимых вкусов наших покупателей в компактной термоупаковке с хладагентом.",
        vendor: "blaze gelato",
        productType: "Наборы",
        tags: ["Дуэт", "Подарок"],
        collectionHandles: ["nabory"],
        images: dualImg(
          "/images/heroes/blaze-hero-joy.jpg",
          "/images/products/prod-blaze-berry.jpg",
          "Дуэт Клубника + Фисташка (2 пинты)",
        ),
        options: [{ name: "Комплектация", values: ["2 пинты × 330 г"] }],
        attributes: {
          Калорийность: "125 ккал / пинта",
          Белок: "18 г растительного белка",
          Состав: "Без лактозы · 0 г белого сахара",
        },
        variants: [
          {
            title: "2 пинты × 330 г",
            sku: "BZ-DUO-2",
            optionValues: { Комплектация: "2 пинты × 330 г" },
            priceKopecks: 1_290_00,
            compareAtPriceKopecks: 1_590_00,
            inventoryQty: 45,
            weightGrams: 850,
          },
        ],
      },
      {
        handle: "tasting-party-8pack",
        title: "Вечеринка Blaze (8 пинт всех вкусов)",
        subtitle: "По 2 баночки каждого вкуса + бесплатная доставка",
        description:
          "Большой запас протеинового джелато в морозилку на две недели или на компанию друзей — сразу с бесплатной доставкой в термобоксе.",
        vendor: "blaze gelato",
        productType: "Наборы",
        tags: ["Бокс −20%", "Бесплатная доставка"],
        collectionHandles: ["nabory", "bez-sakhara"],
        images: dualImg(
          "/images/heroes/blaze-lifestyle-pints.jpg",
          "/images/heroes/blaze-hero-joy.jpg",
          "Вечеринка Blaze (8 пинт всех вкусов)",
        ),
        options: [{ name: "Комплектация", values: ["8 пинт × 330 г"] }],
        attributes: {
          Калорийность: "125 ккал / пинта",
          Белок: "18 г растительного белка",
          Состав: "Без лактозы · 0 г белого сахара",
        },
        variants: [
          {
            title: "8 пинт × 330 г",
            sku: "BZ-PARTY-8",
            optionValues: { Комплектация: "8 пинт × 330 г" },
            priceKopecks: 4_490_00,
            compareAtPriceKopecks: 5_600_00,
            inventoryQty: 30,
            weightGrams: 3200,
          },
        ],
      },
      {
        handle: "double-pistachio-pack",
        title: "Двойная фисташка Протеин (2 пинты)",
        subtitle: "Для тех, кто не готов делиться любимой фисташкой",
        description:
          "Две пинты нашего главного хита «Фисташка и тёмный шоколад» — 36 г чистого растительного белка и максимум орехового вкуса.",
        vendor: "blaze gelato",
        productType: "Наборы",
        tags: ["Фисташка", "Протеин"],
        collectionHandles: ["nabory", "pinty"],
        images: dualImg(
          "/images/products/prod-blaze-pistachio.jpg",
          "/images/heroes/blaze-hero-joy.jpg",
          "Двойная фисташка Протеин (2 пинты)",
        ),
        options: [{ name: "Комплектация", values: ["2 пинты × 330 г"] }],
        attributes: {
          Калорийность: "125 ккал / пинта",
          Белок: "18 г растительного белка",
          Состав: "Без лактозы · 0 г белого сахара",
        },
        variants: [
          {
            title: "2 пинты × 330 г",
            sku: "BZ-2PIST",
            optionValues: { Комплектация: "2 пинты × 330 г" },
            priceKopecks: 1_290_00,
            inventoryQty: 45,
            weightGrams: 850,
          },
        ],
      },
    ],
    reviews: [
      {
        productHandle: "pistachio-dark-chip",
        authorName: "Алина Козлова",
        authorCity: "Москва",
        rating: 5,
        title: "Невозможно поверить, что здесь 125 ккал и ноль сахара!",
        body: "По текстуре настоящее итальянское джелато — тягучее, сливочное, без кристалликов льда и без привкуса подсластителя. Фисташка теперь всегда в морозилке.",
      },
      {
        productHandle: "strawberry-raspberry-swirl",
        authorName: "Денис Марков",
        authorCity: "Санкт-Петербург",
        rating: 5,
        title: "Идеальный десерт после вечерней тренировки",
        body: "18 грамм белка на баночку и никакой тяжести от лактозы. Привезли каменным в термобоксе с сухим льдом.",
      },
      {
        productHandle: "mango-passion-vanilla",
        authorName: "София Баранова",
        authorCity: "Москва",
        rating: 5,
        title: "Настоящее спелое манго Альфонсо",
        body: "Видны чёрные точки натуральной бурбонской ванили, вкус очень яркий и освежающий.",
      },
      {
        productHandle: "creamy-club-4pack",
        authorName: "Максим Денисов",
        authorCity: "Казань",
        rating: 5,
        title: "Бокс из 4 вкусов разлетелся за выходные",
        body: "Оформил с промокодом DEMO10, получилось супер выгодно. Шоколад с фундуком и фисташка — фавориты всей семьи.",
      },
    ],
  },
};

const DEMO_BLUEPRINTS_BY_THEME: Readonly<
  Record<ThemeCode, DemoStoreBlueprint>
> = {
  ...BASE_5_BLUEPRINTS,
  ...EXTRA_10_BLUEPRINTS,
};

// ============================================================================
// Lazy On-Demand Concurrency-Safe Provisioning
// ============================================================================

const inFlightBySlug = new Map<string, Promise<void>>();
let provisioningSerialQueue: Promise<void> = Promise.resolve();
let cachedDemoPasswordHashPromise: Promise<string> | null = null;

function getDemoSystemPasswordHash(): Promise<string> {
  if (!cachedDemoPasswordHashPromise) {
    cachedDemoPasswordHashPromise = hashPassword(
      `demo_internal_${randomBytes(24).toString("hex")}`,
    );
  }
  return cachedDemoPasswordHashPromise;
}

function enqueueSerialProvision(task: () => Promise<void>): Promise<void> {
  const run = provisioningSerialQueue.then(task, task);
  provisioningSerialQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function ensureDemoSystemUser(
  tx: DbExecutor,
  passwordHash: string,
): Promise<string> {
  const [existing] = await tx
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, DEMO_SYSTEM_USER_EMAIL))
    .limit(1);

  if (existing) {
    return existing.id;
  }

  const [inserted] = await tx
    .insert(users)
    .values({
      email: DEMO_SYSTEM_USER_EMAIL,
      passwordHash,
      fullName: DEMO_SYSTEM_USER_NAME,
      platformRole: "merchant",
      isActive: false,
    })
    .onConflictDoNothing()
    .returning({ id: users.id });

  if (inserted) {
    return inserted.id;
  }

  const [reloaded] = await tx
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, DEMO_SYSTEM_USER_EMAIL))
    .limit(1);

  if (!reloaded) {
    throw new Error("Не удалось инициализировать системный демо-аккаунт.");
  }

  return reloaded.id;
}

interface ExtractedHomepageProductItem {
  handle: string;
  title: string;
  priceKopecks: number;
  compareAtPriceKopecks: number | null;
  images: string[];
}

const DEMO_STORES_DIR = path.dirname(fileURLToPath(import.meta.url));
const WEB_PUBLIC_DIR = path.resolve(DEMO_STORES_DIR, "../../../../web/public");

function loadHomepageProductsBySlug(): Record<
  string,
  ExtractedHomepageProductItem[]
> {
  const jsonPath = path.join(DEMO_STORES_DIR, "homepage-products-15.json");
  if (!fs.existsSync(jsonPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(jsonPath, "utf8")) as Record<
      string,
      ExtractedHomepageProductItem[]
    >;
  } catch {
    return {};
  }
}

function loadIsolatedBespokePool(
  shopifyKey: string,
  hpList: ExtractedHomepageProductItem[],
): string[] {
  const pool: string[] = [];
  const seen = new Set<string>();
  for (const hp of hpList) {
    for (const u of hp.images) {
      if (
        u.startsWith(`/images/bespoke/${shopifyKey}/`) &&
        fs.existsSync(path.join(WEB_PUBLIC_DIR, u)) &&
        !seen.has(u)
      ) {
        seen.add(u);
        pool.push(u);
      }
    }
  }
  const bespokeDir = path.join(WEB_PUBLIC_DIR, "images", "bespoke", shopifyKey);
  if (fs.existsSync(bespokeDir)) {
    const files = fs
      .readdirSync(bespokeDir)
      .filter((f) => /\.(?:jpg|png)$/i.test(f) && !/^press-|^logo-/i.test(f))
      .sort();
    for (const f of files) {
      const rel = `/images/bespoke/${shopifyKey}/${f}`;
      if (!seen.has(rel)) {
        seen.add(rel);
        pool.push(rel);
      }
    }
  }
  return pool;
}

function resolveMergedBlueprint(
  rawBlueprint: DemoStoreBlueprint,
): DemoStoreBlueprint {
  const canonicalSlug = DEMO_STORE_SLUGS[rawBlueprint.themeCode];
  const shopifyKey = SHOPIFY_DEMO_KEYS[rawBlueprint.themeCode];
  const hpMap = loadHomepageProductsBySlug();
  const hpList = hpMap[canonicalSlug] ?? [];
  const bespokePool = loadIsolatedBespokePool(shopifyKey, hpList);

  if (bespokePool.length === 0 && hpList.length === 0) {
    return rawBlueprint;
  }

  let poolCursor = 0;
  const nextBespokeImg = (): string => {
    if (bespokePool.length === 0) {
      return (
        rawBlueprint.products[0]?.images[0]?.url ??
        "/images/products/prod-iphone-pro.jpg"
      );
    }
    const chosen = bespokePool[poolCursor % bespokePool.length]!;
    poolCursor += 1;
    return chosen;
  };

  // Rewrite collection images to isolated /images/bespoke/<shopifyKey>/*
  const mergedCollections: DemoCollectionSeed[] = rawBlueprint.collections.map(
    (col) => ({
      ...col,
      imageUrl: col.imageUrl.startsWith(`/images/bespoke/${shopifyKey}/`)
        ? col.imageUrl
        : nextBespokeImg(),
    }),
  );

  const colHandles = mergedCollections.map((c) => c.handle);
  const templateProd = rawBlueprint.products[0]!;
  const hpByHandle = new Map(
    hpList.map((hp) => [hp.handle.trim().toLowerCase(), hp]),
  );

  // First rewrite existing blueprint products (syncing homepage 1:1 title/price/images while keeping bass-demo test handles intact!)
  const rewrittenExisting: DemoProductSeed[] = rawBlueprint.products.map(
    (p) => {
      const cleanH = p.handle.trim().toLowerCase();
      const hpHit = hpByHandle.get(cleanH);
      const validHpImgs = (hpHit?.images ?? []).filter((u) =>
        fs.existsSync(path.join(WEB_PUBLIC_DIR, u)),
      );
      const img1 = validHpImgs[0] ?? nextBespokeImg();
      const img2 =
        validHpImgs[1] ??
        (bespokePool.length > 1 ? nextBespokeImg() : img1);
      const keepExactForTest = canonicalSlug === "bass-demo";
      const nextTitle =
        !keepExactForTest && hpHit?.title ? hpHit.title.slice(0, 140) : p.title;
      const nextPrice =
        !keepExactForTest &&
        typeof hpHit?.priceKopecks === "number" &&
        hpHit.priceKopecks >= 10_00
          ? hpHit.priceKopecks
          : null;
      return {
        ...p,
        title: nextTitle,
        images: dualImg(img1, img2, nextTitle),
        variants: p.variants.map((v) => {
          const rest = { ...v };
          delete rest.imageUrl;
          if (nextPrice !== null) {
            rest.priceKopecks = nextPrice;
            if (
              canonicalSlug === "camellia-demo" ||
              (rest.compareAtPriceKopecks &&
                rest.compareAtPriceKopecks <= nextPrice)
            ) {
              const cmp =
                hpHit?.compareAtPriceKopecks &&
                hpHit.compareAtPriceKopecks > nextPrice
                  ? hpHit.compareAtPriceKopecks
                  : Math.round((nextPrice * 1.25) / 10000) * 10000;
              rest.compareAtPriceKopecks =
                cmp > nextPrice ? cmp : nextPrice + 1_500_00;
            }
          }
          return rest;
        }),
      };
    },
  );

  const existingHandles = new Set(
    rewrittenExisting.map((p) => p.handle.trim().toLowerCase()),
  );

  // Append all additional 1:1 homepage products so every homepage card & Add-to-Cart handle resolves 1:1!
  const appendedHomepageProducts: DemoProductSeed[] = [];
  let hpIdx = 0;
  for (const hp of hpList) {
    const cleanHandle = hp.handle.trim().toLowerCase();
    if (!cleanHandle || existingHandles.has(cleanHandle)) continue;
    existingHandles.add(cleanHandle);

    const validImgs = hp.images.filter((u) =>
      fs.existsSync(path.join(WEB_PUBLIC_DIR, u)),
    );
    const img1 = validImgs[0] ?? nextBespokeImg();
    const img2 =
      validImgs[1] ?? (bespokePool.length > 1 ? nextBespokeImg() : img1);
    const priceKopecks =
      typeof hp.priceKopecks === "number" && hp.priceKopecks >= 10_00
        ? hp.priceKopecks
        : templateProd.variants[0]?.priceKopecks ?? 4_900_00;

    let compareAtPriceKopecks: number | undefined =
      typeof hp.compareAtPriceKopecks === "number" &&
      hp.compareAtPriceKopecks > priceKopecks
        ? hp.compareAtPriceKopecks
        : undefined;

    if (canonicalSlug === "camellia-demo" && !compareAtPriceKopecks) {
      compareAtPriceKopecks = Math.round((priceKopecks * 1.25) / 10000) * 10000;
      if (compareAtPriceKopecks <= priceKopecks) {
        compareAtPriceKopecks = priceKopecks + 1_500_00;
      }
    }

    const cleanTitle = (hp.title || cleanHandle).slice(0, 140);
    const skuCode = `HP-${shopifyKey.slice(0, 3).toUpperCase()}-${hpIdx + 1}`;
    hpIdx += 1;

    appendedHomepageProducts.push({
      handle: cleanHandle,
      title: cleanTitle,
      subtitle: `${templateProd.vendor} · оригинальная коллекция`,
      description: `${cleanTitle} — оригинальный товар из коллекции ${rawBlueprint.name} (${templateProd.vendor}). Доставка по всей России службами СДЭК, Ozon Доставка, Boxberry и Яндекс Доставка с официальным чеком 54-ФЗ.`,
      vendor: templateProd.vendor,
      productType: templateProd.productType,
      tags: [...templateProd.tags],
      collectionHandles: [
        colHandles[hpIdx % Math.max(1, colHandles.length)] ?? "all",
      ],
      images: dualImg(img1, img2, cleanTitle),
      options: [{ name: "Вариант", values: ["Стандартный"] }],
      attributes: { ...templateProd.attributes },
      variants: [
        {
          title: "Стандартный",
          sku: skuCode,
          optionValues: { Вариант: "Стандартный" },
          priceKopecks,
          ...(compareAtPriceKopecks ? { compareAtPriceKopecks } : {}),
          inventoryQty: 28,
          weightGrams: templateProd.variants[0]?.weightGrams ?? 500,
        },
      ],
    });
  }

  return {
    ...rawBlueprint,
    collections: mergedCollections,
    products: [...rewrittenExisting, ...appendedHomepageProducts],
  };
}

async function seedDemoStoreInTransaction(
  tx: DbExecutor,
  rawBlueprint: DemoStoreBlueprint,
  requestedSlug: string,
  passwordHash: string,
): Promise<void> {
  const blueprint = resolveMergedBlueprint(rawBlueprint);
  // Idempotent double-check inside transaction
  const [alreadyExists] = await tx
    .select({ id: stores.id })
    .from(stores)
    .where(eq(stores.slug, requestedSlug))
    .limit(1);

  if (alreadyExists) {
    return;
  }

  const ownerId = await ensureDemoSystemUser(tx, passwordHash);
  const now = new Date();
  const oneYearLater = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  const { store, subscription } = await provisionStore(tx, {
    ownerId,
    name: blueprint.name,
    slug: requestedSlug,
    description: blueprint.description,
    city: blueprint.city,
    contactEmail: blueprint.contactEmail,
    contactPhone: blueprint.contactPhone,
    themeCode: blueprint.themeCode,
    planCode: "grow",
    privateStore: false,
  });

  // Update store legal details, Telegram, and curated free-shipping threshold
  await tx
    .update(stores)
    .set({
      supportTelegram: blueprint.supportTelegram,
      legalName: blueprint.legalName,
      inn: blueprint.inn,
      ogrn: blueprint.ogrn,
      legalAddress: blueprint.legalAddress,
      settings: {
        ...store.settings,
        privateStore: false,
        freeShippingThresholdKopecks: blueprint.freeShippingThresholdKopecks,
        minOrderKopecks: 0,
        enableReviews: true,
        enablePromoCodes: true,
      },
      updatedAt: now,
    })
    .where(eq(stores.id, store.id));

  // Keep demo subscription active for 1 year so demo storefronts never expire
  await tx
    .update(subscriptions)
    .set({
      status: "active",
      currentPeriodStart: now,
      currentPeriodEnd: oneYearLater,
      updatedAt: now,
    })
    .where(eq(subscriptions.id, subscription.id));

  // Enable sandbox YooKassa alongside default Vitrina Pay, SBP, and COD
  await tx
    .update(paymentProviderConfigs)
    .set({ sortOrder: 4, updatedAt: now })
    .where(
      and(
        eq(paymentProviderConfigs.storeId, store.id),
        eq(paymentProviderConfigs.providerCode, "cod"),
      ),
    );

  await tx
    .insert(paymentProviderConfigs)
    .values({
      storeId: store.id,
      providerCode: "yookassa",
      displayName: PAYMENT_PROVIDERS_CATALOG.yookassa.shortName,
      isEnabled: true,
      isSandbox: true,
      fiscalProvider: "yookassa_54fz",
      taxSystem: "usn_income",
      defaultVatCode: 1,
      sortOrder: 3,
      settings: {},
    })
    .onConflictDoNothing();

  // Customize navigation menus (header, footer_shop, footer_info)
  const menuUpdates: ReadonlyArray<{
    location: "header" | "footer_shop" | "footer_info";
    items: StoreMenuItemJson[];
  }> = [
    { location: "header", items: blueprint.headerMenu },
    { location: "footer_shop", items: blueprint.footerShopMenu },
    { location: "footer_info", items: blueprint.footerInfoMenu },
  ];

  for (const menu of menuUpdates) {
    await tx
      .update(storeMenus)
      .set({ items: menu.items, updatedAt: now })
      .where(
        and(
          eq(storeMenus.storeId, store.id),
          eq(storeMenus.location, menu.location),
        ),
      );
  }

  // Enrich the "o-nas" brand story page
  await tx
    .update(storePages)
    .set({
      title: blueprint.aboutPageTitle,
      seoTitle: `${blueprint.aboutPageTitle} — ${blueprint.name}`,
      bodyMarkdown: blueprint.aboutPageMarkdown,
      updatedAt: now,
    })
    .where(
      and(eq(storePages.storeId, store.id), eq(storePages.slug, "o-nas")),
    );

  // Create unlimited DEMO10 (10% discount) promo code
  await tx.insert(promoCodes).values({
    storeId: store.id,
    code: "DEMO10",
    description: `Скидка 10% на демо-витрине ${blueprint.name}`,
    discountType: "percent",
    discountValue: 10,
    minOrderKopecks: 0,
    maxDiscountKopecks: null,
    maxUses: null,
    isActive: true,
  });

  // Insert collections and index by handle
  const insertedCollections = await tx
    .insert(collections)
    .values(
      blueprint.collections.map((col, idx) => ({
        storeId: store.id,
        handle: col.handle,
        title: col.title,
        description: col.description,
        imageUrl: col.imageUrl,
        sortOrder: idx,
        isPublished: true,
        seoTitle: `${col.title} — ${blueprint.name}`,
        seoDescription: col.description,
      })),
    )
    .returning();

  const collectionIdByHandle = new Map(
    insertedCollections.map((col) => [col.handle, col.id]),
  );

  // Pre-compute review stats per product handle
  const reviewsByHandle = new Map<string, DemoReviewSeed[]>();
  for (const rev of blueprint.reviews) {
    const list = reviewsByHandle.get(rev.productHandle);
    if (list) list.push(rev);
    else reviewsByHandle.set(rev.productHandle, [rev]);
  }

  const productIdByHandle = new Map<string, string>();
  const baseTimestampMs = now.getTime();

  // Insert products in deterministic descending timestamp order so featured & catalog sorting matches 1..N
  for (let pIdx = 0; pIdx < blueprint.products.length; pIdx += 1) {
    const prodSeed = blueprint.products[pIdx]!;
    const defaultVariant = prodSeed.variants[0]!;
    const prodReviews = reviewsByHandle.get(prodSeed.handle) ?? [];
    const reviewsCount = prodReviews.length;
    const ratingAvg =
      reviewsCount > 0
        ? Math.round(
            (prodReviews.reduce((s, r) => s + r.rating, 0) / reviewsCount) *
              100,
          ) / 100
        : 0;

    const itemCreatedAt = new Date(baseTimestampMs - pIdx * 60_000);

    const [insertedProduct] = await tx
      .insert(products)
      .values({
        storeId: store.id,
        handle: prodSeed.handle,
        title: prodSeed.title,
        subtitle: prodSeed.subtitle,
        description: prodSeed.description,
        status: "active",
        productType: prodSeed.productType,
        vendor: prodSeed.vendor,
        tags: prodSeed.tags,
        images: prodSeed.images,
        options: prodSeed.options,
        attributes: prodSeed.attributes,
        priceKopecks: defaultVariant.priceKopecks,
        compareAtPriceKopecks: defaultVariant.compareAtPriceKopecks ?? null,
        vatCode: 1,
        ratingAvg,
        reviewsCount,
        seoTitle: `${prodSeed.title} — купить в ${blueprint.name}`,
        seoDescription: prodSeed.subtitle,
        createdAt: itemCreatedAt,
        updatedAt: itemCreatedAt,
      })
      .returning({ id: products.id });

    if (!insertedProduct) {
      throw new Error(`Не удалось создать демо-товар ${prodSeed.handle}.`);
    }

    productIdByHandle.set(prodSeed.handle, insertedProduct.id);

    await tx.insert(productVariants).values(
      prodSeed.variants.map((v, vIdx) => ({
        storeId: store.id,
        productId: insertedProduct.id,
        title: v.title,
        sku: v.sku,
        optionValues: v.optionValues,
        priceKopecks: v.priceKopecks,
        compareAtPriceKopecks: v.compareAtPriceKopecks ?? null,
        inventoryQty: v.inventoryQty ?? 25,
        trackInventory: true,
        weightGrams: v.weightGrams ?? 450,
        imageUrl: v.imageUrl ?? null,
        position: vIdx,
        isDefault: vIdx === 0,
      })),
    );

    const colLinks = prodSeed.collectionHandles
      .map((handle) => collectionIdByHandle.get(handle))
      .filter((colId): colId is string => Boolean(colId));

    if (colLinks.length > 0) {
      await tx.insert(productCollections).values(
        colLinks.map((collectionId) => ({
          storeId: store.id,
          productId: insertedProduct.id,
          collectionId,
          position: pIdx,
        })),
      );
    }
  }

  // Insert verified customer reviews
  if (blueprint.reviews.length > 0) {
    const reviewValues = blueprint.reviews
      .map((rev, rIdx) => {
        const productId = productIdByHandle.get(rev.productHandle);
        if (!productId) return null;
        const reviewTime = new Date(
          baseTimestampMs - (rIdx + 1) * 24 * 60 * 60 * 1000,
        );
        return {
          storeId: store.id,
          productId,
          authorName: rev.authorName,
          authorCity: rev.authorCity,
          rating: rev.rating,
          title: rev.title,
          body: rev.body,
          isVerifiedPurchase: true,
          isPublished: true,
          merchantReply: rev.merchantReply ?? null,
          repliedAt: rev.merchantReply ? reviewTime : null,
          createdAt: reviewTime,
          updatedAt: reviewTime,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (reviewValues.length > 0) {
      await tx.insert(productReviews).values(reviewValues);
    }
  }
}

/**
 * Lazily and idempotently provisions any canonical (`creative-demo`, `camellia-demo`,
 * `bass-demo`, `nuxio-demo`, `blaze-demo`) or legacy alias (`dawn-demo`, `sense-demo`,
 * `warehouse-demo`, `prestige-demo`, `impulse-demo`) demo storefront on first request.
 * Safe under concurrent `Promise.all` requests across the same or multiple demo slugs.
 */
export async function ensureDemoStoreProvisioned(slug: string): Promise<void> {
  const cleanSlug = slug.trim().toLowerCase();
  const themeCode = getDemoThemeBySlug(cleanSlug);
  if (!themeCode) {
    return;
  }

  const blueprint = DEMO_BLUEPRINTS_BY_THEME[themeCode];
  if (!blueprint) {
    return;
  }

  const existingInFlight = inFlightBySlug.get(cleanSlug);
  if (existingInFlight) {
    await existingInFlight;
    return;
  }

  const promise = (async () => {
    const db = await getDb();
    const [existing] = await db
      .select({ id: stores.id })
      .from(stores)
      .where(eq(stores.slug, cleanSlug))
      .limit(1);

    if (existing) {
      return;
    }

    const passwordHash = await getDemoSystemPasswordHash();

    await enqueueSerialProvision(async () => {
      const currentDb = await getDb();
      const [recheck] = await currentDb
        .select({ id: stores.id })
        .from(stores)
        .where(eq(stores.slug, cleanSlug))
        .limit(1);

      if (recheck) {
        return;
      }

      await currentDb.transaction(async (tx) => {
        await seedDemoStoreInTransaction(
          tx,
          blueprint,
          cleanSlug,
          passwordHash,
        );
      });
    });
  })().finally(() => {
    inFlightBySlug.delete(cleanSlug);
  });

  inFlightBySlug.set(cleanSlug, promise);
  await promise;
}
