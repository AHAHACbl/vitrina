"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  Package,
  RefreshCw,
  Search,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import {
  DELIVERY_MODE_LABELS_RU,
  DELIVERY_PROVIDERS_CATALOG,
  DELIVERY_PROVIDER_LIST,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS_RU,
  PAYMENT_PROVIDERS_CATALOG,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABELS_RU,
  SHIPMENT_STATUS_LABELS_RU,
  formatCountRu,
  formatDateRu,
  formatPhoneRu,
  formatRub,
  type DeliveryMode,
  type DeliveryProviderCode,
  type OrderStatus,
  type PaymentProviderCode,
  type PaymentStatus,
  type ShipmentStatus,
} from "@vitrina/shared";
import { apiGet, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageLoader,
  Select,
  Spinner,
  Tabs,
  useToast,
  type BadgeVariant,
} from "@/components/ui";

interface OrderListItem {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentProvider: PaymentProviderCode;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryProvider: DeliveryProviderCode;
  deliveryMode: DeliveryMode;
  deliveryCity: string;
  deliveryAddress: string;
  deliveryPvzName: string | null;
  totalKopecks: number;
  createdAt: string;
  items: Array<{ id: string; title: string; quantity: number }>;
  latestShipment: {
    id: string;
    trackingNumber: string;
    status: ShipmentStatus;
    providerCode: DeliveryProviderCode;
  } | null;
  shipmentsCount: number;
  receiptsSummary: {
    totalCount: number;
    hasSellReceipt: boolean;
    hasRefundReceipt: boolean;
    latestReceiptId: string | null;
    latestReceiptUrl: string | null;
  };
}

interface OrdersResponse {
  orders: OrderListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  statusCounts: Record<OrderStatus, number>;
}

const ORDER_STATUS_VARIANT: Record<OrderStatus, BadgeVariant> = {
  new: "info",
  confirmed: "brand",
  processing: "warning",
  shipped: "brand",
  delivered: "success",
  cancelled: "danger",
  refunded: "default",
};

const PAYMENT_STATUS_VARIANT: Record<PaymentStatus, BadgeVariant> = {
  pending: "warning",
  waiting_for_capture: "info",
  paid: "success",
  partially_refunded: "warning",
  refunded: "default",
  failed: "danger",
  cancelled: "danger",
};

function parseOrderStatusParam(raw: string | null): string {
  if (raw && (ORDER_STATUSES as readonly string[]).includes(raw)) {
    return raw;
  }
  return "all";
}

function parsePaymentStatusParam(raw: string | null): string {
  if (raw && (PAYMENT_STATUSES as readonly string[]).includes(raw)) {
    return raw;
  }
  return "";
}

function parseDeliveryProviderParam(raw: string | null): string {
  if (raw && DELIVERY_PROVIDER_LIST.some((p) => p.code === raw)) {
    return raw;
  }
  return "";
}

export default function AdminOrdersPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeStore } = useAuth();
  const { toast } = useToast();
  const storeId = activeStore?.id;

  const [statusTab, setStatusTab] = useState<string>(() =>
    parseOrderStatusParam(searchParams.get("status")),
  );
  const [paymentStatus, setPaymentStatus] = useState<string>(() =>
    parsePaymentStatusParam(searchParams.get("paymentStatus")),
  );
  const [deliveryProvider, setDeliveryProvider] = useState<string>(() =>
    parseDeliveryProviderParam(searchParams.get("deliveryProvider")),
  );
  const [searchInput, setSearchInput] = useState(
    () => searchParams.get("search")?.trim() ?? "",
  );
  const [search, setSearch] = useState(
    () => searchParams.get("search")?.trim() ?? "",
  );
  const [page, setPage] = useState(1);

  const [data, setData] = useState<OrdersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedTrackingId, setCopiedTrackingId] = useState<string | null>(null);

  // Sync URL query param updates (e.g. from ⌘K search or dashboard deep links)
  const searchParamsKey = searchParams.toString();
  const prevParamsKeyRef = useRef(searchParamsKey);
  useEffect(() => {
    if (prevParamsKeyRef.current === searchParamsKey) return;
    prevParamsKeyRef.current = searchParamsKey;

    const q = searchParams.get("search")?.trim() ?? "";
    setSearchInput(q);
    setSearch(q);
    setStatusTab(parseOrderStatusParam(searchParams.get("status")));
    setPaymentStatus(parsePaymentStatusParam(searchParams.get("paymentStatus")));
    setDeliveryProvider(
      parseDeliveryProviderParam(searchParams.get("deliveryProvider")),
    );
    setPage(1);
  }, [searchParams, searchParamsKey]);

  // Debounce search input only when diverged
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const timer = window.setTimeout(() => {
      setSearch(trimmed);
      setPage(1);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  const buildFilterParams = useCallback(
    (includePagination: boolean) => {
      const qs = new URLSearchParams();
      if (includePagination) {
        qs.set("page", String(page));
        qs.set("limit", "20");
      }
      if (statusTab !== "all") qs.set("status", statusTab);
      if (paymentStatus) qs.set("paymentStatus", paymentStatus);
      if (deliveryProvider) qs.set("deliveryProvider", deliveryProvider);
      if (search) qs.set("search", search);
      return qs;
    },
    [page, statusTab, paymentStatus, deliveryProvider, search],
  );

  const loadOrders = useCallback(
    async (signal?: AbortSignal) => {
      if (!storeId) return;
      setLoading(true);
      setError(null);
      try {
        const qs = buildFilterParams(true);
        const res = await apiGet<OrdersResponse>(
          `/api/stores/${storeId}/orders?${qs.toString()}`,
          { signal },
        );
        if (signal?.aborted) return;
        setData(res);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить список заказов.",
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [storeId, buildFilterParams],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOrders(controller.signal);
    return () => controller.abort();
  }, [loadOrders]);

  const handleExportCsv = async () => {
    if (!storeId || !activeStore) return;
    setExporting(true);
    try {
      const qs = buildFilterParams(false);
      const csvText = await apiGet<string>(
        `/api/stores/${storeId}/orders/export/csv${qs.toString() ? `?${qs.toString()}` : ""}`,
      );
      const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `vitrina-orders-${activeStore.slug}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success("CSV-файл заказов (1С / Excel) выгружен");
    } catch (err) {
      toast.error(
        "Не удалось экспортировать CSV",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setExporting(false);
    }
  };

  const copyTrackingNumber = async (
    e: React.MouseEvent,
    orderId: string,
    trackingNumber: string,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopiedTrackingId(orderId);
      toast.success(`Трек-номер ${trackingNumber} скопирован`);
      window.setTimeout(() => {
        setCopiedTrackingId((prev) => (prev === orderId ? null : prev));
      }, 2000);
    } catch {
      toast.error("Не удалось скопировать трек-номер");
    }
  };

  const totalAllStatuses = useMemo(() => {
    if (!data?.statusCounts) return 0;
    return Object.values(data.statusCounts).reduce((s, n) => s + n, 0);
  }, [data]);

  const tabItems = useMemo(() => {
    const counts = data?.statusCounts;
    return [
      { id: "all", label: "Все", badge: totalAllStatuses },
      ...ORDER_STATUSES.map((st) => ({
        id: st,
        label: ORDER_STATUS_LABELS_RU[st],
        badge: counts ? counts[st] : 0,
      })),
    ];
  }, [data?.statusCounts, totalAllStatuses]);

  if (!activeStore) return null;

  const orders = data?.orders ?? [];
  const newOrdersCount = data?.statusCounts?.new ?? 0;
  const toPackCount =
    (data?.statusCounts?.confirmed ?? 0) + (data?.statusCounts?.processing ?? 0);

  const hasActiveFilters = Boolean(
    statusTab !== "all" || paymentStatus || deliveryProvider || search,
  );

  const resetAllFilters = () => {
    setStatusTab("all");
    setPaymentStatus("");
    setDeliveryProvider("");
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const rangeStart =
    data && data.total > 0 ? (data.page - 1) * data.limit + 1 : 0;
  const rangeEnd = data ? Math.min(data.page * data.limit, data.total) : 0;

  const renderShipmentCell = (order: OrderListItem) => {
    if (order.latestShipment) {
      const shipmentLabel =
        SHIPMENT_STATUS_LABELS_RU[order.latestShipment.status] ??
        order.latestShipment.status;
      return (
        <div className="mt-1 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
          <Truck className="h-3 w-3 shrink-0 text-slate-500" />
          <span className="font-mono" title={shipmentLabel}>
            {order.latestShipment.trackingNumber}
          </span>
          <button
            type="button"
            onClick={(e) =>
              void copyTrackingNumber(
                e,
                order.id,
                order.latestShipment!.trackingNumber,
              )
            }
            title="Скопировать трек-номер"
            aria-label={`Скопировать трек-номер ${order.latestShipment.trackingNumber}`}
            className="ml-0.5 rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-800"
          >
            {copiedTrackingId === order.id ? (
              <Check className="h-2.5 w-2.5 text-emerald-600" />
            ) : (
              <Copy className="h-2.5 w-2.5" />
            )}
          </button>
        </div>
      );
    }

    if (order.status === "cancelled" || order.status === "refunded") {
      return (
        <p className="mt-1 text-[11px] text-slate-400">Без отправления</p>
      );
    }

    if (
      order.deliveryProvider === "custom_pickup" ||
      order.deliveryMode === "pickup"
    ) {
      return (
        <p className="mt-1 text-[11px] text-slate-500">
          {order.status === "delivered" ? "Выдан покупателю" : "Самовывоз"}
        </p>
      );
    }

    if (order.status === "delivered") {
      return <p className="mt-1 text-[11px] text-emerald-700">Доставлен</p>;
    }

    return (
      <p className="mt-1 text-[11px] font-medium text-amber-700">
        Ждёт отправки
      </p>
    );
  };

  return (
    <div className="ops-page animate-fade-in">
      {/* Header */}
      <div className="ops-header">
        <div className="min-w-0">
          <div className="ops-header-title">
            <h1 className="desk-heading">Заказы</h1>
            {data ? (
              <Badge variant="default" size="md">
                {formatCountRu(totalAllStatuses, ["заказ", "заказа", "заказов"])}
              </Badge>
            ) : null}
            {newOrdersCount > 0 && statusTab !== "new" ? (
              <button
                type="button"
                onClick={() => {
                  setStatusTab("new");
                  setPage(1);
                }}
                className="desk-badge transition-opacity hover:opacity-85"
              >
                Новых: {newOrdersCount}
              </button>
            ) : null}
            {toPackCount > 0 &&
            statusTab !== "confirmed" &&
            statusTab !== "processing" ? (
              <button
                type="button"
                onClick={() => {
                  setStatusTab(
                    (data?.statusCounts?.confirmed ?? 0) > 0
                      ? "confirmed"
                      : "processing",
                  );
                  setPage(1);
                }}
                className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100/70"
              >
                К сборке: {toPackCount}
              </button>
            ) : null}
          </div>
          <p className="desk-lede">
            Проверяйте оплату и чеки 54-ФЗ, передавайте заказы в сборку и оформляйте доставку.
          </p>
        </div>

        <div className="ops-header-actions">
          <button
            type="button"
            className="desk-btn"
            aria-label="Обновить список заказов"
            disabled={loading}
            onClick={() => void loadOrders()}
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            <span className="hidden sm:inline">Обновить</span>
          </button>

          <Button
            variant="outline"
            size="sm"
            loading={exporting}
            onClick={() => void handleExportCsv()}
            leftIcon={<Download className="h-4 w-4" />}
            className="shrink-0"
          >
            Скачать CSV
          </Button>
        </div>
      </div>

      {/* Unified Orders Index Card */}
      <Card className="ops-index">
        {/* Status Tabs */}
        <div className="ops-tabs-bar">
          <Tabs
            value={statusTab}
            onChange={(id) => {
              setStatusTab(id);
              setPage(1);
            }}
            items={tabItems}
          />
          {loading && data ? (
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
                placeholder="Номер заказа, ФИО, телефон, e-mail или город..."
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
                      aria-label="Очистить поиск"
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : null
                }
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:col-span-7">
              <Select
                aria-label="Статус оплаты"
                value={paymentStatus}
                onChange={(e) => {
                  setPaymentStatus(e.target.value);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "Любой статус оплаты" },
                  ...PAYMENT_STATUSES.map((st) => ({
                    value: st,
                    label: PAYMENT_STATUS_LABELS_RU[st],
                  })),
                ]}
              />

              <Select
                aria-label="Служба доставки"
                value={deliveryProvider}
                onChange={(e) => {
                  setDeliveryProvider(e.target.value);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "Все службы доставки РФ" },
                  ...DELIVERY_PROVIDER_LIST.map((p) => ({
                    value: p.code,
                    label: p.shortName,
                  })),
                ]}
              />
            </div>
          </div>

          {hasActiveFilters ? (
            <div className="ops-meta-row">
              <div className="ops-chips">
                {statusTab !== "all" ? (
                  <span className="ops-chip">
                    Статус: {ORDER_STATUS_LABELS_RU[statusTab as OrderStatus]}
                    <button
                      type="button"
                      aria-label="Сбросить статус заказа"
                      onClick={() => {
                        setStatusTab("all");
                        setPage(1);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ) : null}
                {paymentStatus ? (
                  <span className="ops-chip">
                    Оплата:{" "}
                    {PAYMENT_STATUS_LABELS_RU[paymentStatus as PaymentStatus]}
                    <button
                      type="button"
                      aria-label="Сбросить статус оплаты"
                      onClick={() => {
                        setPaymentStatus("");
                        setPage(1);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ) : null}
                {deliveryProvider ? (
                  <span className="ops-chip">
                    Доставка:{" "}
                    {DELIVERY_PROVIDERS_CATALOG[
                      deliveryProvider as DeliveryProviderCode
                    ]?.shortName ?? deliveryProvider}
                    <button
                      type="button"
                      aria-label="Сбросить службу доставки"
                      onClick={() => {
                        setDeliveryProvider("");
                        setPage(1);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ) : null}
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
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs font-semibold text-slate-700 underline underline-offset-2 hover:text-slate-950"
                >
                  Сбросить всё
                </button>
              </div>
              {data ? (
                <span>
                  Найдено:{" "}
                  {formatCountRu(data.total, ["заказ", "заказа", "заказов"])}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Orders List Body */}
        {loading && !data ? (
          <PageLoader label="Загружаем заказы..." />
        ) : error ? (
          <div className="p-6">
            <EmptyState
              title="Ошибка загрузки заказов"
              description={error}
              action={<Button onClick={() => void loadOrders()}>Повторить</Button>}
            />
          </div>
        ) : orders.length === 0 ? (
          <div className="p-6">
            {hasActiveFilters ? (
              <EmptyState
                icon={<Search className="h-6 w-6" />}
                title="По выбранным фильтрам заказы не найдены"
                description="Попробуйте переключить вкладку статуса или сбросить условия фильтрации."
                action={
                  <Button variant="outline" onClick={resetAllFilters}>
                    Сбросить фильтры
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={<ShoppingBag className="h-6 w-6" />}
                title="Заказов пока нет"
                description="Когда покупатель оформит заказ на витрине, он сразу появится здесь для подтверждения, печати этикетки и отправки."
                action={
                  <a
                    href={`/s/${activeStore.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="desk-btn"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Открыть витрину
                  </a>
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
                    <th className="px-5 py-3">Заказ</th>
                    <th className="px-4 py-3">Покупатель</th>
                    <th className="px-4 py-3">Оплата и 54-ФЗ</th>
                    <th className="px-4 py-3">Доставка / Трек</th>
                    <th className="px-4 py-3">Статус</th>
                    <th className="px-5 py-3 text-right">Сумма</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((order) => {
                    const carrierMeta =
                      DELIVERY_PROVIDERS_CATALOG[order.deliveryProvider];
                    const paymentMeta =
                      PAYMENT_PROVIDERS_CATALOG[order.paymentProvider];
                    const totalUnits = order.items.reduce(
                      (s, i) => s + i.quantity,
                      0,
                    );
                    const firstItemTitle = order.items[0]?.title;

                    return (
                      <tr
                        key={order.id}
                        onClick={() => router.push(`/admin/orders/${order.id}`)}
                        className="cursor-pointer transition-colors"
                      >
                        <td className="px-5 py-3.5 max-w-[240px]">
                          <Link
                            href={`/admin/orders/${order.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="font-mono text-sm font-bold text-slate-900 hover:underline"
                          >
                            {order.orderNumber}
                          </Link>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {formatDateRu(order.createdAt, {
                              short: true,
                              withTime: true,
                            })}
                          </p>
                          <p
                            className="mt-0.5 truncate text-[11px] text-slate-500"
                            title={order.items
                              .map((i) => `${i.title} ×${i.quantity}`)
                              .join(", ")}
                          >
                            <Package className="mr-1 inline h-3 w-3 align-[-2px] text-slate-400" />
                            {formatCountRu(totalUnits, [
                              "товар",
                              "товара",
                              "товаров",
                            ])}
                            {firstItemTitle ? ` · ${firstItemTitle}` : ""}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-900">
                            {order.customerName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatPhoneRu(order.customerPhone)}
                          </p>
                          <p className="text-xs text-slate-400">
                            {order.deliveryCity}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex flex-col items-start gap-1">
                            <Badge
                              variant={PAYMENT_STATUS_VARIANT[order.paymentStatus]}
                              dot
                            >
                              {PAYMENT_STATUS_LABELS_RU[order.paymentStatus] ??
                                order.paymentStatus}
                            </Badge>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                              <span>
                                {paymentMeta?.shortName ?? order.paymentProvider}
                              </span>
                              {order.receiptsSummary.hasRefundReceipt ? (
                                <span
                                  title="Чек возврата 54-ФЗ сформирован"
                                  className="inline-flex items-center gap-0.5 font-semibold text-amber-700"
                                >
                                  · <FileCheck2 className="h-3 w-3" /> Возврат 54-ФЗ
                                </span>
                              ) : order.receiptsSummary.hasSellReceipt ? (
                                <span
                                  title="Чек 54-ФЗ сформирован"
                                  className="inline-flex items-center gap-0.5 font-semibold text-emerald-700"
                                >
                                  · <FileCheck2 className="h-3 w-3" /> 54-ФЗ
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{
                                backgroundColor:
                                  carrierMeta?.badgeColor ?? "#64748B",
                              }}
                            />
                            <span>
                              {carrierMeta?.shortName ?? order.deliveryProvider}
                            </span>
                            <span className="font-normal text-slate-500">
                              ·{" "}
                              {DELIVERY_MODE_LABELS_RU[order.deliveryMode] ??
                                order.deliveryMode}
                            </span>
                          </div>
                          {renderShipmentCell(order)}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <Badge variant={ORDER_STATUS_VARIANT[order.status]}>
                            {ORDER_STATUS_LABELS_RU[order.status] ?? order.status}
                          </Badge>
                        </td>

                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <span className="text-sm font-bold text-slate-900 tabular-nums">
                            {formatRub(order.totalKopecks)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards (< 768px) */}
            <div className="ops-mobile-list">
              {orders.map((order) => {
                const carrierMeta =
                  DELIVERY_PROVIDERS_CATALOG[order.deliveryProvider];
                const paymentMeta =
                  PAYMENT_PROVIDERS_CATALOG[order.paymentProvider];
                const totalUnits = order.items.reduce(
                  (s, i) => s + i.quantity,
                  0,
                );
                const firstItemTitle = order.items[0]?.title;

                return (
                  <div
                    key={order.id}
                    onClick={() => router.push(`/admin/orders/${order.id}`)}
                    className="ops-mobile-card cursor-pointer hover:bg-slate-50/70"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Link
                          href={`/admin/orders/${order.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-mono text-sm font-bold text-slate-900 hover:underline"
                        >
                          {order.orderNumber}
                        </Link>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDateRu(order.createdAt, {
                            short: true,
                            withTime: true,
                          })}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatRub(order.totalKopecks)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={ORDER_STATUS_VARIANT[order.status]}>
                        {ORDER_STATUS_LABELS_RU[order.status] ?? order.status}
                      </Badge>
                      <Badge
                        variant={PAYMENT_STATUS_VARIANT[order.paymentStatus]}
                        dot
                      >
                        {PAYMENT_STATUS_LABELS_RU[order.paymentStatus] ??
                          order.paymentStatus}
                      </Badge>
                      {order.receiptsSummary.hasRefundReceipt ? (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-700">
                          <FileCheck2 className="h-3 w-3" /> Возврат 54-ФЗ
                        </span>
                      ) : order.receiptsSummary.hasSellReceipt ? (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700">
                          <FileCheck2 className="h-3 w-3" /> 54-ФЗ
                        </span>
                      ) : null}
                    </div>

                    <div className="text-xs text-slate-600 space-y-0.5">
                      <p className="font-semibold text-slate-900">
                        {order.customerName}
                        <span className="font-normal text-slate-500">
                          {" "}
                          · {order.deliveryCity} ·{" "}
                          {formatPhoneRu(order.customerPhone)}
                        </span>
                      </p>
                      <p className="truncate text-slate-500">
                        {formatCountRu(totalUnits, [
                          "товар",
                          "товара",
                          "товаров",
                        ])}
                        {firstItemTitle ? ` · ${firstItemTitle}` : ""} ·{" "}
                        {paymentMeta?.shortName ?? order.paymentProvider}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-800">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              carrierMeta?.badgeColor ?? "#64748B",
                          }}
                        />
                        <span>
                          {carrierMeta?.shortName ?? order.deliveryProvider}
                        </span>
                        <span className="text-slate-400">
                          ({DELIVERY_MODE_LABELS_RU[order.deliveryMode] ??
                            order.deliveryMode})
                        </span>
                      </div>
                      {renderShipmentCell(order)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Footer */}
            {data && (data.totalPages > 1 || data.total > 0) ? (
              <div className="ops-pagination">
                <span>
                  Показано{" "}
                  <strong className="font-semibold text-slate-800">
                    {rangeStart}–{rangeEnd}
                  </strong>{" "}
                  из{" "}
                  <strong className="font-semibold text-slate-800">
                    {data.total}
                  </strong>
                </span>
                {data.totalPages > 1 ? (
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
                      {data.page} / {data.totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= data.totalPages || loading}
                      onClick={() =>
                        setPage((p) => Math.min(data.totalPages, p + 1))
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
    </div>
  );
}
