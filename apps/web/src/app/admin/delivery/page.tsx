"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Printer,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Store,
  Truck,
} from "lucide-react";
import {
  DELIVERY_MODE_LABELS_RU,
  DELIVERY_PROVIDERS_CATALOG,
  formatDateRu,
  formatRub,
  RUSSIAN_CITIES,
  SHIPMENT_STATUS_LABELS_RU,
  type DeliveryMode,
  type DeliveryProviderCode,
  type DeliveryProviderMeta,
  type DeliveryTariff,
  type PickupPoint,
  type ShipmentStatus,
} from "@vitrina/shared";
import { ApiError, apiGet, apiPost, apiPut, getApiBaseUrl } from "@/lib/api";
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
// Types matching apps/api/src/modules/delivery/service.ts
// ============================================================================

interface DeliveryConfigSettings {
  enabledModes?: DeliveryMode[];
  pickupAddress?: string;
  pickupHours?: string;
}

interface MergedDeliveryProviderView {
  providerCode: DeliveryProviderCode;
  displayName: string;
  isEnabled: boolean;
  isSandbox: boolean;
  hasCredentials: boolean;
  credentialsMask: string | null;
  maskedCredentials: Record<string, string>;
  senderCity: string;
  senderAddress: string | null;
  freeShippingFromKopecks: number | null;
  handlingFeeKopecks: number;
  etaOffsetDays: number;
  settings: DeliveryConfigSettings;
  meta: DeliveryProviderMeta;
  updatedAt: string | null;
}

interface QuoteResponse {
  fromCity: string;
  toCity: string;
  weightGrams: number;
  tariffs: DeliveryTariff[];
}

interface PvzResponse {
  city: string;
  points: PickupPoint[];
  total: number;
}

interface StoreShipmentItem {
  id: string;
  storeId: string;
  orderId: string;
  providerCode: DeliveryProviderCode;
  mode: DeliveryMode;
  status: ShipmentStatus;
  trackingNumber: string;
  tariffCode: string | null;
  tariffName: string | null;
  pvzCode: string | null;
  pvzAddress: string | null;
  recipientCity: string;
  recipientAddress: string;
  weightGrams: number;
  deliveryCostKopecks: number;
  estimatedDeliveryAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  orderTotalKopecks: number;
  statusLabel: string;
  providerName: string;
}

// ============================================================================
// Authenticated HTML Document Opener (Bearer + Cookies -> Blob URL)
// ============================================================================

async function openAuthenticatedHtmlDocument(
  path: string,
  fallbackFilename: string,
): Promise<void> {
  const baseUrl = getApiBaseUrl();
  const url = path.startsWith("http")
    ? path
    : `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;

  if (new URL(url).origin !== new URL(baseUrl).origin)
    throw new Error("Неверный адрес документа");
  const response = await fetch(url, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "text/html,application/xhtml+xml",
    },
  });

  if (!response.ok) {
    let message = `Не удалось загрузить документ (${response.status}).`;
    try {
      const payload = (await response.json()) as {
        error?: string;
        message?: string;
      };
      message = payload.error ?? payload.message ?? message;
    } catch {
      // Keep default error
    }
    throw new Error(message);
  }

  const html = await response.text();
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const blobUrl = URL.createObjectURL(blob);
  const popup = window.open(blobUrl, "_blank");
  if (!popup) {
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = `${fallbackFilename}.html`;
    link.click();
  }
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}

function getShipmentStatusVariant(status: ShipmentStatus): BadgeVariant {
  switch (status) {
    case "delivered":
      return "success";
    case "arrived_at_pvz":
    case "out_for_delivery":
      return "brand";
    case "in_transit":
      return "info";
    case "awaiting_pickup":
    case "created":
      return "warning";
    case "cancelled":
    case "failed":
    case "returned":
      return "danger";
    default:
      return "default";
  }
}

const TERMINAL_STATUSES: ReadonlySet<ShipmentStatus> = new Set([
  "delivered",
  "returned",
  "cancelled",
  "failed",
]);

function formatEtaRange(min: number, max: number): string {
  if (min === 0 && max === 0) return "Сегодня";
  if (min === max) return `${min} дн.`;
  return `${min}–${max} дн.`;
}

// ============================================================================
// Page Component
// ============================================================================

export default function AdminDeliveryPage() {
  const { activeStore, loading: authLoading } = useAuth();
  const toast = useToast();
  const storeId = activeStore?.id ?? null;

  const [activeTab, setActiveTab] = useState<string>("providers");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [providers, setProviders] = useState<MergedDeliveryProviderView[]>([]);
  const [shipments, setShipments] = useState<StoreShipmentItem[]>([]);
  const [togglingProvider, setTogglingProvider] = useState<string | null>(null);

  // Provider Config Modal
  const [editingProvider, setEditingProvider] =
    useState<MergedDeliveryProviderView | null>(null);
  const [cfgEnabled, setCfgEnabled] = useState(true);
  const [cfgSandbox, setCfgSandbox] = useState(true);
  const [cfgSenderCity, setCfgSenderCity] = useState("Москва");
  const [cfgSenderAddress, setCfgSenderAddress] = useState("");
  const [cfgFreeFromRub, setCfgFreeFromRub] = useState("");
  const [cfgHandlingRub, setCfgHandlingRub] = useState("0");
  const [cfgEtaOffset, setCfgEtaOffset] = useState("0");
  const [cfgPickupAddress, setCfgPickupAddress] = useState("");
  const [cfgPickupHours, setCfgPickupHours] = useState("");
  const [cfgEnabledModes, setCfgEnabledModes] = useState<DeliveryMode[]>([]);
  const [cfgCredentials, setCfgCredentials] = useState<Record<string, string>>(
    {},
  );
  const [savingConfig, setSavingConfig] = useState(false);

  // Calculator & PVZ State
  const [calcCity, setCalcCity] = useState("Санкт-Петербург");
  const [calcWeightGrams, setCalcWeightGrams] = useState("850");
  const [calcSubtotalRub, setCalcSubtotalRub] = useState("4500");
  const [calcLoading, setCalcLoading] = useState(false);
  const [quoteData, setQuoteData] = useState<QuoteResponse | null>(null);
  const [pvzPoints, setPvzPoints] = useState<PickupPoint[]>([]);
  const [pvzSearch, setPvzSearch] = useState("");
  const [pvzProviderFilter, setPvzProviderFilter] = useState<string>("all");

  // Shipments Actions State
  const [shipmentSearch, setShipmentSearch] = useState("");
  const [shipmentStatusFilter, setShipmentStatusFilter] =
    useState<string>("all");
  const [printingId, setPrintingId] = useState<string | null>(null);
  const [advancingId, setAdvancingId] = useState<string | null>(null);

  const loadAll = useCallback(
    async (silent = false) => {
      if (!storeId) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const [provData, shipData] = await Promise.all([
          apiGet<{ providers: MergedDeliveryProviderView[] }>(
            `/api/stores/${storeId}/delivery/providers`,
          ),
          apiGet<{ shipments: StoreShipmentItem[] }>(
            `/api/stores/${storeId}/shipments`,
          ),
        ]);
        setProviders(provData.providers);
        setShipments(shipData.shipments);
      } catch (err) {
        toast.error(
          "Ошибка загрузки доставки",
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить перевозчиков.",
        );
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

  // Run calculator once when opening calculator tab if empty
  const runCalculator = useCallback(
    async (cityOverride?: string) => {
      if (!storeId) return;
      const city = cityOverride ?? calcCity;
      const weight = Math.max(50, Math.round(Number(calcWeightGrams) || 700));
      const subtotalKopecks = Math.max(
        0,
        Math.round((Number(calcSubtotalRub) || 0) * 100),
      );

      setCalcLoading(true);
      try {
        const [quoteRes, pvzRes] = await Promise.all([
          apiPost<QuoteResponse>(`/api/stores/${storeId}/delivery/quote`, {
            toCity: city,
            weightGrams: weight,
            subtotalKopecks,
          }),
          apiGet<PvzResponse>(
            `/api/stores/${storeId}/delivery/pvz?city=${encodeURIComponent(city)}`,
          ),
        ]);
        setQuoteData(quoteRes);
        setPvzPoints(pvzRes.points);
      } catch (err) {
        toast.error(
          "Ошибка расчёта доставки",
          err instanceof ApiError
            ? err.message
            : "Проверьте параметры расчёта.",
        );
      } finally {
        setCalcLoading(false);
      }
    },
    [storeId, calcCity, calcWeightGrams, calcSubtotalRub, toast],
  );

  useEffect(() => {
    if (activeTab === "calculator" && storeId && !quoteData && !calcLoading) {
      void runCalculator();
    }
  }, [activeTab, storeId, quoteData, calcLoading, runCalculator]);

  function openProviderModal(provider: MergedDeliveryProviderView) {
    setEditingProvider(provider);
    setCfgEnabled(provider.isEnabled);
    setCfgSandbox(provider.isSandbox);
    setCfgSenderCity(provider.senderCity || activeStore?.city || "Москва");
    setCfgSenderAddress(provider.senderAddress ?? "");
    setCfgFreeFromRub(
      provider.freeShippingFromKopecks !== null
        ? String(Math.round(provider.freeShippingFromKopecks / 100))
        : "",
    );
    setCfgHandlingRub(String(Math.round(provider.handlingFeeKopecks / 100)));
    setCfgEtaOffset(String(provider.etaOffsetDays));
    setCfgPickupAddress(provider.settings?.pickupAddress ?? "");
    setCfgPickupHours(provider.settings?.pickupHours ?? "");
    setCfgEnabledModes(
      provider.settings?.enabledModes &&
        provider.settings.enabledModes.length > 0
        ? [...provider.settings.enabledModes]
        : [...provider.meta.supportedModes],
    );
    setCfgCredentials({});
  }

  async function handleQuickToggleProvider(
    provider: MergedDeliveryProviderView,
  ) {
    if (!storeId) return;
    setTogglingProvider(provider.providerCode);
    try {
      await apiPut(
        `/api/stores/${storeId}/delivery/providers/${provider.providerCode}`,
        {
          displayName: provider.displayName,
          isEnabled: !provider.isEnabled,
          isSandbox: provider.isSandbox,
          senderCity: provider.senderCity || "Москва",
          senderAddress: provider.senderAddress,
          freeShippingFromKopecks: provider.freeShippingFromKopecks,
          handlingFeeKopecks: provider.handlingFeeKopecks,
          etaOffsetDays: provider.etaOffsetDays,
          settings: provider.settings ?? {},
        },
      );
      toast.success(
        !provider.isEnabled
          ? `${provider.meta.shortName} включена`
          : `${provider.meta.shortName} отключена`,
      );
      await loadAll(true);
    } catch (err) {
      toast.error(
        "Не удалось изменить статус",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setTogglingProvider(null);
    }
  }

  async function handleSaveProviderConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!storeId || !editingProvider) return;
    setSavingConfig(true);
    try {
      const cleanedCreds: Record<string, string> = {};
      for (const [k, v] of Object.entries(cfgCredentials)) {
        if (v.trim().length > 0) {
          cleanedCreds[k] = v.trim();
        }
      }

      const freeFromKopecks =
        cfgFreeFromRub.trim().length > 0
          ? Math.max(0, Math.round(Number(cfgFreeFromRub) * 100))
          : null;
      const handlingFeeKopecks = Math.max(
        0,
        Math.round((Number(cfgHandlingRub) || 0) * 100),
      );
      const etaOffsetDays = Math.max(
        0,
        Math.min(14, Math.round(Number(cfgEtaOffset) || 0)),
      );

      await apiPut(
        `/api/stores/${storeId}/delivery/providers/${editingProvider.providerCode}`,
        {
          isEnabled: cfgEnabled,
          isSandbox: editingProvider.meta.supportsSandbox ? cfgSandbox : false,
          ...(Object.keys(cleanedCreds).length > 0
            ? { credentials: cleanedCreds }
            : {}),
          senderCity: cfgSenderCity,
          senderAddress: cfgSenderAddress.trim() || null,
          freeShippingFromKopecks: freeFromKopecks,
          handlingFeeKopecks,
          etaOffsetDays,
          settings: {
            enabledModes:
              cfgEnabledModes.length > 0
                ? cfgEnabledModes
                : [...editingProvider.meta.supportedModes],
            ...(editingProvider.providerCode === "custom_pickup"
              ? {
                  pickupAddress: cfgPickupAddress.trim(),
                  pickupHours: cfgPickupHours.trim(),
                }
              : {}),
          },
        },
      );
      toast.success(
        `Настройки «${editingProvider.meta.shortName}» сохранены`,
        "Тарифы на витрине обновлены мгновенно.",
      );
      setEditingProvider(null);
      await loadAll(true);
    } catch (err) {
      toast.error(
        "Ошибка сохранения настроек",
        err instanceof ApiError ? err.message : "Проверьте введённые поля.",
      );
    } finally {
      setSavingConfig(false);
    }
  }

  async function handlePrintLabel(shipment: StoreShipmentItem) {
    if (!storeId) return;
    setPrintingId(shipment.id);
    try {
      await openAuthenticatedHtmlDocument(
        `/api/stores/${storeId}/shipments/${shipment.id}/label`,
        `label-${shipment.trackingNumber}`,
      );
    } catch (err) {
      toast.error(
        "Не удалось открыть этикетку",
        err instanceof Error ? err.message : "Попробуйте снова.",
      );
    } finally {
      setPrintingId(null);
    }
  }

  async function handleAdvanceStatus(shipment: StoreShipmentItem) {
    if (!storeId) return;
    setAdvancingId(shipment.id);
    try {
      const res = await apiPost<{ statusLabel: string }>(
        `/api/stores/${storeId}/shipments/${shipment.id}/advance-status`,
        {},
      );
      toast.success(
        `Статус отправления ${shipment.trackingNumber} обновлён`,
        `Новый статус: ${res.statusLabel}`,
      );
      await loadAll(true);
    } catch (err) {
      toast.error(
        "Не удалось обновить статус",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setAdvancingId(null);
    }
  }

  const enabledCount = useMemo(
    () => providers.filter((p) => p.isEnabled).length,
    [providers],
  );
  const inTransitCount = useMemo(
    () =>
      shipments.filter(
        (s) =>
          s.status === "in_transit" ||
          s.status === "arrived_at_pvz" ||
          s.status === "out_for_delivery",
      ).length,
    [shipments],
  );
  const deliveredCount = useMemo(
    () => shipments.filter((s) => s.status === "delivered").length,
    [shipments],
  );

  const filteredPvz = useMemo(() => {
    const q = pvzSearch.trim().toLowerCase();
    return pvzPoints.filter((pt) => {
      if (
        pvzProviderFilter !== "all" &&
        pt.providerCode !== pvzProviderFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        pt.name.toLowerCase().includes(q) ||
        pt.address.toLowerCase().includes(q) ||
        pt.code.toLowerCase().includes(q)
      );
    });
  }, [pvzPoints, pvzSearch, pvzProviderFilter]);

  const filteredShipments = useMemo(() => {
    const q = shipmentSearch.trim().toLowerCase();
    return shipments.filter((s) => {
      if (shipmentStatusFilter !== "all" && s.status !== shipmentStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.trackingNumber.toLowerCase().includes(q) ||
        s.orderNumber.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.recipientCity.toLowerCase().includes(q)
      );
    });
  }, [shipments, shipmentSearch, shipmentStatusFilter]);

  if (authLoading || loading) {
    return <PageLoader label="Загрузка служб доставки РФ..." />;
  }

  if (!activeStore) {
    return (
      <EmptyState
        icon={<Truck className="h-6 w-6" />}
        title="Магазин не выбран"
        description="Выберите магазин для настройки служб доставки и отслеживания отправлений."
      />
    );
  }

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="desk-heading">Доставка</h1>
          </div>
          <p className="desk-lede">
            Подключите перевозчика или укажите адрес самовывоза.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          loading={refreshing}
          onClick={() => void loadAll(true)}
          leftIcon={<RefreshCw className="h-4 w-4" />}
        >
          Обновить
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Активные перевозчики"
          value={`${enabledCount} из ${providers.length}`}
          subtitle="Доступны покупателям при оформлении заказа"
          delta={enabledCount > 0 ? "Работает" : "Отключено"}
          deltaType={enabledCount > 0 ? "positive" : "negative"}
          icon={<Truck className="h-4 w-4" />}
        />
        <StatCard
          title="Отправления в пути / в ПВЗ"
          value={inTransitCount}
          subtitle={`Всего оформлено отправлений: ${shipments.length}`}
          icon={<Package className="h-4 w-4" />}
        />
        <StatCard
          title="Успешно вручено"
          value={deliveredCount}
          subtitle="Автоматически синхронизировано со статусом заказа"
          deltaType="positive"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </div>

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        items={[
          {
            id: "providers",
            label: "Перевозчики",
            badge: enabledCount,
            icon: <Truck className="h-4 w-4" />,
          },
          {
            id: "calculator",
            label: "Калькулятор и ПВЗ",
            icon: <Calculator className="h-4 w-4" />,
          },
          {
            id: "shipments",
            label: "Отправления",
            badge: shipments.length,
            icon: <Package className="h-4 w-4" />,
          },
        ]}
      />

      {/* ==================================================================== */}
      {/* TAB 1: PROVIDERS (7 CARRIERS) */}
      {/* ==================================================================== */}
      {activeTab === "providers" ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {providers.map((provider) => (
            <Card
              key={provider.providerCode}
              hoverable
              className={cn(
                "flex flex-col justify-between transition-all",
                !provider.isEnabled && "opacity-80 bg-slate-50/40",
              )}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3.5 w-3.5 rounded-full shrink-0 ring-4 ring-slate-100"
                      style={{ backgroundColor: provider.meta.badgeColor }}
                    />
                    <CardTitle className="truncate">
                      {provider.meta.shortName}
                    </CardTitle>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={provider.isEnabled}
                    disabled={togglingProvider === provider.providerCode}
                    onClick={() => void handleQuickToggleProvider(provider)}
                    className={cn(
                      "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-50",
                      provider.isEnabled ? "bg-emerald-500" : "bg-slate-200",
                    )}
                    title={
                      provider.isEnabled
                        ? "Отключить службу"
                        : "Включить службу"
                    }
                  >
                    <span
                      className={cn(
                        "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition",
                        provider.isEnabled ? "translate-x-5" : "translate-x-0",
                      )}
                    />
                  </button>
                </div>
                <CardDescription className="text-xs leading-relaxed pt-1">
                  {provider.meta.description}
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-4 pb-4 space-y-3.5 flex-1">
                <div className="flex flex-wrap gap-1.5">
                  {provider.meta.supportsSandbox ? (
                    <Badge
                      variant={provider.isSandbox ? "warning" : "success"}
                      dot
                    >
                      {provider.isSandbox ? "Песочница" : "Боевой режим"}
                    </Badge>
                  ) : (
                    <Badge variant="brand">Собственная точка</Badge>
                  )}
                  {provider.meta.supportsCod ? (
                    <Badge variant="default">Наложенный платёж</Badge>
                  ) : null}
                  {provider.meta.supportsFitting ? (
                    <Badge variant="info">Примерка</Badge>
                  ) : null}
                </div>

                {/* Supported modes */}
                <div className="space-y-1">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Режимы доставки
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(provider.settings?.enabledModes?.length
                      ? provider.settings.enabledModes
                      : provider.meta.supportedModes
                    ).map((mode) => (
                      <span
                        key={mode}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                      >
                        {DELIVERY_MODE_LABELS_RU[mode]}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Key config summary */}
                <div className="rounded-xl bg-slate-50/80 border border-slate-100 p-3 text-xs space-y-1.5 text-slate-600">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Город отгрузки</span>
                    <span className="font-medium text-slate-800">
                      {provider.senderCity}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Бесплатно от</span>
                    <span className="font-medium text-slate-800 tabular-nums">
                      {provider.freeShippingFromKopecks !== null
                        ? formatRub(provider.freeShippingFromKopecks)
                        : "По настройкам магазина"}
                    </span>
                  </div>
                  {provider.providerCode === "custom_pickup" &&
                  provider.settings?.pickupAddress ? (
                    <div className="pt-1 border-t border-slate-200/70 text-[11px] text-slate-600">
                      <span className="font-medium text-slate-800">
                        Шоурум:
                      </span>{" "}
                      {provider.settings.pickupAddress}
                    </div>
                  ) : null}
                  {provider.credentialsMask ? (
                    <div className="pt-1 border-t border-slate-200/70 font-mono text-[11px] text-slate-500 truncate">
                      {provider.credentialsMask}
                    </div>
                  ) : null}
                </div>
              </CardContent>

              <CardFooter>
                <span className="text-xs text-slate-400">
                  {provider.isEnabled
                    ? "Активен на чекауте"
                    : "Скрыт на чекауте"}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openProviderModal(provider)}
                  leftIcon={<Settings2 className="h-3.5 w-3.5" />}
                >
                  Настроить
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : null}

      {/* ==================================================================== */}
      {/* TAB 2: CALCULATOR & PVZ */}
      {/* ==================================================================== */}
      {activeTab === "calculator" ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Интерактивный калькулятор тарифов и ПВЗ</CardTitle>
              <CardDescription>
                Проверьте реальную стоимость, сроки и точки выдачи всех
                подключённых перевозчиков для любого города РФ.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runCalculator();
                }}
                className="grid grid-cols-1 gap-4 sm:grid-cols-4 items-end"
              >
                <Select
                  label="Город получателя"
                  value={calcCity}
                  onChange={(e) => setCalcCity(e.target.value)}
                  className="truncate pr-10"
                  options={RUSSIAN_CITIES.map((c) => ({
                    value: c.name,
                    label: `${c.name} (${c.region})`,
                  }))}
                />
                <Input
                  label="Вес посылки, г"
                  type="number"
                  min={50}
                  max={200000}
                  value={calcWeightGrams}
                  onChange={(e) => setCalcWeightGrams(e.target.value)}
                />
                <Input
                  label="Сумма заказа, ₽"
                  type="number"
                  min={0}
                  value={calcSubtotalRub}
                  onChange={(e) => setCalcSubtotalRub(e.target.value)}
                  hint="Учитывается для порога бесплатной доставки"
                />
                <Button
                  type="submit"
                  loading={calcLoading}
                  className="sm:mb-5"
                  leftIcon={<Calculator className="h-4 w-4" />}
                >
                  Рассчитать
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Tariffs Comparison Table */}
          {quoteData ? (
            <Card className="min-w-0 overflow-hidden">
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>
                    Тарифы: {quoteData.fromCity} → {quoteData.toCity}
                  </CardTitle>
                  <CardDescription>
                    Вес: {quoteData.weightGrams} г · найдено вариантов:{" "}
                    {quoteData.tariffs.length}
                  </CardDescription>
                </div>
                <Badge variant="info">Сортировка по цене</Badge>
              </CardHeader>
              <CardContent className="p-0 min-w-0">
                {quoteData.tariffs.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      title="Нет доступных тарифов"
                      description="Включите хотя бы одного перевозчика во вкладке «Перевозчики»."
                    />
                  </div>
                ) : (
                  <div className="w-full overflow-x-auto">
                    <table className="w-full min-w-[680px] divide-y divide-slate-200 text-sm">
                      <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-6 py-3 text-left font-semibold">
                            Перевозчик
                          </th>
                          <th className="px-4 py-3 text-left font-semibold">
                            Тариф
                          </th>
                          <th className="px-4 py-3 text-left font-semibold">
                            Режим
                          </th>
                          <th className="px-4 py-3 text-left font-semibold">
                            Срок
                          </th>
                          <th className="px-4 py-3 text-left font-semibold">
                            Опции
                          </th>
                          <th className="px-6 py-3 text-right font-semibold">
                            Стоимость
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {quoteData.tariffs.map((t) => {
                          const meta =
                            DELIVERY_PROVIDERS_CATALOG[t.providerCode];
                          return (
                            <tr
                              key={`${t.providerCode}-${t.tariffCode}`}
                              className="hover:bg-slate-50/70"
                            >
                              <td className="px-6 py-3.5 whitespace-nowrap">
                                <div className="flex items-center gap-2 font-medium text-slate-900">
                                  <span
                                    className="h-2.5 w-2.5 rounded-full shrink-0"
                                    style={{
                                      backgroundColor:
                                        meta?.badgeColor ?? "#64748b",
                                    }}
                                  />
                                  {t.providerName}
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="font-medium text-slate-800">
                                  {t.tariffName}
                                </div>
                                <div className="font-mono text-[11px] text-slate-400">
                                  {t.tariffCode}
                                </div>
                              </td>
                              <td className="px-4 py-3.5 whitespace-nowrap">
                                <Badge variant="default">
                                  {DELIVERY_MODE_LABELS_RU[t.mode]}
                                </Badge>
                              </td>
                              <td className="px-4 py-3.5 whitespace-nowrap text-slate-600 tabular-nums">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                                  {formatEtaRange(t.etaMinDays, t.etaMaxDays)}
                                </span>
                              </td>
                              <td className="px-4 py-3.5 whitespace-nowrap">
                                <div className="flex gap-1.5">
                                  {t.codSupported ? (
                                    <Badge variant="default">Налож.</Badge>
                                  ) : null}
                                  {t.fittingSupported ? (
                                    <Badge variant="info">Примерка</Badge>
                                  ) : null}
                                </div>
                              </td>
                              <td className="px-6 py-3.5 whitespace-nowrap text-right tabular-nums">
                                {t.priceKopecks === 0 ? (
                                  <div>
                                    <Badge variant="success">Бесплатно</Badge>
                                    {t.basePriceKopecks > 0 ? (
                                      <div className="mt-0.5 text-[11px] text-slate-400 line-through">
                                        {formatRub(t.basePriceKopecks)}
                                      </div>
                                    ) : null}
                                  </div>
                                ) : (
                                  <span className="font-display text-base font-bold text-slate-900">
                                    {formatRub(t.priceKopecks)}
                                  </span>
                                )}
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
          ) : null}

          {/* PVZ Browser */}
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>
                  Пункты выдачи и постаматы в г. {quoteData?.toCity ?? calcCity}{" "}
                  ({filteredPvz.length})
                </CardTitle>
                <CardDescription>
                  Список реальных ПВЗ, отображаемых покупателю при выборе
                  доставки.
                </CardDescription>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Input
                  placeholder="Поиск по адресу или коду..."
                  value={pvzSearch}
                  onChange={(e) => setPvzSearch(e.target.value)}
                  leftAddon={<Search className="h-4 w-4" />}
                  wrapperClassName="sm:w-56"
                />
                <Select
                  value={pvzProviderFilter}
                  onChange={(e) => setPvzProviderFilter(e.target.value)}
                  wrapperClassName="sm:w-48"
                  options={[
                    { value: "all", label: "Все перевозчики" },
                    ...providers.map((p) => ({
                      value: p.providerCode,
                      label: p.meta.shortName,
                    })),
                  ]}
                />
              </div>
            </CardHeader>
            <CardContent>
              {filteredPvz.length === 0 ? (
                <EmptyState
                  icon={<MapPin className="h-6 w-6" />}
                  title="Пункты выдачи не найдены"
                  description="Попробуйте сбросить фильтр по службе доставки или изменить поисковый запрос."
                />
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {filteredPvz.slice(0, 30).map((pt) => {
                    const meta = DELIVERY_PROVIDERS_CATALOG[pt.providerCode];
                    return (
                      <div
                        key={pt.id}
                        className="rounded-xl border border-slate-200 p-4 hover:border-slate-300 transition-colors space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{
                                backgroundColor: meta?.badgeColor ?? "#64748b",
                              }}
                            />
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {pt.name}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-slate-400 shrink-0">
                            {pt.code}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed flex items-start gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span>{pt.address}</span>
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-slate-500">
                          <span className="rounded bg-slate-100 px-2 py-0.5">
                            {pt.workHours}
                          </span>
                          {pt.hasFittingRoom ? (
                            <Badge variant="info">Примерка</Badge>
                          ) : null}
                          {pt.acceptsCard ? (
                            <Badge variant="default">Карта</Badge>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* ==================================================================== */}
      {/* TAB 3: SHIPMENTS */}
      {/* ==================================================================== */}
      {activeTab === "shipments" ? (
        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <CardTitle>Отправления и накладные</CardTitle>
              <CardDescription>
                Печать термоэтикеток 100×150 мм со штрихкодом Code 128 и
                управление статусами доставки.
              </CardDescription>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center shrink-0">
              <Input
                placeholder="Трек-номер, заказ или город..."
                value={shipmentSearch}
                onChange={(e) => setShipmentSearch(e.target.value)}
                leftAddon={<Search className="h-4 w-4" />}
                wrapperClassName="sm:w-56"
              />
              <Select
                value={shipmentStatusFilter}
                onChange={(e) => setShipmentStatusFilter(e.target.value)}
                wrapperClassName="sm:w-48"
                className="truncate pr-10"
                options={[
                  { value: "all", label: "Все статусы" },
                  ...(
                    Object.entries(SHIPMENT_STATUS_LABELS_RU) as [
                      ShipmentStatus,
                      string,
                    ][]
                  ).map(([val, label]) => ({ value: val, label })),
                ]}
              />
            </div>
          </CardHeader>
          <CardContent className="p-0 min-w-0">
            {filteredShipments.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Package className="h-6 w-6" />}
                  title="Отправлений пока нет"
                  description="Создайте накладную в карточке любого заказа — отправление появится здесь вместе с этикеткой для печати."
                />
              </div>
            ) : (
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[780px] divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">
                        Перевозчик / Трек
                      </th>
                      <th className="px-3 py-3 text-left font-semibold whitespace-nowrap">
                        Заказ / Получатель
                      </th>
                      <th className="px-3 py-3 text-left font-semibold whitespace-nowrap">
                        Направление / ПВЗ
                      </th>
                      <th className="px-3 py-3 text-left font-semibold whitespace-nowrap">
                        Статус
                      </th>
                      <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">
                        Действия
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredShipments.map((s) => {
                      const meta = DELIVERY_PROVIDERS_CATALOG[s.providerCode];
                      const canAdvance = !TERMINAL_STATUSES.has(s.status);
                      return (
                        <tr
                          key={s.id}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor:
                                    meta?.badgeColor ?? "#64748b",
                                }}
                              />
                              <span className="font-semibold text-slate-900">
                                {s.providerName}
                              </span>
                            </div>
                            <div className="mt-0.5 font-mono text-xs text-brand-700">
                              {s.trackingNumber}
                            </div>
                          </td>
                          <td className="px-3 py-3.5 max-w-[190px]">
                            <div className="font-semibold text-slate-900 truncate">
                              Заказ {s.orderNumber}
                            </div>
                            <div className="text-xs text-slate-500 truncate">
                              {s.customerName} · {s.customerPhone}
                            </div>
                          </td>
                          <td className="px-3 py-3.5 max-w-[200px]">
                            <div className="font-medium text-slate-800 truncate">
                              {s.recipientCity}
                            </div>
                            <div
                              className="truncate text-xs text-slate-500"
                              title={
                                s.pvzCode
                                  ? `ПВЗ ${s.pvzCode}: ${s.pvzAddress ?? s.recipientAddress}`
                                  : s.recipientAddress
                              }
                            >
                              {s.pvzCode
                                ? `ПВЗ ${s.pvzCode}: ${s.pvzAddress ?? s.recipientAddress}`
                                : s.recipientAddress}
                            </div>
                          </td>
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <Badge
                              variant={getShipmentStatusVariant(s.status)}
                              dot
                            >
                              {s.statusLabel ||
                                SHIPMENT_STATUS_LABELS_RU[s.status]}
                            </Badge>
                            <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                              {formatDateRu(s.createdAt, {
                                short: true,
                                withTime: true,
                              })}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                className="px-2.5 whitespace-nowrap"
                                loading={printingId === s.id}
                                onClick={() => void handlePrintLabel(s)}
                                leftIcon={<Printer className="h-3.5 w-3.5" />}
                              >
                                Печать этикетки
                              </Button>
                              {canAdvance ? (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  className="px-2.5 whitespace-nowrap"
                                  loading={advancingId === s.id}
                                  onClick={() => void handleAdvanceStatus(s)}
                                  rightIcon={
                                    <ArrowRight className="h-3.5 w-3.5" />
                                  }
                                >
                                  Следующий статус
                                </Button>
                              ) : null}
                            </div>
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
      ) : null}

      {/* ==================================================================== */}
      {/* PROVIDER CONFIGURATION MODAL */}
      {/* ==================================================================== */}
      <Modal
        open={Boolean(editingProvider)}
        onClose={() => setEditingProvider(null)}
        size="lg"
        title={
          editingProvider
            ? `Настройка: ${editingProvider.meta.name}`
            : undefined
        }
        description="Параметры расчёта тарифов, отгрузки и API-авторизации перевозчика."
        footer={
          <>
            <Button variant="outline" onClick={() => setEditingProvider(null)}>
              Отмена
            </Button>
            <Button
              type="submit"
              form="delivery-provider-form"
              loading={savingConfig}
              leftIcon={<ShieldCheck className="h-4 w-4" />}
            >
              Сохранить настройки
            </Button>
          </>
        }
      >
        {editingProvider ? (
          <form
            id="delivery-provider-form"
            onSubmit={handleSaveProviderConfig}
            className="space-y-5"
          >
            {/* Status & Sandbox toggles */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfgEnabled}
                  onChange={(e) => setCfgEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <div>
                  <span className="block text-sm font-semibold text-slate-900">
                    Включена на витрине
                  </span>
                  <span className="text-xs text-slate-500">
                    Показывать покупателям на чекауте
                  </span>
                </div>
              </label>

              {editingProvider.meta.supportsSandbox ? (
                <label className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfgSandbox}
                    onChange={(e) => setCfgSandbox(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  <div>
                    <span className="block text-sm font-semibold text-slate-900">
                      Тестовый режим
                    </span>
                    <span className="text-xs text-slate-500">
                      Тестовые тарифы и ПВЗ без договора
                    </span>
                  </div>
                </label>
              ) : null}
            </div>

            {/* Enabled Modes */}
            {editingProvider.meta.supportedModes.length > 1 ? (
              <div className="space-y-2">
                <span className="block text-sm font-medium text-slate-700">
                  Доступные режимы доставки
                </span>
                <div className="flex flex-wrap gap-2">
                  {editingProvider.meta.supportedModes.map((mode) => {
                    const checked = cfgEnabledModes.includes(mode);
                    return (
                      <label
                        key={mode}
                        className={cn(
                          "inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer transition-colors",
                          checked
                            ? "border-brand-500 bg-brand-50 text-brand-700"
                            : "border-slate-200 bg-white text-slate-600",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setCfgEnabledModes((prev) => [...prev, mode]);
                            } else {
                              setCfgEnabledModes((prev) =>
                                prev.filter((m) => m !== mode),
                              );
                            }
                          }}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600"
                        />
                        {DELIVERY_MODE_LABELS_RU[mode]}
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Credentials */}
            {editingProvider.meta.credentialFields.length > 0 ? (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">
                    Ключи API перевозчика
                  </span>
                  {editingProvider.hasCredentials ? (
                    <Badge variant="success">Ключи сохранены</Badge>
                  ) : null}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {editingProvider.meta.credentialFields.map((field) => (
                    <Input
                      key={field.key}
                      label={field.label}
                      type={field.secret ? "password" : "text"}
                      placeholder={
                        editingProvider.maskedCredentials[field.key]
                          ? `Текущее: ${editingProvider.maskedCredentials[field.key]}`
                          : field.placeholder
                      }
                      value={cfgCredentials[field.key] ?? ""}
                      onChange={(e) =>
                        setCfgCredentials((prev) => ({
                          ...prev,
                          [field.key]: e.target.value,
                        }))
                      }
                      hint={
                        editingProvider.maskedCredentials[field.key]
                          ? "Оставьте пустым, чтобы не изменять"
                          : undefined
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {/* Custom Pickup Showroom Fields */}
            {editingProvider.providerCode === "custom_pickup" ? (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Store className="h-4 w-4 text-brand-600" />
                  Адрес шоурума / пункта самовывоза
                </div>
                <Input
                  label="Полный адрес точки выдачи"
                  placeholder="г. Москва, ул. Большая Никитская, д. 14, вход со двора"
                  value={cfgPickupAddress}
                  onChange={(e) => setCfgPickupAddress(e.target.value)}
                />
                <Input
                  label="Режим работы"
                  placeholder="Ежедневно с 10:00 до 21:00"
                  value={cfgPickupHours}
                  onChange={(e) => setCfgPickupHours(e.target.value)}
                />
              </div>
            ) : null}

            {/* Logistics Settings */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Город склада отгрузки"
                value={cfgSenderCity}
                onChange={(e) => setCfgSenderCity(e.target.value)}
                options={RUSSIAN_CITIES.map((c) => ({
                  value: c.name,
                  label: `${c.name} (${c.region})`,
                }))}
              />
              <Input
                label="Адрес склада отгрузки"
                placeholder="ул. Складская, д. 5, стр. 2"
                value={cfgSenderAddress}
                onChange={(e) => setCfgSenderAddress(e.target.value)}
                leftAddon={<Building2 className="h-4 w-4" />}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="Бесплатная доставка от, ₽"
                type="number"
                min={0}
                placeholder="Например, 5000"
                value={cfgFreeFromRub}
                onChange={(e) => setCfgFreeFromRub(e.target.value)}
                hint="Оставьте пустым для порога магазина"
              />
              <Input
                label="Сбор за упаковку, ₽"
                type="number"
                min={0}
                value={cfgHandlingRub}
                onChange={(e) => setCfgHandlingRub(e.target.value)}
                hint="Добавляется к тарифу перевозчика"
              />
              <Input
                label="Запас к сроку, дн."
                type="number"
                min={0}
                max={14}
                value={cfgEtaOffset}
                onChange={(e) => setCfgEtaOffset(e.target.value)}
                hint="Время на сборку заказа"
              />
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
