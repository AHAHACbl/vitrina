const NBSP = "\u00A0";

export interface FormatRubOptions {
  /** Force showing kopecks even for whole ruble amounts (e.g. "2 990,00 ₽"). */
  showKopecks?: boolean;
  /** Compact formatting for large KPI charts (e.g. "1,2 млн ₽"). */
  compact?: boolean;
}

/**
 * Formats an integer amount in kopecks into idiomatic Russian ruble currency string.
 * Example: 299000 -> "2 990 ₽", 299050 -> "2 990,50 ₽".
 */
export function formatRub(kopecks: number, options: FormatRubOptions = {}): string {
  const safeKopecks = Number.isFinite(kopecks) ? Math.round(kopecks) : 0;
  const rubles = safeKopecks / 100;

  if (options.compact) {
    const absRub = Math.abs(rubles);
    const sign = rubles < 0 ? "−" : "";
    if (absRub >= 1_000_000) {
      const formatted = new Intl.NumberFormat("ru-RU", {
        maximumFractionDigits: 1,
      }).format(absRub / 1_000_000);
      return `${sign}${formatted}${NBSP}млн${NBSP}₽`;
    }
    if (absRub >= 100_000) {
      const formatted = new Intl.NumberFormat("ru-RU", {
        maximumFractionDigits: 0,
      }).format(absRub / 1_000);
      return `${sign}${formatted}${NBSP}тыс.${NBSP}₽`;
    }
  }

  const hasFraction = Math.abs(safeKopecks) % 100 !== 0;
  const useFraction = Boolean(options.showKopecks) || hasFraction;

  const formattedNumber = new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: useFraction ? 2 : 0,
    maximumFractionDigits: useFraction ? 2 : 0,
  }).format(rubles);

  return `${formattedNumber}${NBSP}₽`;
}

export interface FormatDateRuOptions {
  withTime?: boolean;
  short?: boolean;
  timeZone?: string;
}

/**
 * Formats a date into idiomatic Russian locale ("9 декабря 2026" or "09.12.2026, 14:30").
 */
export function formatDateRu(
  input: Date | string | number,
  options: FormatDateRuOptions = {},
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  const timeZone = options.timeZone ?? "Europe/Moscow";

  if (options.short) {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      ...(options.withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
      timeZone,
    }).format(date);
  }

  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(options.withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone,
  }).format(date);
}

const CYRILLIC_TO_LATIN: Readonly<Record<string, string>> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "e",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

/**
 * Transliterates Russian Cyrillic strings into clean SEO-friendly Latin URL handles.
 * Example: "Пальто шерстяное «Фьорд»" -> "palto-sherstyanoe-ford".
 */
export function slugifyRu(input: string, maxLength = 80): string {
  const lower = input.trim().toLowerCase();
  let transliterated = "";

  for (const ch of lower) {
    const mapped = CYRILLIC_TO_LATIN[ch];
    if (mapped !== undefined) {
      transliterated += mapped;
    } else {
      transliterated += ch;
    }
  }

  const slug = transliterated
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");

  if (slug.length <= maxLength) {
    return slug;
  }

  return slug.slice(0, maxLength).replace(/-+$/g, "");
}

/**
 * Russian pluralization rule selector: [one, few, many].
 * Example: pluralizeRu(21, ['товар', 'товара', 'товаров']) -> 'товар'.
 */
export function pluralizeRu(
  count: number,
  forms: readonly [one: string, few: string, many: string],
): string {
  const abs = Math.abs(Math.trunc(count));
  const mod100 = abs % 100;
  const mod10 = abs % 10;

  if (mod100 >= 11 && mod100 <= 14) {
    return forms[2];
  }
  if (mod10 === 1) {
    return forms[0];
  }
  if (mod10 >= 2 && mod10 <= 4) {
    return forms[1];
  }
  return forms[2];
}

/**
 * Combines formatted count and properly declined Russian noun.
 * Example: formatCountRu(12, ['заказ', 'заказа', 'заказов']) -> "12 заказов".
 */
export function formatCountRu(
  count: number,
  forms: readonly [one: string, few: string, many: string],
): string {
  const num = new Intl.NumberFormat("ru-RU").format(count);
  return `${num}${NBSP}${pluralizeRu(count, forms)}`;
}

/**
 * Validates Russian taxpayer identification number (ИНН) using official ФНС checksums.
 * Supports both 10-digit (юридические лица) and 12-digit (ИП / физические лица) INN.
 */
export function validateInn(rawInn: string): boolean {
  const inn = rawInn.trim();
  if (!/^\d{10}$|^\d{12}$/.test(inn)) {
    return false;
  }

  const digits = Array.from(inn, (ch) => Number(ch));
  const checkDigit = (weights: readonly number[]): number => {
    let sum = 0;
    for (let i = 0; i < weights.length; i += 1) {
      sum += (digits[i] ?? 0) * (weights[i] ?? 0);
    }
    return (sum % 11) % 10;
  };

  if (digits.length === 10) {
    const n10 = checkDigit([2, 4, 10, 3, 5, 9, 4, 6, 8]);
    return n10 === digits[9];
  }

  const n11 = checkDigit([7, 2, 4, 10, 3, 5, 9, 4, 6, 8]);
  const n12 = checkDigit([3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8]);
  return n11 === digits[10] && n12 === digits[11];
}

/**
 * Formats Russian phone numbers into "+7 (999) 123-45-67".
 */
export function formatPhoneRu(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 11 && (digits.startsWith("7") || digits.startsWith("8"))) {
    const body = digits.slice(1);
    return `+7 (${body.slice(0, 3)}) ${body.slice(3, 6)}-${body.slice(6, 8)}-${body.slice(8, 10)}`;
  }
  if (digits.length === 10) {
    return `+7 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 8)}-${digits.slice(8, 10)}`;
  }
  return raw.trim();
}

/**
 * Formats a human-readable order number with store prefix (e.g. "SF-1001").
 */
export function formatOrderNumber(prefix: string, sequence: number): string {
  const cleanPrefix = prefix.replace(/[^A-Z0-9]/gi, "").toUpperCase() || "VT";
  return `${cleanPrefix}-${sequence}`;
}
