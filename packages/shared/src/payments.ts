import { z } from "zod";

export const PAYMENT_PROVIDER_CODES = [
  "vitrina_pay",
  "yookassa",
  "tkassa",
  "sbp",
  "cod",
  "invoice_b2b",
] as const;
export type PaymentProviderCode = (typeof PAYMENT_PROVIDER_CODES)[number];
export const paymentProviderCodeSchema = z.enum(PAYMENT_PROVIDER_CODES);

export const TAX_SYSTEMS = [
  "usn_income",
  "usn_income_outcome",
  "osn",
  "patent",
  "npd",
] as const;
export type TaxSystem = (typeof TAX_SYSTEMS)[number];
export const taxSystemSchema = z.enum(TAX_SYSTEMS);

export const TAX_SYSTEM_LABELS_RU: Readonly<Record<TaxSystem, string>> = {
  usn_income: "УСН «Доходы» (6%)",
  usn_income_outcome: "УСН «Доходы минус расходы» (15%)",
  osn: "ОСН (общая система налогообложения)",
  patent: "ПСН (патентная система)",
  npd: "НПД (самозанятый)",
};

/**
 * ЮKassa / ФФД 1.2 tax_system_code mapping (1..6).
 */
export const TAX_SYSTEM_YOOKASSA_CODE: Readonly<Record<TaxSystem, number>> = {
  osn: 1,
  usn_income: 2,
  usn_income_outcome: 3,
  patent: 6,
  npd: 2,
};

/**
 * 54-ФЗ / ЮKassa VAT codes (1..6).
 */
export const VAT_CODES = [1, 2, 3, 4, 5, 6] as const;
export type VatCode = (typeof VAT_CODES)[number];
export const vatCodeSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
]);

export const VAT_CODE_LABELS_RU: Readonly<Record<VatCode, string>> = {
  1: "Без НДС",
  2: "НДС 0%",
  3: "НДС 10%",
  4: "НДС 20%",
  5: "Расчётный НДС 10/110",
  6: "Расчётный НДС 20/120",
};

export const FISCAL_PROVIDER_CODES = [
  "yookassa_54fz",
  "atol_online",
  "cloudkassir",
  "orange_data",
  "none",
] as const;
export type FiscalProviderCode = (typeof FISCAL_PROVIDER_CODES)[number];
export const fiscalProviderCodeSchema = z.enum(FISCAL_PROVIDER_CODES);

export const FISCAL_PROVIDER_LABELS_RU: Readonly<Record<FiscalProviderCode, string>> = {
  yookassa_54fz: "Чеки от ЮKassa (54-ФЗ)",
  atol_online: "АТОЛ Онлайн (облачная касса)",
  cloudkassir: "CloudKassir (54-ФЗ)",
  orange_data: "Orange Data",
  none: "Без автофискализации (вручную)",
};

export const PAYMENT_STATUSES = [
  "pending",
  "waiting_for_capture",
  "paid",
  "partially_refunded",
  "refunded",
  "failed",
  "cancelled",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES);

export const PAYMENT_STATUS_LABELS_RU: Readonly<Record<PaymentStatus, string>> = {
  pending: "Ожидает оплаты",
  waiting_for_capture: "Холдирование средств",
  paid: "Оплачен",
  partially_refunded: "Частичный возврат",
  refunded: "Возвращён",
  failed: "Ошибка оплаты",
  cancelled: "Отменён",
};

export const ORDER_STATUSES = [
  "new",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const orderStatusSchema = z.enum(ORDER_STATUSES);

export const ORDER_STATUS_LABELS_RU: Readonly<Record<OrderStatus, string>> = {
  new: "Новый",
  confirmed: "Подтверждён",
  processing: "В сборке",
  shipped: "Передан в доставку",
  delivered: "Доставлен",
  cancelled: "Отменён",
  refunded: "Возврат",
};

export interface PaymentCredentialField {
  key: string;
  label: string;
  placeholder: string;
  secret: boolean;
  required: boolean;
}

export interface PaymentProviderMeta {
  code: PaymentProviderCode;
  name: string;
  shortName: string;
  description: string;
  /** True if platform external transaction fee applies (false for Vitrina Pay & COD). */
  platformFeeApplies: boolean;
  supportsFiscal54Fz: boolean;
  supportsSandbox: boolean;
  badgeText?: string;
  credentialFields: readonly PaymentCredentialField[];
}

export const PAYMENT_PROVIDERS_CATALOG: Readonly<
  Record<PaymentProviderCode, PaymentProviderMeta>
> = {
  vitrina_pay: {
    code: "vitrina_pay",
    name: "Витрина Pay (карты РФ, СБП, SberPay, T-Pay)",
    shortName: "Витрина Pay",
    description:
      "Встроенный платёжный шлюз платформы: 0% дополнительной комиссии Витрины, мгновенная оплата картами Мир/Visa/Mastercard и по QR-коду СБП, встроенная фискализация 54-ФЗ.",
    platformFeeApplies: false,
    supportsFiscal54Fz: true,
    supportsSandbox: true,
    badgeText: "0% комиссии платформы",
    credentialFields: [
      {
        key: "merchantAccountId",
        label: "ID аккаунта Витрина Pay",
        placeholder: "vp_live_849201",
        secret: false,
        required: false,
      },
    ],
  },
  yookassa: {
    code: "yookassa",
    name: "ЮKassa (Яндекс / Сбер)",
    shortName: "ЮKassa",
    description:
      "Подключение собственного договора ЮKassa с поддержкой банковских карт, СБП, ЮMoney, SberPay и автоматических чеков 54-ФЗ.",
    platformFeeApplies: true,
    supportsFiscal54Fz: true,
    supportsSandbox: true,
    credentialFields: [
      {
        key: "shopId",
        label: "Shop ID",
        placeholder: "123456",
        secret: false,
        required: true,
      },
      {
        key: "secretKey",
        label: "Секретный ключ API",
        placeholder: "live_...",
        secret: true,
        required: true,
      },
    ],
  },
  tkassa: {
    code: "tkassa",
    name: "Т-Касса (Т-Банк Эквайринг)",
    shortName: "Т-Касса",
    description:
      "Интернет-эквайринг Т-Банка с поддержкой T-Pay, СБП, Долями и облачной фискализацией чеков.",
    platformFeeApplies: true,
    supportsFiscal54Fz: true,
    supportsSandbox: true,
    credentialFields: [
      {
        key: "terminalKey",
        label: "TerminalKey",
        placeholder: "1700000000000DEMO",
        secret: false,
        required: true,
      },
      {
        key: "password",
        label: "Пароль терминала",
        placeholder: "••••••••",
        secret: true,
        required: true,
      },
    ],
  },
  sbp: {
    code: "sbp",
    name: "СБП (Система быстрых платежей НСПК)",
    shortName: "СБП QR",
    description:
      "Прямой приём платежей по QR-коду через Систему быстрых платежей с пониженной банковской ставкой 0,4–0,7%.",
    platformFeeApplies: true,
    supportsFiscal54Fz: true,
    supportsSandbox: true,
    badgeText: "Ставка банка от 0,4%",
    credentialFields: [
      {
        key: "merchantId",
        label: "Merchant ID НСПК",
        placeholder: "MA0000012345",
        secret: false,
        required: true,
      },
      {
        key: "secretKey",
        label: "Секретный ключ банка",
        placeholder: "••••••••",
        secret: true,
        required: true,
      },
    ],
  },
  cod: {
    code: "cod",
    name: "Оплата при получении (наличные / карта в ПВЗ или курьеру)",
    shortName: "При получении",
    description:
      "Наложенный платёж при получении заказа в ПВЗ СДЭК, Boxberry, Почты России или курьеру.",
    platformFeeApplies: false,
    supportsFiscal54Fz: false,
    supportsSandbox: false,
    credentialFields: [],
  },
  invoice_b2b: {
    code: "invoice_b2b",
    name: "Безналичный счёт для юрлиц и ИП (B2B)",
    shortName: "Счёт для юрлиц",
    description:
      "Автоматическое формирование счёта на оплату по реквизитам магазина с ИНН/КПП покупателя.",
    platformFeeApplies: false,
    supportsFiscal54Fz: false,
    supportsSandbox: false,
    credentialFields: [],
  },
};

export const PAYMENT_PROVIDER_LIST: readonly PaymentProviderMeta[] =
  PAYMENT_PROVIDER_CODES.map((code) => PAYMENT_PROVIDERS_CATALOG[code]);

export function getPaymentProviderMeta(code: PaymentProviderCode): PaymentProviderMeta {
  return PAYMENT_PROVIDERS_CATALOG[code];
}
