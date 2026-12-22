import { z } from "zod";

export const DELIVERY_PROVIDER_CODES = [
  "ozon_delivery",
  "cdek",
  "yandex_delivery",
  "boxberry",
  "fivepost",
  "russian_post",
  "custom_pickup",
] as const;
export type DeliveryProviderCode = (typeof DELIVERY_PROVIDER_CODES)[number];
export const deliveryProviderCodeSchema = z.enum(DELIVERY_PROVIDER_CODES);

export const DELIVERY_MODES = [
  "pvz",
  "courier",
  "postamat",
  "post_office",
  "pickup",
] as const;
export type DeliveryMode = (typeof DELIVERY_MODES)[number];
export const deliveryModeSchema = z.enum(DELIVERY_MODES);

export const DELIVERY_MODE_LABELS_RU: Readonly<Record<DeliveryMode, string>> = {
  pvz: "Пункт выдачи заказов (ПВЗ)",
  courier: "Курьером до двери",
  postamat: "Постамат",
  post_office: "Отделение Почты России",
  pickup: "Самовывоз из магазина",
};

export const SHIPMENT_STATUSES = [
  "draft",
  "created",
  "awaiting_pickup",
  "in_transit",
  "arrived_at_pvz",
  "out_for_delivery",
  "delivered",
  "returned",
  "cancelled",
  "failed",
] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];
export const shipmentStatusSchema = z.enum(SHIPMENT_STATUSES);

export const SHIPMENT_STATUS_LABELS_RU: Readonly<Record<ShipmentStatus, string>> = {
  draft: "Черновик",
  created: "Накладная создана",
  awaiting_pickup: "Ожидает передачи перевозчику",
  in_transit: "В пути",
  arrived_at_pvz: "Прибыл в пункт выдачи",
  out_for_delivery: "Передан курьеру",
  delivered: "Вручён получателю",
  returned: "Возврат отправителю",
  cancelled: "Отменён",
  failed: "Ошибка доставки",
};

export const deliveryTariffSchema = z.object({
  providerCode: deliveryProviderCodeSchema,
  providerName: z.string().min(1),
  tariffCode: z.string().min(1),
  tariffName: z.string().min(1),
  mode: deliveryModeSchema,
  /** Final calculated delivery cost in integer kopecks (0 if free threshold met). */
  priceKopecks: z.number().int().min(0),
  /** Original delivery cost before free-shipping promo/threshold. */
  basePriceKopecks: z.number().int().min(0),
  freeFromKopecks: z.number().int().min(0).nullable(),
  etaMinDays: z.number().int().min(0),
  etaMaxDays: z.number().int().min(0),
  codSupported: z.boolean(),
  fittingSupported: z.boolean(),
  maxWeightGrams: z.number().int().positive(),
  description: z.string().optional(),
});
export type DeliveryTariff = z.infer<typeof deliveryTariffSchema>;

export const pickupPointSchema = z.object({
  id: z.string().min(1),
  providerCode: deliveryProviderCodeSchema,
  code: z.string().min(1),
  name: z.string().min(1),
  city: z.string().min(1),
  cityCode: z.string().min(1),
  address: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
  workHours: z.string().min(1),
  phone: z.string().optional(),
  maxWeightGrams: z.number().int().positive(),
  hasFittingRoom: z.boolean(),
  acceptsCard: z.boolean(),
  acceptsCash: z.boolean(),
  type: z.enum(["pvz", "postamat", "post_office", "store"]),
});
export type PickupPoint = z.infer<typeof pickupPointSchema>;

export interface DeliveryCredentialField {
  key: string;
  label: string;
  placeholder: string;
  secret: boolean;
  required: boolean;
}

export interface DeliveryProviderMeta {
  code: DeliveryProviderCode;
  name: string;
  shortName: string;
  description: string;
  supportedModes: readonly DeliveryMode[];
  supportsSandbox: boolean;
  supportsCod: boolean;
  supportsFitting: boolean;
  badgeColor: string;
  websiteUrl: string;
  credentialFields: readonly DeliveryCredentialField[];
}

export const DELIVERY_PROVIDERS_CATALOG: Readonly<
  Record<DeliveryProviderCode, DeliveryProviderMeta>
> = {
  ozon_delivery: {
    code: "ozon_delivery",
    name: "Ozon Доставка (ПВЗ и постаматы Ozon)",
    shortName: "Ozon Доставка",
    description:
      "Более 55 000 пунктов выдачи и постаматов Ozon по всей России с примеркой и удобным возвратом.",
    supportedModes: ["pvz", "postamat", "courier"],
    supportsSandbox: true,
    supportsCod: false,
    supportsFitting: true,
    badgeColor: "#005BFF",
    websiteUrl: "https://delivery.ozon.ru",
    credentialFields: [
      {
        key: "clientId",
        label: "Client ID",
        placeholder: "ozon_deliv_1024",
        secret: false,
        required: true,
      },
      {
        key: "clientSecret",
        label: "Client Secret",
        placeholder: "••••••••",
        secret: true,
        required: true,
      },
    ],
  },
  cdek: {
    code: "cdek",
    name: "СДЭК (ПВЗ, постаматы и курьер)",
    shortName: "СДЭК",
    description:
      "Экспресс- и экономичная доставка по РФ и СНГ: 5 000+ ПВЗ, примерка, частичный выкуп и наложенный платёж.",
    supportedModes: ["pvz", "courier", "postamat"],
    supportsSandbox: true,
    supportsCod: true,
    supportsFitting: true,
    badgeColor: "#1AB248",
    websiteUrl: "https://www.cdek.ru",
    credentialFields: [
      {
        key: "clientId",
        label: "Account (Client ID)",
        placeholder: "EMscd6r9JnFiQ3bLoyjJY6eM78JrJceI",
        secret: false,
        required: true,
      },
      {
        key: "clientSecret",
        label: "Secure password",
        placeholder: "••••••••",
        secret: true,
        required: true,
      },
    ],
  },
  yandex_delivery: {
    code: "yandex_delivery",
    name: "Яндекс Доставка (ПВЗ Маркета и курьер)",
    shortName: "Яндекс Доставка",
    description:
      "Доставка на следующий день в ПВЗ Яндекс Маркета и курьером по крупным городам России.",
    supportedModes: ["pvz", "courier"],
    supportsSandbox: true,
    supportsCod: true,
    supportsFitting: false,
    badgeColor: "#FFCC00",
    websiteUrl: "https://dostavka.yandex.ru",
    credentialFields: [
      {
        key: "oauthToken",
        label: "OAuth-токен API",
        placeholder: "y0_AgAAAA...",
        secret: true,
        required: true,
      },
      {
        key: "platformStationId",
        label: "ID склада отгрузки",
        placeholder: "station-msk-01",
        secret: false,
        required: false,
      },
    ],
  },
  boxberry: {
    code: "boxberry",
    name: "Boxberry (ПВЗ и курьерская доставка)",
    shortName: "Boxberry",
    description:
      "Надёжная сеть отделений по всей России, выгодные тарифы для лёгких и средних посылок до 15 кг.",
    supportedModes: ["pvz", "courier"],
    supportsSandbox: true,
    supportsCod: true,
    supportsFitting: false,
    badgeColor: "#ED1651",
    websiteUrl: "https://boxberry.ru",
    credentialFields: [
      {
        key: "apiToken",
        label: "API-токен личного кабинета",
        placeholder: "bb_token_...",
        secret: true,
        required: true,
      },
    ],
  },
  fivepost: {
    code: "fivepost",
    name: "5Post (Пятёрочка и Перекрёсток)",
    shortName: "5Post",
    description:
      "Выдача заказов на кассах и в постаматах магазинов «Пятёрочка» и «Перекрёсток» рядом с домом.",
    supportedModes: ["postamat", "pvz"],
    supportsSandbox: true,
    supportsCod: true,
    supportsFitting: false,
    badgeColor: "#E30613",
    websiteUrl: "https://fivepost.ru",
    credentialFields: [
      {
        key: "apiKey",
        label: "API-ключ партнёра",
        placeholder: "5post_key_...",
        secret: true,
        required: true,
      },
    ],
  },
  russian_post: {
    code: "russian_post",
    name: "Почта России (Отделения и EMS)",
    shortName: "Почта России",
    description:
      "100% покрытие населённых пунктов РФ, включая малые города и отдалённые регионы, с оплатой при получении.",
    supportedModes: ["post_office", "courier"],
    supportsSandbox: true,
    supportsCod: true,
    supportsFitting: false,
    badgeColor: "#0055A6",
    websiteUrl: "https://otpravka.pochta.ru",
    credentialFields: [
      {
        key: "accessToken",
        label: "Токен доступа (Отправка API)",
        placeholder: "pr_token_...",
        secret: true,
        required: true,
      },
      {
        key: "authKey",
        label: "Ключ авторизации (Basic)",
        placeholder: "••••••••",
        secret: true,
        required: true,
      },
    ],
  },
  custom_pickup: {
    code: "custom_pickup",
    name: "Самовывоз из шоурума / склада магазина",
    shortName: "Самовывоз",
    description:
      "Бесплатный самовывоз из собственной точки продаж или шоурума продавца.",
    supportedModes: ["pickup"],
    supportsSandbox: false,
    supportsCod: true,
    supportsFitting: true,
    badgeColor: "#111827",
    websiteUrl: "",
    credentialFields: [],
  },
};

export const DELIVERY_PROVIDER_LIST: readonly DeliveryProviderMeta[] =
  DELIVERY_PROVIDER_CODES.map((code) => DELIVERY_PROVIDERS_CATALOG[code]);

export function getDeliveryProviderMeta(code: DeliveryProviderCode): DeliveryProviderMeta {
  return DELIVERY_PROVIDERS_CATALOG[code];
}

export interface RussianCity {
  code: string;
  name: string;
  region: string;
  federalDistrict: string;
  kladrCode: string;
  fiasId: string;
  cdekCityCode: number;
  lat: number;
  lng: number;
  postalPrefix: string;
  timezone: string;
  distanceFromMoscowKm: number;
}

export const RUSSIAN_CITIES: readonly RussianCity[] = [
  {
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
  },
  {
    code: "saint-petersburg",
    name: "Санкт-Петербург",
    region: "г. Санкт-Петербург",
    federalDistrict: "Северо-Западный",
    kladrCode: "7800000000000",
    fiasId: "c2deb16a-0330-4f05-821f-1d09c93331e6",
    cdekCityCode: 137,
    lat: 59.9343,
    lng: 30.3351,
    postalPrefix: "190",
    timezone: "Europe/Moscow",
    distanceFromMoscowKm: 705,
  },
  {
    code: "novosibirsk",
    name: "Новосибирск",
    region: "Новосибирская область",
    federalDistrict: "Сибирский",
    kladrCode: "5400000100000",
    fiasId: "8dea00e3-9aab-4d8e-887c-ef2aaa546456",
    cdekCityCode: 270,
    lat: 55.0084,
    lng: 82.9357,
    postalPrefix: "630",
    timezone: "Asia/Novosibirsk",
    distanceFromMoscowKm: 3350,
  },
  {
    code: "yekaterinburg",
    name: "Екатеринбург",
    region: "Свердловская область",
    federalDistrict: "Уральский",
    kladrCode: "6600000100000",
    fiasId: "2763c110-cb8b-416a-9dac-ad28a55b4402",
    cdekCityCode: 250,
    lat: 56.8389,
    lng: 60.6057,
    postalPrefix: "620",
    timezone: "Asia/Yekaterinburg",
    distanceFromMoscowKm: 1780,
  },
  {
    code: "kazan",
    name: "Казань",
    region: "Республика Татарстан",
    federalDistrict: "Приволжский",
    kladrCode: "1600000100000",
    fiasId: "93b3df57-4c89-44df-ac42-96f05e9cd3b9",
    cdekCityCode: 424,
    lat: 55.7961,
    lng: 49.1064,
    postalPrefix: "420",
    timezone: "Europe/Moscow",
    distanceFromMoscowKm: 820,
  },
  {
    code: "nizhny-novgorod",
    name: "Нижний Новгород",
    region: "Нижегородская область",
    federalDistrict: "Приволжский",
    kladrCode: "5200000100000",
    fiasId: "555e7d61-d9a7-4ba6-9770-6caa8198c483",
    cdekCityCode: 414,
    lat: 56.3269,
    lng: 44.0059,
    postalPrefix: "603",
    timezone: "Europe/Moscow",
    distanceFromMoscowKm: 425,
  },
  {
    code: "chelyabinsk",
    name: "Челябинск",
    region: "Челябинская область",
    federalDistrict: "Уральский",
    kladrCode: "7400000100000",
    fiasId: "a376e68d-724a-4472-be7c-891bdb09ae32",
    cdekCityCode: 259,
    lat: 55.1644,
    lng: 61.4368,
    postalPrefix: "454",
    timezone: "Asia/Yekaterinburg",
    distanceFromMoscowKm: 1765,
  },
  {
    code: "krasnoyarsk",
    name: "Красноярск",
    region: "Красноярский край",
    federalDistrict: "Сибирский",
    kladrCode: "2400000100000",
    fiasId: "9b968c73-f4d4-4012-8da8-3dacd4d4c1bd",
    cdekCityCode: 286,
    lat: 56.0153,
    lng: 92.8932,
    postalPrefix: "660",
    timezone: "Asia/Krasnoyarsk",
    distanceFromMoscowKm: 4150,
  },
  {
    code: "samara",
    name: "Самара",
    region: "Самарская область",
    federalDistrict: "Приволжский",
    kladrCode: "6300000100000",
    fiasId: "bb035cc3-1dc2-4627-9d25-a1bf2d4b936b",
    cdekCityCode: 430,
    lat: 53.1959,
    lng: 50.1002,
    postalPrefix: "443",
    timezone: "Europe/Samara",
    distanceFromMoscowKm: 1055,
  },
  {
    code: "ufa",
    name: "Уфа",
    region: "Республика Башкортостан",
    federalDistrict: "Приволжский",
    kladrCode: "0200000100000",
    fiasId: "7339e834-2cb4-4734-a4c7-1fca2c66e562",
    cdekCityCode: 256,
    lat: 54.7388,
    lng: 55.9721,
    postalPrefix: "450",
    timezone: "Asia/Yekaterinburg",
    distanceFromMoscowKm: 1350,
  },
  {
    code: "rostov-na-donu",
    name: "Ростов-на-Дону",
    region: "Ростовская область",
    federalDistrict: "Южный",
    kladrCode: "6100000100000",
    fiasId: "c1cfe4b9-f7c2-423c-abfa-6ed1c05a15c5",
    cdekCityCode: 438,
    lat: 47.2357,
    lng: 39.7015,
    postalPrefix: "344",
    timezone: "Europe/Moscow",
    distanceFromMoscowKm: 1075,
  },
  {
    code: "omsk",
    name: "Омск",
    region: "Омская область",
    federalDistrict: "Сибирский",
    kladrCode: "5500000100000",
    fiasId: "140e31da-27bf-4519-9ea0-6185d681d44e",
    cdekCityCode: 268,
    lat: 54.9885,
    lng: 73.3242,
    postalPrefix: "644",
    timezone: "Asia/Omsk",
    distanceFromMoscowKm: 2700,
  },
  {
    code: "krasnodar",
    name: "Краснодар",
    region: "Краснодарский край",
    federalDistrict: "Южный",
    kladrCode: "2300000100000",
    fiasId: "7dfa745e-aa19-4688-b121-b655c11e482f",
    cdekCityCode: 435,
    lat: 45.0355,
    lng: 38.9753,
    postalPrefix: "350",
    timezone: "Europe/Moscow",
    distanceFromMoscowKm: 1345,
  },
  {
    code: "voronezh",
    name: "Воронеж",
    region: "Воронежская область",
    federalDistrict: "Центральный",
    kladrCode: "3600000100000",
    fiasId: "5bf5ddff-6353-4a3d-80c4-6fb27f00c6c1",
    cdekCityCode: 506,
    lat: 51.6608,
    lng: 39.2003,
    postalPrefix: "394",
    timezone: "Europe/Moscow",
    distanceFromMoscowKm: 520,
  },
  {
    code: "perm",
    name: "Пермь",
    region: "Пермский край",
    federalDistrict: "Приволжский",
    kladrCode: "5900000100000",
    fiasId: "a309e4ce-2f36-4106-b1ca-53e0f48a6d95",
    cdekCityCode: 248,
    lat: 58.0105,
    lng: 56.2502,
    postalPrefix: "614",
    timezone: "Asia/Yekaterinburg",
    distanceFromMoscowKm: 1435,
  },
  {
    code: "volgograd",
    name: "Волгоград",
    region: "Волгоградская область",
    federalDistrict: "Южный",
    kladrCode: "3400000100000",
    fiasId: "a52b7389-0cfe-46fb-ae15-298652a64cf8",
    cdekCityCode: 426,
    lat: 48.708,
    lng: 44.5133,
    postalPrefix: "400",
    timezone: "Europe/Volgograd",
    distanceFromMoscowKm: 970,
  },
  {
    code: "saratov",
    name: "Саратов",
    region: "Саратовская область",
    federalDistrict: "Приволжский",
    kladrCode: "6400000100000",
    fiasId: "bf465fda-7834-47d5-986b-ccdb584a85a6",
    cdekCityCode: 428,
    lat: 51.5336,
    lng: 46.0343,
    postalPrefix: "410",
    timezone: "Europe/Saratov",
    distanceFromMoscowKm: 850,
  },
  {
    code: "tyumen",
    name: "Тюмень",
    region: "Тюменская область",
    federalDistrict: "Уральский",
    kladrCode: "7200000100000",
    fiasId: "58250a0c-9d90-4a62-8c7b-3f3742d1a0bb",
    cdekCityCode: 252,
    lat: 57.1522,
    lng: 65.5272,
    postalPrefix: "625",
    timezone: "Asia/Yekaterinburg",
    distanceFromMoscowKm: 2110,
  },
  {
    code: "tolyatti",
    name: "Тольятти",
    region: "Самарская область",
    federalDistrict: "Приволжский",
    kladrCode: "6300000700000",
    fiasId: "242e87c1-584d-40e0-96b4-8a14c22e3633",
    cdekCityCode: 432,
    lat: 53.5078,
    lng: 49.4204,
    postalPrefix: "445",
    timezone: "Europe/Samara",
    distanceFromMoscowKm: 990,
  },
  {
    code: "barnaul",
    name: "Барнаул",
    region: "Алтайский край",
    federalDistrict: "Сибирский",
    kladrCode: "2200000100000",
    fiasId: "d13945a8-7017-46ab-b1e6-ede1e89317ad",
    cdekCityCode: 274,
    lat: 53.3548,
    lng: 83.7698,
    postalPrefix: "656",
    timezone: "Asia/Barnaul",
    distanceFromMoscowKm: 3580,
  },
  {
    code: "izhevsk",
    name: "Ижевск",
    region: "Удмуртская Республика",
    federalDistrict: "Приволжский",
    kladrCode: "1800000100000",
    fiasId: "e2692543-0923-411f-a3d3-3d62535c6943",
    cdekCityCode: 263,
    lat: 56.8527,
    lng: 53.2115,
    postalPrefix: "426",
    timezone: "Europe/Samara",
    distanceFromMoscowKm: 1190,
  },
  {
    code: "makhachkala",
    name: "Махачкала",
    region: "Республика Дагестан",
    federalDistrict: "Северо-Кавказский",
    kladrCode: "0500000100000",
    fiasId: "7225f89f-00b8-4209-9d51-20f1c2e2c8a2",
    cdekCityCode: 472,
    lat: 42.9849,
    lng: 47.5047,
    postalPrefix: "367",
    timezone: "Europe/Moscow",
    distanceFromMoscowKm: 1810,
  },
  {
    code: "khabarovsk",
    name: "Хабаровск",
    region: "Хабаровский край",
    federalDistrict: "Дальневосточный",
    kladrCode: "2700000100000",
    fiasId: "a4859da8-9977-4b62-8436-4e1b98c5d13f",
    cdekCityCode: 168,
    lat: 48.4802,
    lng: 135.0719,
    postalPrefix: "680",
    timezone: "Asia/Vladivostok",
    distanceFromMoscowKm: 8350,
  },
  {
    code: "ulyanovsk",
    name: "Ульяновск",
    region: "Ульяновская область",
    federalDistrict: "Приволжский",
    kladrCode: "7300000100000",
    fiasId: "59803331-2085-491d-a499-0b878791704d",
    cdekCityCode: 420,
    lat: 54.3142,
    lng: 48.4031,
    postalPrefix: "432",
    timezone: "Europe/Ulyanovsk",
    distanceFromMoscowKm: 890,
  },
  {
    code: "irkutsk",
    name: "Иркутск",
    region: "Иркутская область",
    federalDistrict: "Сибирский",
    kladrCode: "3800000300000",
    fiasId: "8eeed222-72e7-47c3-ab3a-9a553c31cf72",
    cdekCityCode: 277,
    lat: 52.2869,
    lng: 104.305,
    postalPrefix: "664",
    timezone: "Asia/Irkutsk",
    distanceFromMoscowKm: 5185,
  },
  {
    code: "vladivostok",
    name: "Владивосток",
    region: "Приморский край",
    federalDistrict: "Дальневосточный",
    kladrCode: "2500000100000",
    fiasId: "7b6de6a5-86d0-4735-b11a-499081111af8",
    cdekCityCode: 165,
    lat: 43.1155,
    lng: 131.8855,
    postalPrefix: "690",
    timezone: "Asia/Vladivostok",
    distanceFromMoscowKm: 9100,
  },
  {
    code: "kaliningrad",
    name: "Калининград",
    region: "Калининградская область",
    federalDistrict: "Северо-Западный",
    kladrCode: "3900000100000",
    fiasId: "a84b2ef4-db03-474b-b552-6229e801ae9b",
    cdekCityCode: 152,
    lat: 54.7104,
    lng: 20.4522,
    postalPrefix: "236",
    timezone: "Europe/Kaliningrad",
    distanceFromMoscowKm: 1265,
  },
  {
    code: "sochi",
    name: "Сочи",
    region: "Краснодарский край",
    federalDistrict: "Южный",
    kladrCode: "2300000700000",
    fiasId: "79da737a-603b-4c19-9b54-9114c96fb912",
    cdekCityCode: 437,
    lat: 43.5855,
    lng: 39.7231,
    postalPrefix: "354",
    timezone: "Europe/Moscow",
    distanceFromMoscowKm: 1620,
  },
];

export function findRussianCity(queryOrCode: string): RussianCity | undefined {
  const normalized = queryOrCode.trim().toLowerCase();
  if (!normalized) {
    return undefined;
  }
  return RUSSIAN_CITIES.find(
    (city) =>
      city.code === normalized ||
      city.name.toLowerCase() === normalized ||
      city.name.toLowerCase().startsWith(normalized),
  );
}
