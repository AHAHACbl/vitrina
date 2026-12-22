"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  CloudDownload,
  FileSpreadsheet,
  FileUp,
  Layers,
  Link2,
  Loader2,
  PackageCheck,
  Plug,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
  Zap,
} from "lucide-react";
import {
  formatCountRu,
  formatDateRu,
  formatRub,
  type ImportSource,
  type MarketplaceCode,
  type PlanCode,
} from "@vitrina/shared";
import {
  ApiError,
  apiDelete,
  apiGet,
  apiPost,
  apiPut,
  apiUpload,
} from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Modal,
  PageLoader,
  Select,
  StatCard,
  Tabs,
  useToast,
  type BadgeVariant,
} from "@/components/ui";

// ============================================================================
// Types matching apps/api/src/modules/imports/types.ts
// ============================================================================

type PriceRoundingMode = "none" | "to_10" | "to_90";
type ImportFileFormat = "csv" | "xlsx" | "yml";
type ImportJobStatus =
  | "queued"
  | "running"
  | "completed"
  | "completed_with_errors"
  | "failed";

type ImportFieldKey =
  | "title"
  | "sku"
  | "price"
  | "compareAtPrice"
  | "inventoryQty"
  | "vendor"
  | "category"
  | "description"
  | "images"
  | "weightGrams"
  | "barcode"
  | "size"
  | "color";

interface SafeMarketplaceConnection {
  id: string;
  storeId: string;
  marketplace: MarketplaceCode;
  displayName: string;
  status: "connected" | "error" | "paused" | "disconnected";
  isSandbox: boolean;
  hasCredentials: boolean;
  credentialsMask: string | null;
  syncStockEnabled: boolean;
  syncPricesEnabled: boolean;
  priceMarkupPercent: number;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
  lastSyncSummary: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

interface MarketplacesResponse {
  connections: SafeMarketplaceConnection[];
  syncIntervalMinutes: number;
  planCode: PlanCode;
  planName: string;
}

interface MarketplaceTestResult {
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

interface ImportJobErrorItem {
  row?: number;
  sku?: string;
  message: string;
}

interface ImportJobSummary {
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
  errors: ImportJobErrorItem[];
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface MarketplaceImportResponse {
  job: ImportJobSummary;
  warnings: string[];
  warehouses: string[];
  isSandbox: boolean;
}

interface FilePreviewResult {
  format: ImportFileFormat;
  fileName?: string;
  delimiter?: string;
  sheetName?: string;
  totalRows: number;
  columns: string[];
  suggestedMapping: Partial<Record<ImportFieldKey, string>>;
  previewRows: Record<string, string>[];
  warnings: string[];
}

interface FileImportResponse {
  job: ImportJobSummary;
  format: ImportFileFormat;
  warnings: string[];
  detectedColumns: string[];
  appliedMapping: Record<string, string>;
}

// ============================================================================
// Constants & Helpers
// ============================================================================

const ROUNDING_OPTIONS: readonly {
  value: PriceRoundingMode;
  label: string;
  hint: string;
}[] = [
  { value: "none", label: "Без округления", hint: "Точный расчёт по проценту" },
  { value: "to_10", label: "До 10 ₽", hint: "Например, 3 412 ₽ → 3 410 ₽" },
  {
    value: "to_90",
    label: "Красивая цена ...90 ₽",
    hint: "Например, 3 412 ₽ → 3 490 ₽",
  },
];

const MAPPING_FIELDS: readonly {
  key: ImportFieldKey;
  label: string;
  required?: boolean;
}[] = [
  { key: "title", label: "Название товара", required: true },
  { key: "sku", label: "Артикул (SKU)" },
  { key: "price", label: "Цена, ₽", required: true },
  { key: "compareAtPrice", label: "Старая цена, ₽" },
  { key: "inventoryQty", label: "Остаток (шт.)" },
  { key: "vendor", label: "Бренд / Производитель" },
  { key: "category", label: "Категория / Коллекция" },
  { key: "description", label: "Описание" },
  { key: "images", label: "Изображения (URL)" },
  { key: "weightGrams", label: "Вес, г" },
  { key: "barcode", label: "Штрихкод (EAN)" },
  { key: "size", label: "Размер" },
  { key: "color", label: "Цвет" },
];

function previewAdjustedPriceKopecks(
  baseKopecks: number,
  markupPercent: number,
  roundingMode: PriceRoundingMode,
): number {
  const adjusted = Math.max(
    100,
    Math.round(baseKopecks * (1 + markupPercent / 100)),
  );
  if (roundingMode === "none") return adjusted;
  const rub = adjusted / 100;
  if (roundingMode === "to_10") {
    return Math.max(10, Math.round(rub / 10) * 10) * 100;
  }
  const to90 = rub < 90 ? 90 : Math.floor(rub / 100) * 100 + 90;
  return to90 * 100;
}

function getSourceMeta(source: ImportSource): {
  label: string;
  variant: BadgeVariant;
} {
  switch (source) {
    case "ozon_api":
      return { label: "Ozon API", variant: "info" };
    case "wb_api":
      return { label: "Wildberries API", variant: "brand" };
    case "yml_xml":
      return { label: "Яндекс YML", variant: "warning" };
    case "shopify_csv":
      return { label: "Shopify CSV", variant: "success" };
    case "csv_xlsx":
    default:
      return { label: "CSV / Excel", variant: "default" };
  }
}

function getJobStatusMeta(status: ImportJobStatus): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case "completed":
      return { label: "Завершён", variant: "success" };
    case "completed_with_errors":
      return { label: "С предупреждениями", variant: "warning" };
    case "running":
      return { label: "Выполняется", variant: "info" };
    case "queued":
      return { label: "В очереди", variant: "default" };
    case "failed":
      return { label: "Ошибка", variant: "danger" };
  }
}

function formatSyncInterval(minutes: number): string {
  if (minutes < 60) return `каждые ${minutes} мин.`;
  const hours = Math.round(minutes / 60);
  return `каждые ${formatCountRu(hours, ["час", "часа", "часов"])}`;
}

// ============================================================================
// Page Component
// ============================================================================

export default function AdminImportsPage() {
  const { activeStore, loading: authLoading } = useAuth();
  const toast = useToast();
  const storeId = activeStore?.id ?? null;

  const [activeTab, setActiveTab] = useState<string>("ozon");
  useEffect(() => {
    const choice = new URLSearchParams(window.location.search).get("source");
    if (choice && ["file", "ozon", "wildberries"].includes(choice))
      setActiveTab(choice);
  }, []);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [connections, setConnections] = useState<SafeMarketplaceConnection[]>(
    [],
  );
  const [syncIntervalMinutes, setSyncIntervalMinutes] = useState<number>(360);
  const [planName, setPlanName] = useState<string>("Старт");
  const [jobs, setJobs] = useState<ImportJobSummary[]>([]);
  const [jobSourceFilter, setJobSourceFilter] = useState<string>("all");
  const [selectedJob, setSelectedJob] = useState<ImportJobSummary | null>(null);

  // Ozon form state
  const [ozonClientId, setOzonClientId] = useState("");
  const [ozonApiKey, setOzonApiKey] = useState("");
  const [ozonSandbox, setOzonSandbox] = useState(true);
  const [ozonSyncStock, setOzonSyncStock] = useState(true);
  const [ozonSyncPrices, setOzonSyncPrices] = useState(false);
  const [ozonMarkup, setOzonMarkup] = useState<number>(-15);
  const [ozonRounding, setOzonRounding] = useState<PriceRoundingMode>("to_90");
  const [ozonAutoPublish, setOzonAutoPublish] = useState(true);
  const [ozonCreateCollections, setOzonCreateCollections] = useState(true);
  const [ozonOverwrite, setOzonOverwrite] = useState(true);
  const [ozonSaving, setOzonSaving] = useState(false);
  const [ozonTesting, setOzonTesting] = useState(false);
  const [ozonImporting, setOzonImporting] = useState(false);
  const [ozonTestResult, setOzonTestResult] =
    useState<MarketplaceTestResult | null>(null);
  const [ozonLastResult, setOzonLastResult] =
    useState<MarketplaceImportResponse | null>(null);

  // Wildberries form state
  const [wbApiToken, setWbApiToken] = useState("");
  const [wbPricesToken, setWbPricesToken] = useState("");
  const [wbMarketplaceToken, setWbMarketplaceToken] = useState("");
  const [wbShowSplitTokens, setWbShowSplitTokens] = useState(false);
  const [wbSandbox, setWbSandbox] = useState(true);
  const [wbSyncStock, setWbSyncStock] = useState(true);
  const [wbSyncPrices, setWbSyncPrices] = useState(false);
  const [wbMarkup, setWbMarkup] = useState<number>(-15);
  const [wbRounding, setWbRounding] = useState<PriceRoundingMode>("to_90");
  const [wbAutoPublish, setWbAutoPublish] = useState(true);
  const [wbCreateCollections, setWbCreateCollections] = useState(true);
  const [wbOverwrite, setWbOverwrite] = useState(true);
  const [wbSaving, setWbSaving] = useState(false);
  const [wbTesting, setWbTesting] = useState(false);
  const [wbImporting, setWbImporting] = useState(false);
  const [wbTestResult, setWbTestResult] =
    useState<MarketplaceTestResult | null>(null);
  const [wbLastResult, setWbLastResult] =
    useState<MarketplaceImportResponse | null>(null);

  // File import (CSV / XLSX / YML) state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileInputMode, setFileInputMode] = useState<"upload" | "yml_url">(
    "upload",
  );
  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [ymlUrl, setYmlUrl] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState<FilePreviewResult | null>(
    null,
  );
  const [columnMapping, setColumnMapping] = useState<
    Partial<Record<ImportFieldKey, string>>
  >({});
  const [fileMarkup, setFileMarkup] = useState<number>(0);
  const [fileRounding, setFileRounding] = useState<PriceRoundingMode>("none");
  const [fileAutoPublish, setFileAutoPublish] = useState(true);
  const [fileCreateCollections, setFileCreateCollections] = useState(true);
  const [fileOverwrite, setFileOverwrite] = useState(true);
  const [fileImporting, setFileImporting] = useState(false);
  const [fileLastResult, setFileLastResult] =
    useState<FileImportResponse | null>(null);

  const ozonConn = useMemo(
    () => connections.find((c) => c.marketplace === "ozon") ?? null,
    [connections],
  );
  const wbConn = useMemo(
    () => connections.find((c) => c.marketplace === "wildberries") ?? null,
    [connections],
  );

  const loadAll = useCallback(
    async (silent = false) => {
      if (!storeId) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const [mpData, jobsData] = await Promise.all([
          apiGet<MarketplacesResponse>(`/api/stores/${storeId}/marketplaces`),
          apiGet<{ jobs: ImportJobSummary[] }>(
            `/api/stores/${storeId}/imports/jobs?limit=50`,
          ),
        ]);
        setConnections(mpData.connections);
        setSyncIntervalMinutes(mpData.syncIntervalMinutes);
        setPlanName(mpData.planName);
        setJobs(jobsData.jobs);

        const existingOzon = mpData.connections.find(
          (c) => c.marketplace === "ozon",
        );
        if (existingOzon) {
          setOzonSandbox(existingOzon.isSandbox);
          setOzonSyncStock(existingOzon.syncStockEnabled);
          setOzonSyncPrices(existingOzon.syncPricesEnabled);
          setOzonMarkup(existingOzon.priceMarkupPercent);
        }

        const existingWb = mpData.connections.find(
          (c) => c.marketplace === "wildberries",
        );
        if (existingWb) {
          setWbSandbox(existingWb.isSandbox);
          setWbSyncStock(existingWb.syncStockEnabled);
          setWbSyncPrices(existingWb.syncPricesEnabled);
          setWbMarkup(existingWb.priceMarkupPercent);
        }
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить данные центра импорта.";
        toast.error("Ошибка загрузки", msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [storeId, toast],
  );

  useEffect(() => {
    if (storeId) {
      void loadAll(false);
    }
  }, [storeId, loadAll]);

  // ============================================================================
  // Ozon Handlers
  // ============================================================================

  async function handleSaveOzon(e: React.FormEvent) {
    e.preventDefault();
    if (!storeId) return;
    setOzonSaving(true);
    try {
      const credentials: Record<string, string> = {};
      if (ozonClientId.trim()) credentials.clientId = ozonClientId.trim();
      if (ozonApiKey.trim()) credentials.apiKey = ozonApiKey.trim();

      await apiPut<{ connection: SafeMarketplaceConnection }>(
        `/api/stores/${storeId}/marketplaces/ozon`,
        {
          isSandbox: ozonSandbox,
          ...(Object.keys(credentials).length > 0 ? { credentials } : {}),
          syncStockEnabled: ozonSyncStock,
          syncPricesEnabled: ozonSyncPrices,
          priceMarkupPercent: Math.max(
            -50,
            Math.min(200, Math.round(ozonMarkup)),
          ),
        },
      );
      setOzonClientId("");
      setOzonApiKey("");
      toast.success(
        "Подключение Ozon сохранено",
        ozonSandbox
          ? "Включён режим песочницы с тестовым каталогом Ozon."
          : "API-ключи зашифрованы (AES-256-GCM) и готовы к импорту.",
      );
      await loadAll(true);
    } catch (err) {
      toast.error(
        "Не удалось сохранить Ozon",
        err instanceof ApiError ? err.message : "Проверьте введённые данные.",
      );
    } finally {
      setOzonSaving(false);
    }
  }

  async function handleTestOzon() {
    if (!storeId) return;
    setOzonTesting(true);
    setOzonTestResult(null);
    try {
      const credentials: Record<string, string> = {};
      if (ozonClientId.trim()) credentials.clientId = ozonClientId.trim();
      if (ozonApiKey.trim()) credentials.apiKey = ozonApiKey.trim();

      const res = await apiPost<MarketplaceTestResult>(
        `/api/stores/${storeId}/marketplaces/ozon/test`,
        {
          isSandbox: ozonSandbox,
          ...(Object.keys(credentials).length > 0 ? { credentials } : {}),
        },
      );
      setOzonTestResult(res);
      if (res.ok) {
        toast.success("Подключение Ozon подтверждено", res.message);
      } else {
        toast.error("Проверка Ozon не пройдена", res.message);
      }
    } catch (err) {
      toast.error(
        "Ошибка проверки подключения",
        err instanceof ApiError
          ? err.message
          : "Не удалось связаться с Ozon API.",
      );
    } finally {
      setOzonTesting(false);
    }
  }

  async function handleDisconnectMarketplace(
    marketplace: "ozon" | "wildberries",
  ) {
    if (!storeId) return;
    try {
      await apiDelete(`/api/stores/${storeId}/marketplaces/${marketplace}`);
      toast.info(
        marketplace === "ozon" ? "Ozon отключён" : "Wildberries отключён",
        "Сохранённые ключи удалены, уже импортированные товары останутся в каталоге.",
      );
      await loadAll(true);
    } catch (err) {
      toast.error(
        "Не удалось отключить маркетплейс",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    }
  }

  async function handleImportOzon() {
    if (!storeId) return;
    setOzonImporting(true);
    setOzonLastResult(null);
    try {
      const res = await apiPost<MarketplaceImportResponse>(
        `/api/stores/${storeId}/imports/marketplace`,
        {
          marketplace: "ozon",
          isSandbox: ozonSandbox,
          priceMarkupPercent: Math.max(
            -50,
            Math.min(200, Math.round(ozonMarkup)),
          ),
          roundingMode: ozonRounding,
          autoPublish: ozonAutoPublish,
          overwriteExisting: ozonOverwrite,
          createCollections: ozonCreateCollections,
          limit: 500,
        },
      );
      setOzonLastResult(res);
      toast.success(
        "Импорт с Ozon завершён",
        `Создано: ${res.job.createdItems}, обновлено: ${res.job.updatedItems}, ошибок: ${res.job.failedItems}.`,
      );
      await loadAll(true);
    } catch (err) {
      toast.error(
        "Ошибка импорта с Ozon",
        err instanceof ApiError ? err.message : "Не удалось выполнить импорт.",
      );
    } finally {
      setOzonImporting(false);
    }
  }

  // ============================================================================
  // Wildberries Handlers
  // ============================================================================

  async function handleSaveWb(e: React.FormEvent) {
    e.preventDefault();
    if (!storeId) return;
    setWbSaving(true);
    try {
      const credentials: Record<string, string> = {};
      if (wbApiToken.trim()) credentials.apiToken = wbApiToken.trim();
      if (wbPricesToken.trim()) credentials.pricesToken = wbPricesToken.trim();
      if (wbMarketplaceToken.trim())
        credentials.marketplaceToken = wbMarketplaceToken.trim();

      await apiPut<{ connection: SafeMarketplaceConnection }>(
        `/api/stores/${storeId}/marketplaces/wildberries`,
        {
          isSandbox: wbSandbox,
          ...(Object.keys(credentials).length > 0 ? { credentials } : {}),
          syncStockEnabled: wbSyncStock,
          syncPricesEnabled: wbSyncPrices,
          priceMarkupPercent: Math.max(
            -50,
            Math.min(200, Math.round(wbMarkup)),
          ),
        },
      );
      setWbApiToken("");
      setWbPricesToken("");
      setWbMarketplaceToken("");
      toast.success(
        "Подключение Wildberries сохранено",
        wbSandbox
          ? "Включён режим песочницы с тестовым каталогом WB."
          : "Токены зашифрованы (AES-256-GCM) и готовы к импорту.",
      );
      await loadAll(true);
    } catch (err) {
      toast.error(
        "Не удалось сохранить Wildberries",
        err instanceof ApiError ? err.message : "Проверьте введённые токены.",
      );
    } finally {
      setWbSaving(false);
    }
  }

  async function handleTestWb() {
    if (!storeId) return;
    setWbTesting(true);
    setWbTestResult(null);
    try {
      const credentials: Record<string, string> = {};
      if (wbApiToken.trim()) credentials.apiToken = wbApiToken.trim();
      if (wbPricesToken.trim()) credentials.pricesToken = wbPricesToken.trim();
      if (wbMarketplaceToken.trim())
        credentials.marketplaceToken = wbMarketplaceToken.trim();

      const res = await apiPost<MarketplaceTestResult>(
        `/api/stores/${storeId}/marketplaces/wildberries/test`,
        {
          isSandbox: wbSandbox,
          ...(Object.keys(credentials).length > 0 ? { credentials } : {}),
        },
      );
      setWbTestResult(res);
      if (res.ok) {
        toast.success("Подключение Wildberries подтверждено", res.message);
      } else {
        toast.error("Проверка Wildberries не пройдена", res.message);
      }
    } catch (err) {
      toast.error(
        "Ошибка проверки подключения",
        err instanceof ApiError
          ? err.message
          : "Не удалось связаться с WB API.",
      );
    } finally {
      setWbTesting(false);
    }
  }

  async function handleImportWb() {
    if (!storeId) return;
    setWbImporting(true);
    setWbLastResult(null);
    try {
      const res = await apiPost<MarketplaceImportResponse>(
        `/api/stores/${storeId}/imports/marketplace`,
        {
          marketplace: "wildberries",
          isSandbox: wbSandbox,
          priceMarkupPercent: Math.max(
            -50,
            Math.min(200, Math.round(wbMarkup)),
          ),
          roundingMode: wbRounding,
          autoPublish: wbAutoPublish,
          overwriteExisting: wbOverwrite,
          createCollections: wbCreateCollections,
          limit: 500,
        },
      );
      setWbLastResult(res);
      toast.success(
        "Импорт с Wildberries завершён",
        `Создано: ${res.job.createdItems}, обновлено: ${res.job.updatedItems}, ошибок: ${res.job.failedItems}.`,
      );
      await loadAll(true);
    } catch (err) {
      toast.error(
        "Ошибка импорта с Wildberries",
        err instanceof ApiError ? err.message : "Не удалось выполнить импорт.",
      );
    } finally {
      setWbImporting(false);
    }
  }

  // ============================================================================
  // File (CSV / XLSX / YML) Handlers
  // ============================================================================

  async function runFilePreview(fileOverride?: File | null) {
    if (!storeId) return;
    const targetFile = fileOverride !== undefined ? fileOverride : selectedFile;
    setPreviewLoading(true);
    setFileLastResult(null);
    try {
      let data: FilePreviewResult;
      if (fileInputMode === "upload") {
        if (!targetFile) {
          toast.error(
            "Выберите файл",
            "Загрузите CSV, Excel (.xlsx) или YML-файл.",
          );
          return;
        }
        const formData = new FormData();
        formData.append("file", targetFile);
        data = await apiUpload<FilePreviewResult>(
          `/api/stores/${storeId}/imports/file/preview`,
          formData,
        );
      } else {
        if (!ymlUrl.trim()) {
          toast.error("Укажите ссылку", "Введите URL YML-фида (https://...).");
          return;
        }
        data = await apiPost<FilePreviewResult>(
          `/api/stores/${storeId}/imports/file/preview`,
          { ymlUrl: ymlUrl.trim() },
        );
      }

      setPreviewData(data);
      setColumnMapping(data.suggestedMapping ?? {});
      toast.success(
        "Файл успешно разобран",
        `Формат: ${data.format.toUpperCase()} · найдено строк: ${data.totalRows}.`,
      );
    } catch (err) {
      toast.error(
        "Ошибка предпросмотра файла",
        err instanceof ApiError ? err.message : "Не удалось разобрать файл.",
      );
    } finally {
      setPreviewLoading(false);
    }
  }

  function handleSelectFile(file: File | null) {
    if (!file) return;
    setSelectedFile(file);
    setFileInputMode("upload");
    void runFilePreview(file);
  }

  async function handleExecuteFileImport() {
    if (!storeId) return;
    setFileImporting(true);
    setFileLastResult(null);
    try {
      // Strip empty values from mapping so backend Zod schema gets clean strings
      const cleanedMapping: Record<string, string> = {};
      for (const [k, v] of Object.entries(columnMapping)) {
        if (v && v.trim().length > 0) {
          cleanedMapping[k] = v.trim();
        }
      }

      let res: FileImportResponse;
      if (fileInputMode === "upload") {
        if (!selectedFile) {
          toast.error("Файл не выбран", "Сначала загрузите файл для импорта.");
          return;
        }
        const formData = new FormData();
        formData.append("file", selectedFile);
        if (Object.keys(cleanedMapping).length > 0) {
          formData.append("columnMapping", JSON.stringify(cleanedMapping));
        }
        formData.append("priceMarkupPercent", String(Math.round(fileMarkup)));
        formData.append("roundingMode", fileRounding);
        formData.append("autoPublish", String(fileAutoPublish));
        formData.append("overwriteExisting", String(fileOverwrite));
        formData.append("createCollections", String(fileCreateCollections));

        res = await apiUpload<FileImportResponse>(
          `/api/stores/${storeId}/imports/file`,
          formData,
        );
      } else {
        res = await apiPost<FileImportResponse>(
          `/api/stores/${storeId}/imports/file`,
          {
            ymlUrl: ymlUrl.trim(),
            ...(Object.keys(cleanedMapping).length > 0
              ? { columnMapping: cleanedMapping }
              : {}),
            priceMarkupPercent: Math.round(fileMarkup),
            roundingMode: fileRounding,
            autoPublish: fileAutoPublish,
            overwriteExisting: fileOverwrite,
            createCollections: fileCreateCollections,
          },
        );
      }

      setFileLastResult(res);
      toast.success(
        "Импорт файла завершён",
        `Создано: ${res.job.createdItems}, обновлено: ${res.job.updatedItems}, ошибок: ${res.job.failedItems}.`,
      );
      await loadAll(true);
    } catch (err) {
      toast.error(
        "Ошибка импорта файла",
        err instanceof ApiError
          ? err.message
          : "Не удалось импортировать товары.",
      );
    } finally {
      setFileImporting(false);
    }
  }

  // ============================================================================
  // Derived Stats
  // ============================================================================

  const connectedCount = useMemo(
    () => connections.filter((c) => c.status === "connected").length,
    [connections],
  );

  const latestJob = jobs[0] ?? null;

  const filteredJobs = useMemo(() => {
    if (jobSourceFilter === "all") return jobs;
    return jobs.filter((j) => j.source === jobSourceFilter);
  }, [jobs, jobSourceFilter]);

  const mappedColumnReverseLookup = useMemo(() => {
    const rev = new Map<string, string>();
    for (const field of MAPPING_FIELDS) {
      const col = columnMapping[field.key];
      if (col) rev.set(col, field.label);
    }
    return rev;
  }, [columnMapping]);

  if (authLoading || loading) {
    return <PageLoader label="Загрузка центра быстрого импорта..." />;
  }

  if (!activeStore) {
    return (
      <EmptyState
        icon={<CloudDownload className="h-6 w-6" />}
        title="Магазин не выбран"
        description="Выберите активный магазин, чтобы подключать маркетплейсы и импортировать каталог."
      />
    );
  }

  const ozonExamplePrice = previewAdjustedPriceKopecks(
    499_000,
    ozonMarkup,
    ozonRounding,
  );
  const wbExamplePrice = previewAdjustedPriceKopecks(
    499_000,
    wbMarkup,
    wbRounding,
  );

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="desk-heading">Импорт товаров</h1>
          </div>
          <p className="desk-lede">
            Перенесите каталог из файла, Ozon или Wildberries.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            loading={refreshing}
            onClick={() => void loadAll(true)}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Обновить
          </Button>
          <Link href="/admin/products">
            <Button
              variant="secondary"
              size="sm"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Каталог товаров
            </Button>
          </Link>
        </div>
      </div>

      {/* Top KPI Stats */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard
          title="Подключённые маркетплейсы"
          value={`${connectedCount} из 2`}
          subtitle={
            connectedCount > 0
              ? connections
                  .filter((c) => c.status === "connected")
                  .map(
                    (c) =>
                      `${c.displayName}${c.isSandbox ? " (песочница)" : ""}`,
                  )
                  .join(" · ")
              : "Подключите Ozon или Wildberries (есть песочница)"
          }
          delta={connectedCount > 0 ? "Активно" : "Не настроено"}
          deltaType={connectedCount > 0 ? "positive" : "neutral"}
          icon={<Plug className="h-4 w-4" />}
        />
        <StatCard
          title="Последний импорт"
          value={
            latestJob
              ? formatDateRu(latestJob.finishedAt ?? latestJob.createdAt, {
                  short: true,
                  withTime: true,
                })
              : "Ещё не запускался"
          }
          subtitle={
            latestJob
              ? `${getSourceMeta(latestJob.source).label}: +${latestJob.createdItems} новых, ${latestJob.updatedItems} обн.`
              : "Запустите быстрый импорт в песочнице за 5 секунд"
          }
          delta={
            latestJob ? getJobStatusMeta(latestJob.status).label : undefined
          }
          deltaType={
            latestJob?.status === "completed"
              ? "positive"
              : latestJob?.status === "failed"
                ? "negative"
                : "neutral"
          }
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          title="Всего задач импорта"
          value={jobs.length}
          subtitle={`Автосинхронизация на тарифе «${planName}»: ${formatSyncInterval(syncIntervalMinutes)}`}
          delta="Автосинк"
          deltaType="neutral"
          icon={<Layers className="h-4 w-4" />}
        />
      </div>

      {/* Main Import Tabs */}
      <Card className="min-w-0 overflow-hidden">
        <div className="px-6 pt-3">
          <Tabs
            value={activeTab}
            onChange={setActiveTab}
            items={[
              {
                id: "ozon",
                label: "Ozon Seller API",
                badge:
                  ozonConn?.status === "connected" ? "Подключён" : undefined,
                icon: (
                  <span className="h-2.5 w-2.5 rounded-full bg-[#005BFF] inline-block" />
                ),
              },
              {
                id: "wildberries",
                label: "Wildberries API",
                badge: wbConn?.status === "connected" ? "Подключён" : undefined,
                icon: (
                  <span className="h-2.5 w-2.5 rounded-full bg-[#CB11AB] inline-block" />
                ),
              },
              {
                id: "file",
                label: "Загрузка файла (CSV / Excel XLSX / YML)",
                icon: <FileSpreadsheet className="h-4 w-4" />,
              },
            ]}
          />
        </div>

        <CardContent className="p-6">
          {/* ============================================================== */}
          {/* TAB 1: OZON SELLER API */}
          {/* ============================================================== */}
          {activeTab === "ozon" ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left: Connection Settings */}
              <form
                onSubmit={handleSaveOzon}
                className="lg:col-span-7 space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full bg-[#005BFF]" />
                      <h2 className="font-display text-base font-bold text-slate-900">
                        Подключение Ozon Seller API
                      </h2>
                      {ozonConn ? (
                        <Badge
                          variant={
                            ozonConn.status === "connected"
                              ? "success"
                              : "danger"
                          }
                          dot
                        >
                          {ozonConn.status === "connected"
                            ? "Подключён"
                            : "Ошибка"}
                        </Badge>
                      ) : (
                        <Badge variant="default">Не сохранён</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {ozonConn?.credentialsMask
                        ? `Текущие ключи: ${ozonConn.credentialsMask}`
                        : "Создайте API-ключ с правами «Только чтение» в Ozon Seller → Настройки → API ключи."}
                    </p>
                  </div>
                  {ozonConn ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleDisconnectMarketplace("ozon")}
                      leftIcon={
                        <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      }
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    >
                      Отключить
                    </Button>
                  ) : null}
                </div>

                {/* Sandbox Toggle */}
                <label className="flex items-start gap-3 rounded-xl border border-brand-200/80 bg-brand-50/40 p-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ozonSandbox}
                    onChange={(e) => setOzonSandbox(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        Режим песочницы (тестовый каталог Ozon)
                      </span>
                      <Badge variant="info">Без API-ключей</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Импортирует реалистичные российские товары с фото,
                      размерами, остатками и ценами для мгновенной проверки
                      работы витрины.
                    </p>
                  </div>
                </label>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Client-Id (Ozon Seller)"
                    placeholder={
                      ozonConn?.hasCredentials
                        ? "Сохранён (введите для замены)"
                        : "Например, 1482910"
                    }
                    value={ozonClientId}
                    onChange={(e) => setOzonClientId(e.target.value)}
                    disabled={ozonSandbox}
                    hint={
                      ozonSandbox
                        ? "Не требуется в режиме песочницы"
                        : undefined
                    }
                  />
                  <Input
                    label="Api-Key"
                    type="password"
                    placeholder={
                      ozonConn?.hasCredentials
                        ? "•••••••• (введите для замены)"
                        : "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    }
                    value={ozonApiKey}
                    onChange={(e) => setOzonApiKey(e.target.value)}
                    disabled={ozonSandbox}
                    hint={
                      ozonConn?.credentialsMask
                        ? `Маска: ${ozonConn.credentialsMask}`
                        : undefined
                    }
                  />
                </div>

                {/* Pricing & Auto-sync */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Корректировка цены на витрине, %"
                      type="number"
                      min={-50}
                      max={200}
                      value={ozonMarkup}
                      onChange={(e) =>
                        setOzonMarkup(Number(e.target.value || 0))
                      }
                      hint="Обычно на своём сайте ставят цену ниже маркетплейса на 10–20% за счёт экономии на комиссии"
                    />
                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex flex-col justify-center">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        Пример расчёта цены
                      </span>
                      <div className="mt-1 flex items-baseline gap-2 tabular-nums">
                        <span className="text-sm text-slate-400 line-through">
                          {formatRub(499_000)}
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="font-display text-lg font-bold text-emerald-700">
                          {formatRub(ozonExamplePrice)}
                        </span>
                      </div>
                      <span className="mt-0.5 text-xs text-slate-500">
                        С учётом{" "}
                        {ozonMarkup > 0 ? `+${ozonMarkup}%` : `${ozonMarkup}%`}{" "}
                        и выбранного округления
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-6 pt-1">
                    <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ozonSyncStock}
                        onChange={(e) => setOzonSyncStock(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      Автосинхронизация остатков (
                      {formatSyncInterval(syncIntervalMinutes)})
                    </label>
                    <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ozonSyncPrices}
                        onChange={(e) => setOzonSyncPrices(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      Автосинхронизация цен
                    </label>
                  </div>
                </div>

                {ozonTestResult ? (
                  <div
                    className={cn(
                      "rounded-xl border p-4 text-sm flex items-start gap-3",
                      ozonTestResult.ok
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                        : "border-rose-200 bg-rose-50/70 text-rose-900",
                    )}
                  >
                    {ozonTestResult.ok ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <p className="font-semibold">{ozonTestResult.message}</p>
                      <p className="text-xs opacity-80">
                        Ответ API за {ozonTestResult.latencyMs} мс
                        {ozonTestResult.sellerInfo?.totalProducts !== undefined
                          ? ` · Товаров в каталоге: ${ozonTestResult.sellerInfo.totalProducts}`
                          : ""}
                        {ozonTestResult.sellerInfo?.warehousesCount !==
                        undefined
                          ? ` · Складов: ${ozonTestResult.sellerInfo.warehousesCount}`
                          : ""}
                      </p>
                    </div>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="submit"
                    loading={ozonSaving}
                    leftIcon={<ShieldCheck className="h-4 w-4" />}
                  >
                    Сохранить настройки Ozon
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    loading={ozonTesting}
                    onClick={() => void handleTestOzon()}
                    leftIcon={<Settings2 className="h-4 w-4" />}
                  >
                    Проверить подключение
                  </Button>
                </div>
              </form>

              {/* Right: Quick Import Panel */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Badge variant="info" className="mb-2">
                        <Zap className="h-3 w-3" /> 1-клик перенос каталога
                      </Badge>
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        Быстрый импорт с Ozon
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Загрузит карточки, характеристики, фото, варианты и
                        остатки со складов Ozon в ваш магазин.
                      </p>
                    </div>
                  </div>

                  <Select
                    label="Округление цен на витрине"
                    value={ozonRounding}
                    onChange={(e) =>
                      setOzonRounding(e.target.value as PriceRoundingMode)
                    }
                    className="appearance-none truncate pr-10"
                    hint={
                      ROUNDING_OPTIONS.find((o) => o.value === ozonRounding)
                        ?.hint
                    }
                    options={ROUNDING_OPTIONS.map((o) => ({
                      value: o.value,
                      label: o.label,
                    }))}
                  />

                  <div className="space-y-2.5 text-sm text-slate-700">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ozonAutoPublish}
                        onChange={(e) => setOzonAutoPublish(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      Сразу публиковать товары на витрине
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ozonCreateCollections}
                        onChange={(e) =>
                          setOzonCreateCollections(e.target.checked)
                        }
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      Автоматически создавать коллекции по категориям
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ozonOverwrite}
                        onChange={(e) => setOzonOverwrite(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      Обновлять уже существующие товары (по Ozon ID / SKU)
                    </label>
                  </div>

                  <Button
                    type="button"
                    size="lg"
                    fullWidth
                    loading={ozonImporting}
                    onClick={() => void handleImportOzon()}
                    leftIcon={<Sparkles className="h-4 w-4" />}
                    className="bg-[#005BFF] hover:bg-[#004ED6]"
                  >
                    Быстрый импорт с Ozon
                  </Button>

                  {ozonLastResult ? (
                    <ImportResultBanner result={ozonLastResult} />
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {/* ============================================================== */}
          {/* TAB 2: WILDBERRIES API */}
          {/* ============================================================== */}
          {activeTab === "wildberries" ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form onSubmit={handleSaveWb} className="lg:col-span-7 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full bg-[#CB11AB]" />
                      <h2 className="font-display text-base font-bold text-slate-900">
                        Подключение Wildberries API
                      </h2>
                      {wbConn ? (
                        <Badge
                          variant={
                            wbConn.status === "connected" ? "success" : "danger"
                          }
                          dot
                        >
                          {wbConn.status === "connected"
                            ? "Подключён"
                            : "Ошибка"}
                        </Badge>
                      ) : (
                        <Badge variant="default">Не сохранён</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {wbConn?.credentialsMask
                        ? `Текущий токен: ${wbConn.credentialsMask}`
                        : "Выпустите токен с правами «Контент», «Цены и скидки» и «Маркетплейс» в WB Партнёры."}
                    </p>
                  </div>
                  {wbConn ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        void handleDisconnectMarketplace("wildberries")
                      }
                      leftIcon={
                        <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      }
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    >
                      Отключить
                    </Button>
                  ) : null}
                </div>

                <label className="flex items-start gap-3 rounded-xl border border-purple-200/80 bg-purple-50/40 p-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wbSandbox}
                    onChange={(e) => setWbSandbox(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        Режим песочницы (тестовый каталог Wildberries)
                      </span>
                      <Badge variant="brand">Без API-токена</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Позволяет мгновенно протестировать импорт карточек
                      Wildberries с размерными сетками, штрихкодами и фото.
                    </p>
                  </div>
                </label>

                <div className="space-y-4">
                  <Input
                    label="Единый API-токен Wildberries (Контент + Цены + Остатки)"
                    type="password"
                    placeholder={
                      wbConn?.hasCredentials
                        ? "•••••••• (оставьте пустым, чтобы сохранить текущий)"
                        : "eyJhbGciOiJFUzI1NiIs..."
                    }
                    value={wbApiToken}
                    onChange={(e) => setWbApiToken(e.target.value)}
                    disabled={wbSandbox}
                    hint={
                      wbSandbox ? "Не требуется в режиме песочницы" : undefined
                    }
                  />

                  <button
                    type="button"
                    onClick={() => setWbShowSplitTokens((v) => !v)}
                    className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                  >
                    {wbShowSplitTokens
                      ? "Скрыть раздельные токены (Цены / Маркетплейс)"
                      : "+ Указать раздельные токены WB (Цены и скидки / Маркетплейс)"}
                  </button>

                  {wbShowSplitTokens ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                      <Input
                        label="Токен «Цены и скидки» (pricesToken)"
                        type="password"
                        placeholder="Опционально"
                        value={wbPricesToken}
                        onChange={(e) => setWbPricesToken(e.target.value)}
                        disabled={wbSandbox}
                      />
                      <Input
                        label="Токен «Маркетплейс / Остатки» (marketplaceToken)"
                        type="password"
                        placeholder="Опционально"
                        value={wbMarketplaceToken}
                        onChange={(e) => setWbMarketplaceToken(e.target.value)}
                        disabled={wbSandbox}
                      />
                    </div>
                  ) : null}
                </div>

                {/* Pricing & Sync */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Корректировка цены на витрине, %"
                      type="number"
                      min={-50}
                      max={200}
                      value={wbMarkup}
                      onChange={(e) => setWbMarkup(Number(e.target.value || 0))}
                      hint="Обычно на своём сайте ставят цену ниже маркетплейса на 10–20% за счёт экономии на комиссии"
                    />
                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex flex-col justify-center">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        Пример расчёта цены
                      </span>
                      <div className="mt-1 flex items-baseline gap-2 tabular-nums">
                        <span className="text-sm text-slate-400 line-through">
                          {formatRub(499_000)}
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="font-display text-lg font-bold text-emerald-700">
                          {formatRub(wbExamplePrice)}
                        </span>
                      </div>
                      <span className="mt-0.5 text-xs text-slate-500">
                        С учётом{" "}
                        {wbMarkup > 0 ? `+${wbMarkup}%` : `${wbMarkup}%`} и
                        выбранного округления
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-6 pt-1">
                    <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wbSyncStock}
                        onChange={(e) => setWbSyncStock(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      Автосинхронизация остатков (
                      {formatSyncInterval(syncIntervalMinutes)})
                    </label>
                    <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wbSyncPrices}
                        onChange={(e) => setWbSyncPrices(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      Автосинхронизация цен
                    </label>
                  </div>
                </div>

                {wbTestResult ? (
                  <div
                    className={cn(
                      "rounded-xl border p-4 text-sm flex items-start gap-3",
                      wbTestResult.ok
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                        : "border-rose-200 bg-rose-50/70 text-rose-900",
                    )}
                  >
                    {wbTestResult.ok ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <p className="font-semibold">{wbTestResult.message}</p>
                      <p className="text-xs opacity-80">
                        Ответ API за {wbTestResult.latencyMs} мс
                        {wbTestResult.sellerInfo?.totalProducts !== undefined
                          ? ` · Карточек: ${wbTestResult.sellerInfo.totalProducts}`
                          : ""}
                        {wbTestResult.sellerInfo?.warehousesCount !== undefined
                          ? ` · Складов: ${wbTestResult.sellerInfo.warehousesCount}`
                          : ""}
                      </p>
                    </div>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="submit"
                    loading={wbSaving}
                    leftIcon={<ShieldCheck className="h-4 w-4" />}
                  >
                    Сохранить настройки Wildberries
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    loading={wbTesting}
                    onClick={() => void handleTestWb()}
                    leftIcon={<Settings2 className="h-4 w-4" />}
                  >
                    Проверить подключение
                  </Button>
                </div>
              </form>

              {/* Right: Quick Import WB */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                  <div>
                    <Badge variant="brand" className="mb-2">
                      <Zap className="h-3 w-3" /> 1-клик перенос каталога
                    </Badge>
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      Быстрый импорт с Wildberries
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Загрузит карточки nmID, размеры, баркоды, фото и остатки
                      со складов WB прямо на вашу витрину.
                    </p>
                  </div>

                  <Select
                    label="Округление цен на витрине"
                    value={wbRounding}
                    onChange={(e) =>
                      setWbRounding(e.target.value as PriceRoundingMode)
                    }
                    className="appearance-none truncate pr-10"
                    hint={
                      ROUNDING_OPTIONS.find((o) => o.value === wbRounding)?.hint
                    }
                    options={ROUNDING_OPTIONS.map((o) => ({
                      value: o.value,
                      label: o.label,
                    }))}
                  />

                  <div className="space-y-2.5 text-sm text-slate-700">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wbAutoPublish}
                        onChange={(e) => setWbAutoPublish(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      Сразу публиковать товары на витрине
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wbCreateCollections}
                        onChange={(e) =>
                          setWbCreateCollections(e.target.checked)
                        }
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      Автоматически создавать коллекции по предметам WB
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wbOverwrite}
                        onChange={(e) => setWbOverwrite(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      Обновлять существующие товары (по nmID / SKU)
                    </label>
                  </div>

                  <Button
                    type="button"
                    size="lg"
                    fullWidth
                    loading={wbImporting}
                    onClick={() => void handleImportWb()}
                    leftIcon={<Sparkles className="h-4 w-4" />}
                    className="bg-[#CB11AB] hover:bg-[#AE0E92]"
                  >
                    Быстрый импорт с Wildberries
                  </Button>

                  {wbLastResult ? (
                    <ImportResultBanner result={wbLastResult} />
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {/* ============================================================== */}
          {/* TAB 3: FILE IMPORT (CSV / XLSX / YML) */}
          {/* ============================================================== */}
          {activeTab === "file" ? (
            <div className="space-y-6">
              {/* Source Switcher */}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant={fileInputMode === "upload" ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => {
                    setFileInputMode("upload");
                    setPreviewData(null);
                  }}
                  leftIcon={<FileUp className="h-4 w-4" />}
                >
                  Загрузить файл (CSV / Excel XLSX / YML)
                </Button>
                <Button
                  variant={
                    fileInputMode === "yml_url" ? "secondary" : "outline"
                  }
                  size="sm"
                  onClick={() => {
                    setFileInputMode("yml_url");
                    setPreviewData(null);
                  }}
                  leftIcon={<Link2 className="h-4 w-4" />}
                >
                  Ссылка на Яндекс YML-фид
                </Button>
              </div>

              {fileInputMode === "upload" ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleSelectFile(file);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all",
                    dragOver
                      ? "border-brand-500 bg-brand-50/50"
                      : "border-slate-300 bg-slate-50/60 hover:border-brand-400 hover:bg-slate-50",
                  )}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.xls,.yml,.xml"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      handleSelectFile(file);
                    }}
                  />
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-slate-200 text-brand-600 shadow-xs">
                    {previewLoading ? (
                      <Loader2 className="h-6 w-6 animate-spin" />
                    ) : (
                      <Upload className="h-6 w-6" />
                    )}
                  </div>
                  <p className="font-display text-base font-semibold text-slate-900">
                    {selectedFile
                      ? `${selectedFile.name} (${(selectedFile.size / 1024).toFixed(1)} КБ)`
                      : "Перетащите файл сюда или нажмите для выбора"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Поддерживаются CSV (включая выгрузку Shopify / МойСклад /
                    1С), Excel (.xlsx) и Яндекс YML (.yml / .xml) до 15 МБ
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <Input
                    label="Ссылка на Яндекс YML / XML фид"
                    type="url"
                    placeholder="https://example.ru/export/yandex-market.yml"
                    value={ymlUrl}
                    onChange={(e) => setYmlUrl(e.target.value)}
                    hint="Сервер загрузит фид, автоматически определит категории, офферы, параметры и фото."
                  />
                  <Button
                    type="button"
                    loading={previewLoading}
                    onClick={() => void runFilePreview(null)}
                    className="sm:mb-6"
                    leftIcon={<CloudDownload className="h-4 w-4" />}
                  >
                    Предпросмотр YML
                  </Button>
                </div>
              )}

              {/* Preview & Column Mapping */}
              {previewData ? (
                <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Badge variant="success">
                        Формат: {previewData.format.toUpperCase()}
                      </Badge>
                      <Badge variant="default">
                        Найдено строк: {previewData.totalRows}
                      </Badge>
                      {previewData.sheetName ? (
                        <Badge variant="info">
                          Лист: {previewData.sheetName}
                        </Badge>
                      ) : null}
                      {previewData.delimiter ? (
                        <Badge variant="default">
                          Разделитель: «{previewData.delimiter}»
                        </Badge>
                      ) : null}
                    </div>
                    <span className="text-xs text-slate-500">
                      Проверьте сопоставление колонок перед запуском импорта
                    </span>
                  </div>

                  {previewData.warnings.length > 0 ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-1">
                      <p className="font-semibold flex items-center gap-1.5">
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                        Предупреждения разбора:
                      </p>
                      {previewData.warnings.map((w, idx) => (
                        <p key={idx}>• {w}</p>
                      ))}
                    </div>
                  ) : null}

                  {/* Column Mapping Grid (shown for tabular formats or when columns detected) */}
                  {previewData.columns.length > 0 ? (
                    <div className="space-y-3">
                      <h3 className="font-display text-sm font-bold text-slate-900">
                        Сопоставление колонок файла с полями Витрины
                      </h3>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {MAPPING_FIELDS.map((field) => (
                          <Select
                            key={field.key}
                            label={field.label}
                            required={field.required}
                            value={columnMapping[field.key] ?? ""}
                            onChange={(e) =>
                              setColumnMapping((prev) => ({
                                ...prev,
                                [field.key]: e.target.value,
                              }))
                            }
                            options={[
                              { value: "", label: "— Не импортировать —" },
                              ...previewData.columns.map((col) => ({
                                value: col,
                                label: col,
                              })),
                            ]}
                          />
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* 10-Row Live Preview Table */}
                  {previewData.previewRows.length > 0 ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-sm font-bold text-slate-900">
                          Предпросмотр данных (первые{" "}
                          {Math.min(10, previewData.previewRows.length)} строк)
                        </h3>
                      </div>
                      <div className="w-full overflow-x-auto rounded-xl border border-slate-200">
                        <table className="min-w-full divide-y divide-slate-200 text-xs">
                          <thead className="bg-slate-50">
                            <tr>
                              <th className="px-3 py-2.5 text-left font-semibold text-slate-500">
                                #
                              </th>
                              {previewData.columns.map((col) => {
                                const mappedTo =
                                  mappedColumnReverseLookup.get(col);
                                return (
                                  <th
                                    key={col}
                                    className="px-3 py-2.5 text-left font-semibold text-slate-700 whitespace-nowrap"
                                  >
                                    <div>{col}</div>
                                    {mappedTo ? (
                                      <span className="mt-0.5 inline-block rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">
                                        → {mappedTo}
                                      </span>
                                    ) : null}
                                  </th>
                                );
                              })}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {previewData.previewRows
                              .slice(0, 10)
                              .map((row, rIdx) => (
                                <tr key={rIdx} className="hover:bg-slate-50/70">
                                  <td className="px-3 py-2 text-slate-400 tabular-nums">
                                    {rIdx + 1}
                                  </td>
                                  {previewData.columns.map((col) => (
                                    <td
                                      key={col}
                                      className="max-w-[220px] truncate px-3 py-2 text-slate-700"
                                      title={row[col] ?? ""}
                                    >
                                      {row[col] || "—"}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : null}

                  {/* Execution Options & Action */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <Input
                        label="Корректировка цен, %"
                        type="number"
                        min={-50}
                        max={200}
                        value={fileMarkup}
                        onChange={(e) =>
                          setFileMarkup(Number(e.target.value || 0))
                        }
                      />
                      <Select
                        label="Округление цен"
                        value={fileRounding}
                        onChange={(e) =>
                          setFileRounding(e.target.value as PriceRoundingMode)
                        }
                        className="appearance-none truncate pr-10"
                        hint={
                          ROUNDING_OPTIONS.find((o) => o.value === fileRounding)
                            ?.hint
                        }
                        options={ROUNDING_OPTIONS.map((o) => ({
                          value: o.value,
                          label: o.label,
                        }))}
                      />
                      <div className="flex flex-col justify-end gap-2 text-xs text-slate-700">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={fileAutoPublish}
                            onChange={(e) =>
                              setFileAutoPublish(e.target.checked)
                            }
                            className="h-4 w-4 rounded border-slate-300 text-brand-600"
                          />
                          Публиковать сразу
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={fileCreateCollections}
                            onChange={(e) =>
                              setFileCreateCollections(e.target.checked)
                            }
                            className="h-4 w-4 rounded border-slate-300 text-brand-600"
                          />
                          Создавать коллекции
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={fileOverwrite}
                            onChange={(e) => setFileOverwrite(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300 text-brand-600"
                          />
                          Обновлять по SKU
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/70">
                      <p className="text-xs text-slate-500">
                        Будет обработано строк:{" "}
                        <strong>{previewData.totalRows}</strong>
                      </p>
                      <Button
                        type="button"
                        size="lg"
                        loading={fileImporting}
                        onClick={() => void handleExecuteFileImport()}
                        leftIcon={<PackageCheck className="h-4 w-4" />}
                      >
                        Запустить импорт файла
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}

              {fileLastResult ? (
                <ImportResultBanner
                  result={{
                    job: fileLastResult.job,
                    warnings: fileLastResult.warnings,
                    warehouses: [],
                    isSandbox: false,
                  }}
                />
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* ==================================================================== */}
      {/* IMPORT HISTORY TABLE */}
      {/* ==================================================================== */}
      <Card className="min-w-0 overflow-hidden">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>История импортов</CardTitle>
            <CardDescription>
              Журнал всех запусков с Ozon, Wildberries, CSV, Excel и Яндекс YML
              с детальным отчётом об ошибках.
            </CardDescription>
          </div>
          <div className="w-full sm:w-56">
            <Select
              value={jobSourceFilter}
              onChange={(e) => setJobSourceFilter(e.target.value)}
              options={[
                { value: "all", label: "Все источники" },
                { value: "ozon_api", label: "Ozon API" },
                { value: "wb_api", label: "Wildberries API" },
                { value: "csv_xlsx", label: "CSV / Excel" },
                { value: "yml_xml", label: "Яндекс YML" },
                { value: "shopify_csv", label: "Shopify CSV" },
              ]}
            />
          </div>
        </CardHeader>

        <CardContent className="p-0 min-w-0">
          {filteredJobs.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<CloudDownload className="h-6 w-6" />}
                title="Задач импорта пока нет"
                description="Запустите быстрый импорт с Ozon или Wildberries в режиме песочницы, либо загрузите прайс-лист."
              />
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3 text-left font-semibold">
                      Источник
                    </th>
                    <th className="px-4 py-3 text-left font-semibold">
                      Статус
                    </th>
                    <th className="px-4 py-3 text-left font-semibold">
                      Прогресс
                    </th>
                    <th className="px-4 py-3 text-left font-semibold">
                      Результат
                    </th>
                    <th className="px-4 py-3 text-left font-semibold">
                      Дата и время
                    </th>
                    <th className="px-6 py-3 text-right font-semibold">Логи</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredJobs.map((job) => {
                    const src = getSourceMeta(job.source);
                    const st = getJobStatusMeta(job.status);
                    const pct =
                      job.totalItems > 0
                        ? Math.min(
                            100,
                            Math.round(
                              (job.processedItems / job.totalItems) * 100,
                            ),
                          )
                        : 100;
                    const isSandboxMeta = Boolean(job.sourceMeta?.isSandbox);
                    return (
                      <tr
                        key={job.id}
                        className="hover:bg-slate-50/60 transition-colors"
                      >
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <Badge variant={src.variant}>{src.label}</Badge>
                            {isSandboxMeta ? (
                              <Badge variant="default">Песочница</Badge>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <Badge variant={st.variant} dot>
                            {st.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-4">
                          <div className="w-36 space-y-1">
                            <div className="flex justify-between text-xs text-slate-600 tabular-nums">
                              <span>
                                {job.processedItems} / {job.totalItems}
                              </span>
                              <span>{pct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={cn(
                                  "h-full rounded-full transition-all",
                                  job.status === "failed"
                                    ? "bg-rose-500"
                                    : job.failedItems > 0
                                      ? "bg-amber-500"
                                      : "bg-emerald-500",
                                )}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2 text-xs tabular-nums">
                            <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                              +{job.createdItems} созд.
                            </span>
                            <span className="rounded-md bg-sky-50 px-2 py-0.5 font-semibold text-sky-700">
                              {job.updatedItems} обн.
                            </span>
                            {job.failedItems > 0 ? (
                              <span className="rounded-md bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                                {job.failedItems} ош.
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                          {formatDateRu(job.finishedAt ?? job.createdAt, {
                            short: true,
                            withTime: true,
                          })}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedJob(job)}
                          >
                            {job.errors.length > 0
                              ? `Ошибки (${job.errors.length})`
                              : "Детали"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Job Detail & Error Logs Modal */}
      <Modal
        open={Boolean(selectedJob)}
        onClose={() => setSelectedJob(null)}
        size="lg"
        title={
          selectedJob
            ? `Отчёт импорта · ${getSourceMeta(selectedJob.source).label}`
            : undefined
        }
        description={
          selectedJob
            ? `Задача от ${formatDateRu(selectedJob.createdAt, { withTime: true })}`
            : undefined
        }
        footer={
          <Button variant="secondary" onClick={() => setSelectedJob(null)}>
            Закрыть
          </Button>
        }
      >
        {selectedJob ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-xs text-slate-500">Обработано</p>
                <p className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums">
                  {selectedJob.processedItems} / {selectedJob.totalItems}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                <p className="text-xs text-emerald-700">Создано</p>
                <p className="mt-1 font-display text-xl font-bold text-emerald-800 tabular-nums">
                  {selectedJob.createdItems}
                </p>
              </div>
              <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3">
                <p className="text-xs text-sky-700">Обновлено</p>
                <p className="mt-1 font-display text-xl font-bold text-sky-800 tabular-nums">
                  {selectedJob.updatedItems}
                </p>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
                <p className="text-xs text-rose-700">Ошибок</p>
                <p className="mt-1 font-display text-xl font-bold text-rose-800 tabular-nums">
                  {selectedJob.failedItems}
                </p>
              </div>
            </div>

            {selectedJob.errors.length > 0 ? (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4 text-rose-600" />
                  Журнал ошибок по позициям ({selectedJob.errors.length})
                </h4>
                <div className="max-h-72 overflow-y-auto rounded-xl border border-rose-200 divide-y divide-rose-100">
                  {selectedJob.errors.map((err, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-start gap-2 bg-rose-50/30 px-4 py-2.5 text-xs"
                    >
                      {err.row !== undefined ? (
                        <Badge variant="danger">Строка {err.row}</Badge>
                      ) : null}
                      {err.sku ? (
                        <span className="font-mono font-semibold text-slate-700">
                          SKU: {err.sku}
                        </span>
                      ) : null}
                      <span className="text-rose-800">{err.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm text-emerald-800 flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                Ошибок при обработке позиций не обнаружено.
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function ImportResultBanner({ result }: { result: MarketplaceImportResponse }) {
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 space-y-3 animate-fade-in">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          Импорт выполнен
        </div>
        {result.isSandbox ? <Badge variant="info">Песочница</Badge> : null}
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-white p-2 border border-emerald-100">
          <div className="font-display text-lg font-bold text-emerald-700 tabular-nums">
            +{result.job.createdItems}
          </div>
          <div className="text-[11px] text-slate-500">Создано</div>
        </div>
        <div className="rounded-lg bg-white p-2 border border-sky-100">
          <div className="font-display text-lg font-bold text-sky-700 tabular-nums">
            {result.job.updatedItems}
          </div>
          <div className="text-[11px] text-slate-500">Обновлено</div>
        </div>
        <div className="rounded-lg bg-white p-2 border border-slate-200">
          <div
            className={cn(
              "font-display text-lg font-bold tabular-nums",
              result.job.failedItems > 0 ? "text-rose-600" : "text-slate-700",
            )}
          >
            {result.job.failedItems}
          </div>
          <div className="text-[11px] text-slate-500">Ошибок</div>
        </div>
      </div>

      {result.warehouses.length > 0 ? (
        <p className="text-xs text-emerald-800">
          Склады: {result.warehouses.join(", ")}
        </p>
      ) : null}

      {result.warnings.length > 0 ? (
        <div className="text-xs text-amber-800 bg-amber-50 rounded-lg p-2 border border-amber-200">
          {result.warnings[0]}
        </div>
      ) : null}

      <Link
        href="/admin/products"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:underline"
      >
        Перейти к импортированным товарам <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
