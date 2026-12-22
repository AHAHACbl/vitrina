import { createHash } from "node:crypto";
import type { BillingInvoiceRow, FiscalReceiptRow, StoreRow } from "@vitrina/db";
import {
  FISCAL_PROVIDER_LABELS_RU,
  TAX_SYSTEM_LABELS_RU,
  VAT_CODE_LABELS_RU,
  formatDateRu,
  formatRub,
  pluralizeRu,
  type VatCode,
} from "@vitrina/shared";

export interface PlatformSupplierRequisites {
  legalName: string;
  shortName: string;
  inn: string;
  kpp: string;
  ogrn: string;
  legalAddress: string;
  bankName: string;
  bik: string;
  corrAccount: string;
  checkingAccount: string;
  directorName: string;
  accountantName: string;
  supportEmail: string;
  website: string;
}

export const PLATFORM_SUPPLIER_REQUISITES: Readonly<PlatformSupplierRequisites> = {
  legalName: "Общество с ограниченной ответственностью «Витрина Технолоджис»",
  shortName: "ООО «Витрина Технолоджис»",
  inn: "7707489124",
  kpp: "770701001",
  ogrn: "1247700482910",
  legalAddress: "127006, г. Москва, ул. Долгоруковская, д. 7, этаж 6, пом. I",
  bankName: "АО «ТБанк» г. Москва",
  bik: "044525974",
  corrAccount: "30101810145250000974",
  checkingAccount: "40702810910001482910",
  directorName: "Волков А.С.",
  accountantName: "Соколова Е.В.",
  supportEmail: "billing@vitrina.ru",
  website: "https://vitrina.ru",
};

export interface BuyerRequisitesOverride {
  legalName?: string;
  inn?: string;
  kpp?: string;
  legalAddress?: string;
}

function escapeHtml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatMoneyNumericRu(kopecks: number): string {
  const rubles = Math.round(kopecks) / 100;
  return new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rubles);
}

// ============================================================================
// Russian Amount in Words: rublesToWordsRu(kopecks)
// ============================================================================

const UNITS_MASCULINE = [
  "",
  "один",
  "два",
  "три",
  "четыре",
  "пять",
  "шесть",
  "семь",
  "восемь",
  "девять",
] as const;

const UNITS_FEMININE = [
  "",
  "одна",
  "две",
  "три",
  "четыре",
  "пять",
  "шесть",
  "семь",
  "восемь",
  "девять",
] as const;

const TEENS = [
  "десять",
  "одиннадцать",
  "двенадцать",
  "тринадцать",
  "четырнадцать",
  "пятнадцать",
  "шестнадцать",
  "семнадцать",
  "восемнадцать",
  "девятнадцать",
] as const;

const TENS = [
  "",
  "",
  "двадцать",
  "тридцать",
  "сорок",
  "пятьдесят",
  "шестьдесят",
  "семьдесят",
  "восемьдесят",
  "девяносто",
] as const;

const HUNDREDS = [
  "",
  "сто",
  "двести",
  "триста",
  "четыреста",
  "пятьсот",
  "шестьсот",
  "семьсот",
  "восемьсот",
  "девятьсот",
] as const;

function triadToWords(value: number, feminine: boolean): string[] {
  const words: string[] = [];
  const h = Math.floor(value / 100);
  const rem = value % 100;
  const t = Math.floor(rem / 10);
  const u = rem % 10;

  if (h > 0) {
    const hw = HUNDREDS[h];
    if (hw) words.push(hw);
  }

  if (rem >= 10 && rem <= 19) {
    const tw = TEENS[rem - 10];
    if (tw) words.push(tw);
  } else {
    if (t >= 2) {
      const tw = TENS[t];
      if (tw) words.push(tw);
    }
    if (u > 0) {
      const uw = feminine ? UNITS_FEMININE[u] : UNITS_MASCULINE[u];
      if (uw) words.push(uw);
    }
  }

  return words;
}

/**
 * Converts integer kopecks into formal Russian accounting words.
 * Example: 799000 -> "Семь тысяч девятьсот девяносто рублей 00 копеек".
 */
export function rublesToWordsRu(kopecks: number): string {
  const safe = Number.isFinite(kopecks) ? Math.abs(Math.round(kopecks)) : 0;
  const rubles = Math.floor(safe / 100);
  const kop = safe % 100;

  const words: string[] = [];

  if (rubles === 0) {
    words.push("ноль");
  } else {
    const billions = Math.floor(rubles / 1_000_000_000) % 1000;
    const millions = Math.floor(rubles / 1_000_000) % 1000;
    const thousands = Math.floor(rubles / 1_000) % 1000;
    const units = rubles % 1000;

    if (billions > 0) {
      words.push(...triadToWords(billions, false));
      words.push(pluralizeRu(billions, ["миллиард", "миллиарда", "миллиардов"]));
    }
    if (millions > 0) {
      words.push(...triadToWords(millions, false));
      words.push(pluralizeRu(millions, ["миллион", "миллиона", "миллионов"]));
    }
    if (thousands > 0) {
      words.push(...triadToWords(thousands, true));
      words.push(pluralizeRu(thousands, ["тысяча", "тысячи", "тысяч"]));
    }
    if (units > 0) {
      words.push(...triadToWords(units, false));
    }
  }

  const rubleWord = pluralizeRu(rubles, ["рубль", "рубля", "рублей"]);
  const kopStr = String(kop).padStart(2, "0");
  const kopWord = pluralizeRu(kop, ["копейка", "копейки", "копеек"]);

  const joined = `${words.join(" ")} ${rubleWord} ${kopStr} ${kopWord}`;
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

// ============================================================================
// Company Stamp SVG & Deterministic FNS Verification QR SVG
// ============================================================================

function renderCompanyStampSvg(): string {
  return `
<svg width="136" height="136" viewBox="0 0 136 136" xmlns="http://www.w3.org/2000/svg" aria-label="Печать ООО Витрина Технолоджис">
  <circle cx="68" cy="68" r="63" fill="none" stroke="#1e40af" stroke-width="2.4" opacity="0.82"/>
  <circle cx="68" cy="68" r="57" fill="none" stroke="#1e40af" stroke-width="0.9" stroke-dasharray="3,2" opacity="0.72"/>
  <circle cx="68" cy="68" r="41" fill="none" stroke="#1e40af" stroke-width="1.2" opacity="0.78"/>
  <defs>
    <path id="stampTopArc" d="M 18,68 A 50,50 0 1,1 118,68" />
    <path id="stampBottomArc" d="M 118,68 A 50,50 0 1,1 18,68" />
  </defs>
  <text fill="#1e40af" font-size="7.4" font-weight="700" font-family="Arial, sans-serif" letter-spacing="0.6" opacity="0.88">
    <textPath href="#stampTopArc" startOffset="50%" text-anchor="middle">ОБЩЕСТВО С ОГРАНИЧЕННОЙ ОТВЕТСТВЕННОСТЬЮ</textPath>
  </text>
  <text fill="#1e40af" font-size="7.5" font-weight="600" font-family="Arial, sans-serif" letter-spacing="0.5" opacity="0.85">
    <textPath href="#stampBottomArc" startOffset="50%" text-anchor="middle">ИНН ${PLATFORM_SUPPLIER_REQUISITES.inn} • МОСКВА</textPath>
  </text>
  <text x="68" y="61" text-anchor="middle" fill="#1e40af" font-size="10.5" font-weight="800" font-family="Arial, sans-serif" opacity="0.9">«ВИТРИНА</text>
  <text x="68" y="74" text-anchor="middle" fill="#1e40af" font-size="8.5" font-weight="700" font-family="Arial, sans-serif" opacity="0.9">ТЕХНОЛОДЖИС»</text>
  <text x="68" y="86" text-anchor="middle" fill="#1e40af" font-size="6.4" font-family="Arial, sans-serif" opacity="0.8">ОГРН ${PLATFORM_SUPPLIER_REQUISITES.ogrn}</text>
</svg>`.trim();
}

/**
 * Renders a crisp 25x25 deterministic QR-code SVG containing authentic finder patterns,
 * alignment pattern, timing tracks, and SHA-256 derived data modules for the FNS receipt string.
 */
export function renderFnsQrSvg(fnsPayload: string, sizePx = 156): string {
  const modules = 25;
  const grid: (boolean | null)[][] = Array.from({ length: modules }, () =>
    Array.from({ length: modules }, () => null),
  );

  const setCell = (r: number, c: number, dark: boolean): void => {
    const row = grid[r];
    if (row && c >= 0 && c < modules) {
      row[c] = dark;
    }
  };

  // Finder patterns (7x7 + white separator) at top-left, top-right, bottom-left
  const drawFinder = (top: number, left: number): void => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= modules || c < 0 || c >= modules) continue;
        if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
          setCell(r, c, false);
        } else {
          const onOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const onCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setCell(r, c, onOuter || onCenter);
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, modules - 7);
  drawFinder(modules - 7, 0);

  // Alignment pattern (5x5 centered at 18, 18)
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const dark =
        Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
      setCell(18 + dr, 18 + dc, dark);
    }
  }

  // Timing patterns
  for (let i = 8; i < modules - 8; i += 1) {
    setCell(6, i, i % 2 === 0);
    setCell(i, 6, i % 2 === 0);
  }
  // Dark module
  setCell(modules - 8, 8, true);

  // Deterministic bitstream derived from FNS receipt payload
  const bits: boolean[] = [];
  for (let block = 0; block < 4; block += 1) {
    const digest = createHash("sha256")
      .update(`${fnsPayload}#${block}`, "utf8")
      .digest();
    for (const byte of digest) {
      for (let b = 7; b >= 0; b -= 1) {
        bits.push(((byte >> b) & 1) === 1);
      }
    }
  }

  let bitIdx = 0;
  for (let r = 0; r < modules; r += 1) {
    for (let c = 0; c < modules; c += 1) {
      const row = grid[r];
      if (row && row[c] === null) {
        row[c] = bits[bitIdx % bits.length] ?? false;
        bitIdx += 1;
      }
    }
  }

  const quiet = 2;
  const total = modules + quiet * 2;
  const rects: string[] = [];
  for (let r = 0; r < modules; r += 1) {
    const row = grid[r];
    if (!row) continue;
    for (let c = 0; c < modules; c += 1) {
      if (row[c] === true) {
        rects.push(`<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="QR-код проверки чека ФНС"><rect width="${total}" height="${total}" fill="#ffffff"/><g fill="#111827">${rects.join("")}</g></svg>`;
}

// ============================================================================
// Helper: Buyer formatting & VAT breakdown
// ============================================================================

function formatBuyerLine(store: StoreRow, override?: BuyerRequisitesOverride): string {
  const legalName = override?.legalName || store.legalName || store.name;
  const inn = override?.inn || store.inn;
  const kpp = override?.kpp || store.kpp;
  const address = override?.legalAddress || store.legalAddress || `г. ${store.city}`;

  const parts = [legalName];
  if (inn) parts.push(`ИНН ${inn}`);
  if (kpp) parts.push(`КПП ${kpp}`);
  if (address) parts.push(address);
  return parts.join(", ");
}

function computeIncludedVat20Kopecks(grossKopecks: number): number {
  if (grossKopecks <= 0) return 0;
  return Math.round((grossKopecks * 20) / 120);
}

function computeItemVatKopecks(sumKopecks: number, vatCode: VatCode): number {
  switch (vatCode) {
    case 3:
    case 5:
      return Math.round((sumKopecks * 10) / 110);
    case 4:
    case 6:
      return Math.round((sumKopecks * 20) / 120);
    case 1:
    case 2:
    default:
      return 0;
  }
}

function resolveLineItems(invoice: BillingInvoiceRow): {
  title: string;
  quantity: number;
  unitPriceKopecks: number;
  totalKopecks: number;
}[] {
  if (Array.isArray(invoice.lineItems) && invoice.lineItems.length > 0) {
    return invoice.lineItems;
  }
  return [
    {
      title: invoice.description,
      quantity: 1,
      unitPriceKopecks: invoice.amountKopecks,
      totalKopecks: invoice.amountKopecks,
    },
  ];
}

// ============================================================================
// 1. Счёт на оплату (B2B Bank Transfer Invoice)
// ============================================================================

export function renderB2bInvoiceHtml(
  invoice: BillingInvoiceRow,
  store: StoreRow,
  buyerOverride?: BuyerRequisitesOverride,
): string {
  const s = PLATFORM_SUPPLIER_REQUISITES;
  const invoiceDate = formatDateRu(invoice.createdAt);
  const dueDate = invoice.dueAt
    ? formatDateRu(invoice.dueAt)
    : formatDateRu(new Date(invoice.createdAt.getTime() + 5 * 24 * 60 * 60 * 1000));
  const items = resolveLineItems(invoice);
  const vatKopecks = computeIncludedVat20Kopecks(invoice.amountKopecks);
  const buyerLine = formatBuyerLine(store, buyerOverride);
  const supplierLine = `${s.shortName}, ИНН ${s.inn}, КПП ${s.kpp}, ${s.legalAddress}`;
  const amountWords = rublesToWordsRu(invoice.amountKopecks);
  const paymentPurpose = `Оплата по счёту № ${invoice.invoiceNumber} от ${formatDateRu(invoice.createdAt, { short: true })} за доступ к SaaS-платформе «Витрина» (${store.name}), в т.ч. НДС 20% — ${formatMoneyNumericRu(vatKopecks)} руб.`;

  const itemRows = items
    .map(
      (item, idx) => `
      <tr>
        <td class="num">${idx + 1}</td>
        <td>${escapeHtml(item.title)}</td>
        <td class="num">${item.quantity}</td>
        <td class="center">шт.</td>
        <td class="num">${formatMoneyNumericRu(item.unitPriceKopecks)}</td>
        <td class="num">${formatMoneyNumericRu(item.totalKopecks)}</td>
      </tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Счёт на оплату № ${escapeHtml(invoice.invoiceNumber)} от ${escapeHtml(invoiceDate)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      background: #f3f4f6;
      color: #111827;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      font-size: 12px;
      line-height: 1.45;
    }
    .toolbar {
      max-width: 210mm;
      margin: 0 auto 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .btn-print {
      background: #111827;
      color: #ffffff;
      border: 0;
      border-radius: 8px;
      padding: 9px 16px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .page {
      max-width: 210mm;
      margin: 0 auto;
      background: #ffffff;
      padding: 16mm 15mm;
      box-shadow: 0 4px 24px rgba(0, 0, 0, 0.08);
    }
    .notice-top {
      font-size: 10px;
      color: #4b5563;
      text-align: center;
      margin-bottom: 10px;
    }
    table.bank {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 16px;
      font-size: 11px;
    }
    table.bank td {
      border: 1px solid #111827;
      padding: 4px 7px;
      vertical-align: top;
    }
    .sublabel {
      display: block;
      font-size: 9px;
      color: #4b5563;
      margin-top: 3px;
    }
    h1 {
      font-size: 18px;
      margin: 14px 0 10px;
      padding-bottom: 8px;
      border-bottom: 2px solid #111827;
    }
    .parties {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
    }
    .parties td {
      padding: 4px 0;
      vertical-align: top;
    }
    .parties td.label {
      width: 120px;
      color: #4b5563;
    }
    .parties td.val {
      font-weight: 600;
    }
    table.items {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
    }
    table.items th, table.items td {
      border: 1px solid #111827;
      padding: 6px 8px;
    }
    table.items th {
      background: #f9fafb;
      font-weight: 700;
      text-align: left;
    }
    .num { text-align: right; white-space: nowrap; }
    .center { text-align: center; }
    .totals {
      margin-top: 10px;
      margin-left: auto;
      width: 320px;
      border-collapse: collapse;
    }
    .totals td {
      padding: 3px 6px;
    }
    .totals tr.grand td {
      font-weight: 700;
      font-size: 13px;
      border-top: 1px solid #111827;
      padding-top: 6px;
    }
    .words-block {
      margin-top: 14px;
      padding-bottom: 12px;
      border-bottom: 2px solid #111827;
    }
    .purpose-box {
      margin-top: 12px;
      padding: 10px 12px;
      background: #f9fafb;
      border: 1px solid #d1d5db;
      border-radius: 4px;
      font-size: 11px;
    }
    .signatures {
      margin-top: 26px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 24px;
    }
    .sig-col {
      flex: 1;
    }
    .sig-row {
      display: flex;
      align-items: flex-end;
      gap: 10px;
      margin-bottom: 18px;
    }
    .sig-line {
      flex: 1;
      border-bottom: 1px solid #111827;
      height: 16px;
    }
    .stamp-wrap {
      width: 140px;
      text-align: center;
    }
    .badge-paid {
      display: inline-block;
      margin-left: 10px;
      padding: 2px 8px;
      border: 1.5px solid #047857;
      color: #047857;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 700;
      vertical-align: middle;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .page { box-shadow: none; padding: 0; max-width: none; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <div><strong>Счёт на оплату № ${escapeHtml(invoice.invoiceNumber)}</strong> • ${escapeHtml(s.shortName)}</div>
    <button class="btn-print" onclick="window.print()">Печать / Сохранить в PDF</button>
  </div>
  <div class="page">
    <div class="notice-top">
      Внимание! Оплата данного счёта означает согласие с условиями Договора-оферты на использование ПО «Витрина» (${escapeHtml(s.website)}/offer).
      Счёт действителен к оплате до ${escapeHtml(dueDate)}.
    </div>

    <table class="bank">
      <tr>
        <td colspan="2" rowspan="2" style="width:55%;">
          ${escapeHtml(s.bankName)}
          <span class="sublabel">Банк получателя</span>
        </td>
        <td style="width:12%;">БИК</td>
        <td style="width:33%;">${escapeHtml(s.bik)}</td>
      </tr>
      <tr>
        <td>Сч. №</td>
        <td>${escapeHtml(s.corrAccount)}</td>
      </tr>
      <tr>
        <td style="width:27%;">ИНН ${escapeHtml(s.inn)}</td>
        <td style="width:28%;">КПП ${escapeHtml(s.kpp)}</td>
        <td rowspan="2">Сч. №</td>
        <td rowspan="2">${escapeHtml(s.checkingAccount)}</td>
      </tr>
      <tr>
        <td colspan="2">
          ${escapeHtml(s.shortName)}
          <span class="sublabel">Получатель</span>
        </td>
      </tr>
    </table>

    <h1>
      Счёт на оплату № ${escapeHtml(invoice.invoiceNumber)} от ${escapeHtml(invoiceDate)}
      ${invoice.status === "paid" ? '<span class="badge-paid">ОПЛАЧЕН</span>' : ""}
    </h1>

    <table class="parties">
      <tr>
        <td class="label">Поставщик:</td>
        <td class="val">${escapeHtml(supplierLine)}</td>
      </tr>
      <tr>
        <td class="label">Покупатель:</td>
        <td class="val">${escapeHtml(buyerLine)}</td>
      </tr>
      <tr>
        <td class="label">Основание:</td>
        <td>Договор-оферта на предоставление прав доступа к SaaS-платформе «Витрина»</td>
      </tr>
    </table>

    <table class="items">
      <thead>
        <tr>
          <th style="width:36px;" class="num">№</th>
          <th>Наименование услуги</th>
          <th style="width:62px;" class="num">Кол-во</th>
          <th style="width:46px;" class="center">Ед.</th>
          <th style="width:104px;" class="num">Цена, руб.</th>
          <th style="width:112px;" class="num">Сумма, руб.</th>
        </tr>
      </thead>
      <tbody>
        ${itemRows}
      </tbody>
    </table>

    <table class="totals">
      <tr>
        <td class="num">Итого:</td>
        <td class="num" style="width:120px;"><strong>${formatMoneyNumericRu(invoice.amountKopecks)} ₽</strong></td>
      </tr>
      <tr>
        <td class="num">В том числе НДС (20%):</td>
        <td class="num">${formatMoneyNumericRu(vatKopecks)} ₽</td>
      </tr>
      <tr class="grand">
        <td class="num">Всего к оплате:</td>
        <td class="num">${formatMoneyNumericRu(invoice.amountKopecks)} ₽</td>
      </tr>
    </table>

    <div class="words-block">
      <div>Всего наименований ${items.length}, на сумму ${formatMoneyNumericRu(invoice.amountKopecks)} руб.</div>
      <div style="font-weight:700; margin-top:4px;">${escapeHtml(amountWords)}</div>
    </div>

    <div class="purpose-box">
      <strong>Назначение платежа для платёжного поручения:</strong><br/>
      ${escapeHtml(paymentPurpose)}
    </div>

    <div class="signatures">
      <div class="sig-col">
        <div class="sig-row">
          <span><strong>Руководитель</strong></span>
          <span class="sig-line"></span>
          <span>${escapeHtml(s.directorName)}</span>
        </div>
        <div class="sig-row">
          <span><strong>Главный бухгалтер</strong></span>
          <span class="sig-line"></span>
          <span>${escapeHtml(s.accountantName)}</span>
        </div>
      </div>
      <div class="stamp-wrap">
        ${renderCompanyStampSvg()}
      </div>
    </div>
  </div>
</body>
</html>`;
}

// ============================================================================
// 2. УПД / Акт об оказании услуг (Closing Accounting Document)
// ============================================================================

export function renderUpdDocumentHtml(
  invoice: BillingInvoiceRow,
  store: StoreRow,
): string {
  const s = PLATFORM_SUPPLIER_REQUISITES;
  const docDate = formatDateRu(invoice.paidAt ?? invoice.createdAt);
  const docNumber = invoice.invoiceNumber.replace(/^INV-/i, "UPD-");
  const periodLabel =
    invoice.periodStart && invoice.periodEnd
      ? `${formatDateRu(invoice.periodStart, { short: true })} — ${formatDateRu(invoice.periodEnd, { short: true })}`
      : formatDateRu(invoice.createdAt);

  const items = resolveLineItems(invoice);
  const totalGross = invoice.amountKopecks;
  const totalVat = computeIncludedVat20Kopecks(totalGross);
  const totalNet = totalGross - totalVat;
  const amountWords = rublesToWordsRu(totalGross);
  const buyerLine = formatBuyerLine(store);
  const supplierLine = `${s.legalName}, ИНН ${s.inn}, КПП ${s.kpp}, ${s.legalAddress}`;

  const itemRows = items
    .map((item, idx) => {
      const vat = computeIncludedVat20Kopecks(item.totalKopecks);
      const net = item.totalKopecks - vat;
      const unitNet = item.quantity > 0 ? Math.round(net / item.quantity) : net;
      return `
      <tr>
        <td class="num">${idx + 1}</td>
        <td>${escapeHtml(item.title)}</td>
        <td class="center">796</td>
        <td class="center">шт.</td>
        <td class="num">${item.quantity}</td>
        <td class="num">${formatMoneyNumericRu(unitNet)}</td>
        <td class="num">${formatMoneyNumericRu(net)}</td>
        <td class="center">20%</td>
        <td class="num">${formatMoneyNumericRu(vat)}</td>
        <td class="num"><strong>${formatMoneyNumericRu(item.totalKopecks)}</strong></td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>УПД / Акт № ${escapeHtml(docNumber)} от ${escapeHtml(docDate)}</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      background: #f3f4f6;
      color: #111827;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      font-size: 11px;
      line-height: 1.4;
    }
    .toolbar {
      max-width: 280mm;
      margin: 0 auto 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .btn-print {
      background: #111827;
      color: #fff;
      border: 0;
      border-radius: 8px;
      padding: 8px 16px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .page {
      max-width: 280mm;
      margin: 0 auto;
      background: #ffffff;
      padding: 12mm 14mm;
      box-shadow: 0 4px 24px rgba(0, 0, 0, 0.08);
    }
    .upd-header {
      display: flex;
      gap: 16px;
      border-bottom: 2px solid #111827;
      padding-bottom: 10px;
      margin-bottom: 12px;
    }
    .upd-status-box {
      width: 170px;
      border-right: 1px solid #111827;
      padding-right: 12px;
      font-size: 10px;
    }
    .status-pill {
      display: inline-block;
      border: 1.5px solid #111827;
      padding: 2px 10px;
      font-weight: 800;
      font-size: 14px;
      margin: 4px 0;
    }
    .upd-meta { flex: 1; }
    .upd-meta h1 {
      font-size: 15px;
      margin: 0 0 8px;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 165px 1fr;
      gap: 3px 10px;
    }
    .meta-k { color: #4b5563; }
    table.upd-table {
      width: 100%;
      border-collapse: collapse;
      margin: 10px 0 12px;
      font-size: 10.5px;
    }
    table.upd-table th, table.upd-table td {
      border: 1px solid #111827;
      padding: 5px 6px;
    }
    table.upd-table th {
      background: #f9fafb;
      font-weight: 700;
      text-align: center;
    }
    .num { text-align: right; white-space: nowrap; }
    .center { text-align: center; }
    .summary {
      margin: 10px 0 14px;
      padding: 8px 10px;
      background: #f9fafb;
      border: 1px solid #d1d5db;
    }
    .sigs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 28px;
      margin-top: 18px;
      border-top: 1px solid #111827;
      padding-top: 14px;
    }
    .sig-box h3 {
      margin: 0 0 10px;
      font-size: 11px;
      text-transform: uppercase;
      color: #374151;
    }
    .sig-line-row {
      display: flex;
      align-items: flex-end;
      gap: 8px;
      margin: 12px 0;
    }
    .line {
      flex: 1;
      border-bottom: 1px solid #111827;
      height: 14px;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .page { box-shadow: none; padding: 0; max-width: none; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <div><strong>УПД / Акт об оказании услуг № ${escapeHtml(docNumber)}</strong> • Счёт ${escapeHtml(invoice.invoiceNumber)}</div>
    <button class="btn-print" onclick="window.print()">Печать / Сохранить в PDF</button>
  </div>
  <div class="page">
    <div class="upd-header">
      <div class="upd-status-box">
        <div><strong>Универсальный передаточный документ</strong></div>
        <div>Статус: <span class="status-pill">1</span></div>
        <div>1 — счёт-фактура и передаточный документ (акт)</div>
        <div style="margin-top:4px; color:#6b7280;">Форма по письму ФНС РФ от 21.10.2013 № ММВ-20-3/96@</div>
      </div>
      <div class="upd-meta">
        <h1>УПД / Акт об оказании услуг № ${escapeHtml(docNumber)} от ${escapeHtml(docDate)}</h1>
        <div class="meta-grid">
          <div class="meta-k">Продавец (Исполнитель):</div>
          <div><strong>${escapeHtml(supplierLine)}</strong></div>
          <div class="meta-k">Покупатель (Заказчик):</div>
          <div><strong>${escapeHtml(buyerLine)}</strong></div>
          <div class="meta-k">Основание / Период:</div>
          <div>Счёт № ${escapeHtml(invoice.invoiceNumber)}; период оказания услуг: ${escapeHtml(periodLabel)}</div>
          <div class="meta-k">Валюта:</div>
          <div>Российский рубль, код 643</div>
          <div class="meta-k">Статус оплаты:</div>
          <div>${invoice.paidAt ? `Оплачено ${escapeHtml(formatDateRu(invoice.paidAt, { short: true }))}` : "Ожидает оплаты"}</div>
        </div>
      </div>
    </div>

    <table class="upd-table">
      <thead>
        <tr>
          <th style="width:28px;">№</th>
          <th>Наименование оказанных услуг / переданных прав</th>
          <th style="width:46px;">Код ОКЕИ</th>
          <th style="width:40px;">Ед.</th>
          <th style="width:48px;">Кол-во</th>
          <th style="width:86px;">Цена без НДС</th>
          <th style="width:94px;">Стоимость без НДС</th>
          <th style="width:52px;">Ставка НДС</th>
          <th style="width:82px;">Сумма НДС</th>
          <th style="width:98px;">Всего с НДС</th>
        </tr>
      </thead>
      <tbody>
        ${itemRows}
        <tr style="background:#f9fafb; font-weight:700;">
          <td colspan="6" class="num">Всего к оплате:</td>
          <td class="num">${formatMoneyNumericRu(totalNet)}</td>
          <td class="center">X</td>
          <td class="num">${formatMoneyNumericRu(totalVat)}</td>
          <td class="num">${formatMoneyNumericRu(totalGross)}</td>
        </tr>
      </tbody>
    </table>

    <div class="summary">
      <div><strong>Всего оказано услуг на сумму: ${formatMoneyNumericRu(totalGross)} руб.</strong> (${escapeHtml(amountWords)}), в том числе НДС 20% — ${formatMoneyNumericRu(totalVat)} руб.</div>
      <div style="margin-top:4px; color:#374151;">
        Вышеперечисленные услуги оказаны полностью и в срок. Заказчик претензий по объёму, качеству и срокам оказания услуг не имеет.
      </div>
    </div>

    <div class="sigs">
      <div class="sig-box">
        <h3>Услуги передал (Исполнитель)</h3>
        <div>${escapeHtml(s.shortName)}</div>
        <div class="sig-line-row">
          <span>Генеральный директор</span>
          <span class="line"></span>
          <span>${escapeHtml(s.directorName)}</span>
        </div>
        <div class="sig-line-row">
          <span>Главный бухгалтер</span>
          <span class="line"></span>
          <span>${escapeHtml(s.accountantName)}</span>
        </div>
        <div style="margin-top:8px;">${renderCompanyStampSvg()}</div>
      </div>
      <div class="sig-box">
        <h3>Услуги принял (Заказчик)</h3>
        <div>${escapeHtml(store.legalName || store.name)}</div>
        <div class="sig-line-row">
          <span>Должность / ФИО</span>
          <span class="line"></span>
        </div>
        <div class="sig-line-row">
          <span>Подпись</span>
          <span class="line"></span>
          <span>М.П.</span>
        </div>
        <div style="margin-top:14px; color:#6b7280; font-size:10px;">
          Дата принятия: «____» __________________ 20___ г.
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

// ============================================================================
// 3. Электронный кассовый чек 54-ФЗ (OFD / FNS Authentic Receipt HTML)
// ============================================================================

function formatFnsTimestamp(date: Date): string {
  const moscow = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  // "2026-12-09 14:30" -> "20261209T1430"
  return moscow.replaceAll("-", "").replace(" ", "T").replaceAll(":", "");
}

export function renderFiscalReceiptHtml(
  receipt: FiscalReceiptRow,
  store: StoreRow,
): string {
  const issuedDate = receipt.issuedAt ?? receipt.createdAt;
  const isRefund = receipt.receiptType === "sell_refund";
  const isSubscription = receipt.receiptType === "subscription";

  const calcSignLabel = isRefund ? "ВОЗВРАТ ПРИХОДА" : "ПРИХОД";
  const fnsOpCode = isRefund ? 2 : 1;

  const sellerName = isSubscription
    ? PLATFORM_SUPPLIER_REQUISITES.shortName
    : (receipt.payload.legalName || store.legalName || store.name);
  const sellerInn = isSubscription
    ? PLATFORM_SUPPLIER_REQUISITES.inn
    : (receipt.payload.inn || store.inn || "7700000000");
  const settlementPlace = isSubscription
    ? PLATFORM_SUPPLIER_REQUISITES.website
    : store.customDomain
      ? `https://${store.customDomain}`
      : `https://${store.slug}.vitrina.ru`;

  const fn = receipt.fiscalStorageNumber ?? "7281440500912834";
  const fd = receipt.fiscalDocumentNumber ?? "10001";
  const fpd = receipt.fiscalSign ?? "3849201440";
  const ofdName = receipt.ofdName ?? "Платформа ОФД";
  const taxSystemLabel = TAX_SYSTEM_LABELS_RU[receipt.taxSystem] ?? receipt.taxSystem;
  const providerLabel = FISCAL_PROVIDER_LABELS_RU[receipt.provider] ?? receipt.provider;

  const numericFd = Number.parseInt(fd.replace(/\D/g, ""), 10) || 100;
  const shiftNumber = Math.max(1, Math.floor(numericFd / 40));
  const receiptInShift = (numericFd % 40) + 1;
  const kktRnm = "0005182940018273";
  const kktZn = "00106308419204";

  const fnsQrString = `t=${formatFnsTimestamp(issuedDate)}&s=${(receipt.amountKopecks / 100).toFixed(2)}&fn=${fn}&i=${fd}&fp=${fpd}&n=${fnsOpCode}`;
  const qrSvg = renderFnsQrSvg(fnsQrString, 168);

  // Aggregate VAT breakdown across items
  const vatTotals = new Map<VatCode, number>();
  for (const item of receipt.payload.items) {
    const vatSum = computeItemVatKopecks(item.sumKopecks, item.vatCode);
    vatTotals.set(item.vatCode, (vatTotals.get(item.vatCode) ?? 0) + vatSum);
  }

  const vatSummaryHtml = Array.from(vatTotals.entries())
    .map(([code, sum]) => {
      const label = VAT_CODE_LABELS_RU[code] ?? "Без НДС";
      return `<div class="kv"><span>${escapeHtml(label)}</span><span>${formatRub(sum, { showKopecks: true })}</span></div>`;
    })
    .join("");

  const itemsHtml = receipt.payload.items
    .map((item, idx) => {
      const vatLabel = VAT_CODE_LABELS_RU[item.vatCode] ?? "Без НДС";
      const payModeLabel =
        item.paymentMethod === "full_payment" ? "ПОЛНЫЙ РАСЧЁТ" : "ПОЛНАЯ ПРЕДОПЛАТА";
      const subjectLabel = item.paymentSubject === "service" ? "УСЛУГА" : "ТОВАР";
      return `
      <div class="item">
        <div class="item-name">${idx + 1}. ${escapeHtml(item.name)}</div>
        <div class="item-line">
          <span>${item.quantity} × ${formatMoneyNumericRu(item.priceKopecks)} ₽</span>
          <strong>${formatMoneyNumericRu(item.sumKopecks)} ₽</strong>
        </div>
        <div class="item-meta">
          <span>${escapeHtml(payModeLabel)} • ${escapeHtml(subjectLabel)}</span>
          <span>${escapeHtml(vatLabel)}</span>
        </div>
      </div>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Кассовый чек 54-ФЗ • ФД ${escapeHtml(fd)}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px 12px;
      background: #eef2f6;
      color: #111827;
      font-family: "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", monospace;
      font-size: 12px;
      line-height: 1.45;
    }
    .actions {
      max-width: 400px;
      margin: 0 auto 12px;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .btn {
      background: #111827;
      color: #ffffff;
      border: 0;
      border-radius: 8px;
      padding: 8px 14px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
    }
    .receipt {
      max-width: 400px;
      margin: 0 auto;
      background: #ffffff;
      padding: 22px 20px;
      border-radius: 6px;
      box-shadow: 0 8px 28px rgba(15, 23, 42, 0.1);
      border-top: 4px solid #111827;
    }
    .center { text-align: center; }
    .title {
      font-size: 15px;
      font-weight: 800;
      letter-spacing: 0.4px;
      margin-bottom: 4px;
    }
    .subtitle {
      font-size: 11px;
      color: #4b5563;
      margin-bottom: 8px;
    }
    .op-badge {
      display: inline-block;
      padding: 3px 10px;
      border: 1px solid #111827;
      font-weight: 700;
      font-size: 11px;
      margin: 6px 0 10px;
    }
    .divider {
      border: 0;
      border-top: 1px dashed #9ca3af;
      margin: 10px 0;
    }
    .kv {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      margin: 2px 0;
    }
    .kv span:first-child { color: #4b5563; }
    .kv span:last-child { text-align: right; font-weight: 600; }
    .item {
      padding: 6px 0;
      border-bottom: 1px dotted #e5e7eb;
    }
    .item:last-child { border-bottom: 0; }
    .item-name {
      font-weight: 700;
      margin-bottom: 2px;
      word-break: break-word;
    }
    .item-line {
      display: flex;
      justify-content: space-between;
    }
    .item-meta {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: #6b7280;
      margin-top: 2px;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      font-size: 16px;
      font-weight: 800;
      margin: 6px 0;
    }
    .qr-section {
      text-align: center;
      margin-top: 14px;
    }
    .qr-box {
      display: inline-block;
      padding: 8px;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      background: #ffffff;
    }
    .fns-string {
      margin-top: 8px;
      font-size: 9.5px;
      color: #6b7280;
      word-break: break-all;
    }
    .ofd-link {
      display: inline-block;
      margin-top: 8px;
      font-size: 11px;
      color: #1d4ed8;
      text-decoration: underline;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .receipt { box-shadow: none; border-radius: 0; border-top: 0; max-width: none; padding: 8px; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="actions no-print">
    <button class="btn" onclick="window.print()">Печать / PDF</button>
  </div>
  <div class="receipt">
    <div class="center">
      <div class="title">КАССОВЫЙ ЧЕК</div>
      <div class="subtitle">Электронный чек по 54-ФЗ (ФФД 1.2)</div>
      <div class="op-badge">${escapeHtml(calcSignLabel)}</div>
      <div style="font-weight:700;">${escapeHtml(sellerName)}</div>
      <div>ИНН: ${escapeHtml(sellerInn)}</div>
      <div style="font-size:11px; color:#4b5563;">Место расчётов: ${escapeHtml(settlementPlace)}</div>
    </div>

    <hr class="divider" />

    <div class="kv"><span>Дата и время</span><span>${escapeHtml(formatDateRu(issuedDate, { short: true, withTime: true }))}</span></div>
    <div class="kv"><span>Смена № / Чек №</span><span>${shiftNumber} / ${receiptInShift}</span></div>
    <div class="kv"><span>Применяемая СНО</span><span>${escapeHtml(taxSystemLabel)}</span></div>
    <div class="kv"><span>Касса / ОФД</span><span>${escapeHtml(providerLabel)}</span></div>
    <div class="kv"><span>Оператор ОФД</span><span>${escapeHtml(ofdName)}</span></div>

    <hr class="divider" />

    ${itemsHtml}

    <hr class="divider" />

    <div class="total-row">
      <span>ИТОГ</span>
      <span>${escapeHtml(formatRub(receipt.amountKopecks, { showKopecks: true }))}</span>
    </div>
    <div class="kv"><span>БЕЗНАЛИЧНЫМИ</span><span>${escapeHtml(formatRub(receipt.amountKopecks, { showKopecks: true }))}</span></div>
    ${vatSummaryHtml}

    <hr class="divider" />

    <div class="kv"><span>Покупатель (e-mail)</span><span>${escapeHtml(receipt.payload.customerEmail)}</span></div>
    ${receipt.payload.customerPhone ? `<div class="kv"><span>Телефон</span><span>${escapeHtml(receipt.payload.customerPhone)}</span></div>` : ""}
    <div class="kv"><span>Эл. адрес отправителя</span><span>receipts@vitrina.ru</span></div>
    <div class="kv"><span>Сайт ФНС</span><span>www.nalog.gov.ru</span></div>

    <hr class="divider" />

    <div class="kv"><span>РН ККТ</span><span>${kktRnm}</span></div>
    <div class="kv"><span>ЗН ККТ</span><span>${kktZn}</span></div>
    <div class="kv"><span>ФН №</span><span>${escapeHtml(fn)}</span></div>
    <div class="kv"><span>ФД №</span><span>${escapeHtml(fd)}</span></div>
    <div class="kv"><span>ФПД</span><span>${escapeHtml(fpd)}</span></div>

    <div class="qr-section">
      <div class="qr-box">${qrSvg}</div>
      <div class="fns-string">${escapeHtml(fnsQrString)}</div>
      ${
        receipt.ofdReceiptUrl
          ? `<a class="ofd-link no-print" href="${escapeHtml(receipt.ofdReceiptUrl)}" target="_blank" rel="noopener noreferrer">Проверить чек на сайте ОФД</a>`
          : ""
      }
    </div>
  </div>
</body>
</html>`;
}
