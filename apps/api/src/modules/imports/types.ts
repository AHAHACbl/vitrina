import { z } from "zod";
import type {
  ImportJobErrorJson,
  ImportJobRow,
  ImportJobStatus,
  MarketplaceConnectionRow,
  MarketplaceConnectionStatus,
  ProductImageJson,
  ProductOptionJson,
} from "@vitrina/db";
import {
  marketplaceCodeSchema,
  type ImportSource,
  type MarketplaceCode,
  type VatCode,
} from "@vitrina/shared";

// ============================================================================
// Normalized Product & Variant Representation
// ============================================================================

export interface NormalizedImportVariant {
  title: string;
  sku: string;
  barcode?: string | null;
  optionValues: Record<string, string>;
  /** Price in integer kopecks (1 RUB = 100 kopecks). */
  priceKopecks: number;
  /** Strikethrough / old price in integer kopecks. */
  compareAtPriceKopecks?: number | null;
  costKopecks?: number | null;
  inventoryQty: number;
  weightGrams: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  imageUrl?: string | null;
  ozonSku?: string | null;
  wbChrtId?: string | null;
}

export interface NormalizedImportProduct {
  title: string;
  subtitle?: string | null;
  description: string;
  vendor?: string | null;
  productType?: string | null;
  categoryName?: string | null;
  tags: string[];
  images: ProductImageJson[];
  options: ProductOptionJson[];
  attributes: Record<string, string>;
  vatCode: VatCode;
  ozonProductId?: string | null;
  ozonOfferId?: string | null;
  wbNmId?: string | null;
  wbVendorCode?: string | null;
  yandexMarketOfferId?: string | null;
  variants: NormalizedImportVariant[];
}

// ============================================================================
// Pricing & Rounding Rules
// ============================================================================

export const PRICE_ROUNDING_MODES = ["none", "to_10", "to_90"] as const;
export type PriceRoundingMode = (typeof PRICE_ROUNDING_MODES)[number];
export const priceRoundingModeSchema = z.enum(PRICE_ROUNDING_MODES);

export interface PricingRuleOptions {
  /** Markup or markdown percentage (e.g. -15 means 15% cheaper on D2C store). */
  priceMarkupPercent: number;
  roundingMode: PriceRoundingMode;
}

// ============================================================================
// Marketplace Credentials & Adapter Types
// ============================================================================

export interface OzonCredentials {
  clientId: string;
  apiKey: string;
}

export interface WildberriesCredentials {
  apiToken?: string;
  contentToken?: string;
  pricesToken?: string;
  marketplaceToken?: string;
}

export type RawMarketplaceCredentials = Record<string, string>;

export interface MarketplaceConnectionTestResult {
  ok: boolean;
  marketplace: MarketplaceCode;
  isSandbox: boolean;
  message: string;
  latencyMs: number;
  sellerInfo?: {
    totalProducts?: number;
    warehousesCount?: number;
    accountLabel?: string;
  };
}

export interface MarketplaceFetchResult {
  products: NormalizedImportProduct[];
  meta: {
    marketplace: MarketplaceCode;
    isSandbox: boolean;
    fetchedCount: number;
    warehouses: string[];
    warnings: string[];
  };
}

export interface OzonTestParams {
  clientId?: string;
  apiKey?: string;
  isSandbox: boolean;
}

export interface OzonFetchParams {
  clientId?: string;
  apiKey?: string;
  isSandbox: boolean;
  limit?: number;
}

export interface WildberriesTestParams {
  apiToken?: string;
  contentToken?: string;
  isSandbox: boolean;
}

export interface WildberriesFetchParams {
  apiToken?: string;
  contentToken?: string;
  pricesToken?: string;
  marketplaceToken?: string;
  isSandbox: boolean;
  limit?: number;
}

// ============================================================================
// File Import (CSV / XLSX / YML) Types
// ============================================================================

export const IMPORT_FILE_FORMATS = ["csv", "xlsx", "yml"] as const;
export type ImportFileFormat = (typeof IMPORT_FILE_FORMATS)[number];
export const importFileFormatSchema = z.enum(IMPORT_FILE_FORMATS);

export const IMPORT_FIELD_KEYS = [
  "title",
  "subtitle",
  "description",
  "sku",
  "barcode",
  "price",
  "compareAtPrice",
  "inventoryQty",
  "vendor",
  "category",
  "tags",
  "images",
  "weightGrams",
  "lengthMm",
  "widthMm",
  "heightMm",
  "size",
  "color",
  "optionName",
  "optionValue",
  "handle",
  "ozonOfferId",
  "wbNmId",
] as const;
export type ImportFieldKey = (typeof IMPORT_FIELD_KEYS)[number];
export const importFieldKeySchema = z.enum(IMPORT_FIELD_KEYS);

export type ColumnMapping = Partial<Record<ImportFieldKey, string>>;

export const columnMappingSchema = z
  .record(importFieldKeySchema, z.string().trim().max(200))
  .optional();

export interface FilePreviewResult {
  format: ImportFileFormat;
  fileName?: string;
  delimiter?: string;
  sheetName?: string;
  totalRows: number;
  columns: string[];
  suggestedMapping: ColumnMapping;
  previewRows: Record<string, string>[];
  sampleNormalized: NormalizedImportProduct[];
  warnings: string[];
}

export interface FileParseResult {
  format: ImportFileFormat;
  totalRows: number;
  products: NormalizedImportProduct[];
  errors: ImportJobErrorJson[];
  warnings: string[];
  detectedColumns: string[];
  appliedMapping: ColumnMapping;
}

// ============================================================================
// Safe Serialized Views (Never Leak Encrypted Credentials!)
// ============================================================================

export interface SafeMarketplaceConnection {
  id: string;
  storeId: string;
  marketplace: MarketplaceCode;
  displayName: string;
  status: MarketplaceConnectionStatus;
  isSandbox: boolean;
  hasCredentials: boolean;
  credentialsMask: string | null;
  syncStockEnabled: boolean;
  syncPricesEnabled: boolean;
  priceMarkupPercent: number;
  lastSyncAt: Date | null;
  lastSyncStatus: string | null;
  lastSyncSummary: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export function toSafeMarketplaceConnection(
  row: MarketplaceConnectionRow,
): SafeMarketplaceConnection {
  return {
    id: row.id,
    storeId: row.storeId,
    marketplace: row.marketplace,
    displayName: row.displayName,
    status: row.status,
    isSandbox: row.isSandbox,
    hasCredentials: row.encryptedCredentials.trim().length > 0,
    credentialsMask: row.credentialsMask,
    syncStockEnabled: row.syncStockEnabled,
    syncPricesEnabled: row.syncPricesEnabled,
    priceMarkupPercent: row.priceMarkupPercent,
    lastSyncAt: row.lastSyncAt,
    lastSyncStatus: row.lastSyncStatus,
    lastSyncSummary: row.lastSyncSummary,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export interface ImportJobSummary {
  id: string;
  storeId: string;
  createdByUserId: string | null;
  source: ImportSource;
  status: ImportJobStatus;
  totalItems: number;
  processedItems: number;
  createdItems: number;
  updatedItems: number;
  failedItems: number;
  sourceMeta: Record<string, unknown>;
  errors: ImportJobErrorJson[];
  startedAt: Date | null;
  finishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export function toImportJobSummary(row: ImportJobRow): ImportJobSummary {
  return {
    id: row.id,
    storeId: row.storeId,
    createdByUserId: row.createdByUserId,
    source: row.source,
    status: row.status,
    totalItems: row.totalItems,
    processedItems: row.processedItems,
    createdItems: row.createdItems,
    updatedItems: row.updatedItems,
    failedItems: row.failedItems,
    sourceMeta: row.sourceMeta,
    errors: row.errors,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// ============================================================================
// HTTP Request Zod Schemas
// ============================================================================

export const upsertMarketplaceConnectionBodySchema = z.object({
  displayName: z.string().trim().min(2).max(120).optional(),
  isSandbox: z.boolean().default(true),
  credentials: z.record(z.string(), z.string()).optional(),
  syncStockEnabled: z.boolean().default(true),
  syncPricesEnabled: z.boolean().default(false),
  priceMarkupPercent: z.number().int().min(-50).max(200).default(0),
  status: z.enum(["connected", "paused"]).optional(),
});
export type UpsertMarketplaceConnectionBody = z.infer<
  typeof upsertMarketplaceConnectionBodySchema
>;

export const testMarketplaceConnectionBodySchema = z
  .object({
    isSandbox: z.boolean().optional(),
    credentials: z.record(z.string(), z.string()).optional(),
  })
  .optional();
export type TestMarketplaceConnectionBody = z.infer<
  typeof testMarketplaceConnectionBodySchema
>;

export const startMarketplaceImportBodySchema = z.object({
  marketplace: marketplaceCodeSchema,
  isSandbox: z.boolean().optional(),
  priceMarkupPercent: z.number().int().min(-50).max(200).optional(),
  roundingMode: priceRoundingModeSchema.default("none"),
  autoPublish: z.boolean().default(true),
  overwriteExisting: z.boolean().default(true),
  createCollections: z.boolean().default(true),
  limit: z.number().int().min(1).max(5000).default(500),
});
export type StartMarketplaceImportBody = z.infer<
  typeof startMarketplaceImportBodySchema
>;

export const filePreviewJsonBodySchema = z
  .object({
    format: importFileFormatSchema.optional(),
    fileName: z.string().trim().max(255).optional(),
    contentBase64: z.string().max(25_000_000).optional(),
    text: z.string().max(15_000_000).optional(),
    ymlUrl: z.string().url("Укажите корректную ссылку на YML-фид").optional(),
    columnMapping: columnMappingSchema,
  })
  .refine(
    (data) => Boolean(data.contentBase64 || data.text || data.ymlUrl),
    {
      message:
        "Передайте файл (multipart/form-data), текст (text), base64 (contentBase64) или ссылку на YML (ymlUrl)",
    },
  );
export type FilePreviewJsonBody = z.infer<typeof filePreviewJsonBodySchema>;

export const executeFileImportJsonBodySchema = z
  .object({
    format: importFileFormatSchema.optional(),
    fileName: z.string().trim().max(255).optional(),
    contentBase64: z.string().max(25_000_000).optional(),
    text: z.string().max(15_000_000).optional(),
    ymlUrl: z.string().url("Укажите корректную ссылку на YML-фид").optional(),
    columnMapping: columnMappingSchema,
    priceMarkupPercent: z.number().int().min(-50).max(200).default(0),
    roundingMode: priceRoundingModeSchema.default("none"),
    autoPublish: z.boolean().default(true),
    overwriteExisting: z.boolean().default(true),
    createCollections: z.boolean().default(true),
  })
  .refine(
    (data) => Boolean(data.contentBase64 || data.text || data.ymlUrl),
    {
      message:
        "Передайте файл для импорта (multipart/form-data, contentBase64, text или ymlUrl)",
    },
  );
export type ExecuteFileImportJsonBody = z.infer<
  typeof executeFileImportJsonBodySchema
>;

export const importJobsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  source: z
    .enum(["ozon_api", "wb_api", "yml_xml", "csv_xlsx", "shopify_csv"])
    .optional(),
});
export type ImportJobsQuery = z.infer<typeof importJobsQuerySchema>;

// ============================================================================
// Service Execution Options & Results
// ============================================================================

export interface RunImportUpsertOptions {
  storeId: string;
  createdByUserId?: string | null;
  source: ImportSource;
  products: NormalizedImportProduct[];
  sourceMeta: Record<string, unknown>;
  initialErrors?: ImportJobErrorJson[];
  priceMarkupPercent: number;
  roundingMode: PriceRoundingMode;
  autoPublish: boolean;
  overwriteExisting: boolean;
  createCollections: boolean;
  /** When true (e.g. delta stock sync), only inventory quantities are updated on existing variants. */
  syncStocksOnly?: boolean;
  /** When false during delta sync, existing product prices are preserved. */
  updatePrices?: boolean;
  /** When false during delta sync, existing inventory quantities are preserved. */
  updateStocks?: boolean;
}

export interface ScheduledSyncRunReport {
  checkedConnections: number;
  syncedConnections: number;
  skippedConnections: number;
  failedConnections: number;
  details: Array<{
    storeId: string;
    marketplace: MarketplaceCode;
    action: "synced" | "skipped" | "failed";
    reason?: string;
    jobId?: string;
  }>;
}
