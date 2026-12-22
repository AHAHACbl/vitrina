import type { OrderRow, ShipmentRow, StoreRow } from "@vitrina/db";
import {
  DELIVERY_MODE_LABELS_RU,
  DELIVERY_PROVIDERS_CATALOG,
  formatDateRu,
  formatPhoneRu,
  formatRub,
} from "@vitrina/shared";

export interface RenderShipmentLabelInput {
  shipment: ShipmentRow;
  order: OrderRow;
  store: StoreRow;
}

/**
 * ISO/IEC 15417 Code 128 bar/space width patterns (indices 0..106).
 * Symbols 0..105 have 6 alternating bar/space digits summing to 11 modules.
 * Symbol 106 (STOP) has 7 digits summing to 13 modules.
 */
const CODE128_PATTERNS: readonly string[] = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312",
  "132212", "221213", "221312", "231212", "112232", "122132", "122231", "113222",
  "123122", "123221", "223211", "221132", "221231", "213212", "223112", "312131",
  "311222", "321122", "321221", "312212", "322112", "322211", "212123", "212321",
  "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121",
  "313121", "211331", "231131", "213113", "213311", "213131", "311123", "311321",
  "331121", "312113", "312311", "332111", "314111", "221411", "431111", "111224",
  "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114",
  "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112",
  "421211", "212141", "214121", "412121", "111143", "111341", "131141", "114113",
  "114311", "411113", "411311", "113141", "114131", "311141", "411131", "211412",
  "211214", "211232", "2331112",
];

const START_CODE_B = 104;
const STOP_CODE = 106;

function escapeHtml(raw: string | null | undefined): string {
  if (!raw) {
    return "";
  }
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeBarcodeText(raw: string): string {
  const ascii = raw
    .trim()
    .toUpperCase()
    .replace(/[^ -~]/g, "");
  return ascii.length > 0 ? ascii : "VITRINA-000000";
}

/**
 * Generates an inline ISO/IEC 15417 Code 128B vector SVG barcode.
 */
export function generateCode128Svg(
  rawValue: string,
  options: { barHeight?: number; quietZone?: number } = {},
): string {
  const value = sanitizeBarcodeText(rawValue);
  const barHeight = options.barHeight ?? 68;
  const quietZone = options.quietZone ?? 10;

  const codes: number[] = [START_CODE_B];
  let checksum = START_CODE_B;

  for (let i = 0; i < value.length; i += 1) {
    const code = Math.max(0, Math.min(94, value.charCodeAt(i) - 32));
    codes.push(code);
    checksum += code * (i + 1);
  }

  codes.push(checksum % 103);
  codes.push(STOP_CODE);

  const rects: string[] = [];
  let cursor = quietZone;

  for (const symbol of codes) {
    const pattern = CODE128_PATTERNS[symbol] ?? "212222";
    for (let i = 0; i < pattern.length; i += 1) {
      const width = Number(pattern[i] ?? "1");
      const isBar = i % 2 === 0;
      if (isBar) {
        rects.push(`<rect x="${cursor}" y="0" width="${width}" height="${barHeight}" fill="#000000"/>`);
      }
      cursor += width;
    }
  }

  const totalWidth = cursor + quietZone;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${barHeight}" width="100%" height="${barHeight}" preserveAspectRatio="none" role="img" aria-label="Штрихкод ${escapeHtml(value)}">`,
    `<rect x="0" y="0" width="${totalWidth}" height="${barHeight}" fill="#FFFFFF"/>`,
    ...rects,
    `</svg>`,
  ].join("");
}

function formatWeightKg(grams: number): string {
  const kg = Math.max(0.05, grams / 1000);
  return `${new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(kg)} кг`;
}

function getContrastTextColor(hexColor: string): string {
  const clean = hexColor.replace("#", "");
  if (clean.length !== 6) {
    return "#FFFFFF";
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65 ? "#111827" : "#FFFFFF";
}

/**
 * Renders an authentic Russian 100×150mm thermal shipping label with vector Code 128B barcode.
 */
export function renderShipmentLabelHtml({
  shipment,
  order,
  store,
}: RenderShipmentLabelInput): string {
  const carrierMeta = DELIVERY_PROVIDERS_CATALOG[shipment.providerCode];
  const badgeBg = carrierMeta.badgeColor || "#111827";
  const badgeFg = getContrastTextColor(badgeBg);
  const modeLabel = DELIVERY_MODE_LABELS_RU[shipment.mode];

  const isCod =
    order.paymentProvider === "cod" && order.paymentStatus !== "paid";
  const paymentBadgeText = isCod
    ? `НАЛОЖЕННЫЙ ПЛАТЁЖ: ${formatRub(order.totalKopecks)}`
    : "ОПЛАЧЕНО";

  const trackingBarcodeSvg = generateCode128Svg(shipment.trackingNumber, {
    barHeight: 62,
  });
  const orderBarcodeSvg = generateCode128Svg(order.orderNumber, {
    barHeight: 34,
  });

  const senderTitle = store.legalName || store.name;
  const senderAddress = store.legalAddress || `г. ${store.city}`;
  const recipientPhone = formatPhoneRu(order.customerPhone);
  const senderPhone = store.contactPhone ? formatPhoneRu(store.contactPhone) : "—";
  const createdDateStr = formatDateRu(shipment.createdAt, { short: true, withTime: true });
  const etaDateStr = shipment.estimatedDeliveryAt
    ? formatDateRu(shipment.estimatedDeliveryAt, { short: true })
    : "—";

  const pvzSection = shipment.pvzCode
    ? `<div class="pvz-box">
        <div class="pvz-label">КОД ПВЗ / ОТДЕЛЕНИЯ</div>
        <div class="pvz-code">${escapeHtml(shipment.pvzCode)}</div>
        ${shipment.pvzAddress ? `<div class="pvz-addr">${escapeHtml(shipment.pvzAddress)}</div>` : ""}
      </div>`
    : "";

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Этикетка ${escapeHtml(shipment.trackingNumber)} — Заказ ${escapeHtml(order.orderNumber)}</title>
  <style>
    @page {
      size: 100mm 150mm;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      background: #F3F4F6;
      color: #111827;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 16px;
      gap: 12px;
    }
    .toolbar {
      display: flex;
      align-items: center;
      gap: 10px;
      background: #FFFFFF;
      border: 1px solid #E5E7EB;
      border-radius: 10px;
      padding: 10px 14px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
      width: 100mm;
      justify-content: space-between;
    }
    .toolbar-title {
      font-size: 12px;
      color: #4B5563;
      font-weight: 500;
    }
    .btn-print {
      background: #111827;
      color: #FFFFFF;
      border: none;
      border-radius: 7px;
      padding: 7px 14px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-print:hover {
      background: #1F2937;
    }
    .label-sheet {
      width: 100mm;
      min-height: 150mm;
      background: #FFFFFF;
      border: 1.5px solid #111827;
      padding: 4mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 2.5mm;
    }
    .header-row {
      display: flex;
      justify-content: space-between;
      align-items: stretch;
      border-bottom: 1.5px solid #111827;
      padding-bottom: 2.5mm;
      gap: 2mm;
    }
    .carrier-badge {
      background: ${escapeHtml(badgeBg)};
      color: ${escapeHtml(badgeFg)};
      font-size: 13pt;
      font-weight: 800;
      padding: 2mm 3.5mm;
      border-radius: 2mm;
      letter-spacing: 0.02em;
      display: flex;
      align-items: center;
    }
    .order-meta {
      text-align: right;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .order-number {
      font-size: 11pt;
      font-weight: 800;
    }
    .order-date {
      font-size: 7.5pt;
      color: #374151;
      margin-top: 0.5mm;
    }
    .barcode-block {
      border-bottom: 1.5px solid #111827;
      padding-bottom: 2.5mm;
      text-align: center;
    }
    .barcode-wrap {
      width: 100%;
      padding: 1mm 2mm;
    }
    .tracking-number {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 13pt;
      font-weight: 800;
      letter-spacing: 0.08em;
      margin-top: 1mm;
    }
    .tariff-strip {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 8pt;
      border-bottom: 1px dashed #6B7280;
      padding-bottom: 2mm;
      gap: 2mm;
    }
    .mode-pill {
      border: 1px solid #111827;
      padding: 0.8mm 2mm;
      font-weight: 700;
      font-size: 7.5pt;
      text-transform: uppercase;
    }
    .section {
      border-bottom: 1px solid #D1D5DB;
      padding-bottom: 2mm;
    }
    .section-title {
      font-size: 6.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #4B5563;
      margin-bottom: 1mm;
    }
    .sender-name {
      font-size: 8.5pt;
      font-weight: 700;
    }
    .text-sm {
      font-size: 7.8pt;
      line-height: 1.3;
      color: #1F2937;
    }
    .recipient-city {
      font-size: 12pt;
      font-weight: 800;
      text-transform: uppercase;
      margin-bottom: 0.8mm;
    }
    .recipient-name {
      font-size: 9.5pt;
      font-weight: 700;
    }
    .recipient-phone {
      font-size: 9pt;
      font-weight: 700;
      margin-top: 0.5mm;
    }
    .pvz-box {
      border: 1.5px solid #111827;
      padding: 2mm 2.5mm;
      background: #F9FAFB;
    }
    .pvz-label {
      font-size: 6.5pt;
      font-weight: 700;
      color: #374151;
      letter-spacing: 0.05em;
    }
    .pvz-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 13pt;
      font-weight: 800;
      margin-top: 0.5mm;
    }
    .pvz-addr {
      font-size: 7.5pt;
      margin-top: 0.8mm;
      color: #1F2937;
    }
    .metrics-grid {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      border: 1px solid #111827;
    }
    .metric-cell {
      padding: 1.5mm 2mm;
      border-right: 1px solid #111827;
    }
    .metric-cell:last-child {
      border-right: none;
    }
    .metric-label {
      font-size: 6.5pt;
      text-transform: uppercase;
      color: #4B5563;
    }
    .metric-val {
      font-size: 8.8pt;
      font-weight: 800;
      margin-top: 0.4mm;
    }
    .payment-banner {
      text-align: center;
      font-size: 10pt;
      font-weight: 800;
      padding: 2mm;
      letter-spacing: 0.03em;
      border: 1.5px solid #111827;
      background: ${isCod ? "#111827" : "#FFFFFF"};
      color: ${isCod ? "#FFFFFF" : "#111827"};
    }
    .footer-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 3mm;
      padding-top: 1mm;
    }
    .mini-barcode {
      width: 44mm;
    }
    .footer-brand {
      font-size: 6.8pt;
      color: #4B5563;
      text-align: right;
      line-height: 1.3;
    }
    @media print {
      body {
        background: #FFFFFF;
        padding: 0;
        gap: 0;
      }
      .toolbar {
        display: none !important;
      }
      .label-sheet {
        border: none;
        width: 100mm;
        height: 150mm;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span class="toolbar-title">Термоэтикетка 100×150 мм • ${escapeHtml(carrierMeta.shortName)}</span>
    <button type="button" class="btn-print" onclick="window.print()">Печать этикетки</button>
  </div>

  <main class="label-sheet">
    <div>
      <div class="header-row">
        <div class="carrier-badge">${escapeHtml(carrierMeta.shortName)}</div>
        <div class="order-meta">
          <div class="order-number">Заказ ${escapeHtml(order.orderNumber)}</div>
          <div class="order-date">от ${escapeHtml(createdDateStr)}</div>
        </div>
      </div>

      <div class="barcode-block">
        <div class="barcode-wrap">${trackingBarcodeSvg}</div>
        <div class="tracking-number">${escapeHtml(shipment.trackingNumber)}</div>
      </div>

      <div class="tariff-strip">
        <span class="mode-pill">${escapeHtml(modeLabel)}</span>
        <span>${escapeHtml(shipment.tariffName || carrierMeta.shortName)}</span>
      </div>
    </div>

    <div class="section">
      <div class="section-title">Отправитель</div>
      <div class="sender-name">${escapeHtml(senderTitle)}${store.inn ? ` • ИНН ${escapeHtml(store.inn)}` : ""}</div>
      <div class="text-sm">${escapeHtml(senderAddress)} • Тел.: ${escapeHtml(senderPhone)}</div>
    </div>

    <div class="section">
      <div class="section-title">Получатель</div>
      <div class="recipient-city">${escapeHtml(shipment.recipientCity)}</div>
      <div class="recipient-name">${escapeHtml(order.customerName)}</div>
      <div class="recipient-phone">${escapeHtml(recipientPhone)}</div>
      <div class="text-sm" style="margin-top: 1mm;">${escapeHtml(shipment.recipientAddress)}</div>
    </div>

    ${pvzSection}

    <div>
      <div class="metrics-grid">
        <div class="metric-cell">
          <div class="metric-label">Вес брутто</div>
          <div class="metric-val">${escapeHtml(formatWeightKg(shipment.weightGrams))}</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Мест</div>
          <div class="metric-val">1 / 1</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">План. вручение</div>
          <div class="metric-val">${escapeHtml(etaDateStr)}</div>
        </div>
      </div>

      <div class="payment-banner" style="margin-top: 2mm;">
        ${escapeHtml(paymentBadgeText)}
      </div>

      <div class="footer-row">
        <div class="mini-barcode">${orderBarcodeSvg}</div>
        <div class="footer-brand">
          <strong>Витрина Логистика</strong><br />
          ${escapeHtml(store.name)}<br />
          ID: ${escapeHtml(shipment.id.slice(0, 8).toUpperCase())}
        </div>
      </div>
    </div>
  </main>
</body>
</html>`;
}
