"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Layers,
  Minus,
  Package,
  Percent,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  VAT_CODE_LABELS_RU,
  formatCountRu,
  formatRub,
  slugifyRu,
  type ProductStatus,
  type VatCode,
} from "@vitrina/shared";
import { apiDelete, apiGet, apiPatch, apiPost, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  Input,
  Modal,
  PageLoader,
  Select,
  Spinner,
  Tabs,
  Textarea,
  useToast,
  type BadgeVariant,
} from "@/components/ui";

interface ProductImage {
  url: string;
  alt: string;
  position: number;
}

interface ProductVariant {
  id: string;
  productId: string;
  title: string;
  sku: string;
  barcode: string | null;
  optionValues: Record<string, string>;
  priceKopecks: number;
  compareAtPriceKopecks: number | null;
  costKopecks: number | null;
  inventoryQty: number;
  trackInventory: boolean;
  weightGrams: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  imageUrl: string | null;
  ozonSku: string | null;
  wbChrtId: string | null;
  position: number;
  isDefault: boolean;
}

interface ProductItem {
  id: string;
  handle: string;
  title: string;
  subtitle: string | null;
  description: string;
  status: ProductStatus;
  productType: string | null;
  vendor: string | null;
  tags: string[];
  images: ProductImage[];
  options?: Array<{ name: string; values: string[] }>;
  attributes: Record<string, string>;
  priceKopecks: number;
  compareAtPriceKopecks: number | null;
  vatCode: VatCode;
  ozonProductId: string | null;
  ozonOfferId: string | null;
  wbNmId: string | null;
  wbVendorCode: string | null;
  yandexMarketOfferId?: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  ratingAvg: number;
  reviewsCount: number;
  variants: ProductVariant[];
  collections: Array<{ id: string; title: string; handle: string }>;
  collectionIds: string[];
  totalInventory: number;
  createdAt: string;
}

interface ProductsResponse {
  items: ProductItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface CollectionOption {
  id: string;
  title: string;
  handle: string;
  productsCount: number;
}

interface VariantFormState {
  key: string;
  id?: string;
  title: string;
  sku: string;
  barcode: string;
  optionValues: Record<string, string>;
  priceRub: string;
  compareAtPriceRub: string;
  costKopecks: number | null;
  inventoryQty: string;
  trackInventory: boolean;
  weightGrams: string;
  lengthMm: string;
  widthMm: string;
  heightMm: string;
  imageUrl: string | null;
  ozonSku: string | null;
  wbChrtId: string | null;
  isDefault: boolean;
}

interface AttributeRow {
  key: string;
  name: string;
  value: string;
}

interface ProductFormState {
  title: string;
  handle: string;
  subtitle: string;
  status: ProductStatus;
  vendor: string;
  productType: string;
  description: string;
  vatCode: VatCode;
  tagsInput: string;
  images: Array<{ url: string; alt: string }>;
  attributes: AttributeRow[];
  collectionIds: string[];
  variants: VariantFormState[];
  seoTitle: string;
  seoDescription: string;
  ozonProductId: string;
  ozonOfferId: string;
  wbNmId: string;
  wbVendorCode: string;
}

const STATUS_LABELS: Record<ProductStatus, string> = {
  active: "Активен",
  draft: "Черновик",
  archived: "В архиве",
};

const STATUS_BADGE: Record<ProductStatus, BadgeVariant> = {
  active: "success",
  draft: "warning",
  archived: "default",
};

const STOCK_FILTER_LABELS: Record<string, string> = {
  all: "Любые остатки",
  in_stock: "В наличии",
  low_stock: "Мало (≤ 5 шт.)",
  out_of_stock: "Нет в наличии",
};

const SORT_LABELS: Record<string, string> = {
  newest: "Сначала новые",
  price_asc: "Сначала дешевле",
  price_desc: "Сначала дороже",
  title_asc: "По названию А–Я",
  rating_desc: "По рейтингу",
};

const ATTRIBUTE_PRESETS = ["Состав", "Материал", "Цвет", "Страна производства", "Уход"];

const VAT_OPTIONS = (Object.entries(VAT_CODE_LABELS_RU) as Array<[string, string]>).map(
  ([code, label]) => ({ value: code, label }),
);

function parseStatusParam(raw: string | null): string {
  if (raw === "active" || raw === "draft" || raw === "archived") return raw;
  return "all";
}

function parseStockParam(raw: string | null): string {
  if (raw === "in_stock" || raw === "low_stock" || raw === "out_of_stock") return raw;
  return "all";
}

function kopecksToRubInput(kopecks: number | null | undefined): string {
  if (kopecks === null || kopecks === undefined) return "";
  const rub = kopecks / 100;
  return Number.isInteger(rub) ? String(rub) : rub.toFixed(2);
}

function rubInputToKopecks(raw: string): number {
  const normalized = raw.replace(/\s+/g, "").replace(",", ".");
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

function makeEmptyVariant(index = 0): VariantFormState {
  const randomSuffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return {
    key: `v-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    title: index === 0 ? "Базовый" : `Вариант ${index + 1}`,
    sku: `SKU-${randomSuffix}`,
    barcode: "",
    optionValues: {},
    priceRub: "1990",
    compareAtPriceRub: "",
    costKopecks: null,
    inventoryQty: "10",
    trackInventory: true,
    weightGrams: "350",
    lengthMm: "220",
    widthMm: "160",
    heightMm: "60",
    imageUrl: null,
    ozonSku: null,
    wbChrtId: null,
    isDefault: index === 0,
  };
}

function createEmptyProductForm(): ProductFormState {
  return {
    title: "",
    handle: "",
    subtitle: "",
    status: "active",
    vendor: "",
    productType: "",
    description: "",
    vatCode: 1,
    tagsInput: "",
    images: [],
    attributes: [],
    collectionIds: [],
    variants: [makeEmptyVariant(0)],
    seoTitle: "",
    seoDescription: "",
    ozonProductId: "",
    ozonOfferId: "",
    wbNmId: "",
    wbVendorCode: "",
  };
}

function productToForm(product: ProductItem): ProductFormState {
  const attrs = Object.entries(product.attributes ?? {}).map(([name, value], idx) => ({
    key: `attr-${idx}-${name}`,
    name,
    value,
  }));

  const variants: VariantFormState[] =
    product.variants.length > 0
      ? product.variants.map((v, idx) => ({
          key: v.id || `v-${idx}`,
          id: v.id,
          title: v.title,
          sku: v.sku,
          barcode: v.barcode ?? "",
          optionValues: v.optionValues ?? {},
          priceRub: kopecksToRubInput(v.priceKopecks),
          compareAtPriceRub: kopecksToRubInput(v.compareAtPriceKopecks),
          costKopecks: v.costKopecks ?? null,
          inventoryQty: String(v.inventoryQty),
          trackInventory: v.trackInventory,
          weightGrams: String(v.weightGrams || 300),
          lengthMm: String(v.lengthMm || 200),
          widthMm: String(v.widthMm || 150),
          heightMm: String(v.heightMm || 50),
          imageUrl: v.imageUrl ?? null,
          ozonSku: v.ozonSku ?? null,
          wbChrtId: v.wbChrtId ?? null,
          isDefault: v.isDefault,
        }))
      : [makeEmptyVariant(0)];

  return {
    title: product.title,
    handle: product.handle,
    subtitle: product.subtitle ?? "",
    status: product.status,
    vendor: product.vendor ?? "",
    productType: product.productType ?? "",
    description: product.description ?? "",
    vatCode: product.vatCode ?? 1,
    tagsInput: (product.tags ?? []).join(", "),
    images: (product.images ?? [])
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((img) => ({ url: img.url, alt: img.alt ?? "" })),
    attributes: attrs,
    collectionIds: product.collectionIds ?? [],
    variants,
    seoTitle: product.seoTitle ?? "",
    seoDescription: product.seoDescription ?? "",
    ozonProductId: product.ozonProductId ?? "",
    ozonOfferId: product.ozonOfferId ?? "",
    wbNmId: product.wbNmId ?? "",
    wbVendorCode: product.wbVendorCode ?? "",
  };
}

function getStockOverview(product: ProductItem) {
  const variants = product.variants ?? [];
  const tracked = variants.filter((v) => v.trackInventory);
  const allUntracked = variants.length > 0 && tracked.length === 0;
  const zeroTrackedCount = tracked.filter((v) => v.inventoryQty <= 0).length;
  const lowTrackedCount = tracked.filter(
    (v) => v.inventoryQty > 0 && v.inventoryQty <= 5,
  ).length;
  const trackedUnits = tracked.reduce((s, v) => s + Math.max(0, v.inventoryQty), 0);
  const allOut = tracked.length > 0 && zeroTrackedCount === tracked.length;

  return {
    allUntracked,
    trackedCount: tracked.length,
    zeroTrackedCount,
    lowTrackedCount,
    trackedUnits,
    allOut,
  };
}

export default function AdminProductsPage() {
  const searchParams = useSearchParams();
  const { activeStore } = useAuth();
  const { toast } = useToast();
  const storeId = activeStore?.id;

  const role = activeStore?.membershipRole;
  const canManageProducts =
    role === "owner" ||
    role === "admin" ||
    role === "manager" ||
    role === "super_admin";
  const canAdjustStock = canManageProducts || role === "fulfillment";

  // Initialize directly from URL query params to avoid double-fetch races
  const [searchInput, setSearchInput] = useState(
    () => searchParams.get("search")?.trim() ?? "",
  );
  const [search, setSearch] = useState(
    () => searchParams.get("search")?.trim() ?? "",
  );
  const [statusFilter, setStatusFilter] = useState<string>(() =>
    parseStatusParam(searchParams.get("status")),
  );
  const [collectionFilter, setCollectionFilter] = useState<string>(
    () => searchParams.get("collectionId") ?? "",
  );
  const [stockFilter, setStockFilter] = useState<string>(() =>
    parseStockParam(searchParams.get("stock")),
  );
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState<string>("newest");
  const [page, setPage] = useState(1);

  // Data
  const [productsData, setProductsData] = useState<ProductsResponse | null>(null);
  const [collections, setCollections] = useState<CollectionOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selection & Bulk Actions
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [priceModalOpen, setPriceModalOpen] = useState(false);
  const [bulkPricePercent, setBulkPricePercent] = useState("10");
  const [deleteBulkModalOpen, setDeleteBulkModalOpen] = useState(false);

  // Quick Inline Status & Stock Adjustment
  const [statusSavingId, setStatusSavingId] = useState<string | null>(null);
  const [stockSavingVariantId, setStockSavingVariantId] = useState<string | null>(null);
  const [stockModalProduct, setStockModalProduct] = useState<ProductItem | null>(null);
  const [stockDraftMap, setStockDraftMap] = useState<Record<string, string>>({});

  // Single Delete Confirm
  const [deleteTarget, setDeleteTarget] = useState<ProductItem | null>(null);
  const [deletingSingle, setDeletingSingle] = useState(false);

  // Create / Edit Product Drawer
  const [drawerOpen, setDrawerOpen] = useState<boolean>(
    () => searchParams.get("create") === "1" && canManageProducts,
  );
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [form, setForm] = useState<ProductFormState>(() => createEmptyProductForm());
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newImageAlt, setNewImageAlt] = useState("");
  const [savingProduct, setSavingProduct] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [expandedLogisticsKeys, setExpandedLogisticsKeys] = useState<Set<string>>(
    new Set(),
  );
  const [openExtraSections, setOpenExtraSections] = useState<{
    attributes: boolean;
    seo: boolean;
    marketplaces: boolean;
  }>({
    attributes: false,
    seo: false,
    marketplaces: false,
  });

  // Sync URL query param updates (e.g. from ⌘K command bar)
  const searchParamsKey = searchParams.toString();
  const prevParamsKeyRef = useRef(searchParamsKey);
  useEffect(() => {
    if (prevParamsKeyRef.current === searchParamsKey) return;
    prevParamsKeyRef.current = searchParamsKey;

    const q = searchParams.get("search")?.trim() ?? "";
    setSearchInput(q);
    setSearch(q);
    setStatusFilter(parseStatusParam(searchParams.get("status")));
    setStockFilter(parseStockParam(searchParams.get("stock")));
    setCollectionFilter(searchParams.get("collectionId") ?? "");
    setPage(1);

    if (searchParams.get("create") === "1" && canManageProducts) {
      setEditingProduct(null);
      setForm(createEmptyProductForm());
      setNewImageUrl("");
      setNewImageAlt("");
      setFormError(null);
      setDrawerOpen(true);
    }
  }, [searchParams, searchParamsKey, canManageProducts]);

  // Debounce search input without redundant firing when already synced
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const timer = window.setTimeout(() => {
      setSearch(trimmed);
      setPage(1);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  // Fetch collections for filter & drawer
  useEffect(() => {
    if (!storeId) return;
    apiGet<{ items: CollectionOption[] }>(`/api/stores/${storeId}/collections`)
      .then((res) => setCollections(res.items ?? []))
      .catch(() => {
        // Non-fatal
      });
  }, [storeId]);

  const loadProducts = useCallback(
    async (signal?: AbortSignal) => {
      if (!storeId) return;
      setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams();
        qs.set("page", String(page));
        qs.set("limit", "20");
        qs.set("sort", sort);
        if (search) qs.set("search", search);
        if (statusFilter !== "all") qs.set("status", statusFilter);
        if (collectionFilter) qs.set("collectionId", collectionFilter);
        if (stockFilter !== "all") {
          qs.set("stock", stockFilter);
        } else if (inStockOnly) {
          qs.set("inStockOnly", "true");
        }

        const data = await apiGet<ProductsResponse>(
          `/api/stores/${storeId}/products?${qs.toString()}`,
          { signal },
        );
        if (signal?.aborted) return;
        setProductsData(data);
        setSelectedIds(new Set());
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить каталог товаров.",
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [
      storeId,
      page,
      sort,
      search,
      statusFilter,
      collectionFilter,
      stockFilter,
      inStockOnly,
    ],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadProducts(controller.signal);
    return () => controller.abort();
  }, [loadProducts]);

  const items = productsData?.items ?? [];

  const hasActiveFilters = Boolean(
    search ||
      statusFilter !== "all" ||
      collectionFilter ||
      stockFilter !== "all" ||
      inStockOnly,
  );

  const resetAllFilters = () => {
    setSearchInput("");
    setSearch("");
    setStatusFilter("all");
    setCollectionFilter("");
    setStockFilter("all");
    setInStockOnly(false);
    setSort("newest");
    setPage(1);
  };

  const allOnPageSelected = useMemo(
    () => items.length > 0 && items.every((p) => selectedIds.has(p.id)),
    [items, selectedIds],
  );

  const toggleSelectAll = () => {
    if (!canManageProducts) return;
    if (allOnPageSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((p) => p.id)));
    }
  };

  const toggleSelectOne = (id: string) => {
    if (!canManageProducts) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Inline single-product status update
  const updateSingleProductStatus = async (
    product: ProductItem,
    nextStatus: ProductStatus,
  ) => {
    if (!storeId || !canManageProducts || product.status === nextStatus) return;
    setStatusSavingId(product.id);
    try {
      const res = await apiPatch<{ product: ProductItem }>(
        `/api/stores/${storeId}/products/${product.id}`,
        { status: nextStatus },
      );
      toast.success(
        `«${product.title}»: ${STATUS_LABELS[nextStatus].toLowerCase()}`,
      );
      if (statusFilter !== "all" && statusFilter !== nextStatus) {
        await loadProducts();
      } else {
        setProductsData((prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((p) =>
                  p.id === product.id ? res.product : p,
                ),
              }
            : prev,
        );
      }
    } catch (err) {
      toast.error(
        "Не удалось изменить статус",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setStatusSavingId(null);
    }
  };

  // Bulk operations
  const runBulkAction = async (
    payload:
      | { action: "set_status"; status: ProductStatus }
      | { action: "adjust_price_percent"; percent: number }
      | { action: "delete" },
  ) => {
    if (!storeId || !canManageProducts || selectedIds.size === 0) return;
    setBulkBusy(true);
    try {
      const res = await apiPost<{ ok: boolean; affectedCount: number }>(
        `/api/stores/${storeId}/products/bulk`,
        {
          ...payload,
          productIds: Array.from(selectedIds),
        },
      );
      const countText = formatCountRu(res.affectedCount, [
        "товар",
        "товара",
        "товаров",
      ]);
      if (payload.action === "set_status") {
        toast.success(
          `Статус «${STATUS_LABELS[payload.status]}» установлен (${countText})`,
        );
      } else if (payload.action === "adjust_price_percent") {
        toast.success(
          `Цены изменены на ${payload.percent > 0 ? `+${payload.percent}` : payload.percent}% (${countText})`,
        );
        setPriceModalOpen(false);
      } else {
        toast.success(`Удалено: ${countText}`);
        setDeleteBulkModalOpen(false);
      }
      await loadProducts();
    } catch (err) {
      toast.error(
        "Ошибка массовой операции",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setBulkBusy(false);
    }
  };

  // Quick inline stock adjustment
  const updateVariantStock = async (
    productId: string,
    variantId: string,
    payload: { delta?: number; quantity?: number; trackInventory?: boolean },
  ) => {
    if (!storeId || !canAdjustStock) return;
    setStockSavingVariantId(variantId);
    try {
      const res = await apiPatch<{ variant: ProductVariant }>(
        `/api/stores/${storeId}/variants/${variantId}/inventory`,
        payload,
      );
      const nextVariant = res.variant;
      setProductsData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          items: prev.items.map((item) => {
            if (item.id !== productId) return item;
            const nextVariants = item.variants.map((v) =>
              v.id === variantId
                ? {
                    ...v,
                    inventoryQty: nextVariant.inventoryQty,
                    trackInventory: nextVariant.trackInventory,
                  }
                : v,
            );
            const totalInventory = nextVariants.reduce(
              (s, v) => s + Math.max(0, v.inventoryQty),
              0,
            );
            return { ...item, variants: nextVariants, totalInventory };
          }),
        };
      });
      setStockModalProduct((prev) => {
        if (!prev || prev.id !== productId) return prev;
        const nextVariants = prev.variants.map((v) =>
          v.id === variantId
            ? {
                ...v,
                inventoryQty: nextVariant.inventoryQty,
                trackInventory: nextVariant.trackInventory,
              }
            : v,
        );
        return {
          ...prev,
          variants: nextVariants,
          totalInventory: nextVariants.reduce(
            (s, v) => s + Math.max(0, v.inventoryQty),
            0,
          ),
        };
      });
      setStockDraftMap((prev) => ({
        ...prev,
        [variantId]: String(nextVariant.inventoryQty),
      }));
      toast.success(
        nextVariant.trackInventory
          ? `Остаток обновлён: ${nextVariant.inventoryQty} шт.`
          : "Учёт остатков для варианта отключён",
      );
    } catch (err) {
      toast.error(
        "Не удалось обновить остаток",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setStockSavingVariantId(null);
    }
  };

  const openMultiVariantStockModal = (product: ProductItem) => {
    if (!canAdjustStock) return;
    const map: Record<string, string> = {};
    for (const v of product.variants) {
      map[v.id] = String(v.inventoryQty);
    }
    setStockDraftMap(map);
    setStockModalProduct(product);
  };

  // Delete single product
  const confirmDeleteSingle = async () => {
    if (!storeId || !deleteTarget || !canManageProducts) return;
    setDeletingSingle(true);
    try {
      await apiDelete(`/api/stores/${storeId}/products/${deleteTarget.id}`);
      toast.success(`Товар «${deleteTarget.title}» удалён`);
      setDeleteTarget(null);
      await loadProducts();
    } catch (err) {
      toast.error(
        "Не удалось удалить товар",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setDeletingSingle(false);
    }
  };

  // Open / Close Create & Edit Drawer
  const closeProductDrawer = () => {
    setDrawerOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("create")) {
        url.searchParams.delete("create");
        window.history.replaceState(null, "", url.pathname + url.search);
      }
    }
  };

  const openCreateDrawer = () => {
    if (!canManageProducts) return;
    setEditingProduct(null);
    setForm(createEmptyProductForm());
    setNewImageUrl("");
    setNewImageAlt("");
    setFormError(null);
    setExpandedLogisticsKeys(new Set());
    setOpenExtraSections({ attributes: false, seo: false, marketplaces: false });
    setDrawerOpen(true);
  };

  const openEditDrawer = (product: ProductItem) => {
    setEditingProduct(product);
    setForm(productToForm(product));
    setNewImageUrl("");
    setNewImageAlt("");
    setFormError(null);
    setExpandedLogisticsKeys(new Set());
    setOpenExtraSections({
      attributes: Object.keys(product.attributes ?? {}).length > 0,
      seo: Boolean(product.seoTitle || product.seoDescription),
      marketplaces: Boolean(
        product.ozonProductId ||
          product.ozonOfferId ||
          product.wbNmId ||
          product.wbVendorCode,
      ),
    });
    setDrawerOpen(true);
  };

  const toggleExtraSection = (key: "attributes" | "seo" | "marketplaces") => {
    setOpenExtraSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleLogisticsRow = (variantKey: string) => {
    setExpandedLogisticsKeys((prev) => {
      const next = new Set(prev);
      if (next.has(variantKey)) next.delete(variantKey);
      else next.add(variantKey);
      return next;
    });
  };

  // Product Form Helpers
  const addImage = () => {
    const url = newImageUrl.trim();
    if (!url) return;
    setForm((prev) => ({
      ...prev,
      images: [
        ...prev.images,
        { url, alt: newImageAlt.trim() || prev.title || "Фото товара" },
      ],
    }));
    setNewImageUrl("");
    setNewImageAlt("");
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    setForm((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.images.length) return prev;
      const next = [...prev.images];
      const temp = next[index]!;
      next[index] = next[target]!;
      next[target] = temp;
      return { ...prev, images: next };
    });
  };

  const removeImage = (index: number) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const addAttributeRow = (presetName = "") => {
    setForm((prev) => ({
      ...prev,
      attributes: [
        ...prev.attributes,
        {
          key: `attr-${Date.now()}-${prev.attributes.length}`,
          name: presetName,
          value: "",
        },
      ],
    }));
  };

  const updateAttributeRow = (
    rowKey: string,
    field: "name" | "value",
    val: string,
  ) => {
    setForm((prev) => ({
      ...prev,
      attributes: prev.attributes.map((row) =>
        row.key === rowKey ? { ...row, [field]: val } : row,
      ),
    }));
  };

  const removeAttributeRow = (rowKey: string) => {
    setForm((prev) => ({
      ...prev,
      attributes: prev.attributes.filter((row) => row.key !== rowKey),
    }));
  };

  const toggleCollectionId = (collectionId: string) => {
    setForm((prev) => {
      const exists = prev.collectionIds.includes(collectionId);
      return {
        ...prev,
        collectionIds: exists
          ? prev.collectionIds.filter((id) => id !== collectionId)
          : [...prev.collectionIds, collectionId],
      };
    });
  };

  const addVariantRow = () => {
    setForm((prev) => ({
      ...prev,
      variants: [...prev.variants, makeEmptyVariant(prev.variants.length)],
    }));
  };

  const updateVariantField = <K extends keyof VariantFormState>(
    variantKey: string,
    field: K,
    value: VariantFormState[K],
  ) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v) => {
        if (field === "isDefault" && value === true) {
          return { ...v, isDefault: v.key === variantKey };
        }
        return v.key === variantKey ? { ...v, [field]: value } : v;
      }),
    }));
  };

  const removeVariantRow = (variantKey: string) => {
    setForm((prev) => {
      if (prev.variants.length <= 1) return prev;
      const remaining = prev.variants.filter((v) => v.key !== variantKey);
      if (!remaining.some((v) => v.isDefault) && remaining[0]) {
        remaining[0] = { ...remaining[0], isDefault: true };
      }
      return { ...prev, variants: remaining };
    });
  };

  // Submit Create / Update Product
  const handleSaveProduct = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!storeId || !canManageProducts) return;
    setFormError(null);

    const trimmedTitle = form.title.trim();
    if (trimmedTitle.length < 2) {
      setFormError("Название товара должно содержать минимум 2 символа.");
      return;
    }

    const cleanHandle = form.handle.trim().toLowerCase();
    if (cleanHandle) {
      if (
        cleanHandle.length < 2 ||
        cleanHandle.length > 80 ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanHandle)
      ) {
        setFormError(
          "URL-адрес (handle) может содержать только строчные латинские буквы, цифры и дефис (от 2 до 80 символов).",
        );
        return;
      }
    }

    if (form.variants.length === 0) {
      setFormError("Добавьте минимум один вариант товара.");
      return;
    }

    const preparedVariants = form.variants.map((v, idx) => {
      const priceKopecks = rubInputToKopecks(v.priceRub);
      const rawCompareAt = v.compareAtPriceRub.trim()
        ? rubInputToKopecks(v.compareAtPriceRub)
        : null;
      const compareAt =
        rawCompareAt !== null && rawCompareAt > 0 ? rawCompareAt : null;

      return {
        ...(v.id ? { id: v.id } : {}),
        title: v.title.trim() || `Вариант ${idx + 1}`,
        sku: v.sku.trim(),
        barcode: v.barcode.trim() || null,
        optionValues: v.optionValues ?? {},
        priceKopecks,
        compareAtPriceKopecks: compareAt,
        costKopecks: v.costKopecks ?? null,
        inventoryQty: Math.max(0, Math.trunc(Number(v.inventoryQty) || 0)),
        trackInventory: v.trackInventory,
        weightGrams: Math.max(1, Math.trunc(Number(v.weightGrams) || 300)),
        lengthMm: Math.max(1, Math.trunc(Number(v.lengthMm) || 200)),
        widthMm: Math.max(1, Math.trunc(Number(v.widthMm) || 150)),
        heightMm: Math.max(1, Math.trunc(Number(v.heightMm) || 50)),
        imageUrl: v.imageUrl ?? null,
        ozonSku: v.ozonSku ?? null,
        wbChrtId: v.wbChrtId ?? null,
        position: idx,
        isDefault: v.isDefault,
      };
    });

    const seenSkus = new Set<string>();
    for (const v of preparedVariants) {
      if (!v.sku) {
        setFormError(`Укажите артикул (SKU) для варианта «${v.title}».`);
        return;
      }
      if (seenSkus.has(v.sku)) {
        setFormError(`Артикул (SKU) «${v.sku}» повторяется в нескольких вариантах.`);
        return;
      }
      seenSkus.add(v.sku);
    }

    const minPriceKopecks = preparedVariants.reduce(
      (min, v) => Math.min(min, v.priceKopecks),
      preparedVariants[0]!.priceKopecks,
    );
    const defaultVariant =
      preparedVariants.find((v) => v.isDefault) ?? preparedVariants[0]!;

    const attributesObj: Record<string, string> = {};
    for (const row of form.attributes) {
      const k = row.name.trim();
      const val = row.value.trim();
      if (k && val) {
        attributesObj[k] = val;
      }
    }

    const tags = form.tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    // Auto-include typed image URL if user forgot to click "+ Добавить"
    const mergedImages = [...form.images];
    if (newImageUrl.trim()) {
      mergedImages.push({
        url: newImageUrl.trim(),
        alt: newImageAlt.trim() || trimmedTitle || "Фото товара",
      });
    }

    const images = mergedImages
      .filter((img) => img.url.trim().length > 0)
      .map((img, idx) => ({
        url: img.url.trim(),
        alt: img.alt.trim(),
        position: idx,
      }));

    const payload: Record<string, unknown> = {
      title: trimmedTitle,
      ...(cleanHandle ? { handle: cleanHandle } : {}),
      subtitle: form.subtitle.trim() || null,
      description: form.description,
      status: form.status,
      vendor: form.vendor.trim() || null,
      productType: form.productType.trim() || null,
      tags,
      images,
      attributes: attributesObj,
      priceKopecks: minPriceKopecks,
      compareAtPriceKopecks: defaultVariant.compareAtPriceKopecks,
      vatCode: form.vatCode,
      collectionIds: form.collectionIds,
      variants: preparedVariants,
      seoTitle: form.seoTitle.trim() || null,
      seoDescription: form.seoDescription.trim() || null,
      ozonProductId: form.ozonProductId.trim() || null,
      ozonOfferId: form.ozonOfferId.trim() || null,
      wbNmId: form.wbNmId.trim() || null,
      wbVendorCode: form.wbVendorCode.trim() || null,
    };

    setSavingProduct(true);
    try {
      if (editingProduct) {
        await apiPatch(`/api/stores/${storeId}/products/${editingProduct.id}`, payload);
        toast.success(`Товар «${trimmedTitle}» обновлён`);
      } else {
        await apiPost(`/api/stores/${storeId}/products`, payload);
        toast.success(`Товар «${trimmedTitle}» добавлен в каталог`);
      }
      setNewImageUrl("");
      setNewImageAlt("");
      closeProductDrawer();
      await loadProducts();
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Не удалось сохранить товар.";
      setFormError(msg);
      toast.error("Ошибка сохранения товара", msg);
    } finally {
      setSavingProduct(false);
    }
  };

  if (!activeStore) return null;

  const selectedCollectionName = collectionFilter
    ? collections.find((c) => c.id === collectionFilter)?.title ?? "Коллекция"
    : null;

  const rangeStart = productsData && productsData.total > 0 ? (productsData.page - 1) * productsData.limit + 1 : 0;
  const rangeEnd = productsData ? Math.min(productsData.page * productsData.limit, productsData.total) : 0;

  const renderStockControl = (product: ProductItem) => {
    const isSingleVariant = product.variants.length === 1;
    const soleVariant = product.variants[0];
    const stock = getStockOverview(product);

    if (isSingleVariant && soleVariant) {
      if (!soleVariant.trackInventory) {
        return canAdjustStock ? (
          <button
            type="button"
            onClick={() => openMultiVariantStockModal(product)}
            title="Нажмите, чтобы настроить учёт остатков"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-slate-300 hover:bg-slate-100"
          >
            Без учёта
          </button>
        ) : (
          <span className="text-xs font-medium text-slate-500">Без учёта</span>
        );
      }

      if (!canAdjustStock) {
        return (
          <span
            className={cn(
              "text-xs font-semibold tabular-nums",
              soleVariant.inventoryQty <= 0
                ? "text-rose-600"
                : soleVariant.inventoryQty <= 5
                  ? "text-amber-700"
                  : "text-slate-800",
            )}
          >
            {soleVariant.inventoryQty} шт.
          </span>
        );
      }

      const busy = stockSavingVariantId === soleVariant.id;

      return (
        <div className="ops-stepper">
          <button
            type="button"
            disabled={busy || soleVariant.inventoryQty <= 0}
            onClick={() =>
              void updateVariantStock(product.id, soleVariant.id, { delta: -1 })
            }
            aria-label="Уменьшить остаток"
            className="ops-step-btn h-6 w-6 disabled:opacity-35"
          >
            <Minus className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => openMultiVariantStockModal(product)}
            title="Ввести точное количество"
            className={cn(
              "min-w-[48px] px-1.5 text-center text-xs font-semibold tabular-nums",
              soleVariant.inventoryQty <= 0
                ? "text-rose-600"
                : soleVariant.inventoryQty <= 5
                  ? "text-amber-700"
                  : "text-slate-800",
            )}
          >
            {busy ? (
              <Spinner size="sm" className="mx-auto h-3 w-3" />
            ) : (
              `${soleVariant.inventoryQty} шт.`
            )}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void updateVariantStock(product.id, soleVariant.id, { delta: 1 })
            }
            aria-label="Увеличить остаток"
            className="ops-step-btn h-6 w-6 disabled:opacity-35"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      );
    }

    // Multi-variant product
    if (stock.allUntracked) {
      return canAdjustStock ? (
        <button
          type="button"
          onClick={() => openMultiVariantStockModal(product)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-slate-300"
        >
          <span>Без учёта</span>
          <span className="text-[11px] text-slate-400">({product.variants.length} вар.)</span>
        </button>
      ) : (
        <span className="text-xs text-slate-500">
          Без учёта ({product.variants.length} вар.)
        </span>
      );
    }

    const warningHint =
      !stock.allOut && stock.zeroTrackedCount > 0
        ? `${stock.zeroTrackedCount} нет`
        : !stock.allOut && stock.lowTrackedCount > 0
          ? `${stock.lowTrackedCount} мало`
          : null;

    const pillTone = stock.allOut
      ? "border-rose-200 bg-rose-50 text-rose-700"
      : stock.zeroTrackedCount > 0 || stock.lowTrackedCount > 0 || stock.trackedUnits <= 5
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : "border-slate-200 bg-white text-slate-800";

    if (!canAdjustStock) {
      return (
        <div className="space-y-0.5">
          <span className={cn("inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 text-xs font-semibold tabular-nums", pillTone)}>
            {stock.trackedUnits} шт. · {product.variants.length} вар.
          </span>
          {warningHint ? (
            <p className="text-[11px] text-amber-700">{warningHint}</p>
          ) : null}
        </div>
      );
    }

    return (
      <div className="space-y-0.5">
        <button
          type="button"
          onClick={() => openMultiVariantStockModal(product)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors hover:border-slate-400",
            pillTone,
          )}
        >
          <span>{stock.trackedUnits} шт.</span>
          <span className="text-[11px] font-normal opacity-75">
            ({product.variants.length} вар.)
          </span>
        </button>
        {warningHint ? (
          <p className="text-[11px] font-medium text-amber-700">{warningHint}</p>
        ) : null}
      </div>
    );
  };

  const renderStatusControl = (product: ProductItem) => {
    if (!canManageProducts) {
      return (
        <Badge variant={STATUS_BADGE[product.status]} dot>
          {STATUS_LABELS[product.status]}
        </Badge>
      );
    }

    return (
      <div className="ops-status-wrap" data-status={product.status}>
        <span className="ops-status-dot" aria-hidden="true" />
        <select
          aria-label={`Статус товара ${product.title}`}
          value={product.status}
          disabled={statusSavingId === product.id}
          onChange={(e) =>
            void updateSingleProductStatus(product, e.target.value as ProductStatus)
          }
          className="ops-status-select"
        >
          <option value="active">Активен</option>
          <option value="draft">Черновик</option>
          <option value="archived">В архиве</option>
        </select>
        <ChevronDown className="ops-status-chevron h-3 w-3" aria-hidden="true" />
      </div>
    );
  };

  const previewHandle =
    form.handle.trim().toLowerCase() ||
    slugifyRu(form.title || "novyy-tovar") ||
    "novyy-tovar";

  return (
    <div className="ops-page animate-fade-in">
      {/* Page Header */}
      <div className="ops-header">
        <div className="min-w-0">
          <div className="ops-header-title">
            <h1 className="desk-heading">Товары</h1>
            {productsData ? (
              <Badge variant="default" size="md">
                {formatCountRu(productsData.total, ["товар", "товара", "товаров"])}
              </Badge>
            ) : null}
            {!canManageProducts ? (
              <Badge variant="info" size="sm">
                {canAdjustStock ? "Доступ к остаткам" : "Только просмотр"}
              </Badge>
            ) : null}
          </div>
          <p className="desk-lede">
            Управляйте каталогом, ценами, публикацией на витрине и складскими остатками.
          </p>
        </div>

        <div className="ops-header-actions">
          <button
            type="button"
            className="desk-btn"
            aria-label="Обновить каталог"
            disabled={loading}
            onClick={() => void loadProducts()}
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            <span className="hidden sm:inline">Обновить</span>
          </button>

          {canManageProducts ? (
            <>
              <Link href="/admin/imports" className="desk-btn">
                <ArrowDownToLine className="h-4 w-4" />
                Импорт
              </Link>
              <Button
                variant="primary"
                size="sm"
                onClick={openCreateDrawer}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Добавить товар
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {/* Unified Shopify-style Catalog Index Card */}
      <Card className="ops-index">
        {/* Status Filter Tabs */}
        <div className="ops-tabs-bar">
          <Tabs
            value={statusFilter}
            onChange={(next) => {
              setStatusFilter(next);
              setPage(1);
            }}
            items={[
              { id: "all", label: "Все товары" },
              { id: "active", label: "Активные" },
              { id: "draft", label: "Черновики" },
              { id: "archived", label: "В архиве" },
            ]}
          />
          {loading && productsData ? (
            <Spinner size="sm" className="shrink-0 text-slate-400" />
          ) : null}
        </div>

        {/* Search & Filters Toolbar */}
        <div className="ops-toolbar">
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
            <div className="md:col-span-5">
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Название, артикул SKU, штрихкод, Ozon или WB ID..."
                leftAddon={<Search className="h-4 w-4" />}
                rightAddon={
                  searchInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput("");
                        setSearch("");
                        setPage(1);
                      }}
                      className="text-slate-400 hover:text-slate-600"
                      aria-label="Очистить поиск"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : null
                }
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:col-span-7">
              <Select
                aria-label="Фильтр по коллекции"
                value={collectionFilter}
                onChange={(e) => {
                  setCollectionFilter(e.target.value);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "Все коллекции" },
                  ...collections.map((c) => ({
                    value: c.id,
                    label: `${c.title} (${c.productsCount})`,
                  })),
                ]}
              />

              <Select
                aria-label="Фильтр по остаткам"
                value={stockFilter}
                onChange={(e) => {
                  setStockFilter(e.target.value);
                  if (e.target.value !== "all") setInStockOnly(false);
                  setPage(1);
                }}
                options={[
                  { value: "all", label: "Любые остатки" },
                  { value: "in_stock", label: "В наличии" },
                  { value: "low_stock", label: "Мало (≤ 5 шт.)" },
                  { value: "out_of_stock", label: "Нет в наличии" },
                ]}
              />

              <Select
                aria-label="Сортировка товаров"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                wrapperClassName="col-span-2 sm:col-span-1"
                options={[
                  { value: "newest", label: "Сначала новые" },
                  { value: "price_asc", label: "Сначала дешевле" },
                  { value: "price_desc", label: "Сначала дороже" },
                  { value: "title_asc", label: "По названию А–Я" },
                  { value: "rating_desc", label: "По рейтингу" },
                ]}
              />
            </div>
          </div>

          <div className="ops-meta-row">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 select-none">
              <input
                type="checkbox"
                checked={inStockOnly || stockFilter === "in_stock"}
                onChange={(e) => {
                  setInStockOnly(e.target.checked);
                  if (e.target.checked && stockFilter !== "all") {
                    setStockFilter("all");
                  } else if (!e.target.checked && stockFilter === "in_stock") {
                    setStockFilter("all");
                  }
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300"
              />
              Только товары в наличии
            </label>

            {hasActiveFilters ? (
              <div className="ops-chips">
                {search ? (
                  <span className="ops-chip">
                    Поиск: «{search}»
                    <button
                      type="button"
                      aria-label="Сбросить поиск"
                      onClick={() => {
                        setSearchInput("");
                        setSearch("");
                        setPage(1);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ) : null}
                {statusFilter !== "all" ? (
                  <span className="ops-chip">
                    Статус: {STATUS_LABELS[statusFilter as ProductStatus]}
                    <button
                      type="button"
                      aria-label="Сбросить статус"
                      onClick={() => {
                        setStatusFilter("all");
                        setPage(1);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ) : null}
                {selectedCollectionName ? (
                  <span className="ops-chip">
                    Коллекция: {selectedCollectionName}
                    <button
                      type="button"
                      aria-label="Сбросить коллекцию"
                      onClick={() => {
                        setCollectionFilter("");
                        setPage(1);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ) : null}
                {stockFilter !== "all" ? (
                  <span className="ops-chip">
                    {STOCK_FILTER_LABELS[stockFilter]}
                    <button
                      type="button"
                      aria-label="Сбросить фильтр остатков"
                      onClick={() => {
                        setStockFilter("all");
                        setPage(1);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ) : inStockOnly ? (
                  <span className="ops-chip">
                    В наличии
                    <button
                      type="button"
                      aria-label="Сбросить фильтр наличия"
                      onClick={() => {
                        setInStockOnly(false);
                        setPage(1);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs font-semibold text-slate-700 underline underline-offset-2 hover:text-slate-950"
                >
                  Сбросить всё
                </button>
              </div>
            ) : sort !== "newest" ? (
              <span>Сортировка: {SORT_LABELS[sort]}</span>
            ) : null}
          </div>
        </div>

        {/* Contextual Bulk Actions Bar */}
        {canManageProducts && selectedIds.size > 0 ? (
          <div className="ops-bulk animate-fade-in">
            <div className="ops-bulk-count">
              <b>{selectedIds.size}</b>
              <span>
                Выбрано{" "}
                {formatCountRu(selectedIds.size, ["товар", "товара", "товаров"])}
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="ml-1 text-xs font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900"
              >
                Снять выбор
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                loading={bulkBusy}
                onClick={() =>
                  void runBulkAction({ action: "set_status", status: "active" })
                }
              >
                Опубликовать
              </Button>
              <Button
                variant="outline"
                size="sm"
                loading={bulkBusy}
                onClick={() =>
                  void runBulkAction({ action: "set_status", status: "draft" })
                }
              >
                В черновики
              </Button>
              <Button
                variant="outline"
                size="sm"
                loading={bulkBusy}
                onClick={() =>
                  void runBulkAction({ action: "set_status", status: "archived" })
                }
              >
                В архив
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Percent className="h-3.5 w-3.5" />}
                onClick={() => setPriceModalOpen(true)}
              >
                Цена %
              </Button>
              <Button
                variant="danger"
                size="sm"
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={() => setDeleteBulkModalOpen(true)}
              >
                Удалить
              </Button>
            </div>
          </div>
        ) : null}

        {/* Content Body */}
        {loading && !productsData ? (
          <PageLoader label="Загружаем каталог товаров..." />
        ) : error ? (
          <div className="p-6">
            <EmptyState
              title="Не удалось загрузить каталог"
              description={error}
              action={<Button onClick={() => void loadProducts()}>Повторить</Button>}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            {hasActiveFilters ? (
              <EmptyState
                icon={<Search className="h-6 w-6" />}
                title="По выбранным фильтрам товары не найдены"
                description="Проверьте поисковый запрос или сбросьте фильтры по статусу, коллекции и остаткам."
                action={
                  <Button variant="outline" onClick={resetAllFilters}>
                    Сбросить все фильтры
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={<Package className="h-6 w-6" />}
                title="В каталоге пока нет товаров"
                description="Добавьте первый товар с ценой и фотографией вручную или перенесите карточки с Ozon, Wildberries либо из файла CSV / YML."
                action={
                  canManageProducts ? (
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <Button
                        onClick={openCreateDrawer}
                        leftIcon={<Plus className="h-4 w-4" />}
                      >
                        Добавить товар
                      </Button>
                      <Link href="/admin/imports">
                        <Button variant="outline">Импортировать каталог</Button>
                      </Link>
                    </div>
                  ) : undefined
                }
              />
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table (>= 768px) */}
            <div className="ops-desktop-table">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    {canManageProducts ? (
                      <th className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          checked={allOnPageSelected}
                          onChange={toggleSelectAll}
                          aria-label="Выбрать все товары на странице"
                          className="h-4 w-4 rounded border-slate-300"
                        />
                      </th>
                    ) : null}
                    <th className="px-4 py-3">Товар</th>
                    <th className="px-4 py-3">Статус</th>
                    <th className="px-4 py-3">Остаток</th>
                    <th className="px-4 py-3">Цена</th>
                    <th className="px-4 py-3">Категория / Коллекции</th>
                    <th className="px-4 py-3 text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((product) => {
                    const checked = selectedIds.has(product.id);
                    const thumb = product.images[0]?.url;
                    const prices = product.variants.map((v) => v.priceKopecks);
                    const minPrice =
                      prices.length > 0 ? Math.min(...prices) : product.priceKopecks;
                    const maxPrice =
                      prices.length > 0 ? Math.max(...prices) : product.priceKopecks;
                    const soleVariant = product.variants[0];
                    const hasOzon = Boolean(
                      product.ozonProductId || product.ozonOfferId,
                    );
                    const hasWb = Boolean(product.wbNmId || product.wbVendorCode);

                    return (
                      <tr
                        key={product.id}
                        className={cn(
                          "transition-colors",
                          checked && "bg-[#f2f8f4]",
                        )}
                      >
                        {canManageProducts ? (
                          <td className="px-4 py-3.5 align-middle">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelectOne(product.id)}
                              aria-label={`Выбрать ${product.title}`}
                              className="h-4 w-4 rounded border-slate-300"
                            />
                          </td>
                        ) : null}

                        <td className="px-4 py-3.5 min-w-[230px] max-w-[320px] align-middle">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center">
                              {thumb ? (
                                <img
                                  src={thumb}
                                  alt={product.title}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <ImageIcon className="h-4 w-4 text-slate-400" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => openEditDrawer(product)}
                                title={product.title}
                                className="block w-full text-left font-semibold text-slate-900 hover:underline line-clamp-2 break-words leading-snug"
                              >
                                {product.title}
                              </button>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                {soleVariant ? (
                                  <span className="max-w-[160px] truncate font-mono text-[11px] text-slate-500">
                                    {soleVariant.sku}
                                  </span>
                                ) : null}
                                {product.variants.length > 1 ? (
                                  <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                                    <Layers className="h-2.5 w-2.5" />
                                    {formatCountRu(product.variants.length, [
                                      "вариант",
                                      "варианта",
                                      "вариантов",
                                    ])}
                                  </span>
                                ) : null}
                                {hasOzon ? (
                                  <span className="inline-flex items-center rounded bg-[#005BFF]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#005BFF]">
                                    Ozon
                                  </span>
                                ) : null}
                                {hasWb ? (
                                  <span className="inline-flex items-center rounded bg-[#CB11AB]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#CB11AB]">
                                    WB
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                          {renderStatusControl(product)}
                        </td>

                        <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                          {renderStockControl(product)}
                        </td>

                        <td className="px-4 py-3.5 align-middle tabular-nums whitespace-nowrap">
                          <p className="font-semibold text-slate-900">
                            {minPrice === maxPrice
                              ? formatRub(minPrice)
                              : `от ${formatRub(minPrice)}`}
                          </p>
                          {minPrice !== maxPrice ? (
                            <p className="text-[11px] text-slate-500">
                              до {formatRub(maxPrice)}
                            </p>
                          ) : product.compareAtPriceKopecks &&
                            product.compareAtPriceKopecks > minPrice ? (
                            <p className="text-xs text-slate-400 line-through">
                              {formatRub(product.compareAtPriceKopecks)}
                            </p>
                          ) : null}
                        </td>

                        <td className="px-4 py-3.5 min-w-[140px] max-w-[200px] align-middle text-xs">
                          <p
                            className="truncate font-medium text-slate-800"
                            title={product.productType || undefined}
                          >
                            {product.productType || product.vendor || "—"}
                          </p>
                          {product.collections.length > 0 ? (
                            <p
                              className="mt-0.5 truncate text-slate-500"
                              title={product.collections
                                .map((c) => c.title)
                                .join(", ")}
                            >
                              {product.collections.map((c) => c.title).join(", ")}
                            </p>
                          ) : product.productType && product.vendor ? (
                            <p className="mt-0.5 truncate text-slate-500">
                              {product.vendor}
                            </p>
                          ) : (
                            <p className="mt-0.5 text-slate-400">Без коллекции</p>
                          )}
                        </td>

                        <td className="px-4 py-3.5 align-middle text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <a
                              href={`/s/${activeStore.slug}/products/${product.handle}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Открыть товар на витрине"
                              aria-label={`Открыть ${product.title} на витрине`}
                              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-800"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                            <button
                              type="button"
                              onClick={() => openEditDrawer(product)}
                              title={
                                canManageProducts
                                  ? "Редактировать товар"
                                  : "Просмотреть карточку"
                              }
                              aria-label={
                                canManageProducts
                                  ? `Редактировать ${product.title}`
                                  : `Просмотреть ${product.title}`
                              }
                              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            >
                              {canManageProducts ? (
                                <Edit3 className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                            {canManageProducts ? (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(product)}
                                title="Удалить товар"
                                aria-label={`Удалить ${product.title}`}
                                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards (< 768px) */}
            <div className="ops-mobile-list">
              {canManageProducts && items.length > 0 ? (
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-600">
                  <label className="inline-flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    Выбрать все на странице
                  </label>
                  <span>{items.length} поз.</span>
                </div>
              ) : null}

              {items.map((product) => {
                const checked = selectedIds.has(product.id);
                const thumb = product.images[0]?.url;
                const prices = product.variants.map((v) => v.priceKopecks);
                const minPrice =
                  prices.length > 0 ? Math.min(...prices) : product.priceKopecks;
                const maxPrice =
                  prices.length > 0 ? Math.max(...prices) : product.priceKopecks;
                const soleVariant = product.variants[0];
                const hasOzon = Boolean(
                  product.ozonProductId || product.ozonOfferId,
                );
                const hasWb = Boolean(product.wbNmId || product.wbVendorCode);

                return (
                  <div
                    key={product.id}
                    className="ops-mobile-card"
                    data-selected={checked || undefined}
                  >
                    <div className="flex items-start gap-3">
                      {canManageProducts ? (
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectOne(product.id)}
                          aria-label={`Выбрать ${product.title}`}
                          className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300"
                        />
                      ) : null}

                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={product.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="h-5 w-5 text-slate-400" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => openEditDrawer(product)}
                            className="text-left text-sm font-semibold text-slate-900 hover:underline line-clamp-2 leading-snug"
                          >
                            {product.title}
                          </button>
                          <div className="shrink-0 text-right tabular-nums">
                            <p className="text-sm font-bold text-slate-900">
                              {minPrice === maxPrice
                                ? formatRub(minPrice)
                                : `от ${formatRub(minPrice)}`}
                            </p>
                            {product.compareAtPriceKopecks &&
                            product.compareAtPriceKopecks > minPrice ? (
                              <p className="text-[11px] text-slate-400 line-through">
                                {formatRub(product.compareAtPriceKopecks)}
                              </p>
                            ) : null}
                          </div>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                          {soleVariant ? (
                            <span className="font-mono text-[11px]">
                              {soleVariant.sku}
                            </span>
                          ) : null}
                          {product.variants.length > 1 ? (
                            <span>
                              ·{" "}
                              {formatCountRu(product.variants.length, [
                                "вариант",
                                "варианта",
                                "вариантов",
                              ])}
                            </span>
                          ) : null}
                          {product.productType ? (
                            <span>· {product.productType}</span>
                          ) : null}
                          {hasOzon ? (
                            <span className="rounded bg-[#005BFF]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#005BFF]">
                              Ozon
                            </span>
                          ) : null}
                          {hasWb ? (
                            <span className="rounded bg-[#CB11AB]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#CB11AB]">
                              WB
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {renderStatusControl(product)}
                        {renderStockControl(product)}
                      </div>

                      <div className="flex items-center gap-1">
                        <a
                          href={`/s/${activeStore.slug}/products/${product.handle}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Открыть ${product.title} на витрине`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => openEditDrawer(product)}
                          aria-label={
                            canManageProducts
                              ? `Редактировать ${product.title}`
                              : `Просмотреть ${product.title}`
                          }
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {canManageProducts ? (
                            <>
                              <Edit3 className="h-3.5 w-3.5" />
                              Изменить
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              Открыть
                            </>
                          )}
                        </button>
                        {canManageProducts ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(product)}
                            aria-label={`Удалить ${product.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Footer */}
            {productsData && (productsData.totalPages > 1 || productsData.total > 0) ? (
              <div className="ops-pagination">
                <span>
                  Показано{" "}
                  <strong className="font-semibold text-slate-800">
                    {rangeStart}–{rangeEnd}
                  </strong>{" "}
                  из{" "}
                  <strong className="font-semibold text-slate-800">
                    {productsData.total}
                  </strong>
                </span>
                {productsData.totalPages > 1 ? (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1 || loading}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      leftIcon={<ChevronLeft className="h-4 w-4" />}
                    >
                      Назад
                    </Button>
                    <span className="px-1 text-xs tabular-nums">
                      {productsData.page} / {productsData.totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= productsData.totalPages || loading}
                      onClick={() =>
                        setPage((p) => Math.min(productsData.totalPages, p + 1))
                      }
                      rightIcon={<ChevronRight className="h-4 w-4" />}
                    >
                      Вперёд
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </Card>

      {/* Quick Stock Editor Modal (supports single & multi-variant + trackInventory) */}
      <Modal
        open={Boolean(stockModalProduct)}
        onClose={() => setStockModalProduct(null)}
        title="Корректировка остатков"
        description={stockModalProduct?.title}
        size="md"
        footer={
          <Button variant="outline" onClick={() => setStockModalProduct(null)}>
            Готово
          </Button>
        }
      >
        {stockModalProduct ? (
          <div className="space-y-3">
            {stockModalProduct.variants.map((variant) => {
              const draftValue =
                stockDraftMap[variant.id] ?? String(variant.inventoryQty);
              const isSaving = stockSavingVariantId === variant.id;
              return (
                <div
                  key={variant.id}
                  className="space-y-2.5 rounded-xl border border-slate-200 p-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {variant.title}
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        SKU: {variant.sku} · {formatRub(variant.priceKopecks)}
                      </p>
                    </div>
                    <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 select-none">
                      <input
                        type="checkbox"
                        checked={variant.trackInventory}
                        disabled={isSaving}
                        onChange={(e) =>
                          void updateVariantStock(
                            stockModalProduct.id,
                            variant.id,
                            { trackInventory: e.target.checked },
                          )
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300"
                      />
                      Учёт остатков
                    </label>
                  </div>

                  {variant.trackInventory ? (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-slate-500">
                        Текущий остаток:{" "}
                        <strong className="text-slate-800">
                          {variant.inventoryQty} шт.
                        </strong>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isSaving || variant.inventoryQty <= 0}
                          onClick={() =>
                            void updateVariantStock(
                              stockModalProduct.id,
                              variant.id,
                              { delta: -1 },
                            )
                          }
                          aria-label="Уменьшить на 1"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          aria-label={`Точный остаток для ${variant.title}`}
                          value={draftValue}
                          onChange={(e) =>
                            setStockDraftMap((prev) => ({
                              ...prev,
                              [variant.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void updateVariantStock(
                                stockModalProduct.id,
                                variant.id,
                                {
                                  quantity: Math.max(
                                    0,
                                    Math.trunc(Number(draftValue) || 0),
                                  ),
                                },
                              );
                            }
                          }}
                          className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-center text-sm font-semibold tabular-nums"
                        />
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            void updateVariantStock(
                              stockModalProduct.id,
                              variant.id,
                              { delta: 1 },
                            )
                          }
                          aria-label="Увеличить на 1"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <Button
                          size="sm"
                          variant="primary"
                          loading={isSaving}
                          onClick={() =>
                            void updateVariantStock(
                              stockModalProduct.id,
                              variant.id,
                              {
                                quantity: Math.max(
                                  0,
                                  Math.trunc(Number(draftValue) || 0),
                                ),
                              },
                            )
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Товар доступен к заказу без ограничения по количеству на складе.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        ) : null}
      </Modal>

      {/* Bulk Adjust Price Modal */}
      <Modal
        open={priceModalOpen}
        onClose={() => setPriceModalOpen(false)}
        title="Массовое изменение цен"
        description={`Применится к ${formatCountRu(selectedIds.size, ["товару", "товарам", "товарам"])} и всем их вариантам`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPriceModalOpen(false)}>
              Отмена
            </Button>
            <Button
              loading={bulkBusy}
              onClick={() => {
                const pct = Number(bulkPricePercent);
                if (!Number.isFinite(pct) || pct < -90 || pct > 500 || pct === 0) {
                  toast.error("Укажите процент от -90% до +500% (не равный 0)");
                  return;
                }
                void runBulkAction({
                  action: "adjust_price_percent",
                  percent: pct,
                });
              }}
            >
              Применить
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            label="Процент изменения (%)"
            type="number"
            min={-90}
            max={500}
            step={1}
            value={bulkPricePercent}
            onChange={(e) => setBulkPricePercent(e.target.value)}
            hint="Например: 10 — повысить на 10%, -15 — снизить на 15%."
          />
          <div className="flex flex-wrap gap-2">
            {[-20, -15, -10, -5, 5, 10, 15, 25].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setBulkPricePercent(String(preset))}
                className={cn(
                  "rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
                  Number(bulkPricePercent) === preset
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300",
                )}
              >
                {preset > 0 ? `+${preset}%` : `${preset}%`}
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {/* Bulk Delete Confirm Modal */}
      <Modal
        open={deleteBulkModalOpen}
        onClose={() => setDeleteBulkModalOpen(false)}
        title="Удалить выбранные товары?"
        description={`Вы собираетесь безвозвратно удалить ${formatCountRu(selectedIds.size, ["товар", "товара", "товаров"])} вместе со всеми вариантами.`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteBulkModalOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="danger"
              loading={bulkBusy}
              onClick={() => void runBulkAction({ action: "delete" })}
            >
              Удалить навсегда
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Это действие нельзя отменить. Если вы хотите временно скрыть товары с витрины, переведите их в «Черновики» или «В архив».
        </p>
      </Modal>

      {/* Single Delete Confirm Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Удалить товар?"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Отмена
            </Button>
            <Button
              variant="danger"
              loading={deletingSingle}
              onClick={() => void confirmDeleteSingle()}
            >
              Удалить
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Товар{" "}
          <span className="font-semibold text-slate-900">
            «{deleteTarget?.title}»
          </span>{" "}
          и все его варианты будут удалены из каталога.
        </p>
      </Modal>

      {/* Create / Edit Product Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={closeProductDrawer}
        title={
          !canManageProducts
            ? "Карточка товара"
            : editingProduct
              ? "Редактирование товара"
              : "Новый товар"
        }
        description={
          editingProduct
            ? `/s/${activeStore.slug}/products/${editingProduct.handle}`
            : "Укажите название, фото, цену и остаток — дополнительные поля можно заполнить позже"
        }
        size="lg"
        className="max-w-3xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={closeProductDrawer}
                disabled={savingProduct}
              >
                {canManageProducts ? "Отмена" : "Закрыть"}
              </Button>
              {editingProduct ? (
                <a
                  href={`/s/${activeStore.slug}/products/${editingProduct.handle}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="desk-btn"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  На витрине
                </a>
              ) : null}
            </div>

            {canManageProducts ? (
              <Button
                variant="primary"
                loading={savingProduct}
                onClick={() => void handleSaveProduct()}
              >
                {editingProduct ? "Сохранить изменения" : "Создать товар"}
              </Button>
            ) : null}
          </div>
        }
      >
        <form
          onSubmit={(e) => void handleSaveProduct(e)}
          className="space-y-4"
        >
          {formError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
            >
              {formError}
            </div>
          ) : null}

          <fieldset
            disabled={!canManageProducts || savingProduct}
            className="space-y-4 min-w-0"
          >
            {/* Top Status & Visibility Strip */}
            <div className="ops-drawer-sub flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800">
                  Статус публикации
                </p>
                <p className="text-xs text-slate-500">
                  {form.status === "active"
                    ? "Виден покупателям в каталоге и попадает в YML-фид."
                    : form.status === "draft"
                      ? "Скрыт от покупателей, пока вы готовите описание и фото."
                      : "Убран в архив и не отображается на витрине."}
                </p>
              </div>
              <div className="w-full sm:w-52 shrink-0">
                <Select
                  aria-label="Статус публикации"
                  value={form.status}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      status: e.target.value as ProductStatus,
                    }))
                  }
                  options={[
                    { value: "active", label: "Активен (на витрине)" },
                    { value: "draft", label: "Черновик (скрыт)" },
                    { value: "archived", label: "В архиве" },
                  ]}
                />
              </div>
            </div>

            {/* Block 1: Core Product Info */}
            <section className="ops-drawer-block space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Основная информация
                </h3>
                <p className="text-xs text-slate-500">
                  Название и описание, которые увидят покупатели в карточке товара.
                </p>
              </div>

              <div className="space-y-3.5">
                <Input
                  label="Название товара"
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="Например: Пальто шерстяное «Фьорд»"
                />

                <Input
                  label="Короткий подзаголовок (необязательно)"
                  value={form.subtitle}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, subtitle: e.target.value }))
                  }
                  placeholder="Например: 80% мериносовая шерсть, прямой крой"
                />

                <Textarea
                  label="Описание"
                  rows={4}
                  value={form.description}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Расскажите о материалах, посадке, комплектации и уходе..."
                />
              </div>
            </section>

            {/* Block 2: Images */}
            <section className="ops-drawer-block space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Фотографии ({form.images.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Первое изображение становится обложкой в каталоге и товарном фиде.
                  </p>
                </div>
              </div>

              {canManageProducts ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <div className="sm:col-span-6">
                    <Input
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addImage();
                        }
                      }}
                      placeholder="Ссылка на фото (https://...)"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <Input
                      value={newImageAlt}
                      onChange={(e) => setNewImageAlt(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addImage();
                        }
                      }}
                      placeholder="Подпись alt (необязательно)"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Button
                      type="button"
                      variant="outline"
                      fullWidth
                      onClick={addImage}
                      disabled={!newImageUrl.trim()}
                      leftIcon={<Plus className="h-4 w-4" />}
                    >
                      Добавить
                    </Button>
                  </div>
                </div>
              ) : null}

              {form.images.length > 0 ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {form.images.map((img, idx) => (
                    <div
                      key={`${img.url}-${idx}`}
                      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-2"
                    >
                      <img
                        src={img.url}
                        alt={img.alt || "Фото товара"}
                        className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 bg-white object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-xs font-semibold text-slate-800">
                            {idx === 0 ? "Обложка" : `Фото #${idx + 1}`}
                          </p>
                          {idx === 0 ? (
                            <Badge variant="success" size="sm">
                              Главное
                            </Badge>
                          ) : null}
                        </div>
                        <p className="truncate text-[11px] text-slate-500">
                          {img.alt || img.url}
                        </p>
                      </div>
                      {canManageProducts ? (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveImage(idx, -1)}
                            className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-30"
                            title="Переместить выше"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === form.images.length - 1}
                            onClick={() => moveImage(idx, 1)}
                            className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-30"
                            title="Переместить ниже"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeImage(idx)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-600"
                            title="Удалить фото"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-4 text-center text-xs text-slate-500">
                  Пока нет фотографий — без них на витрине будет показана аккуратная нейтральная заглушка.
                </div>
              )}
            </section>

            {/* Block 3: Pricing, Inventory & Variants (Primary Operational Fields First) */}
            <section className="ops-drawer-block space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {form.variants.length > 1
                      ? `Варианты, цены и склад (${form.variants.length})`
                      : "Цена, артикул и склад"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Если у товара есть размеры или цвета — добавьте несколько вариантов.
                  </p>
                </div>
                {canManageProducts ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addVariantRow}
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                  >
                    Добавить вариант
                  </Button>
                ) : null}
              </div>

              <div className="space-y-3">
                {form.variants.map((variant, idx) => {
                  const priceKop = rubInputToKopecks(variant.priceRub);
                  const compareKop = variant.compareAtPriceRub.trim()
                    ? rubInputToKopecks(variant.compareAtPriceRub)
                    : 0;
                  const discountPct =
                    compareKop > priceKop && priceKop > 0
                      ? Math.round(((compareKop - priceKop) / compareKop) * 100)
                      : 0;
                  const showLogistics =
                    expandedLogisticsKeys.has(variant.key) ||
                    Boolean(variant.barcode.trim());
                  const optionEntries = Object.entries(variant.optionValues ?? {});

                  return (
                    <div
                      key={variant.key}
                      className="ops-drawer-sub space-y-3"
                    >
                      {form.variants.length > 1 ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
                          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                            <input
                              type="radio"
                              name="defaultVariant"
                              checked={variant.isDefault}
                              onChange={() =>
                                updateVariantField(variant.key, "isDefault", true)
                              }
                              className="h-3.5 w-3.5"
                            />
                            Вариант #{idx + 1}
                            {variant.isDefault ? (
                              <Badge variant="default" size="sm">
                                Основной
                              </Badge>
                            ) : null}
                            {optionEntries.length > 0 ? (
                              <span className="font-normal text-slate-500">
                                ({optionEntries.map(([k, v]) => `${k}: ${v}`).join(", ")})
                              </span>
                            ) : null}
                          </label>
                          {canManageProducts ? (
                            <button
                              type="button"
                              onClick={() => removeVariantRow(variant.key)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Удалить
                            </button>
                          ) : null}
                        </div>
                      ) : null}

                      {/* Primary Row: Price, Compare-at, Inventory, SKU */}
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <Input
                          label="Цена (₽)"
                          required
                          type="number"
                          min={0}
                          step="0.01"
                          value={variant.priceRub}
                          onChange={(e) =>
                            updateVariantField(
                              variant.key,
                              "priceRub",
                              e.target.value,
                            )
                          }
                        />
                        <Input
                          label={
                            discountPct > 0
                              ? `До скидки (−${discountPct}%)`
                              : "Цена до скидки (₽)"
                          }
                          type="number"
                          min={0}
                          step="0.01"
                          value={variant.compareAtPriceRub}
                          onChange={(e) =>
                            updateVariantField(
                              variant.key,
                              "compareAtPriceRub",
                              e.target.value,
                            )
                          }
                          placeholder="—"
                          hint={
                            compareKop > 0 && compareKop <= priceKop
                              ? "Должна быть выше цены"
                              : undefined
                          }
                        />
                        <Input
                          label="Остаток (шт.)"
                          type="number"
                          min={0}
                          disabled={!variant.trackInventory}
                          value={variant.inventoryQty}
                          onChange={(e) =>
                            updateVariantField(
                              variant.key,
                              "inventoryQty",
                              e.target.value,
                            )
                          }
                        />
                        <Input
                          label="Артикул (SKU)"
                          required
                          value={variant.sku}
                          onChange={(e) =>
                            updateVariantField(variant.key, "sku", e.target.value)
                          }
                          placeholder="COAT-BLK-M"
                        />
                      </div>

                      {form.variants.length > 1 ? (
                        <Input
                          label="Название варианта (размер / цвет)"
                          required
                          value={variant.title}
                          onChange={(e) =>
                            updateVariantField(
                              variant.key,
                              "title",
                              e.target.value,
                            )
                          }
                          placeholder="Например: M / Чёрный"
                        />
                      ) : null}

                      {/* Track Inventory + Expandable Logistics & Barcode */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
                          <input
                            type="checkbox"
                            checked={variant.trackInventory}
                            onChange={(e) =>
                              updateVariantField(
                                variant.key,
                                "trackInventory",
                                e.target.checked,
                              )
                            }
                            className="h-4 w-4 rounded border-slate-300"
                          />
                          Отслеживать количество на складе
                        </label>

                        <button
                          type="button"
                          onClick={() => toggleLogisticsRow(variant.key)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                        >
                          <span>
                            Вес ({variant.weightGrams || 300} г), габариты и штрихкод
                          </span>
                          <ChevronDown
                            className={cn(
                              "h-3.5 w-3.5 transition-transform",
                              showLogistics && "rotate-180",
                            )}
                          />
                        </button>
                      </div>

                      {showLogistics ? (
                        <div className="grid grid-cols-2 gap-3 border-t border-slate-200/80 pt-3 sm:grid-cols-5">
                          {form.variants.length === 1 ? (
                            <Input
                              label="Название варианта"
                              value={variant.title}
                              onChange={(e) =>
                                updateVariantField(
                                  variant.key,
                                  "title",
                                  e.target.value,
                                )
                              }
                              placeholder="Базовый"
                              wrapperClassName="col-span-2 sm:col-span-2"
                            />
                          ) : null}
                          <Input
                            label="Штрихкод (EAN-13)"
                            value={variant.barcode}
                            onChange={(e) =>
                              updateVariantField(
                                variant.key,
                                "barcode",
                                e.target.value,
                              )
                            }
                            placeholder="4607001234567"
                            wrapperClassName={
                              form.variants.length === 1
                                ? "col-span-2 sm:col-span-3"
                                : "col-span-2 sm:col-span-5"
                            }
                          />
                          <Input
                            label="Вес (г)"
                            type="number"
                            min={1}
                            value={variant.weightGrams}
                            onChange={(e) =>
                              updateVariantField(
                                variant.key,
                                "weightGrams",
                                e.target.value,
                              )
                            }
                          />
                          <Input
                            label="Длина (мм)"
                            type="number"
                            min={1}
                            value={variant.lengthMm}
                            onChange={(e) =>
                              updateVariantField(
                                variant.key,
                                "lengthMm",
                                e.target.value,
                              )
                            }
                          />
                          <Input
                            label="Ширина (мм)"
                            type="number"
                            min={1}
                            value={variant.widthMm}
                            onChange={(e) =>
                              updateVariantField(
                                variant.key,
                                "widthMm",
                                e.target.value,
                              )
                            }
                          />
                          <Input
                            label="Высота (мм)"
                            type="number"
                            min={1}
                            value={variant.heightMm}
                            onChange={(e) =>
                              updateVariantField(
                                variant.key,
                                "heightMm",
                                e.target.value,
                              )
                            }
                          />
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Block 4: Organization & 54-ФЗ */}
            <section className="ops-drawer-block space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Категория, коллекции и чек 54-ФЗ
                </h3>
                <p className="text-xs text-slate-500">
                  Группировка в магазине и ставка НДС для кассовых чеков.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Input
                  label="Категория / тип товара"
                  value={form.productType}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, productType: e.target.value }))
                  }
                  placeholder="Верхняя одежда"
                />
                <Input
                  label="Бренд / производитель"
                  value={form.vendor}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, vendor: e.target.value }))
                  }
                  placeholder="Sever Studio"
                />
                <Select
                  label="Ставка НДС (54-ФЗ)"
                  value={String(form.vatCode)}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      vatCode: Number(e.target.value) as VatCode,
                    }))
                  }
                  options={VAT_OPTIONS}
                />
                <Input
                  label="Теги (через запятую)"
                  value={form.tagsInput}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, tagsInput: e.target.value }))
                  }
                  placeholder="хит, новинка, шерсть"
                />
              </div>

              {collections.length > 0 ? (
                <div className="space-y-2 pt-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Коллекции на витрине
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {collections.map((col) => {
                      const active = form.collectionIds.includes(col.id);
                      return (
                        <label
                          key={col.id}
                          className={cn(
                            "inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors select-none",
                            active
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => toggleCollectionId(col.id)}
                            className="sr-only"
                          />
                          {active ? <Check className="h-3.5 w-3.5" /> : null}
                          {col.title}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </section>

            {/* Collapsible Block 5: Product Characteristics */}
            <section className="ops-details">
              <button
                type="button"
                aria-expanded={openExtraSections.attributes}
                onClick={() => toggleExtraSection("attributes")}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-[13.5px] font-semibold text-slate-900 hover:bg-slate-50/80"
              >
                <div>
                  <span>Характеристики товара</span>
                  {form.attributes.length > 0 ? (
                    <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {form.attributes.length}
                    </span>
                  ) : null}
                </div>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-slate-400 transition-transform",
                    openExtraSections.attributes && "rotate-180",
                  )}
                />
              </button>
              {openExtraSections.attributes ? (
                <div className="ops-details-body space-y-3 border-t border-slate-200/80">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-500">
                      Отображаются в карточке на витрине и передаются в Яндекс YML-фид.
                    </p>
                    {canManageProducts ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => addAttributeRow()}
                        leftIcon={<Plus className="h-3.5 w-3.5" />}
                      >
                        Добавить строку
                      </Button>
                    ) : null}
                  </div>

                  {canManageProducts ? (
                    <div className="flex flex-wrap gap-1.5">
                      {ATTRIBUTE_PRESETS.filter(
                        (preset) =>
                          !form.attributes.some(
                            (a) =>
                              a.name.trim().toLowerCase() ===
                              preset.toLowerCase(),
                          ),
                      ).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => addAttributeRow(preset)}
                          className="rounded-md border border-dashed border-slate-300 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:border-slate-500 hover:text-slate-900"
                        >
                          + {preset}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {form.attributes.length > 0 ? (
                    <div className="space-y-2">
                      {form.attributes.map((row) => (
                        <div
                          key={row.key}
                          className="grid grid-cols-12 items-center gap-2"
                        >
                          <div className="col-span-5">
                            <Input
                              value={row.name}
                              onChange={(e) =>
                                updateAttributeRow(
                                  row.key,
                                  "name",
                                  e.target.value,
                                )
                              }
                              placeholder="Параметр (напр. Состав)"
                            />
                          </div>
                          <div className="col-span-6">
                            <Input
                              value={row.value}
                              onChange={(e) =>
                                updateAttributeRow(
                                  row.key,
                                  "value",
                                  e.target.value,
                                )
                              }
                              placeholder="Значение (напр. 100% хлопок)"
                            />
                          </div>
                          <div className="col-span-1 flex justify-end">
                            {canManageProducts ? (
                              <button
                                type="button"
                                onClick={() => removeAttributeRow(row.key)}
                                className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                aria-label="Удалить характеристику"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </section>

            {/* Collapsible Block 6: SEO & URL Handle */}
            <section className="ops-details">
              <button
                type="button"
                aria-expanded={openExtraSections.seo}
                onClick={() => toggleExtraSection("seo")}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-[13.5px] font-semibold text-slate-900 hover:bg-slate-50/80"
              >
                <span>Поисковая выдача (SEO) и адрес страницы</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-slate-400 transition-transform",
                    openExtraSections.seo && "rotate-180",
                  )}
                />
              </button>
              {openExtraSections.seo ? (
                <div className="ops-details-body space-y-3.5 border-t border-slate-200/80">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                    <p className="truncate font-medium text-emerald-800">
                      /s/{activeStore.slug}/products/{previewHandle}
                    </p>
                    <p className="mt-0.5 truncate font-semibold text-slate-900">
                      {form.seoTitle.trim() ||
                        form.title.trim() ||
                        "Название товара"}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-slate-700">
                        Адрес в ссылке (handle)
                      </label>
                      {canManageProducts ? (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({ ...p, handle: slugifyRu(p.title) }))
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-950"
                        >
                          <Sparkles className="h-3 w-3" />
                          Сформировать из названия
                        </button>
                      ) : null}
                    </div>
                    <Input
                      value={form.handle}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          handle: e.target.value.toLowerCase(),
                        }))
                      }
                      placeholder="palto-sherstyanoe-ford (создастся автоматически, если оставить пустым)"
                    />
                  </div>

                  <Input
                    label="SEO-заголовок (Title)"
                    value={form.seoTitle}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, seoTitle: e.target.value }))
                    }
                    placeholder="Купить с доставкой по России"
                  />

                  <Textarea
                    label={`SEO-описание (${form.seoDescription.length}/160)`}
                    rows={2}
                    value={form.seoDescription}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, seoDescription: e.target.value }))
                    }
                    placeholder="Краткое описание для Яндекса и Google"
                  />
                </div>
              ) : null}
            </section>

            {/* Collapsible Block 7: Ozon & Wildberries IDs */}
            <section className="ops-details">
              <button
                type="button"
                aria-expanded={openExtraSections.marketplaces}
                onClick={() => toggleExtraSection("marketplaces")}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-[13.5px] font-semibold text-slate-900 hover:bg-slate-50/80"
              >
                <span>Привязка к Ozon и Wildberries</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-slate-400 transition-transform",
                    openExtraSections.marketplaces && "rotate-180",
                  )}
                />
              </button>
              {openExtraSections.marketplaces ? (
                <div className="ops-details-body grid grid-cols-1 gap-3.5 border-t border-slate-200/80 sm:grid-cols-2">
                  <Input
                    label="Ozon Product ID"
                    value={form.ozonProductId}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, ozonProductId: e.target.value }))
                    }
                    placeholder="102938475"
                  />
                  <Input
                    label="Артикул Ozon (Offer ID)"
                    value={form.ozonOfferId}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, ozonOfferId: e.target.value }))
                    }
                    placeholder="COAT-FJORD-01"
                  />
                  <Input
                    label="Wildberries Артикул (nmId)"
                    value={form.wbNmId}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, wbNmId: e.target.value }))
                    }
                    placeholder="189234567"
                  />
                  <Input
                    label="Артикул продавца WB"
                    value={form.wbVendorCode}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, wbVendorCode: e.target.value }))
                    }
                    placeholder="WB-FJORD-01"
                  />
                </div>
              ) : null}
            </section>
          </fieldset>
        </form>
      </Drawer>
    </div>
  );
}
