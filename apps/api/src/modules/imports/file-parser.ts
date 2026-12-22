import { XMLParser } from "fast-xml-parser";
import * as XLSX from "xlsx";
import type { ImportJobErrorJson, ProductOptionJson } from "@vitrina/db";
import { slugifyRu } from "@vitrina/shared";
import { rublesToKopecks } from "./ozon.adapter.js";
import type {
  ColumnMapping,
  FileParseResult,
  FilePreviewResult,
  ImportFieldKey,
  ImportFileFormat,
  NormalizedImportProduct,
  NormalizedImportVariant,
} from "./types.js";

type XlsxModule = typeof XLSX;

function resolveXlsx(): XlsxModule {
  if (typeof XLSX.read === "function") {
    return XLSX;
  }
  const maybeDefault = (XLSX as unknown as { default?: XlsxModule }).default;
  if (maybeDefault && typeof maybeDefault.read === "function") {
    return maybeDefault;
  }
  throw new Error("Библиотека xlsx недоступна в среде выполнения");
}

// ============================================================================
// Header Auto-Detection Dictionaries (Russian, English, Ozon, WB, Shopify)
// ============================================================================

const FIELD_HEADER_ALIASES: Readonly<Record<ImportFieldKey, readonly string[]>> = {
  title: [
    "наименование",
    "название",
    "наименование товара",
    "название товара",
    "товар",
    "title",
    "name",
    "product title",
    "product name",
    "название модели",
  ],
  subtitle: [
    "подзаголовок",
    "краткое описание",
    "subtitle",
    "short description",
  ],
  description: [
    "описание",
    "описание товара",
    "аннотация",
    "description",
    "body (html)",
    "body html",
    "полное описание",
  ],
  sku: [
    "артикул",
    "артикул продавца",
    "артикул поставщика",
    "артикул товара",
    "sku",
    "variant sku",
    "offer_id",
    "offer id",
    "код товара",
    "vendorcode",
    "vendor code",
  ],
  barcode: [
    "штрихкод",
    "штрих-код",
    "штрихкод товара",
    "баркод",
    "ean",
    "ean13",
    "ean-13",
    "barcode",
    "variant barcode",
  ],
  price: [
    "цена",
    "цена, руб",
    "цена (руб)",
    "цена руб",
    "цена продажи",
    "текущая цена",
    "розничная цена",
    "цена со скидкой",
    "price",
    "variant price",
    "цена, ₽",
  ],
  compareAtPrice: [
    "старая цена",
    "цена до скидки",
    "цена до скидки, руб",
    "зачеркнутая цена",
    "зачёркнутая цена",
    "цена без скидки",
    "compare at price",
    "variant compare at price",
    "old_price",
    "old price",
    "oldprice",
  ],
  inventoryQty: [
    "остаток",
    "остатки",
    "количество",
    "кол-во",
    "наличие",
    "на складе",
    "quantity",
    "qty",
    "stock",
    "inventory",
    "variant inventory qty",
    "доступно",
  ],
  vendor: ["бренд", "производитель", "марка", "vendor", "brand"],
  category: [
    "категория",
    "тип",
    "тип товара",
    "раздел",
    "группа",
    "предмет",
    "коммерческий тип",
    "category",
    "product type",
    "type",
  ],
  tags: ["теги", "тэги", "метки", "ключевые слова", "tags"],
  images: [
    "фото",
    "фотографии",
    "изображение",
    "изображения",
    "ссылка на фото",
    "ссылка на главное фото",
    "ссылки на фото",
    "дополнительные фото",
    "медиафайлы",
    "image",
    "images",
    "image src",
    "picture",
    "pictures",
  ],
  weightGrams: [
    "вес",
    "вес, г",
    "вес (г)",
    "вес брутто",
    "вес в упаковке",
    "вес в упаковке, г",
    "вес с упаковкой",
    "вес, кг",
    "вес (кг)",
    "weight",
    "weight_g",
    "weight_kg",
    "variant grams",
  ],
  lengthMm: [
    "длина",
    "длина, мм",
    "длина (мм)",
    "длина упаковки",
    "длина упаковки, мм",
    "длина упаковки, см",
    "длина, см",
    "length",
  ],
  widthMm: [
    "ширина",
    "ширина, мм",
    "ширина (мм)",
    "ширина упаковки",
    "ширина упаковки, мм",
    "ширина упаковки, см",
    "ширина, см",
    "width",
  ],
  heightMm: [
    "высота",
    "высота, мм",
    "высота (мм)",
    "высота упаковки",
    "высота упаковки, мм",
    "высота упаковки, см",
    "высота, см",
    "height",
  ],
  size: [
    "размер",
    "рос. размер",
    "российский размер",
    "размер производителя",
    "size",
    "techsize",
    "wb размер",
  ],
  color: ["цвет", "цвет товара", "название цвета", "оттенок", "color", "colour"],
  optionName: ["option1 name", "название опции", "опция", "свойство"],
  optionValue: ["option1 value", "значение опции"],
  handle: ["handle", "slug", "чпу", "url handle"],
  ozonOfferId: ["ozon_offer_id", "ozon offer id", "ozon id", "id товара ozon"],
  wbNmId: [
    "wb_nm_id",
    "артикул wb",
    "артикул wildberries",
    "nmid",
    "nm_id",
    "код номенклатуры",
  ],
};

function normalizeHeaderName(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .replace(/[*]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function suggestColumnMapping(columns: readonly string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const normalizedPairs = columns.map((original) => ({
    original,
    normalized: normalizeHeaderName(original),
  }));

  const usedColumns = new Set<string>();

  // Pass 1: exact alias matches
  for (const fieldKey of Object.keys(FIELD_HEADER_ALIASES) as ImportFieldKey[]) {
    const aliases = FIELD_HEADER_ALIASES[fieldKey];
    const match = normalizedPairs.find(
      (col) => !usedColumns.has(col.original) && aliases.includes(col.normalized),
    );
    if (match) {
      mapping[fieldKey] = match.original;
      usedColumns.add(match.original);
    }
  }

  // Pass 2: prefix / contains match for Ozon/WB verbose column labels (e.g. "Цена, руб.*")
  for (const fieldKey of Object.keys(FIELD_HEADER_ALIASES) as ImportFieldKey[]) {
    if (mapping[fieldKey]) {
      continue;
    }
    const aliases = FIELD_HEADER_ALIASES[fieldKey];
    const match = normalizedPairs.find(
      (col) =>
        !usedColumns.has(col.original) &&
        aliases.some(
          (alias) =>
            alias.length >= 4 &&
            (col.normalized.startsWith(`${alias} `) ||
              col.normalized.startsWith(`${alias},`) ||
              col.normalized.startsWith(`${alias}(`) ||
              col.normalized.includes(`(${alias})`)),
        ),
    );
    if (match) {
      mapping[fieldKey] = match.original;
      usedColumns.add(match.original);
    }
  }

  return mapping;
}

// ============================================================================
// Format Detection
// ============================================================================

export function detectImportFileFormat(params: {
  format?: ImportFileFormat;
  fileName?: string;
  buffer?: Buffer;
  text?: string;
}): ImportFileFormat {
  if (params.format) {
    return params.format;
  }

  const ext = params.fileName?.trim().toLowerCase().split(".").pop();
  if (ext === "xlsx" || ext === "xls" || ext === "xlsm") {
    return "xlsx";
  }
  if (ext === "xml" || ext === "yml") {
    return "yml";
  }
  if (ext === "csv" || ext === "tsv" || ext === "txt") {
    return "csv";
  }

  // Check ZIP/XLSX magic header (PK\x03\x04) or OLE2 XLS header
  if (params.buffer && params.buffer.length >= 4) {
    const b0 = params.buffer[0];
    const b1 = params.buffer[1];
    const b2 = params.buffer[2];
    const b3 = params.buffer[3];
    if (
      (b0 === 0x50 && b1 === 0x4b && b2 === 0x03 && b3 === 0x04) ||
      (b0 === 0xd0 && b1 === 0xcf && b2 === 0x11 && b3 === 0xe0)
    ) {
      return "xlsx";
    }
  }

  const sampleText = (
    params.text ?? (params.buffer ? params.buffer.subarray(0, 4096).toString("utf8") : "")
  )
    .replace(/^\uFEFF/, "")
    .trimStart();

  if (
    sampleText.startsWith("<?xml") ||
    sampleText.startsWith("<yml_catalog") ||
    sampleText.startsWith("<!DOCTYPE yml_catalog")
  ) {
    return "yml";
  }

  return "csv";
}

// ============================================================================
// RFC-4180 CSV Parser with Auto-Delimiter Detection & UTF-8 BOM Support
// ============================================================================

function detectCsvDelimiter(content: string): string {
  const candidates = [";", ",", "\t"] as const;
  const sampleLines: string[] = [];
  let inQuotes = false;
  let current = "";

  for (let i = 0; i < content.length && sampleLines.length < 8; i += 1) {
    const ch = content[i];
    if (ch === '"') {
      if (inQuotes && content[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      current += '"';
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (current.trim().length > 0) {
        sampleLines.push(current);
      }
      current = "";
    } else if (ch !== undefined) {
      current += ch;
    }
  }
  if (current.trim().length > 0 && sampleLines.length < 8) {
    sampleLines.push(current);
  }

  let bestDelimiter: string = ";";
  let bestScore = -1;

  for (const delim of candidates) {
    const counts = sampleLines.map((line) => {
      let count = 0;
      let quoted = false;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === '"') {
          quoted = !quoted;
        } else if (ch === delim && !quoted) {
          count += 1;
        }
      }
      return count;
    });

    const firstCount = counts[0] ?? 0;
    if (firstCount === 0) {
      continue;
    }

    const consistentLines = counts.filter((c) => c === firstCount).length;
    const score = firstCount * 10 + consistentLines * 25;
    if (score > bestScore) {
      bestScore = score;
      bestDelimiter = delim;
    }
  }

  return bestDelimiter;
}

export function parseCsvMatrix(rawText: string): {
  delimiter: string;
  matrix: string[][];
} {
  const text = rawText.replace(/^\uFEFF/, "");
  const delimiter = detectCsvDelimiter(text);

  const matrix: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else if (ch !== undefined) {
        field += ch;
      }
      continue;
    }

    if (ch === '"' && field.length === 0) {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") {
        i += 1;
      }
      row.push(field.trim());
      field = "";
      if (row.some((cell) => cell.length > 0)) {
        matrix.push(row);
      }
      row = [];
    } else if (ch === "\n") {
      row.push(field.trim());
      field = "";
      if (row.some((cell) => cell.length > 0)) {
        matrix.push(row);
      }
      row = [];
    } else if (ch !== undefined) {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) {
      matrix.push(row);
    }
  }

  return { delimiter, matrix };
}

// ============================================================================
// XLSX Parser (handles standard sheets & Ozon/WB Excel exports)
// ============================================================================

function parseXlsxMatrix(buffer: Buffer): {
  sheetName: string;
  matrix: string[][];
} {
  const xlsxLib = resolveXlsx();
  const workbook = xlsxLib.read(buffer, { type: "buffer", raw: false });

  // Prefer a sheet with product-like name (e.g. Ozon "Шаблон", WB "Товары") or first non-empty sheet
  const preferredNames = ["шаблон", "товары", "products", "catalog", "каталог"];
  let chosenSheetName = workbook.SheetNames[0];

  for (const name of workbook.SheetNames) {
    const lower = name.trim().toLowerCase();
    if (preferredNames.some((pref) => lower.includes(pref))) {
      chosenSheetName = name;
      break;
    }
  }

  if (!chosenSheetName) {
    throw new Error("Excel-файл не содержит ни одного листа.");
  }

  const sheet = workbook.Sheets[chosenSheetName];
  if (!sheet) {
    throw new Error("Не удалось прочитать лист Excel-файла.");
  }

  const rawRows = xlsxLib.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    blankrows: false,
  });

  const matrix = rawRows
    .map((cells) =>
      Array.isArray(cells)
        ? cells.map((cell) =>
            cell === null || cell === undefined ? "" : String(cell).trim(),
          )
        : [],
    )
    .filter((row) => row.some((cell) => cell.length > 0));

  return { sheetName: chosenSheetName, matrix };
}

function matrixToTabularRecords(matrix: readonly string[][]): {
  columns: string[];
  rows: Record<string, string>[];
} {
  if (matrix.length === 0) {
    return { columns: [], rows: [] };
  }

  // Detect the best header row within the first 5 rows (Ozon/WB templates sometimes have banner rows)
  let headerRowIndex = 0;
  let bestMatchedFields = -1;

  const inspectLimit = Math.min(5, matrix.length);
  for (let i = 0; i < inspectLimit; i += 1) {
    const candidate = matrix[i] ?? [];
    const nonEmpty = candidate.filter((cell) => cell.trim().length > 0);
    if (nonEmpty.length === 0) {
      continue;
    }
    const suggested = suggestColumnMapping(candidate);
    const matchedCount = Object.keys(suggested).length;
    if (matchedCount > bestMatchedFields) {
      bestMatchedFields = matchedCount;
      headerRowIndex = i;
    }
  }

  const rawHeaders = matrix[headerRowIndex] ?? [];
  const seenHeaders = new Map<string, number>();
  const columns = rawHeaders.map((cell, idx) => {
    const base = cell.replace(/^\uFEFF/, "").trim() || `Колонка_${idx + 1}`;
    const count = seenHeaders.get(base) ?? 0;
    seenHeaders.set(base, count + 1);
    return count === 0 ? base : `${base} (${count + 1})`;
  });

  const rows: Record<string, string>[] = [];
  for (let r = headerRowIndex + 1; r < matrix.length; r += 1) {
    const line = matrix[r];
    if (!line || !line.some((cell) => cell.length > 0)) {
      continue;
    }
    const record: Record<string, string> = {};
    for (let c = 0; c < columns.length; c += 1) {
      const colName = columns[c];
      if (colName !== undefined) {
        record[colName] = (line[c] ?? "").trim();
      }
    }
    rows.push(record);
  }

  return { columns, rows };
}

// ============================================================================
// Tabular Row Normalization (CSV / XLSX / Shopify CSV)
// ============================================================================

function parseIntegerLoose(raw: string | undefined, fallback: number): number {
  if (!raw) {
    return fallback;
  }
  const cleaned = raw
    .trim()
    .replace(/\s+/g, "")
    .replace(",", ".");
  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return fallback;
  }
  return Math.round(parsed);
}

function parseWeightFromCell(
  raw: string | undefined,
  headerName: string | undefined,
): number {
  if (!raw || raw.trim().length === 0) {
    return 300;
  }
  const lowerHeader = (headerName ?? "").toLowerCase();
  const lowerVal = raw.toLowerCase();
  const numeric = Number.parseFloat(
    raw
      .replace(/[^\d.,-]/g, "")
      .replace(",", "."),
  );
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return 300;
  }
  const isKg =
    lowerVal.includes("кг") ||
    lowerVal.includes("kg") ||
    lowerHeader.includes("кг") ||
    lowerHeader.includes("kg");

  const grams = isKg ? numeric * 1000 : numeric;
  return Math.max(1, Math.min(500_000, Math.round(grams)));
}

function parseDimensionFromCell(
  raw: string | undefined,
  headerName: string | undefined,
  fallbackMm: number,
): number {
  if (!raw || raw.trim().length === 0) {
    return fallbackMm;
  }
  const lowerHeader = (headerName ?? "").toLowerCase();
  const lowerVal = raw.toLowerCase();
  const numeric = Number.parseFloat(
    raw
      .replace(/[^\d.,-]/g, "")
      .replace(",", "."),
  );
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return fallbackMm;
  }
  const isCm =
    lowerVal.includes("см") ||
    lowerVal.includes("cm") ||
    lowerHeader.includes("см") ||
    lowerHeader.includes("cm");
  const mm = isCm ? numeric * 10 : numeric;
  return Math.max(1, Math.min(5_000, Math.round(mm)));
}

function parseImageUrls(raw: string | undefined): string[] {
  if (!raw || raw.trim().length === 0) {
    return [];
  }
  return raw
    .split(/[\n,;|]+|\s+(?=https?:\/\/|\/demo\/)/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && (item.startsWith("http://") || item.startsWith("https://") || item.startsWith("/")));
}

function parseTagsCell(raw: string | undefined): string[] {
  if (!raw || raw.trim().length === 0) {
    return [];
  }
  return Array.from(
    new Set(
      raw
        .split(/[,;|]+/)
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
        .slice(0, 30),
    ),
  );
}

function mergeMapping(
  suggested: ColumnMapping,
  overrides?: ColumnMapping,
): ColumnMapping {
  const merged: ColumnMapping = { ...suggested };
  if (!overrides) {
    return merged;
  }
  for (const key of Object.keys(overrides) as ImportFieldKey[]) {
    const val = overrides[key];
    if (val === undefined) {
      continue;
    }
    if (val.trim().length === 0) {
      delete merged[key];
    } else {
      merged[key] = val.trim();
    }
  }
  return merged;
}

function readMappedCell(
  row: Record<string, string>,
  mapping: ColumnMapping,
  key: ImportFieldKey,
): string {
  const col = mapping[key];
  if (!col) {
    return "";
  }
  return (row[col] ?? "").trim();
}

function buildProductsFromTabularRows(
  rows: readonly Record<string, string>[],
  mapping: ColumnMapping,
  columns: readonly string[],
): {
  products: NormalizedImportProduct[];
  errors: ImportJobErrorJson[];
  warnings: string[];
} {
  const errors: ImportJobErrorJson[] = [];
  const warnings: string[] = [];

  if (!mapping.title) {
    warnings.push(
      "Колонка «Наименование / Title» не определена автоматически — укажите её в сопоставлении колонок.",
    );
  }
  if (!mapping.price) {
    warnings.push(
      "Колонка «Цена / Price» не определена автоматически — цены будут равны 0 ₽ до настройки.",
    );
  }

  const mappedColumnsSet = new Set(
    Object.values(mapping).filter((v): v is string => Boolean(v)),
  );
  const extraAttributeColumns = columns.filter(
    (col) => !mappedColumnsSet.has(col),
  );

  interface ProductBucket {
    product: NormalizedImportProduct;
    imageUrlSet: Set<string>;
    optionValueSets: Map<string, Set<string>>;
    usedSkus: Set<string>;
  }

  const buckets = new Map<string, ProductBucket>();
  const orderedKeys: string[] = [];
  let rowIndex = 0;

  for (const row of rows) {
    rowIndex += 1;
    const rawTitle = readMappedCell(row, mapping, "title");
    const rawHandle = readMappedCell(row, mapping, "handle");
    const rawSku = readMappedCell(row, mapping, "sku");
    const rawPrice = readMappedCell(row, mapping, "price");

    const groupKey = rawHandle
      ? `handle:${rawHandle.toLowerCase()}`
      : rawTitle
        ? `title:${rawTitle.toLowerCase()}`
        : rawSku
          ? `sku:${rawSku.toLowerCase()}`
          : "";

    if (!groupKey) {
      errors.push({
        row: rowIndex + 1,
        message: "Пропущена строка без названия и артикула (SKU).",
      });
      continue;
    }

    const existingBucket = buckets.get(groupKey);
    const title = (
      rawTitle ||
      existingBucket?.product.title ||
      rawSku ||
      `Товар #${rowIndex}`
    ).slice(0, 240);

    const priceKopecks = rublesToKopecks(rawPrice);
    const rawCompareAt = readMappedCell(row, mapping, "compareAtPrice");
    const parsedCompareAt = rublesToKopecks(rawCompareAt);
    const compareAtPriceKopecks =
      parsedCompareAt > priceKopecks ? parsedCompareAt : null;

    const inventoryQty = parseIntegerLoose(
      readMappedCell(row, mapping, "inventoryQty"),
      10,
    );
    const weightGrams = parseWeightFromCell(
      readMappedCell(row, mapping, "weightGrams"),
      mapping.weightGrams,
    );
    const lengthMm = parseDimensionFromCell(
      readMappedCell(row, mapping, "lengthMm"),
      mapping.lengthMm,
      200,
    );
    const widthMm = parseDimensionFromCell(
      readMappedCell(row, mapping, "widthMm"),
      mapping.widthMm,
      150,
    );
    const heightMm = parseDimensionFromCell(
      readMappedCell(row, mapping, "heightMm"),
      mapping.heightMm,
      50,
    );

    const rowImages = parseImageUrls(readMappedCell(row, mapping, "images"));
    const barcode = readMappedCell(row, mapping, "barcode") || null;
    const sizeVal = readMappedCell(row, mapping, "size");
    const colorVal = readMappedCell(row, mapping, "color");
    const optionName = readMappedCell(row, mapping, "optionName");
    const optionValue = readMappedCell(row, mapping, "optionValue");

    const optionValues: Record<string, string> = {};
    if (colorVal) {
      optionValues["Цвет"] = colorVal;
    }
    if (sizeVal) {
      optionValues["Размер"] = sizeVal;
    }
    if (optionName && optionValue && optionValue.toLowerCase() !== "default title") {
      optionValues[optionName] = optionValue;
    }

    const variantTitleParts = Object.values(optionValues);
    const variantTitle =
      variantTitleParts.length > 0 ? variantTitleParts.join(" / ") : "Базовый";

    const fallbackSkuBase =
      slugifyRu(title, 32).toUpperCase().replace(/-/g, "") || `ITEM${rowIndex}`;

    let bucket = existingBucket;
    if (!bucket) {
      const subtitle = readMappedCell(row, mapping, "subtitle") || null;
      const description = readMappedCell(row, mapping, "description");
      const vendor = readMappedCell(row, mapping, "vendor") || null;
      const category = readMappedCell(row, mapping, "category") || null;
      const tags = parseTagsCell(readMappedCell(row, mapping, "tags"));
      const ozonOfferId = readMappedCell(row, mapping, "ozonOfferId") || null;
      const wbNmId = readMappedCell(row, mapping, "wbNmId") || null;

      const attributes: Record<string, string> = {};
      if (vendor) {
        attributes["Бренд"] = vendor;
      }
      for (const extraCol of extraAttributeColumns) {
        const val = (row[extraCol] ?? "").trim();
        if (val.length > 0 && val.length <= 250) {
          attributes[extraCol] = val;
        }
      }

      const product: NormalizedImportProduct = {
        title,
        subtitle: subtitle ? subtitle.slice(0, 240) : null,
        description,
        vendor: vendor ? vendor.slice(0, 120) : null,
        productType: category ? category.slice(0, 120) : null,
        categoryName: category ? category.slice(0, 120) : null,
        tags,
        images: [],
        options: [],
        attributes,
        vatCode: 1,
        ozonOfferId: ozonOfferId ? ozonOfferId.slice(0, 128) : null,
        wbNmId: wbNmId ? wbNmId.slice(0, 64) : null,
        variants: [],
      };

      bucket = {
        product,
        imageUrlSet: new Set<string>(),
        optionValueSets: new Map<string, Set<string>>(),
        usedSkus: new Set<string>(),
      };
      buckets.set(groupKey, bucket);
      orderedKeys.push(groupKey);
    }

    // Append unique images
    for (const url of rowImages) {
      if (!bucket.imageUrlSet.has(url) && bucket.product.images.length < 20) {
        bucket.imageUrlSet.add(url);
        bucket.product.images.push({
          url,
          alt: bucket.product.title,
          position: bucket.product.images.length,
        });
      }
    }

    // Track option values for product-level options
    for (const [optKey, optVal] of Object.entries(optionValues)) {
      let set = bucket.optionValueSets.get(optKey);
      if (!set) {
        set = new Set<string>();
        bucket.optionValueSets.set(optKey, set);
      }
      set.add(optVal);
    }

    // If Shopify CSV contains image-only continuation rows (no SKU, no price, no options), skip adding empty variant
    const isImageOnlyContinuation =
      Boolean(existingBucket) &&
      !rawSku &&
      !rawPrice &&
      variantTitleParts.length === 0 &&
      rowImages.length > 0;

    if (isImageOnlyContinuation) {
      continue;
    }

    let sku = (rawSku || `${fallbackSkuBase}-${rowIndex}`).slice(0, 120);
    if (bucket.usedSkus.has(sku)) {
      sku = `${sku.slice(0, 108)}-${bucket.product.variants.length + 1}`;
    }
    bucket.usedSkus.add(sku);

    const variant: NormalizedImportVariant = {
      title: variantTitle.slice(0, 200),
      sku,
      barcode: barcode ? barcode.slice(0, 64) : null,
      optionValues,
      priceKopecks,
      compareAtPriceKopecks,
      inventoryQty,
      weightGrams,
      lengthMm,
      widthMm,
      heightMm,
      imageUrl: rowImages[0] ?? bucket.product.images[0]?.url ?? null,
    };

    bucket.product.variants.push(variant);
  }

  const products: NormalizedImportProduct[] = [];
  for (const key of orderedKeys) {
    const bucket = buckets.get(key);
    if (!bucket || bucket.product.variants.length === 0) {
      continue;
    }
    const options: ProductOptionJson[] = [];
    for (const [name, valueSet] of bucket.optionValueSets.entries()) {
      if (valueSet.size > 0 && options.length < 5) {
        options.push({
          name: name.slice(0, 80),
          values: Array.from(valueSet).slice(0, 50),
        });
      }
    }
    bucket.product.options = options;
    products.push(bucket.product);
  }

  return { products, errors, warnings };
}

// ============================================================================
// Yandex Market YML XML Parser (fast-xml-parser)
// ============================================================================

interface RawYmlCategory {
  "@_id"?: string | number;
  "@_parentId"?: string | number;
  "#text"?: string;
}

interface RawYmlParam {
  "@_name"?: string;
  "@_unit"?: string;
  "#text"?: string | number;
}

interface RawYmlOffer {
  "@_id"?: string | number;
  "@_available"?: string | boolean;
  "@_group_id"?: string | number;
  name?: string;
  model?: string;
  typePrefix?: string;
  vendor?: string;
  vendorCode?: string;
  description?: string;
  price?: string | number;
  oldprice?: string | number;
  currencyId?: string;
  categoryId?: string | number;
  picture?: string | string[];
  barcode?: string | number | Array<string | number>;
  weight?: string | number;
  dimensions?: string;
  count?: string | number;
  quantity?: string | number;
  stock?: string | number;
  param?: RawYmlParam | RawYmlParam[];
}

interface RawYmlDocument {
  yml_catalog?: {
    shop?: {
      name?: string;
      categories?: {
        category?: RawYmlCategory | RawYmlCategory[];
      };
      offers?: {
        offer?: RawYmlOffer | RawYmlOffer[];
      };
    };
  };
}

function asArray<T>(val: T | T[] | undefined): T[] {
  if (val === undefined || val === null) {
    return [];
  }
  return Array.isArray(val) ? val : [val];
}

function stripXmlHtml(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function parseYmlDimensions(raw: string | undefined): {
  lengthMm: number;
  widthMm: number;
  heightMm: number;
} {
  if (!raw) {
    return { lengthMm: 200, widthMm: 150, heightMm: 50 };
  }
  const parts = raw
    .trim()
    .split(/[/xх×,;\s]+/)
    .map((p) => Number.parseFloat(p.replace(",", ".")))
    .filter((n) => Number.isFinite(n) && n > 0);

  // YML specification: dimensions are in centimeters ("L/W/H")
  const toMm = (cm: number | undefined, fallback: number): number =>
    cm ? Math.max(1, Math.min(5_000, Math.round(cm * 10))) : fallback;

  return {
    lengthMm: toMm(parts[0], 200),
    widthMm: toMm(parts[1], 150),
    heightMm: toMm(parts[2], 50),
  };
}

function parseYmlCatalog(rawXml: string): {
  products: NormalizedImportProduct[];
  previewRows: Record<string, string>[];
  columns: string[];
  errors: ImportJobErrorJson[];
  warnings: string[];
  totalOffers: number;
} {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    textNodeName: "#text",
    parseTagValue: false,
    trimValues: true,
  });

  const parsed = parser.parse(rawXml.replace(/^\uFEFF/, "")) as RawYmlDocument;
  const shop = parsed.yml_catalog?.shop;
  if (!shop) {
    throw new Error(
      "Некорректная структура YML-файла: отсутствует корневой элемент <yml_catalog><shop>.",
    );
  }

  const categoryMap = new Map<string, string>();
  for (const cat of asArray(shop.categories?.category)) {
    const id = cat["@_id"] !== undefined ? String(cat["@_id"]).trim() : "";
    const label = typeof cat["#text"] === "string" ? cat["#text"].trim() : "";
    if (id && label) {
      categoryMap.set(id, label);
    }
  }

  const rawOffers = asArray(shop.offers?.offer);
  const errors: ImportJobErrorJson[] = [];
  const warnings: string[] = [];
  const previewRows: Record<string, string>[] = [];

  if (rawOffers.length === 0) {
    warnings.push("В YML-файле не найдено ни одного предложения (<offer>).");
  }

  interface YmlBucket {
    product: NormalizedImportProduct;
    imageSet: Set<string>;
    optionSets: Map<string, Set<string>>;
    usedSkus: Set<string>;
  }

  const buckets = new Map<string, YmlBucket>();
  const orderedKeys: string[] = [];

  for (let i = 0; i < rawOffers.length; i += 1) {
    const offer = rawOffers[i];
    if (!offer) {
      continue;
    }

    const offerId =
      offer["@_id"] !== undefined ? String(offer["@_id"]).trim() : `YML-${i + 1}`;
    const groupId =
      offer["@_group_id"] !== undefined
        ? String(offer["@_group_id"]).trim()
        : "";

    const composedTitle = [offer.typePrefix, offer.vendor, offer.model]
      .filter((s): s is string => Boolean(s && s.trim()))
      .join(" ");
    const title = (offer.name?.trim() || composedTitle || `Товар ${offerId}`).slice(
      0,
      240,
    );

    const priceKopecks = rublesToKopecks(offer.price);
    const oldKopecks = rublesToKopecks(offer.oldprice);
    const compareAtPriceKopecks = oldKopecks > priceKopecks ? oldKopecks : null;

    const categoryId =
      offer.categoryId !== undefined ? String(offer.categoryId).trim() : "";
    const categoryName = categoryMap.get(categoryId) ?? null;

    const vendor = offer.vendor?.trim() ? offer.vendor.trim().slice(0, 120) : null;
    const vendorCode = offer.vendorCode?.trim() || offerId;

    const availableRaw = offer["@_available"];
    const isAvailable =
      availableRaw === undefined ||
      availableRaw === true ||
      String(availableRaw).toLowerCase() !== "false";

    const explicitStockRaw = offer.count ?? offer.quantity ?? offer.stock;
    const inventoryQty =
      explicitStockRaw !== undefined
        ? parseIntegerLoose(String(explicitStockRaw), isAvailable ? 10 : 0)
        : isAvailable
          ? 15
          : 0;

    // YML weight is in kilograms -> convert to grams
    const weightKg =
      offer.weight !== undefined
        ? Number.parseFloat(String(offer.weight).replace(",", "."))
        : Number.NaN;
    const weightGrams =
      Number.isFinite(weightKg) && weightKg > 0
        ? Math.max(1, Math.min(500_000, Math.round(weightKg * 1000)))
        : 300;

    const { lengthMm, widthMm, heightMm } = parseYmlDimensions(offer.dimensions);

    const pictures = asArray(offer.picture)
      .map((p) => String(p).trim())
      .filter((p) => p.length > 0);

    const barcodes = asArray(offer.barcode)
      .map((b) => String(b).trim())
      .filter((b) => b.length > 0);

    const paramsList = asArray(offer.param);
    const attributes: Record<string, string> = {};
    const optionValues: Record<string, string> = {};

    for (const param of paramsList) {
      const pName = param["@_name"]?.trim();
      const rawVal =
        param["#text"] !== undefined ? String(param["#text"]).trim() : "";
      if (!pName || !rawVal) {
        continue;
      }
      const unit = param["@_unit"]?.trim();
      const fullVal = unit ? `${rawVal} ${unit}` : rawVal;
      attributes[pName] = fullVal;

      const lowerName = pName.toLowerCase();
      if (lowerName === "размер" || lowerName === "size") {
        optionValues["Размер"] = rawVal;
      } else if (lowerName === "цвет" || lowerName === "color") {
        optionValues["Цвет"] = rawVal;
      }
    }

    if (previewRows.length < 10) {
      previewRows.push({
        id: offerId,
        name: title,
        vendor: vendor ?? "",
        vendorCode,
        category: categoryName ?? "",
        price: offer.price !== undefined ? String(offer.price) : "0",
        oldprice: offer.oldprice !== undefined ? String(offer.oldprice) : "",
        stock: String(inventoryQty),
        picture: pictures[0] ?? "",
      });
    }

    const bucketKey = groupId ? `group:${groupId}` : `offer:${offerId}`;
    let bucket = buckets.get(bucketKey);

    if (!bucket) {
      const tags = ["yml"];
      if (vendor) tags.push(vendor.toLowerCase());
      if (categoryName) tags.push(categoryName.toLowerCase());

      const product: NormalizedImportProduct = {
        title,
        subtitle: null,
        description: offer.description ? stripXmlHtml(String(offer.description)) : "",
        vendor,
        productType: categoryName ? categoryName.slice(0, 120) : null,
        categoryName: categoryName ? categoryName.slice(0, 120) : null,
        tags: Array.from(new Set(tags)).slice(0, 30),
        images: [],
        options: [],
        attributes: vendor ? { "Бренд": vendor, ...attributes } : attributes,
        vatCode: 1,
        yandexMarketOfferId: offerId.slice(0, 128),
        variants: [],
      };

      bucket = {
        product,
        imageSet: new Set<string>(),
        optionSets: new Map<string, Set<string>>(),
        usedSkus: new Set<string>(),
      };
      buckets.set(bucketKey, bucket);
      orderedKeys.push(bucketKey);
    }

    for (const picUrl of pictures) {
      if (!bucket.imageSet.has(picUrl) && bucket.product.images.length < 20) {
        bucket.imageSet.add(picUrl);
        bucket.product.images.push({
          url: picUrl,
          alt: bucket.product.title,
          position: bucket.product.images.length,
        });
      }
    }

    for (const [optKey, optVal] of Object.entries(optionValues)) {
      let set = bucket.optionSets.get(optKey);
      if (!set) {
        set = new Set<string>();
        bucket.optionSets.set(optKey, set);
      }
      set.add(optVal);
    }

    const variantTitleParts = Object.values(optionValues);
    const variantTitle =
      variantTitleParts.length > 0 ? variantTitleParts.join(" / ") : "Базовый";

    let sku = vendorCode.slice(0, 120);
    if (bucket.usedSkus.has(sku)) {
      sku = `${sku.slice(0, 100)}-${offerId}`.slice(0, 120);
    }
    bucket.usedSkus.add(sku);

    bucket.product.variants.push({
      title: variantTitle.slice(0, 200),
      sku,
      barcode: barcodes[0] ? barcodes[0].slice(0, 64) : null,
      optionValues,
      priceKopecks,
      compareAtPriceKopecks,
      inventoryQty,
      weightGrams,
      lengthMm,
      widthMm,
      heightMm,
      imageUrl: pictures[0] ?? bucket.product.images[0]?.url ?? null,
    });
  }

  const products: NormalizedImportProduct[] = [];
  for (const key of orderedKeys) {
    const bucket = buckets.get(key);
    if (!bucket || bucket.product.variants.length === 0) {
      continue;
    }
    const options: ProductOptionJson[] = [];
    for (const [name, values] of bucket.optionSets.entries()) {
      if (values.size > 0 && options.length < 5) {
        options.push({
          name,
          values: Array.from(values).slice(0, 50),
        });
      }
    }
    bucket.product.options = options;
    products.push(bucket.product);
  }

  const ymlColumns = [
    "id",
    "name",
    "vendor",
    "vendorCode",
    "category",
    "price",
    "oldprice",
    "stock",
    "picture",
  ];

  return {
    products,
    previewRows,
    columns: ymlColumns,
    errors,
    warnings,
    totalOffers: rawOffers.length,
  };
}

// ============================================================================
// Public File Preview & Full Parse Entrypoints
// ============================================================================

export interface FileInputPayload {
  format?: ImportFileFormat;
  fileName?: string;
  buffer?: Buffer;
  text?: string;
  columnMapping?: ColumnMapping;
}

export function previewImportFile(input: FileInputPayload): FilePreviewResult {
  const format = detectImportFileFormat({
    format: input.format,
    fileName: input.fileName,
    buffer: input.buffer,
    text: input.text,
  });

  if (format === "yml") {
    const xmlText = input.text ?? input.buffer?.toString("utf8") ?? "";
    const parsed = parseYmlCatalog(xmlText);
    return {
      format: "yml",
      fileName: input.fileName,
      totalRows: parsed.totalOffers,
      columns: parsed.columns,
      suggestedMapping: {
        title: "name",
        vendor: "vendor",
        sku: "vendorCode",
        category: "category",
        price: "price",
        compareAtPrice: "oldprice",
        inventoryQty: "stock",
        images: "picture",
      },
      previewRows: parsed.previewRows,
      sampleNormalized: parsed.products.slice(0, 5),
      warnings: parsed.warnings,
    };
  }

  let columns: string[] = [];
  let rows: Record<string, string>[] = [];
  let delimiter: string | undefined;
  let sheetName: string | undefined;

  if (format === "xlsx") {
    const buffer =
      input.buffer ?? (input.text ? Buffer.from(input.text, "base64") : null);
    if (!buffer || buffer.length === 0) {
      throw new Error("Пустой XLSX-файл для предпросмотра.");
    }
    const parsed = parseXlsxMatrix(buffer);
    sheetName = parsed.sheetName;
    const tabular = matrixToTabularRecords(parsed.matrix);
    columns = tabular.columns;
    rows = tabular.rows;
  } else {
    const csvText = input.text ?? input.buffer?.toString("utf8") ?? "";
    const parsed = parseCsvMatrix(csvText);
    delimiter = parsed.delimiter;
    const tabular = matrixToTabularRecords(parsed.matrix);
    columns = tabular.columns;
    rows = tabular.rows;
  }

  const suggestedMapping = mergeMapping(
    suggestColumnMapping(columns),
    input.columnMapping,
  );
  const previewSlice = rows.slice(0, 10);
  const sampleResult = buildProductsFromTabularRows(
    previewSlice,
    suggestedMapping,
    columns,
  );

  return {
    format,
    fileName: input.fileName,
    delimiter,
    sheetName,
    totalRows: rows.length,
    columns,
    suggestedMapping,
    previewRows: previewSlice,
    sampleNormalized: sampleResult.products.slice(0, 5),
    warnings: sampleResult.warnings,
  };
}

export function parseImportFile(input: FileInputPayload): FileParseResult {
  const format = detectImportFileFormat({
    format: input.format,
    fileName: input.fileName,
    buffer: input.buffer,
    text: input.text,
  });

  if (format === "yml") {
    const xmlText = input.text ?? input.buffer?.toString("utf8") ?? "";
    const parsed = parseYmlCatalog(xmlText);
    return {
      format: "yml",
      totalRows: parsed.totalOffers,
      products: parsed.products,
      errors: parsed.errors,
      warnings: parsed.warnings,
      detectedColumns: parsed.columns,
      appliedMapping: {
        title: "name",
        vendor: "vendor",
        sku: "vendorCode",
        category: "category",
        price: "price",
        compareAtPrice: "oldprice",
        inventoryQty: "stock",
        images: "picture",
      },
    };
  }

  let columns: string[] = [];
  let rows: Record<string, string>[] = [];

  if (format === "xlsx") {
    const buffer =
      input.buffer ?? (input.text ? Buffer.from(input.text, "base64") : null);
    if (!buffer || buffer.length === 0) {
      throw new Error("Пустой XLSX-файл для импорта.");
    }
    const parsed = parseXlsxMatrix(buffer);
    const tabular = matrixToTabularRecords(parsed.matrix);
    columns = tabular.columns;
    rows = tabular.rows;
  } else {
    const csvText = input.text ?? input.buffer?.toString("utf8") ?? "";
    const parsed = parseCsvMatrix(csvText);
    const tabular = matrixToTabularRecords(parsed.matrix);
    columns = tabular.columns;
    rows = tabular.rows;
  }

  const appliedMapping = mergeMapping(
    suggestColumnMapping(columns),
    input.columnMapping,
  );
  const built = buildProductsFromTabularRows(rows, appliedMapping, columns);

  return {
    format,
    totalRows: rows.length,
    products: built.products,
    errors: built.errors,
    warnings: built.warnings,
    detectedColumns: columns,
    appliedMapping,
  };
}
