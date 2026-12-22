"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Coins,
  CreditCard,
  ExternalLink,
  FileText,
  Percent,
  Receipt,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  FISCAL_PROVIDER_CODES,
  FISCAL_PROVIDER_LABELS_RU,
  formatDateRu,
  formatRub,
  PAYMENT_PROVIDERS_CATALOG,
  PLANS,
  TAX_SYSTEM_LABELS_RU,
  TAX_SYSTEMS,
  VAT_CODE_LABELS_RU,
  VAT_CODES,
  type FiscalProviderCode,
  type PaymentProviderCode,
  type PaymentProviderMeta,
  type PlanCode,
  type TaxSystem,
  type VatCode,
} from "@vitrina/shared";
import { ApiError, apiGet, apiPut, getApiBaseUrl } from "@/lib/api";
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
// Types matching apps/api/src/modules/payments/service.ts
// ============================================================================

interface PaymentProviderView {
  providerCode: PaymentProviderCode;
  meta: PaymentProviderMeta;
  configId: string | null;
  displayName: string;
  isEnabled: boolean;
  isSandbox: boolean;
  hasCredentials: boolean;
  credentialsMask: string | null;
  maskedFields: Record<string, string>;
  fiscalProvider: FiscalProviderCode;
  taxSystem: TaxSystem;
  defaultVatCode: VatCode;
  sortOrder: number;
  updatedAt: string | null;
}

interface FiscalReceiptItem {
  id: string;
  storeId: string;
  orderId: string | null;
  billingInvoiceId: string | null;
  provider: FiscalProviderCode;
  receiptType: "sell" | "sell_refund" | "subscription";
  status: "pending" | "issued" | "failed";
  amountKopecks: number;
  taxSystem: TaxSystem;
  fiscalDocumentNumber: string | null;
  fiscalStorageNumber: string | null;
  fiscalSign: string | null;
  ofdName: string | null;
  ofdReceiptUrl: string | null;
  issuedAt: string | null;
  createdAt: string;
  htmlUrl: string;
  publicUrl: string;
}

interface PlatformFeeLedgerEntry {
  id: string;
  storeId: string;
  orderId: string | null;
  invoiceId: string | null;
  paymentProvider: PaymentProviderCode;
  orderAmountKopecks: number;
  feeRateBps: number;
  feeAmountKopecks: number;
  status: "accrued" | "invoiced" | "settled" | "waived";
  createdAt: string;
}

interface PlatformFeesResponse {
  entries: PlatformFeeLedgerEntry[];
  totals: {
    accruedKopecks: number;
    invoicedKopecks: number;
    settledKopecks: number;
    totalKopecks: number;
    ordersCount: number;
  };
}

// ============================================================================
// Helpers
// ============================================================================

function getReceiptTypeMeta(type: FiscalReceiptItem["receiptType"]): {
  label: string;
  variant: BadgeVariant;
} {
  switch (type) {
    case "sell":
      return { label: "Приход", variant: "success" };
    case "sell_refund":
      return { label: "Возврат прихода", variant: "warning" };
    case "subscription":
      return { label: "Подписка SaaS", variant: "brand" };
  }
}

function getReceiptStatusMeta(status: FiscalReceiptItem["status"]): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case "issued":
      return { label: "Выбит в ОФД", variant: "success" };
    case "pending":
      return { label: "В обработке", variant: "warning" };
    case "failed":
      return { label: "Ошибка", variant: "danger" };
  }
}

function getFeeStatusMeta(status: PlatformFeeLedgerEntry["status"]): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case "accrued":
      return { label: "Начислена", variant: "warning" };
    case "invoiced":
      return { label: "В счёте", variant: "info" };
    case "settled":
      return { label: "Оплачена", variant: "success" };
    case "waived":
      return { label: "Списана (0%)", variant: "default" };
  }
}

function formatBpsPercent(bps: number): string {
  const pct = bps / 100;
  return `${pct.toLocaleString("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 2 })}%`;
}

// ============================================================================
// Page Component
// ============================================================================

export default function AdminPaymentsPage() {
  const { activeStore, loading: authLoading } = useAuth();
  const toast = useToast();
  const storeId = activeStore?.id ?? null;

  const [activeTab, setActiveTab] = useState<string>("gateways");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [providers, setProviders] = useState<PaymentProviderView[]>([]);
  const [receipts, setReceipts] = useState<FiscalReceiptItem[]>([]);
  const [feesData, setFeesData] = useState<PlatformFeesResponse | null>(null);
  const [togglingCode, setTogglingCode] = useState<string | null>(null);

  // Provider Config Modal
  const [editing, setEditing] = useState<PaymentProviderView | null>(null);
  const [cfgEnabled, setCfgEnabled] = useState(true);
  const [cfgSandbox, setCfgSandbox] = useState(true);
  const [cfgFiscalProvider, setCfgFiscalProvider] =
    useState<FiscalProviderCode>("yookassa_54fz");
  const [cfgTaxSystem, setCfgTaxSystem] = useState<TaxSystem>("usn_income");
  const [cfgVatCode, setCfgVatCode] = useState<VatCode>(1);
  const [cfgCreds, setCfgCreds] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [receiptTypeFilter, setReceiptTypeFilter] = useState<string>("all");

  const currentPlanCode: PlanCode =
    activeStore?.subscription?.planCode ?? "starter";
  const currentPlan = PLANS[currentPlanCode];

  const loadAll = useCallback(
    async (silent = false) => {
      if (!storeId) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const [provRes, recRes, feeRes] = await Promise.all([
          apiGet<{ providers: PaymentProviderView[] }>(
            `/api/stores/${storeId}/payments/providers`,
          ),
          apiGet<{ receipts: FiscalReceiptItem[] }>(
            `/api/stores/${storeId}/payments/receipts?limit=100`,
          ),
          apiGet<PlatformFeesResponse>(`/api/stores/${storeId}/payments/fees`),
        ]);
        setProviders(provRes.providers);
        setReceipts(recRes.receipts);
        setFeesData(feeRes);
      } catch (err) {
        toast.error(
          "Ошибка загрузки платежей",
          err instanceof ApiError ? err.message : "Не удалось получить данные.",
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

  function openEditModal(provider: PaymentProviderView) {
    setEditing(provider);
    setCfgEnabled(provider.isEnabled);
    setCfgSandbox(provider.isSandbox);
    setCfgFiscalProvider(provider.fiscalProvider);
    setCfgTaxSystem(provider.taxSystem);
    setCfgVatCode(provider.defaultVatCode);
    setCfgCreds({});
  }

  async function handleToggleProvider(provider: PaymentProviderView) {
    if (!storeId) return;
    setTogglingCode(provider.providerCode);
    try {
      await apiPut(
        `/api/stores/${storeId}/payments/providers/${provider.providerCode}`,
        {
          displayName: provider.displayName,
          isEnabled: !provider.isEnabled,
          isSandbox: provider.isSandbox,
          fiscalProvider: provider.fiscalProvider,
          taxSystem: provider.taxSystem,
          defaultVatCode: provider.defaultVatCode,
          sortOrder: provider.sortOrder,
        },
      );
      toast.success(
        !provider.isEnabled
          ? `${provider.meta.shortName} включён`
          : `${provider.meta.shortName} отключён`,
      );
      await loadAll(true);
    } catch (err) {
      toast.error(
        "Не удалось переключить провайдера",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setTogglingCode(null);
    }
  }

  async function handleSaveProvider(e: React.FormEvent) {
    e.preventDefault();
    if (!storeId || !editing) return;
    setSaving(true);
    try {
      const cleanedCreds: Record<string, string> = {};
      for (const [k, v] of Object.entries(cfgCreds)) {
        if (v.trim().length > 0) {
          cleanedCreds[k] = v.trim();
        }
      }

      await apiPut(
        `/api/stores/${storeId}/payments/providers/${editing.providerCode}`,
        {
          isEnabled: cfgEnabled,
          isSandbox: editing.meta.supportsSandbox ? cfgSandbox : false,
          ...(Object.keys(cleanedCreds).length > 0
            ? { credentials: cleanedCreds }
            : {}),
          fiscalProvider: editing.meta.supportsFiscal54Fz
            ? cfgFiscalProvider
            : "none",
          taxSystem: cfgTaxSystem,
          defaultVatCode: cfgVatCode,
          sortOrder: editing.sortOrder,
        },
      );
      toast.success(
        `Настройки «${editing.meta.shortName}» сохранены`,
        "Способ оплаты и параметры фискализации 54-ФЗ обновлены.",
      );
      setEditing(null);
      await loadAll(true);
    } catch (err) {
      toast.error(
        "Ошибка сохранения",
        err instanceof ApiError ? err.message : "Проверьте введённые данные.",
      );
    } finally {
      setSaving(false);
    }
  }

  const enabledCount = useMemo(
    () => providers.filter((p) => p.isEnabled).length,
    [providers],
  );

  const filteredReceipts = useMemo(() => {
    if (receiptTypeFilter === "all") return receipts;
    return receipts.filter((r) => r.receiptType === receiptTypeFilter);
  }, [receipts, receiptTypeFilter]);

  if (authLoading || loading) {
    return <PageLoader label="Загрузка платёжных шлюзов и чеков 54-ФЗ..." />;
  }

  if (!activeStore) {
    return (
      <EmptyState
        icon={<CreditCard className="h-6 w-6" />}
        title="Магазин не выбран"
        description="Выберите магазин для управления способами оплаты и чеками 54-ФЗ."
      />
    );
  }

  const apiBase = getApiBaseUrl();

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="desk-heading">Оплата</h1>
          </div>
          <p className="desk-lede">
            Выберите способы оплаты и настройте отправку чеков.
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

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Подключённые шлюзы"
          value={`${enabledCount} из ${providers.length}`}
          subtitle="Доступны покупателям на шаге оплаты"
          delta={
            providers.find((p) => p.providerCode === "vitrina_pay")?.isEnabled
              ? "Витрина Pay активен"
              : "Подключите Витрина Pay"
          }
          deltaType={
            providers.find((p) => p.providerCode === "vitrina_pay")?.isEnabled
              ? "positive"
              : "neutral"
          }
          icon={<CreditCard className="h-4 w-4" />}
        />
        <StatCard
          title="Выбито чеков 54-ФЗ"
          value={receipts.length}
          subtitle="Автоматическая отправка в ОФД и на почту покупателя"
          icon={<Receipt className="h-4 w-4" />}
        />
        <StatCard
          title="Начислено комиссий платформы"
          value={formatRub(feesData?.totals.accruedKopecks ?? 0)}
          subtitle={`Тариф «${currentPlan.name}»: 0% через Витрина Pay · ${formatBpsPercent(currentPlan.externalGatewayFeeBps)} сторонние`}
          icon={<Coins className="h-4 w-4" />}
        />
      </div>

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        items={[
          {
            id: "gateways",
            label: "Платёжные шлюзы",
            badge: enabledCount,
            icon: <CreditCard className="h-4 w-4" />,
          },
          {
            id: "receipts",
            label: "Реестр чеков 54-ФЗ",
            badge: receipts.length,
            icon: <Receipt className="h-4 w-4" />,
          },
          {
            id: "fees",
            label: "Комиссии платформы",
            badge: feesData?.totals.ordersCount ?? 0,
            icon: <Percent className="h-4 w-4" />,
          },
        ]}
      />

      {/* ==================================================================== */}
      {/* TAB 1: PAYMENT GATEWAYS */}
      {/* ==================================================================== */}
      {activeTab === "gateways" ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {providers.map((provider) => {
            const isVitrinaPay = provider.providerCode === "vitrina_pay";
            return (
              <Card
                key={provider.providerCode}
                hoverable
                className={cn(
                  "flex flex-col justify-between transition-all",
                  isVitrinaPay &&
                    "border-emerald-300 ring-1 ring-emerald-500/20 bg-gradient-to-b from-emerald-50/40 to-white",
                  !provider.isEnabled &&
                    !isVitrinaPay &&
                    "opacity-80 bg-slate-50/40",
                )}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle>{provider.meta.shortName}</CardTitle>
                        {isVitrinaPay ? (
                          <Badge variant="success">
                            <Sparkles className="h-3 w-3" />
                            0% комиссии платформы
                          </Badge>
                        ) : provider.meta.badgeText ? (
                          <Badge variant="info">
                            {provider.meta.badgeText}
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={provider.isEnabled}
                      disabled={togglingCode === provider.providerCode}
                      onClick={() => void handleToggleProvider(provider)}
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-50",
                        provider.isEnabled ? "bg-emerald-500" : "bg-slate-200",
                      )}
                      title={
                        provider.isEnabled ? "Отключить шлюз" : "Включить шлюз"
                      }
                    >
                      <span
                        className={cn(
                          "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition",
                          provider.isEnabled
                            ? "translate-x-5"
                            : "translate-x-0",
                        )}
                      />
                    </button>
                  </div>
                  <CardDescription className="text-xs leading-relaxed pt-1">
                    {provider.meta.description}
                  </CardDescription>
                </CardHeader>

                <CardContent className="pt-4 pb-4 space-y-3 flex-1">
                  <div className="flex flex-wrap gap-1.5">
                    {provider.meta.supportsSandbox ? (
                      <Badge
                        variant={provider.isSandbox ? "warning" : "success"}
                        dot
                      >
                        {provider.isSandbox ? "Песочница" : "Боевой режим"}
                      </Badge>
                    ) : (
                      <Badge variant="default">Офлайн / Безнал</Badge>
                    )}

                    {provider.meta.platformFeeApplies ? (
                      <Badge variant="default">
                        Комиссия Витрины:{" "}
                        {formatBpsPercent(currentPlan.externalGatewayFeeBps)}
                      </Badge>
                    ) : (
                      <Badge variant="success">Без комиссии платформы</Badge>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs space-y-1.5 text-slate-600">
                    {provider.meta.supportsFiscal54Fz ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">
                            Онлайн-касса 54-ФЗ
                          </span>
                          <span className="font-medium text-slate-800 truncate">
                            {FISCAL_PROVIDER_LABELS_RU[provider.fiscalProvider]}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">СНО / НДС</span>
                          <span className="font-medium text-slate-800 truncate">
                            {
                              TAX_SYSTEM_LABELS_RU[provider.taxSystem].split(
                                " ",
                              )[0]
                            }{" "}
                            · {VAT_CODE_LABELS_RU[provider.defaultVatCode]}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="text-slate-500">
                        Фискализация 54-ФЗ выполняется на кассе ПВЗ или
                        закрывается УПД для юрлиц.
                      </div>
                    )}
                    {provider.credentialsMask ? (
                      <div className="pt-1 border-t border-slate-200/70 font-mono text-[11px] text-slate-500 truncate">
                        {provider.credentialsMask}
                      </div>
                    ) : null}
                  </div>
                </CardContent>

                <CardFooter>
                  <span className="text-xs text-slate-400">
                    {provider.isEnabled ? "Активен" : "Отключён"}
                  </span>
                  <Button
                    variant={isVitrinaPay ? "primary" : "outline"}
                    size="sm"
                    onClick={() => openEditModal(provider)}
                    leftIcon={<Settings2 className="h-3.5 w-3.5" />}
                  >
                    Настроить
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      ) : null}

      {/* ==================================================================== */}
      {/* TAB 2: 54-ФЗ RECEIPTS REGISTRY */}
      {/* ==================================================================== */}
      {activeTab === "receipts" ? (
        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Реестр фискальных чеков 54-ФЗ</CardTitle>
              <CardDescription>
                Все сформированные электронные чеки прихода, возврата и оплаты
                подписки с реквизитами ФН / ФД / ФПД.
              </CardDescription>
            </div>
            <div className="w-full sm:w-52">
              <Select
                value={receiptTypeFilter}
                onChange={(e) => setReceiptTypeFilter(e.target.value)}
                options={[
                  { value: "all", label: "Все типы чеков" },
                  { value: "sell", label: "Приход" },
                  { value: "sell_refund", label: "Возврат прихода" },
                  { value: "subscription", label: "Подписка SaaS" },
                ]}
              />
            </div>
          </CardHeader>
          <CardContent className="p-0 min-w-0">
            {filteredReceipts.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Receipt className="h-6 w-6" />}
                  title="Фискальных чеков пока нет"
                  description="Чеки 54-ФЗ формируются автоматически сразу после онлайн-оплаты заказа на витрине или оплаты подписки."
                />
              </div>
            ) : (
              <div className="w-full overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-3 text-left font-semibold">
                        Тип / Дата
                      </th>
                      <th className="px-4 py-3 text-left font-semibold">
                        Сумма
                      </th>
                      <th className="px-4 py-3 text-left font-semibold">
                        ФН / ФД / ФПД
                      </th>
                      <th className="px-4 py-3 text-left font-semibold">
                        ОФД и касса
                      </th>
                      <th className="px-4 py-3 text-left font-semibold">
                        Статус
                      </th>
                      <th className="px-6 py-3 text-right font-semibold">
                        Чек
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredReceipts.map((r) => {
                      const typeMeta = getReceiptTypeMeta(r.receiptType);
                      const statusMeta = getReceiptStatusMeta(r.status);
                      return (
                        <tr
                          key={r.id}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="px-6 py-4 whitespace-nowrap">
                            <Badge variant={typeMeta.variant}>
                              {typeMeta.label}
                            </Badge>
                            <div className="mt-1 text-xs text-slate-500 tabular-nums">
                              {formatDateRu(r.issuedAt ?? r.createdAt, {
                                short: true,
                                withTime: true,
                              })}
                            </div>
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap font-display font-bold text-slate-900 tabular-nums">
                            {formatRub(r.amountKopecks)}
                          </td>
                          <td className="px-4 py-4 font-mono text-xs text-slate-600 space-y-0.5">
                            <div>ФН: {r.fiscalStorageNumber ?? "—"}</div>
                            <div>
                              ФД: {r.fiscalDocumentNumber ?? "—"} · ФПД:{" "}
                              {r.fiscalSign ?? "—"}
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="text-xs font-semibold text-slate-800">
                              {r.ofdName ?? "ОФД"}
                            </div>
                            <div className="text-xs text-slate-500">
                              {FISCAL_PROVIDER_LABELS_RU[r.provider]}
                            </div>
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap">
                            <Badge variant={statusMeta.variant} dot>
                              {statusMeta.label}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right">
                            <a
                              href={`${apiBase}/api/public/receipts/${r.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50 hover:text-brand-700"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Открыть чек
                              <ExternalLink className="h-3 w-3 text-slate-400" />
                            </a>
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
      {/* TAB 3: PLATFORM FEES LEDGER */}
      {/* ==================================================================== */}
      {activeTab === "fees" ? (
        <div className="space-y-6">
          {/* Economics Explainer */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex items-center gap-2">
                  <Badge variant="success">Экономика без лишних комиссий</Badge>
                  <Badge variant="brand">Тариф «{currentPlan.name}»</Badge>
                </div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  0% комиссии платформы на Витрина Pay vs{" "}
                  {formatBpsPercent(currentPlan.externalGatewayFeeBps)} на
                  сторонних шлюзах
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  При приёме оплат через встроенный шлюз{" "}
                  <strong>Витрина Pay</strong>, оплату при получении (COD) и
                  безналичные B2B-счета комиссия платформы всегда равна{" "}
                  <strong>0%</strong>. При подключении стороннего эквайринга
                  (собственные договоры ЮKassa, Т-Касса, прямой СБП) начисляется
                  ставка вашего тарифа (
                  {formatBpsPercent(currentPlan.externalGatewayFeeBps)} на «
                  {currentPlan.name}», снижается до 0,2% на тарифе «Бизнес»).
                </p>
              </div>
              <Link href="/admin/billing" className="shrink-0">
                <Button variant="secondary" size="sm">
                  Сравнить тарифы
                </Button>
              </Link>
            </div>
          </div>

          {/* Totals row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              title="Начислено (к выставлению)"
              value={formatRub(feesData?.totals.accruedKopecks ?? 0)}
              subtitle="Будет включено в ближайший биллинговый счёт"
            />
            <StatCard
              title="Выставлено в счетах"
              value={formatRub(feesData?.totals.invoicedKopecks ?? 0)}
              subtitle="Ожидают оплаты в разделе «Биллинг»"
            />
            <StatCard
              title="Всего оплачено комиссий"
              value={formatRub(feesData?.totals.settledKopecks ?? 0)}
              subtitle={`Транзакций в реестре: ${feesData?.totals.ordersCount ?? 0}`}
            />
          </div>

          {/* Ledger table */}
          <Card className="min-w-0 overflow-hidden">
            <CardHeader>
              <CardTitle>Журнал начисленных комиссий</CardTitle>
              <CardDescription>
                Детализация транзакционных комиссий по оплаченным заказам через
                внешние шлюзы.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0 min-w-0">
              {!feesData || feesData.entries.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<CheckCircle2 className="h-6 w-6 text-emerald-600" />}
                    title="Начисленных комиссий нет — вы экономите 100%!"
                    description="Заказы через Витрина Pay, при получении и B2B-счета не облагаются комиссией платформы."
                  />
                </div>
              ) : (
                <div className="w-full overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-6 py-3 text-left font-semibold">
                          Дата
                        </th>
                        <th className="px-4 py-3 text-left font-semibold">
                          Шлюз
                        </th>
                        <th className="px-4 py-3 text-right font-semibold">
                          Сумма заказа
                        </th>
                        <th className="px-4 py-3 text-right font-semibold">
                          Ставка
                        </th>
                        <th className="px-4 py-3 text-right font-semibold">
                          Комиссия
                        </th>
                        <th className="px-6 py-3 text-right font-semibold">
                          Статус
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {feesData.entries.map((entry) => {
                        const st = getFeeStatusMeta(entry.status);
                        const provMeta =
                          PAYMENT_PROVIDERS_CATALOG[entry.paymentProvider];
                        return (
                          <tr key={entry.id} className="hover:bg-slate-50/70">
                            <td className="px-6 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                              {formatDateRu(entry.createdAt, {
                                short: true,
                                withTime: true,
                              })}
                            </td>
                            <td className="px-4 py-3.5 font-medium text-slate-800 whitespace-nowrap">
                              {provMeta?.shortName ?? entry.paymentProvider}
                            </td>
                            <td className="px-4 py-3.5 text-right tabular-nums text-slate-700">
                              {formatRub(entry.orderAmountKopecks)}
                            </td>
                            <td className="px-4 py-3.5 text-right tabular-nums text-slate-500">
                              {formatBpsPercent(entry.feeRateBps)}
                            </td>
                            <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900">
                              {formatRub(entry.feeAmountKopecks)}
                            </td>
                            <td className="px-6 py-3.5 text-right whitespace-nowrap">
                              <Badge variant={st.variant}>{st.label}</Badge>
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
        </div>
      ) : null}

      {/* ==================================================================== */}
      {/* GATEWAY CONFIG MODAL */}
      {/* ==================================================================== */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        size="lg"
        title={editing ? `Настройка: ${editing.meta.name}` : undefined}
        description="Ключи шлюза шифруются AES-256-GCM. Настройки 54-ФЗ применяются ко всем онлайн-чекам этого способа оплаты."
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Отмена
            </Button>
            <Button
              type="submit"
              form="payment-provider-form"
              loading={saving}
              leftIcon={<ShieldCheck className="h-4 w-4" />}
            >
              Сохранить настройки
            </Button>
          </>
        }
      >
        {editing ? (
          <form
            id="payment-provider-form"
            onSubmit={handleSaveProvider}
            className="space-y-5"
          >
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
                    Принимать оплату
                  </span>
                  <span className="text-xs text-slate-500">
                    Отображать способ на чекауте
                  </span>
                </div>
              </label>

              {editing.meta.supportsSandbox ? (
                <label className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfgSandbox}
                    onChange={(e) => setCfgSandbox(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  <div>
                    <span className="block text-sm font-semibold text-slate-900">
                      Тестовый режим (Sandbox)
                    </span>
                    <span className="text-xs text-slate-500">
                      Интерактивная оплата без списания денег
                    </span>
                  </div>
                </label>
              ) : null}
            </div>

            {editing.meta.credentialFields.length > 0 ? (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">
                    Реквизиты подключения шлюза
                  </span>
                  {editing.hasCredentials ? (
                    <Badge variant="success">Сохранены</Badge>
                  ) : null}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {editing.meta.credentialFields.map((field) => (
                    <Input
                      key={field.key}
                      label={field.label}
                      type={field.secret ? "password" : "text"}
                      placeholder={
                        editing.maskedFields[field.key]
                          ? `Текущее: ${editing.maskedFields[field.key]}`
                          : field.placeholder
                      }
                      value={cfgCreds[field.key] ?? ""}
                      onChange={(e) =>
                        setCfgCreds((prev) => ({
                          ...prev,
                          [field.key]: e.target.value,
                        }))
                      }
                      hint={
                        editing.maskedFields[field.key]
                          ? "Оставьте пустым, чтобы сохранить текущее значение"
                          : undefined
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {editing.meta.supportsFiscal54Fz ? (
              <div className="space-y-4 rounded-xl border border-brand-200/70 bg-brand-50/30 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Receipt className="h-4 w-4 text-brand-600" />
                  Фискализация чеков по 54-ФЗ
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Select
                    label="Облачная касса / ОФД"
                    value={cfgFiscalProvider}
                    onChange={(e) =>
                      setCfgFiscalProvider(e.target.value as FiscalProviderCode)
                    }
                    options={FISCAL_PROVIDER_CODES.map((code) => ({
                      value: code,
                      label: FISCAL_PROVIDER_LABELS_RU[code],
                    }))}
                  />
                  <Select
                    label="Система налогообложения"
                    value={cfgTaxSystem}
                    onChange={(e) =>
                      setCfgTaxSystem(e.target.value as TaxSystem)
                    }
                    options={TAX_SYSTEMS.map((sys) => ({
                      value: sys,
                      label: TAX_SYSTEM_LABELS_RU[sys],
                    }))}
                  />
                  <Select
                    label="Ставка НДС по умолчанию"
                    value={String(cfgVatCode)}
                    onChange={(e) =>
                      setCfgVatCode(Number(e.target.value) as VatCode)
                    }
                    options={VAT_CODES.map((v) => ({
                      value: String(v),
                      label: VAT_CODE_LABELS_RU[v],
                    }))}
                  />
                </div>
              </div>
            ) : null}
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
