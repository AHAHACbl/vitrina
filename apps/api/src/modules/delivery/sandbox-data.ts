import { randomInt } from "node:crypto";
import {
  findRussianCity,
  RUSSIAN_CITIES,
  type DeliveryMode,
  type DeliveryProviderCode,
  type DeliveryTariff,
  type PickupPoint,
  type RussianCity,
} from "@vitrina/shared";
import type { CarrierAdapterConfig } from "./types.js";

const DEFAULT_CITY: RussianCity = RUSSIAN_CITIES[0] ?? {
  code: "moscow",
  name: "Москва",
  region: "г. Москва",
  federalDistrict: "Центральный",
  kladrCode: "7700000000000",
  fiasId: "0c5b2444-70a0-4932-980c-b4dc0d3f02b5",
  cdekCityCode: 44,
  lat: 55.7558,
  lng: 37.6173,
  postalPrefix: "101",
  timezone: "Europe/Moscow",
  distanceFromMoscowKm: 0,
};

/**
 * Authentic Russian street names for all 28 cities in `RUSSIAN_CITIES`.
 */
const CITY_STREETS: Readonly<Record<string, readonly string[]>> = {
  moscow: [
    "ул. Тверская",
    "ул. Пятницкая",
    "Ленинградский проспект",
    "Кутузовский проспект",
    "ул. Покровка",
    "проспект Мира",
    "ул. Профсоюзная",
    "ул. Большая Дмитровка",
    "Варшавское шоссе",
    "ул. Маросейка",
  ],
  "saint-petersburg": [
    "Невский проспект",
    "Лиговский проспект",
    "Московский проспект",
    "Большой проспект П.С.",
    "Каменноостровский проспект",
    "ул. Рубинштейна",
    "ул. Садовая",
    "проспект Просвещения",
    "Комендантский проспект",
    "ул. Восстания",
  ],
  novosibirsk: [
    "Красный проспект",
    "ул. Ленина",
    "Вокзальная магистраль",
    "ул. Гоголя",
    "ул. Кирова",
    "проспект Карла Маркса",
    "ул. Дуси Ковальчук",
    "ул. Богдана Хмельницкого",
  ],
  yekaterinburg: [
    "проспект Ленина",
    "ул. Малышева",
    "ул. Вайнера",
    "ул. 8 Марта",
    "ул. Белинского",
    "ул. Луначарского",
    "ул. Щорса",
    "ул. Уральская",
  ],
  kazan: [
    "ул. Баумана",
    "ул. Пушкина",
    "проспект Ямашева",
    "ул. Декабристов",
    "проспект Победы",
    "ул. Чистопольская",
    "ул. Татарстан",
    "ул. Вишневского",
  ],
  "nizhny-novgorod": [
    "ул. Большая Покровская",
    "ул. Рождественская",
    "проспект Гагарина",
    "ул. Белинского",
    "Московское шоссе",
    "проспект Ленина",
    "ул. Коминтерна",
    "ул. Ванеева",
  ],
  chelyabinsk: [
    "проспект Ленина",
    "ул. Кирова",
    "ул. Труда",
    "Комсомольский проспект",
    "ул. Энгельса",
    "ул. Гагарина",
    "проспект Победы",
    "ул. Молодогвардейцев",
  ],
  krasnoyarsk: [
    "проспект Мира",
    "ул. Карла Маркса",
    "ул. Ленина",
    "проспект имени газеты Красноярский Рабочий",
    "ул. Взлётная",
    "ул. 9 Мая",
    "ул. Копылова",
    "ул. Партизана Железняка",
  ],
  samara: [
    "ул. Куйбышева",
    "Московское шоссе",
    "ул. Ново-Садовая",
    "ул. Ленинградская",
    "ул. Самарская",
    "проспект Кирова",
    "ул. Стара Загора",
    "ул. Гагарина",
  ],
  ufa: [
    "проспект Октября",
    "ул. Ленина",
    "ул. Карла Маркса",
    "ул. Менделеева",
    "ул. Первомайская",
    "ул. Айская",
    "ул. Комсомольская",
    "ул. Бакалинская",
  ],
  "rostov-na-donu": [
    "ул. Большая Садовая",
    "проспект Ворошиловский",
    "проспект Будённовский",
    "ул. Пушкинская",
    "проспект Стачки",
    "проспект Михаила Нагибина",
    "ул. Красноармейская",
    "ул. Зорге",
  ],
  omsk: [
    "ул. Ленина",
    "проспект Карла Маркса",
    "проспект Мира",
    "ул. Красный Путь",
    "ул. 70 лет Октября",
    "ул. Герцена",
    "ул. Масленникова",
    "ул. Богдана Хмельницкого",
  ],
  krasnodar: [
    "ул. Красная",
    "ул. Северная",
    "ул. Ставропольская",
    "ул. Красных Партизан",
    "ул. Дзержинского",
    "ул. 40-летия Победы",
    "ул. Тургенева",
    "ул. Зиповская",
  ],
  voronezh: [
    "проспект Революции",
    "ул. Плехановская",
    "Московский проспект",
    "ул. Кольцовская",
    "Ленинский проспект",
    "ул. Лизюкова",
    "ул. Кирова",
    "ул. 20-летия Октября",
  ],
  perm: [
    "Комсомольский проспект",
    "ул. Ленина",
    "ул. Сибирская",
    "ул. Куйбышева",
    "ул. Мира",
    "ул. Пушкина",
    "ул. Революции",
    "шоссе Космонавтов",
  ],
  volgograd: [
    "проспект имени В.И. Ленина",
    "ул. Рабоче-Крестьянская",
    "ул. Мира",
    "проспект Маршала Жукова",
    "ул. Комсомольская",
    "ул. 64-й Армии",
    "ул. Ерёменко",
    "ул. Рокоссовского",
  ],
  saratov: [
    "проспект Столыпина",
    "ул. Московская",
    "ул. Чапаева",
    "ул. Чернышевского",
    "ул. Астраханская",
    "проспект 50 лет Октября",
    "ул. Тархова",
    "ул. Рахова",
  ],
  tyumen: [
    "ул. Республики",
    "ул. Ленина",
    "ул. Мельникайте",
    "ул. Пермякова",
    "ул. Широтная",
    "ул. 50 лет Октября",
    "ул. Максима Горького",
    "ул. Профсоюзная",
  ],
  tolyatti: [
    "ул. Революционная",
    "ул. Дзержинского",
    "ул. Карла Маркса",
    "Ленинский проспект",
    "ул. Юбилейная",
    "ул. Мира",
    "ул. 40 лет Победы",
    "проспект Степана Разина",
  ],
  barnaul: [
    "проспект Ленина",
    "Павловский тракт",
    "ул. Попова",
    "проспект Красноармейский",
    "ул. Антона Петрова",
    "ул. Малахова",
    "ул. Молодёжная",
    "ул. Балтийская",
  ],
  izhevsk: [
    "ул. Пушкинская",
    "ул. Удмуртская",
    "ул. Кирова",
    "ул. Максима Горького",
    "ул. Ленина",
    "ул. 10 лет Октября",
    "ул. Клубная",
    "ул. Молодёжная",
  ],
  makhachkala: [
    "проспект Расула Гамзатова",
    "проспект Имама Шамиля",
    "ул. Ярагского",
    "ул. Дахадаева",
    "проспект Акушинского",
    "ул. Гагарина",
    "ул. Абубакарова",
    "проспект Петра Первого",
  ],
  khabarovsk: [
    "ул. Муравьёва-Амурского",
    "ул. Карла Маркса",
    "ул. Ленина",
    "Амурский бульвар",
    "ул. Краснореченская",
    "ул. Тихоокеанская",
    "ул. Серышева",
    "ул. Большая",
  ],
  ulyanovsk: [
    "ул. Гончарова",
    "проспект Нариманова",
    "ул. Карла Маркса",
    "проспект Ульяновский",
    "Московское шоссе",
    "ул. Минаева",
    "проспект Ленинского Комсомола",
    "ул. Рябикова",
  ],
  irkutsk: [
    "ул. Карла Маркса",
    "ул. Ленина",
    "ул. Байкальская",
    "ул. Лермонтова",
    "ул. Советская",
    "ул. Декабрьских Событий",
    "ул. Трактовая",
    "ул. Сергеева",
  ],
  vladivostok: [
    "ул. Светланская",
    "Океанский проспект",
    "ул. Алеутская",
    "проспект 100-летия Владивостока",
    "ул. Русская",
    "ул. Некрасовская",
    "Партизанский проспект",
    "ул. Луговая",
  ],
  kaliningrad: [
    "Ленинский проспект",
    "проспект Мира",
    "Московский проспект",
    "ул. Черняховского",
    "Советский проспект",
    "ул. Александра Невского",
    "ул. Горького",
    "ул. Киевская",
  ],
  sochi: [
    "Курортный проспект",
    "ул. Навагинская",
    "ул. Донская",
    "ул. Московская",
    "ул. Ленина (Адлер)",
    "ул. Виноградная",
    "ул. Конституции СССР",
    "ул. Гагарина",
  ],
};

const FALLBACK_STREETS: readonly string[] = [
  "ул. Ленина",
  "проспект Мира",
  "ул. Советская",
  "ул. Пушкина",
  "ул. Гагарина",
  "ул. Кирова",
  "ул. Центральная",
  "ул. Первомайская",
];

const LANDMARK_HINTS: readonly string[] = [
  "ТЦ «Галерея»",
  "ТЦ «Мегаполис»",
  "БЦ «Северный»",
  "ЖК «Центральный»",
  "ТРК «Атриум»",
  "у метро / центральной площади",
  "вход со стороны проспекта",
  "1 этаж, отдельный вход",
];

/**
 * Deterministic 32-bit FNV-1a hash for reproducible sandbox PVZ generation.
 */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Resolves a Russian city by code, exact name, prefix, or substring.
 * Falls back gracefully to a synthetic city derived from Москва if unknown.
 */
export function resolveRussianCity(queryOrCode: string): RussianCity {
  const trimmed = queryOrCode.trim();
  if (!trimmed) {
    return DEFAULT_CITY;
  }

  const direct = findRussianCity(trimmed);
  if (direct) {
    return direct;
  }

  const lower = trimmed.toLowerCase();
  const fuzzy = RUSSIAN_CITIES.find(
    (city) =>
      city.name.toLowerCase().includes(lower) ||
      lower.includes(city.name.toLowerCase()) ||
      city.region.toLowerCase().includes(lower),
  );
  if (fuzzy) {
    return fuzzy;
  }

  // Deterministic fallback for arbitrary Russian town names not in the 28-city table
  const h = hashString(lower);
  const latOffset = ((h % 1400) - 700) / 100;
  const lngOffset = (((h >>> 8) % 2400) - 800) / 100;
  return {
    code: `city-${(h % 9000) + 1000}`,
    name: trimmed,
    region: trimmed,
    federalDistrict: "Центральный",
    kladrCode: "7700000000000",
    fiasId: "0c5b2444-70a0-4932-980c-b4dc0d3f02b5",
    cdekCityCode: 44,
    lat: Number((55.75 + latOffset * 0.4).toFixed(4)),
    lng: Number((37.62 + lngOffset * 0.5).toFixed(4)),
    postalPrefix: String(140 + (h % 550)),
    timezone: "Europe/Moscow",
    distanceFromMoscowKm: 350 + (h % 1800),
  };
}

export function isSameCity(cityA: string, cityB: string): boolean {
  const a = resolveRussianCity(cityA);
  const b = resolveRussianCity(cityB);
  return a.code === b.code || a.name.toLowerCase() === b.name.toLowerCase();
}

/**
 * Haversine spherical distance in km between two cities, scaled by Russian road factor (1.18).
 */
export function calculateDistanceKm(from: RussianCity, to: RussianCity): number {
  if (from.code === to.code) {
    return 0;
  }

  const toRad = (deg: number): number => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const airKm = earthRadiusKm * c;
  return Math.max(25, Math.round(airKm * 1.18));
}

/**
 * Volumetric weight in grams: (L_mm * W_mm * H_mm) / 5000 === (L_cm * W_cm * H_cm / 5000) * 1000.
 */
export function calculateVolumetricWeightGrams(
  lengthMm: number,
  widthMm: number,
  heightMm: number,
): number {
  const safeL = Math.max(10, lengthMm);
  const safeW = Math.max(10, widthMm);
  const safeH = Math.max(10, heightMm);
  return Math.ceil((safeL * safeW * safeH) / 5000);
}

export function calculateBillableWeightGrams(
  weightGrams: number,
  lengthMm: number,
  widthMm: number,
  heightMm: number,
): number {
  const actual = Math.max(50, Math.round(weightGrams));
  const volumetric = calculateVolumetricWeightGrams(lengthMm, widthMm, heightMm);
  return Math.max(actual, volumetric);
}

/**
 * Rounds kopecks to clean 10-ruble increments (e.g. 28940 -> 29000 = 290 ₽).
 */
export function roundPriceKopecks(kopecks: number): number {
  if (kopecks <= 0) {
    return 0;
  }
  return Math.max(9_000, Math.round(kopecks / 1_000) * 1_000);
}

export function estimateTransitDays(
  distanceKm: number,
  tier: "express" | "standard" | "economy",
): { minDays: number; maxDays: number } {
  if (distanceKm === 0) {
    if (tier === "express") {
      return { minDays: 0, maxDays: 1 };
    }
    if (tier === "standard") {
      return { minDays: 1, maxDays: 2 };
    }
    return { minDays: 2, maxDays: 3 };
  }

  if (tier === "express") {
    if (distanceKm <= 800) return { minDays: 1, maxDays: 2 };
    if (distanceKm <= 2000) return { minDays: 2, maxDays: 3 };
    if (distanceKm <= 4500) return { minDays: 3, maxDays: 5 };
    return { minDays: 4, maxDays: 6 };
  }

  if (tier === "standard") {
    if (distanceKm <= 600) return { minDays: 2, maxDays: 3 };
    if (distanceKm <= 1500) return { minDays: 3, maxDays: 4 };
    if (distanceKm <= 3500) return { minDays: 4, maxDays: 6 };
    if (distanceKm <= 6000) return { minDays: 6, maxDays: 8 };
    return { minDays: 7, maxDays: 10 };
  }

  // economy
  if (distanceKm <= 600) return { minDays: 3, maxDays: 5 };
  if (distanceKm <= 1500) return { minDays: 4, maxDays: 6 };
  if (distanceKm <= 3500) return { minDays: 6, maxDays: 9 };
  if (distanceKm <= 6000) return { minDays: 8, maxDays: 12 };
  return { minDays: 10, maxDays: 15 };
}

/**
 * Applies store-level handling fee, free-shipping threshold, ETA offset, and enabledModes filter.
 */
export function applyMerchantPricingRules(
  tariffs: DeliveryTariff[],
  config: CarrierAdapterConfig,
  subtotalKopecks: number,
  requestedMode?: DeliveryMode,
): DeliveryTariff[] {
  const enabledModes = config.settings.enabledModes;
  const hasEnabledFilter = Array.isArray(enabledModes) && enabledModes.length > 0;
  const freeFrom =
    typeof config.freeShippingFromKopecks === "number" &&
    config.freeShippingFromKopecks >= 0
      ? config.freeShippingFromKopecks
      : null;
  const handling = Math.max(0, config.handlingFeeKopecks);
  const etaOffset = Math.max(0, config.etaOffsetDays);

  const result: DeliveryTariff[] = [];

  for (const tariff of tariffs) {
    if (requestedMode && tariff.mode !== requestedMode) {
      continue;
    }
    if (hasEnabledFilter && enabledModes && !enabledModes.includes(tariff.mode)) {
      continue;
    }

    const baseWithHandling =
      tariff.mode === "pickup" ? tariff.basePriceKopecks : tariff.basePriceKopecks + handling;
    const isFree =
      baseWithHandling === 0 || (freeFrom !== null && subtotalKopecks >= freeFrom);

    result.push({
      ...tariff,
      basePriceKopecks: baseWithHandling,
      priceKopecks: isFree ? 0 : baseWithHandling,
      freeFromKopecks: tariff.mode === "pickup" ? 0 : freeFrom,
      etaMinDays: tariff.etaMinDays + etaOffset,
      etaMaxDays: tariff.etaMaxDays + etaOffset,
    });
  }

  return result;
}

export function addDaysFromNow(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + Math.max(0, Math.round(days)));
  return date;
}

export function generateTrackingCode(prefix: string, seed: string): string {
  const h = hashString(`${prefix}:${seed}:${Date.now()}`);
  const rand = randomInt(100_000, 999_999);
  const tail = String((h % 9_000) + 1_000);
  return `${prefix}${tail}${rand}`;
}

/**
 * Generates an authentic 14-digit Russian Post RPO barcode with official modulo-10 checksum.
 * Example: "80085192340127".
 */
export function generateRussianPostRpo(fromCity: RussianCity, seed: string): string {
  const prefix = fromCity.postalPrefix.padStart(3, "1").slice(0, 3);
  const h = hashString(`rpo:${seed}:${Date.now()}`);
  const branch = String((h % 890) + 100);
  const monthPart = String(randomInt(10, 99));
  const seqPart = String(randomInt(10_000, 99_999));
  const first13 = `${prefix}${branch}${monthPart}${seqPart}`;

  let oddSum = 0;
  let evenSum = 0;
  for (let i = 0; i < 13; i += 1) {
    const digit = Number(first13[i] ?? "0");
    if ((i + 1) % 2 === 1) {
      oddSum += digit;
    } else {
      evenSum += digit;
    }
  }
  const controlDigit = (10 - ((oddSum * 3 + evenSum) % 10)) % 10;
  return `${first13}${controlDigit}`;
}

interface PvzBlueprint {
  codePrefix: string;
  count: number;
  buildPoint: (params: {
    index: number;
    city: RussianCity;
    street: string;
    building: string;
    landmark: string;
    lat: number;
    lng: number;
    seed: number;
  }) => PickupPoint;
}

function buildCityCodeShort(city: RussianCity): string {
  const map: Record<string, string> = {
    moscow: "MSK",
    "saint-petersburg": "SPB",
    novosibirsk: "NSK",
    yekaterinburg: "EKB",
    kazan: "KZN",
    "nizhny-novgorod": "NNV",
    chelyabinsk: "CHL",
    krasnoyarsk: "KRS",
    samara: "SMR",
    ufa: "UFA",
    "rostov-na-donu": "RND",
    omsk: "OMS",
    krasnodar: "KRD",
    voronezh: "VRN",
    perm: "PRM",
    volgograd: "VLG",
    saratov: "SRT",
    tyumen: "TMN",
    tolyatti: "TLT",
    barnaul: "BRN",
    izhevsk: "IZH",
    makhachkala: "MKH",
    khabarovsk: "KHV",
    ulyanovsk: "ULN",
    irkutsk: "IRK",
    vladivostok: "VVO",
    kaliningrad: "KGD",
    sochi: "SOC",
  };
  return map[city.code] ?? city.code.slice(0, 3).toUpperCase();
}

function formatBuilding(seed: number): string {
  const house = (seed % 140) + 1;
  const mod = seed % 5;
  if (mod === 0) return `д. ${house}, к. ${(seed % 3) + 1}`;
  if (mod === 1) return `д. ${house}, стр. ${(seed % 2) + 1}`;
  if (mod === 2) return `д. ${house}А`;
  return `д. ${house}`;
}

function formatCarrierPhone(providerCode: DeliveryProviderCode, seed: number): string {
  const p1 = 100 + (seed % 899);
  const p2 = 10 + ((seed >>> 4) % 89);
  const p3 = 10 + ((seed >>> 8) % 89);
  switch (providerCode) {
    case "ozon_delivery":
      return `+7 (800) 234-${p2}-${p3}`;
    case "cdek":
      return `+7 (800) 250-${p2}-${p3}`;
    case "yandex_delivery":
      return `+7 (800) 600-${p2}-${p3}`;
    case "boxberry":
      return `+7 (800) 222-${p2}-${p3}`;
    case "fivepost":
      return `+7 (800) 555-${p2}-${p3}`;
    case "russian_post":
      return `+7 (800) 100-${p2}-${p3}`;
    case "custom_pickup":
      return `+7 (495) ${p1}-${p2}-${p3}`;
  }
}

const PVZ_BLUEPRINTS: Readonly<
  Record<Exclude<DeliveryProviderCode, "custom_pickup">, PvzBlueprint>
> = {
  ozon_delivery: {
    codePrefix: "OZ",
    count: 6,
    buildPoint: ({ index, city, street, building, landmark, lat, lng, seed }) => {
      const cityShort = buildCityCodeShort(city);
      const isPostamat = index >= 4;
      const num = String((seed % 890) + 101);
      const code = isPostamat
        ? `OZ-${cityShort}-PM${index - 3}${num.slice(0, 2)}`
        : `OZ-${cityShort}-${num}`;
      return {
        id: `ozon_${city.code}_${index + 1}`,
        providerCode: "ozon_delivery",
        code,
        name: isPostamat
          ? `Постамат Ozon Box №${num} (${landmark})`
          : `ПВЗ Ozon — ${street}, ${building}`,
        city: city.name,
        cityCode: city.code,
        address: `г. ${city.name}, ${street}, ${building} (${landmark})`,
        lat,
        lng,
        workHours: isPostamat ? "Ежедневно 08:00–23:00" : "Ежедневно 09:00–21:00",
        phone: formatCarrierPhone("ozon_delivery", seed),
        maxWeightGrams: isPostamat ? 15_000 : 25_000,
        hasFittingRoom: !isPostamat,
        acceptsCard: true,
        acceptsCash: false,
        type: isPostamat ? "postamat" : "pvz",
      };
    },
  },
  cdek: {
    codePrefix: "CDEK",
    count: 5,
    buildPoint: ({ index, city, street, building, landmark, lat, lng, seed }) => {
      const cityShort = buildCityCodeShort(city);
      const isPostamat = index === 4;
      const num = String(10 + (seed % 280));
      const code = isPostamat ? `${cityShort}P${num}` : `${cityShort}${num}`;
      return {
        id: `cdek_${city.code}_${index + 1}`,
        providerCode: "cdek",
        code,
        name: isPostamat
          ? `Постамат СДЭК Omni (${street})`
          : `ПВЗ СДЭК ${code} — ${street}`,
        city: city.name,
        cityCode: city.code,
        address: `г. ${city.name}, ${street}, ${building}, ${landmark}`,
        lat,
        lng,
        workHours: isPostamat
          ? "Ежедневно 08:00–22:00"
          : "Пн–Пт 09:00–20:00, Сб–Вс 10:00–18:00",
        phone: formatCarrierPhone("cdek", seed),
        maxWeightGrams: isPostamat ? 15_000 : 35_000,
        hasFittingRoom: !isPostamat,
        acceptsCard: true,
        acceptsCash: !isPostamat,
        type: isPostamat ? "postamat" : "pvz",
      };
    },
  },
  yandex_delivery: {
    codePrefix: "YD",
    count: 5,
    buildPoint: ({ index, city, street, building, landmark, lat, lng, seed }) => {
      const cityShort = buildCityCodeShort(city);
      const num = String((seed % 790) + 201);
      const code = `YM-${cityShort}-${num}`;
      return {
        id: `yandex_${city.code}_${index + 1}`,
        providerCode: "yandex_delivery",
        code,
        name: `ПВЗ Яндекс Маркета — ${street}, ${building}`,
        city: city.name,
        cityCode: city.code,
        address: `г. ${city.name}, ${street}, ${building} (${landmark})`,
        lat,
        lng,
        workHours: "Ежедневно 09:00–21:00",
        phone: formatCarrierPhone("yandex_delivery", seed),
        maxWeightGrams: 30_000,
        hasFittingRoom: index < 3,
        acceptsCard: true,
        acceptsCash: index < 2,
        type: "pvz",
      };
    },
  },
  boxberry: {
    codePrefix: "BB",
    count: 5,
    buildPoint: ({ index, city, street, building, landmark, lat, lng, seed }) => {
      const cityShort = buildCityCodeShort(city);
      const branchCode = `${city.postalPrefix.slice(0, 2)}${(seed % 89) + 10}${index + 1}`;
      const code = `BB-${cityShort}-${branchCode}`;
      return {
        id: `boxberry_${city.code}_${index + 1}`,
        providerCode: "boxberry",
        code,
        name: `Отделение Boxberry №${branchCode} — ${street}`,
        city: city.name,
        cityCode: city.code,
        address: `г. ${city.name}, ${street}, ${building} (${landmark})`,
        lat,
        lng,
        workHours:
          index % 2 === 0
            ? "Пн–Пт 10:00–20:00, Сб–Вс 10:00–18:00"
            : "Ежедневно 09:00–21:00",
        phone: formatCarrierPhone("boxberry", seed),
        maxWeightGrams: 15_000,
        hasFittingRoom: false,
        acceptsCard: true,
        acceptsCash: true,
        type: "pvz",
      };
    },
  },
  fivepost: {
    codePrefix: "5P",
    count: 5,
    buildPoint: ({ index, city, street, building, lat, lng, seed }) => {
      const cityShort = buildCityCodeShort(city);
      const isPerekrestok = index >= 3;
      const isCashdesk = index === 2 || index === 4;
      const storeNum = String((seed % 8999) + 1000);
      const brand = isPerekrestok ? "Перекрёсток" : "Пятёрочка";
      const code = `5P-${cityShort}-${storeNum}`;
      return {
        id: `fivepost_${city.code}_${index + 1}`,
        providerCode: "fivepost",
        code,
        name: isCashdesk
          ? `5Post Касса «${brand}» №${storeNum} — ${street}`
          : `5Post Постамат «${brand}» №${storeNum} — ${street}`,
        city: city.name,
        cityCode: city.code,
        address: `г. ${city.name}, ${street}, ${building} (магазин «${brand}»)`,
        lat,
        lng,
        workHours: isPerekrestok ? "Ежедневно 08:00–23:00" : "Ежедневно 08:00–22:00",
        phone: formatCarrierPhone("fivepost", seed),
        maxWeightGrams: 15_000,
        hasFittingRoom: false,
        acceptsCard: true,
        acceptsCash: isCashdesk,
        type: isCashdesk ? "pvz" : "postamat",
      };
    },
  },
  russian_post: {
    codePrefix: "RP",
    count: 5,
    buildPoint: ({ index, city, street, building, lat, lng, seed }) => {
      const suffix = String(100 + ((index * 137 + (seed % 70)) % 880)).padStart(3, "0");
      const postalCode = `${city.postalPrefix}${suffix}`;
      return {
        id: `rpost_${city.code}_${postalCode}`,
        providerCode: "russian_post",
        code: postalCode,
        name: `Отделение Почты России ${postalCode}`,
        city: city.name,
        cityCode: city.code,
        address: `${postalCode}, г. ${city.name}, ${street}, ${building}`,
        lat,
        lng,
        workHours:
          index === 0
            ? "Пн–Пт 08:00–20:00, Сб 09:00–18:00, Вс 09:00–14:00"
            : "Пн–Пт 09:00–20:00, Сб 09:00–18:00, Вс — выходной",
        phone: formatCarrierPhone("russian_post", seed),
        maxWeightGrams: 20_000,
        hasFittingRoom: false,
        acceptsCard: true,
        acceptsCash: true,
        type: "post_office",
      };
    },
  },
};

function matchesMode(point: PickupPoint, mode?: DeliveryMode): boolean {
  if (!mode) {
    return true;
  }
  if (mode === "courier") {
    return false;
  }
  if (mode === "pickup") {
    return point.type === "store";
  }
  return point.type === mode;
}

export function filterPickupPoints(
  points: PickupPoint[],
  search?: string,
  mode?: DeliveryMode,
): PickupPoint[] {
  const query = search?.trim().toLowerCase() ?? "";
  return points.filter((point) => {
    if (!matchesMode(point, mode)) {
      return false;
    }
    if (!query) {
      return true;
    }
    return (
      point.name.toLowerCase().includes(query) ||
      point.address.toLowerCase().includes(query) ||
      point.code.toLowerCase().includes(query) ||
      point.city.toLowerCase().includes(query)
    );
  });
}

/**
 * Generates deterministic, realistic Russian pickup points clustered around the city's GPS coordinates.
 */
export function generateSandboxPickupPoints(
  providerCode: Exclude<DeliveryProviderCode, "custom_pickup">,
  cityInput: string,
  options: { search?: string; mode?: DeliveryMode } = {},
): PickupPoint[] {
  const city = resolveRussianCity(cityInput);
  const blueprint = PVZ_BLUEPRINTS[providerCode];
  const streets = CITY_STREETS[city.code] ?? FALLBACK_STREETS;

  const providerHash = hashString(providerCode);
  const points: PickupPoint[] = [];

  for (let i = 0; i < blueprint.count; i += 1) {
    const seed = hashString(`${providerCode}:${city.code}:${i}`);
    const streetIndex = (i + (providerHash % streets.length)) % streets.length;
    const street = streets[streetIndex] ?? FALLBACK_STREETS[i % FALLBACK_STREETS.length] ?? "ул. Ленина";
    const building = formatBuilding(seed);
    const landmark = LANDMARK_HINTS[seed % LANDMARK_HINTS.length] ?? "1 этаж";

    // Distribute pins smoothly around city center in distinct compass angles (~1.2–4.8 km radius)
    const angle = ((i * 2 * Math.PI) / blueprint.count) + ((providerHash % 60) * Math.PI) / 180;
    const radiusDeg = 0.014 + ((seed % 34) / 1000);
    const lat = Number((city.lat + Math.sin(angle) * radiusDeg).toFixed(5));
    const lng = Number((city.lng + Math.cos(angle) * radiusDeg * 1.45).toFixed(5));

    points.push(
      blueprint.buildPoint({
        index: i,
        city,
        street,
        building,
        landmark,
        lat,
        lng,
        seed,
      }),
    );
  }

  return filterPickupPoints(points, options.search, options.mode);
}
