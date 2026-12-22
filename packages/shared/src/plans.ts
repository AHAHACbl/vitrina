import { z } from "zod";
import type { ThemeCode } from "./themes.js";

export const PLAN_CODES = ["starter", "basic", "grow", "business"] as const;
export type PlanCode = (typeof PLAN_CODES)[number];
export const planCodeSchema = z.enum(PLAN_CODES);

export const BILLING_CYCLES = ["monthly", "annual"] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];
export const billingCycleSchema = z.enum(BILLING_CYCLES);

export const TRIAL_DAYS = 14;
export const ANNUAL_DISCOUNT_PERCENT = 25;

export interface PlanQuotas {
  maxProducts: number;
  maxStaff: number;
  maxStores: number;
  syncIntervalMinutes: number;
  allowedThemes: readonly ThemeCode[];
  customDomainAllowed: boolean;
  marketplaceSyncAllowed: boolean;
  webhooksAllowed: boolean;
  apiAccessAllowed: boolean;
  prioritySupport: boolean;
}

export interface PlanDefinition {
  code: PlanCode;
  name: string;
  tagline: string;
  description: string;
  badge?: string;
  popular: boolean;
  /** Monthly subscription price in integer kopecks. */
  monthlyPriceKopecks: number;
  /** Effective monthly price when billed annually (-25%) in integer kopecks. */
  annualMonthlyPriceKopecks: number;
  /** Total annual invoice price (12 months with -25% discount) in integer kopecks. */
  annualTotalKopecks: number;
  /** Platform fee in basis points when merchant uses an external payment gateway (100 bps = 1%). */
  externalGatewayFeeBps: number;
  /** Platform fee in basis points when merchant uses Vitrina Pay (always 0). */
  vitrinaPayFeeBps: number;
  quotas: PlanQuotas;
  features: readonly string[];
}

export const PLANS: Readonly<Record<PlanCode, PlanDefinition>> = {
  starter: {
    code: "starter",
    name: "Старт",
    tagline: "Для запуска первого бренда и продаж из соцсетей",
    description:
      "Быстрый выход в онлайн: готовая витрина с SSL, корзиной, расчётом доставки по РФ и фискализацией по 54-ФЗ.",
    popular: false,
    monthlyPriceKopecks: 149_000, // 1 490 ₽/мес
    annualMonthlyPriceKopecks: 111_750, // 1 117,50 ₽/мес (-25%)
    annualTotalKopecks: 1_341_000, // 13 410 ₽/год
    externalGatewayFeeBps: 200, // 2,0%
    vitrinaPayFeeBps: 0,
    quotas: {
      maxProducts: 100,
      maxStaff: 1,
      maxStores: 1,
      syncIntervalMinutes: 360,
      allowedThemes: ["sever", "klassika", "ignite", "borders"],
      customDomainAllowed: true,
      marketplaceSyncAllowed: true,
      webhooksAllowed: false,
      apiAccessAllowed: false,
      prioritySupport: false,
    },
    features: [
      "До 100 товаров и неограниченное число вариантов",
      "1 магазин и 1 учётная запись владельца",
      "2 базовые темы витрины («Форма» и «Ателье»)",
      "Свой домен с бесплатным автоматическим SSL",
      "Импорт каталога с Ozon, Wildberries, YML и Excel",
      "6 служб доставки РФ (Ozon Доставка, СДЭК, Яндекс, Boxberry, 5Post, Почта)",
      "0% комиссии платформы при оплате через Витрина Pay (2,0% для сторонних шлюзов)",
      "Синхронизация остатков с маркетплейсами каждые 6 часов",
    ],
  },
  basic: {
    code: "basic",
    name: "Базовый",
    tagline: "Для растущих интернет-магазинов с командой",
    description:
      "Расширенный каталог, роли сотрудников, вебхуки, промокоды и ускоренная синхронизация с Ozon и Wildberries.",
    popular: false,
    monthlyPriceKopecks: 349_000, // 3 490 ₽/мес
    annualMonthlyPriceKopecks: 261_750, // 2 617,50 ₽/мес (-25%)
    annualTotalKopecks: 3_141_000, // 31 410 ₽/год
    externalGatewayFeeBps: 100, // 1,0%
    vitrinaPayFeeBps: 0,
    quotas: {
      maxProducts: 1_000,
      maxStaff: 3,
      maxStores: 1,
      syncIntervalMinutes: 120,
      allowedThemes: [
        "sever",
        "klassika",
        "ignite",
        "borders",
        "techno",
        "broadcast",
        "symmetry",
        "copenhagen",
        "local",
      ],
      customDomainAllowed: true,
      marketplaceSyncAllowed: true,
      webhooksAllowed: true,
      apiAccessAllowed: false,
      prioritySupport: false,
    },
    features: [
      "До 1 000 товаров в каталоге",
      "До 3 сотрудников с разграничением прав",
      "3 темы витрины («Форма», «Сигнал», «Ателье»)",
      "Вебхуки для CRM, 1С и Telegram-уведомлений",
      "Сниженная комиссия для сторонних шлюзов — 1,0% (0% через Витрина Pay)",
      "Автоматическая отправка чеков по 54-ФЗ (ЮKassa / АТОЛ / CloudKassir)",
      "Синхронизация остатков с маркетплейсами каждые 2 часа",
    ],
  },
  grow: {
    code: "grow",
    name: "Рост",
    tagline: "Оптимальный выбор для D2C-брендов и селлеров",
    description:
      "Все 5 дизайнерских тем, до 3 витрин под разные бренды, API-доступ, глубокая аналитика и низкая комиссия.",
    badge: "Популярный",
    popular: true,
    monthlyPriceKopecks: 799_000, // 7 990 ₽/мес
    annualMonthlyPriceKopecks: 599_250, // 5 992,50 ₽/мес (-25%)
    annualTotalKopecks: 7_191_000, // 71 910 ₽/год
    externalGatewayFeeBps: 50, // 0,5%
    vitrinaPayFeeBps: 0,
    quotas: {
      maxProducts: 10_000,
      maxStaff: 10,
      maxStores: 3,
      syncIntervalMinutes: 30,
      allowedThemes: [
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
      ],
      customDomainAllowed: true,
      marketplaceSyncAllowed: true,
      webhooksAllowed: true,
      apiAccessAllowed: true,
      prioritySupport: true,
    },
    features: [
      "До 10 000 товаров и до 3 независимых магазинов",
      "До 10 сотрудников с гибкими ролями",
      "Все 5 дизайнерских тем и визуальный редактор секций",
      "Открытый REST API и неограниченные вебхуки",
      "Комиссия для сторонних платёжных шлюзов всего 0,5% (0% через Витрина Pay)",
      "Синхронизация с Ozon и Wildberries каждые 30 минут",
      "Приоритетная поддержка в Telegram и по почте",
    ],
  },
  business: {
    code: "business",
    name: "Бизнес",
    tagline: "Для крупных брендов, сетей и омниканальной торговли",
    description:
      "Максимальные лимиты, синхронизация в реальном времени каждые 5 минут, выделенная поддержка и минимальная комиссия.",
    badge: "Максимум",
    popular: false,
    monthlyPriceKopecks: 1_999_000, // 19 990 ₽/мес
    annualMonthlyPriceKopecks: 1_499_250, // 14 992,50 ₽/мес (-25%)
    annualTotalKopecks: 17_991_000, // 179 910 ₽/год
    externalGatewayFeeBps: 20, // 0,2%
    vitrinaPayFeeBps: 0,
    quotas: {
      maxProducts: 100_000,
      maxStaff: 50,
      maxStores: 10,
      syncIntervalMinutes: 5,
      allowedThemes: [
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
      ],
      customDomainAllowed: true,
      marketplaceSyncAllowed: true,
      webhooksAllowed: true,
      apiAccessAllowed: true,
      prioritySupport: true,
    },
    features: [
      "До 100 000 товаров и до 10 магазинов на одном аккаунте",
      "До 50 сотрудников и расширенный журнал аудита",
      "Все 5 тем, кастомные HTML/CSS-блоки и B2B-счета по реквизитам",
      "Минимальная комиссия сторонних шлюзов — 0,2% (0% через Витрина Pay)",
      "Синхронизация с Ozon, Wildberries и Яндекс Маркетом каждые 5 минут",
      "Персональный менеджер запуска и SLA 99,9%",
    ],
  },
};

export const PLAN_LIST: readonly PlanDefinition[] = PLAN_CODES.map(
  (code) => PLANS[code],
);

export function getPlan(code: PlanCode): PlanDefinition {
  return PLANS[code];
}

/**
 * Returns the exact invoice amount in integer kopecks for the chosen plan and billing cycle.
 */
export function calculatePlanPriceKopecks(
  code: PlanCode,
  cycle: BillingCycle,
): number {
  const plan = PLANS[code];
  return cycle === "annual"
    ? plan.annualTotalKopecks
    : plan.monthlyPriceKopecks;
}

/**
 * Calculates platform transaction fee in integer kopecks.
 * Vitrina Pay always incurs 0% fee; external payment gateways incur plan.externalGatewayFeeBps.
 */
export function calculatePlatformFeeKopecks(
  orderAmountKopecks: number,
  planCode: PlanCode,
  paymentProvider: string,
): { feeRateBps: number; feeAmountKopecks: number } {
  if (
    paymentProvider === "vitrina_pay" ||
    paymentProvider === "cod" ||
    orderAmountKopecks <= 0
  ) {
    return { feeRateBps: 0, feeAmountKopecks: 0 };
  }
  const plan = PLANS[planCode];
  const feeRateBps = plan.externalGatewayFeeBps;
  const feeAmountKopecks = Math.round(
    (orderAmountKopecks * feeRateBps) / 10_000,
  );
  return { feeRateBps, feeAmountKopecks };
}

export function isThemeAllowedForPlan(
  themeCode: ThemeCode,
  planCode: PlanCode,
): boolean {
  return PLANS[planCode].quotas.allowedThemes.includes(themeCode);
}
