"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  ANNUAL_DISCOUNT_PERCENT,
  calculatePlanPriceKopecks,
  formatDateRu,
  formatRub,
  PLAN_LIST,
  PLANS,
  validateInn,
  type BillingCycle,
  type PaymentProviderCode,
  type PlanCode,
  type PlanDefinition,
} from "@vitrina/shared";
import { ApiError, apiGet, apiPost, getApiBaseUrl } from "@/lib/api";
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
  useToast,
  type BadgeVariant,
} from "@/components/ui";

// ============================================================================
// Types matching apps/api/src/modules/billing/service.ts
// ============================================================================

type SubscriptionPaymentMethod = "yookassa" | "tkassa" | "sbp" | "invoice_b2b";

interface SanitizedSubscription {
  id: string;
  storeId: string;
  planCode: PlanCode;
  billingCycle: BillingCycle;
  status: "trialing" | "active" | "past_due" | "cancelled";
  priceKopecks: number;
  trialEndsAt: string | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  autoRenew: boolean;
  paymentProvider: PaymentProviderCode | null;
  hasSavedPaymentMethod: boolean;
  paymentMethodLabel: string | null;
  dunningAttempts: number;
  nextRetryAt: string | null;
  lastPaymentError: string | null;
}

interface BillingInvoiceItem {
  id: string;
  storeId: string;
  invoiceNumber: string;
  type: "subscription" | "platform_fees" | "addon";
  status: "draft" | "pending" | "paid" | "overdue" | "void";
  amountKopecks: number;
  currency: string;
  description: string;
  periodStart: string | null;
  periodEnd: string | null;
  dueAt: string | null;
  paidAt: string | null;
  externalPaymentId: string | null;
  createdAt: string;
}

interface BillingOverviewResponse {
  subscription: SanitizedSubscription;
  plan: PlanDefinition;
  storeStatus: "active" | "paused" | "suspended";
  usage: {
    products: { used: number; limit: number };
    staff: { used: number; limit: number };
    stores: { used: number; limit: number };
    unbilledPlatformFeesKopecks: number;
  };
  plans: readonly PlanDefinition[];
  invoices: BillingInvoiceItem[];
  dunningScheduleDays: readonly number[];
}

interface StoreLegalPrefill {
  legalName: string | null;
  inn: string | null;
  kpp: string | null;
  legalAddress: string | null;
}

interface ChangePlanResponse {
  invoice: BillingInvoiceItem;
  subscription: SanitizedSubscription;
  proration: {
    fullPriceKopecks: number;
    prorationCreditKopecks: number;
    netAmountKopecks: number;
    remainingDays: number;
    totalDays: number;
  };
  payment: {
    provider: SubscriptionPaymentMethod;
    externalPaymentId: string | null;
    confirmationUrl: string | null;
    sbpQrPayload: string | null;
    isSandbox: boolean;
    status: string;
  };
  documentUrls: {
    invoice: string;
    upd: string;
  };
}

interface B2bInvoiceResponse {
  invoice: BillingInvoiceItem;
  documentUrl: string;
  updUrl: string;
}

interface PayInvoiceResponse {
  invoice: BillingInvoiceItem;
  subscription: SanitizedSubscription;
  payment: {
    provider: SubscriptionPaymentMethod;
    confirmationUrl: string | null;
    status: string;
  };
}

// ============================================================================
// Authenticated HTML Document Opener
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
    let message = `Не удалось открыть документ (${response.status}).`;
    try {
      const payload = (await response.json()) as {
        error?: string;
        message?: string;
      };
      message = payload.error ?? payload.message ?? message;
    } catch {
      // Keep default
    }
    throw new Error(message);
  }

  const html = await response.text();
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const blobUrl = URL.createObjectURL(blob);
  const popup = window.open(blobUrl, "_blank");
  if (!popup) {
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = `${fallbackFilename}.html`;
    a.click();
  }
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}

function getSubStatusMeta(status: SanitizedSubscription["status"]): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case "trialing":
      return { label: "Пробный период", variant: "info" };
    case "active":
      return { label: "Активна", variant: "success" };
    case "past_due":
      return { label: "Просрочена", variant: "danger" };
    case "cancelled":
      return { label: "Отменена", variant: "default" };
  }
}

function getInvoiceStatusMeta(status: BillingInvoiceItem["status"]): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case "paid":
      return { label: "Оплачен", variant: "success" };
    case "pending":
      return { label: "Ожидает оплаты", variant: "warning" };
    case "overdue":
      return { label: "Просрочен", variant: "danger" };
    case "void":
      return { label: "Аннулирован", variant: "default" };
    default:
      return { label: "Черновик", variant: "default" };
  }
}

const PAYMENT_METHODS: readonly {
  code: SubscriptionPaymentMethod;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}[] = [
  {
    code: "yookassa",
    title: "ЮKassa (Карта РФ / автопродление)",
    subtitle: "Мир, Visa, Mastercard, SberPay · чек 54-ФЗ",
    icon: <CreditCard className="h-4 w-4 text-brand-600" />,
  },
  {
    code: "tkassa",
    title: "Т-Касса (Т-Банк)",
    subtitle: "T-Pay, карты РФ и автопродление · чек 54-ФЗ",
    icon: <CreditCard className="h-4 w-4 text-amber-600" />,
  },
  {
    code: "sbp",
    title: "СБП QR",
    subtitle: "Мгновенная оплата через приложение любого банка РФ",
    icon: <QrCode className="h-4 w-4 text-emerald-600" />,
  },
  {
    code: "invoice_b2b",
    title: "Безналичный счёт для ИП и ООО (B2B)",
    subtitle: "Выставление счёта по ИНН и закрывающий УПД для бухгалтерии",
    icon: <Building2 className="h-4 w-4 text-slate-700" />,
  },
];

// ============================================================================
// Page Component
// ============================================================================

export default function AdminBillingPage() {
  const router = useRouter();
  const { activeStore, loading: authLoading, refreshAuth } = useAuth();
  const toast = useToast();
  const storeId = activeStore?.id ?? null;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [billing, setBilling] = useState<BillingOverviewResponse | null>(null);
  const [storeLegal, setStoreLegal] = useState<StoreLegalPrefill>({
    legalName: null,
    inn: null,
    kpp: null,
    legalAddress: null,
  });

  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>("monthly");
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [docLoadingKey, setDocLoadingKey] = useState<string | null>(null);

  // Plan Upgrade / Checkout Modal
  const [checkoutPlan, setCheckoutPlan] = useState<PlanDefinition | null>(null);
  const [checkoutMethod, setCheckoutMethod] =
    useState<SubscriptionPaymentMethod>("yookassa");
  const [instantSandboxPay, setInstantSandboxPay] = useState(false);
  const [b2bLegalName, setB2bLegalName] = useState("");
  const [b2bInn, setB2bInn] = useState("");
  const [b2bKpp, setB2bKpp] = useState("");
  const [b2bLegalAddress, setB2bLegalAddress] = useState("");
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);

  // Pay Pending/Overdue Invoice Modal
  const [payingInvoice, setPayingInvoice] = useState<BillingInvoiceItem | null>(
    null,
  );
  const [payInvoiceMethod, setPayInvoiceMethod] =
    useState<SubscriptionPaymentMethod>("yookassa");
  const [payInvoiceInstant, setPayInvoiceInstant] = useState(false);
  const [payInvoiceSubmitting, setPayInvoiceSubmitting] = useState(false);

  const loadBilling = useCallback(
    async (silent = false) => {
      if (!storeId) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const [billRes, storeRes] = await Promise.all([
          apiGet<BillingOverviewResponse>(`/api/stores/${storeId}/billing`),
          apiGet<{ store: StoreLegalPrefill }>(`/api/stores/${storeId}`),
        ]);
        setBilling(billRes);
        setStoreLegal({
          legalName: storeRes.store.legalName,
          inn: storeRes.store.inn,
          kpp: storeRes.store.kpp,
          legalAddress: storeRes.store.legalAddress,
        });
        // Keep AuthContext (sidebar plan & status badge) immediately synced
        void refreshAuth();
      } catch (err) {
        toast.error(
          "Ошибка загрузки биллинга",
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить подписку.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [storeId, toast, refreshAuth],
  );

  useEffect(() => {
    if (storeId) {
      void loadBilling(false);
    }
  }, [storeId, loadBilling]);

  function openCheckoutModal(plan: PlanDefinition) {
    setCheckoutPlan(plan);
    setCheckoutMethod("yookassa");
    setInstantSandboxPay(false);
    setB2bLegalName(storeLegal.legalName ?? activeStore?.name ?? "");
    setB2bInn(storeLegal.inn ?? "");
    setB2bKpp(storeLegal.kpp ?? "");
    setB2bLegalAddress(storeLegal.legalAddress ?? "");
  }

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!storeId || !checkoutPlan) return;
    setCheckoutSubmitting(true);

    try {
      if (checkoutMethod === "invoice_b2b") {
        if (!b2bLegalName.trim() || b2bLegalName.trim().length < 3) {
          toast.error("Укажите название организации или ИП");
          return;
        }
        if (!validateInn(b2bInn.trim())) {
          toast.error(
            "Некорректный ИНН",
            "Проверьте контрольную сумму ФНС (10 цифр для ООО или 12 цифр для ИП).",
          );
          return;
        }
        const res = await apiPost<B2bInvoiceResponse>(
          `/api/stores/${storeId}/billing/b2b-invoice`,
          {
            planCode: checkoutPlan.code,
            billingCycle: selectedCycle,
            legalName: b2bLegalName.trim(),
            inn: b2bInn.trim(),
            ...(b2bKpp.trim() ? { kpp: b2bKpp.trim() } : {}),
            ...(b2bLegalAddress.trim()
              ? { legalAddress: b2bLegalAddress.trim() }
              : {}),
            saveRequisitesToStore: true,
          },
        );
        toast.success(
          `Счёт ${res.invoice.invoiceNumber} сформирован`,
          "Открываем печатную форму счёта для оплаты по реквизитам.",
        );
        setCheckoutPlan(null);
        await Promise.all([loadBilling(true), refreshAuth()]);
        await openAuthenticatedHtmlDocument(
          res.documentUrl,
          `schet-${res.invoice.invoiceNumber}`,
        );
        return;
      }

      const returnUrl = `${window.location.origin}/admin/billing`;
      const res = await apiPost<ChangePlanResponse>(
        `/api/stores/${storeId}/billing/change-plan`,
        {
          planCode: checkoutPlan.code,
          billingCycle: selectedCycle,
          paymentProvider: checkoutMethod,
          returnUrl,
          instantSandboxPay,
          savePaymentMethod: checkoutMethod !== "sbp",
        },
      );

      if (res.payment.status === "succeeded") {
        toast.success(
          `Тариф «${checkoutPlan.name}» активирован!`,
          res.proration.prorationCreditKopecks > 0
            ? `Применён перерасчёт неиспользованного периода: −${formatRub(res.proration.prorationCreditKopecks)}.`
            : "Подписка успешно обновлена, чек 54-ФЗ сформирован.",
        );
        setCheckoutPlan(null);
        await Promise.all([loadBilling(true), refreshAuth()]);
        return;
      }

      const targetUrl = res.payment.confirmationUrl;
      if (targetUrl) {
        setCheckoutPlan(null);
        if (targetUrl.startsWith("/")) {
          router.push(targetUrl);
        } else {
          window.location.href = targetUrl;
        }
        return;
      }

      toast.info(
        "Счёт создан",
        `Счёт ${res.invoice.invoiceNumber} ожидает оплаты.`,
      );
      setCheckoutPlan(null);
      await Promise.all([loadBilling(true), refreshAuth()]);
    } catch (err) {
      toast.error(
        "Не удалось оформить подписку",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setCheckoutSubmitting(false);
    }
  }

  async function handlePayInvoiceSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!storeId || !payingInvoice) return;
    setPayInvoiceSubmitting(true);
    try {
      const returnUrl = `${window.location.origin}/admin/billing`;
      const res = await apiPost<PayInvoiceResponse>(
        `/api/stores/${storeId}/billing/invoices/${payingInvoice.id}/pay`,
        {
          paymentProvider: payInvoiceMethod,
          returnUrl,
          instantSandboxPay: payInvoiceInstant,
          confirmBankTransfer: payInvoiceMethod === "invoice_b2b",
          savePaymentMethod:
            payInvoiceMethod !== "sbp" && payInvoiceMethod !== "invoice_b2b",
        },
      );

      if (res.payment.status === "succeeded") {
        toast.success(
          `Счёт ${payingInvoice.invoiceNumber} оплачен`,
          "Подписка активна, доступ к витрине подтверждён.",
        );
        setPayingInvoice(null);
        await Promise.all([loadBilling(true), refreshAuth()]);
        return;
      }

      if (res.payment.confirmationUrl) {
        setPayingInvoice(null);
        if (res.payment.confirmationUrl.startsWith("/")) {
          router.push(res.payment.confirmationUrl);
        } else {
          window.location.href = res.payment.confirmationUrl;
        }
      }
    } catch (err) {
      toast.error(
        "Ошибка оплаты счёта",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setPayInvoiceSubmitting(false);
    }
  }

  async function handleCancelSubscription() {
    if (!storeId) return;
    setActionBusy("cancel");
    try {
      const res = await apiPost<{ message: string }>(
        `/api/stores/${storeId}/billing/cancel`,
        { immediate: false },
      );
      toast.info("Автопродление отключено", res.message);
      await Promise.all([loadBilling(true), refreshAuth()]);
    } catch (err) {
      toast.error(
        "Не удалось отменить подписку",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setActionBusy(null);
    }
  }

  async function handleReactivateSubscription() {
    if (!storeId) return;
    setActionBusy("reactivate");
    try {
      const res = await apiPost<{ message: string }>(
        `/api/stores/${storeId}/billing/reactivate`,
        {},
      );
      toast.success("Подписка возобновлена", res.message);
      await Promise.all([loadBilling(true), refreshAuth()]);
    } catch (err) {
      toast.error(
        "Не удалось возобновить подписку",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setActionBusy(null);
    }
  }

  async function handleSimulateDunning(mode: "fail_once" | "recover") {
    if (!storeId) return;
    setActionBusy(mode);
    try {
      const res = await apiPost<{
        subscription: SanitizedSubscription;
        storeStatus: string;
      }>(`/api/stores/${storeId}/billing/simulate-dunning`, { mode });

      if (mode === "fail_once") {
        toast.info(
          `Симуляция Dunning (попытка ${res.subscription.dunningAttempts} из 3)`,
          res.storeStatus === "suspended"
            ? "Исчерпаны 3 попытки списания — витрина приостановлена до оплаты счёта."
            : "Подписка переведена в статус «Просрочена», создан просроченный счёт.",
        );
      } else {
        toast.success(
          "Оплата восстановлена",
          "Просроченный счёт закрыт, подписка и магазин снова активны.",
        );
      }
      await Promise.all([loadBilling(true), refreshAuth()]);
    } catch (err) {
      toast.error(
        "Ошибка симуляции Dunning",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setActionBusy(null);
    }
  }

  async function handleOpenDocument(
    invoice: BillingInvoiceItem,
    kind: "invoice" | "upd",
  ) {
    if (!storeId) return;
    const key = `${invoice.id}-${kind}`;
    setDocLoadingKey(key);
    try {
      await openAuthenticatedHtmlDocument(
        `/api/stores/${storeId}/billing/invoices/${invoice.id}/document?kind=${kind}`,
        `${kind}-${invoice.invoiceNumber}`,
      );
    } catch (err) {
      toast.error(
        "Не удалось открыть документ",
        err instanceof Error ? err.message : "Попробуйте снова.",
      );
    } finally {
      setDocLoadingKey(null);
    }
  }

  const innValidationState = useMemo(() => {
    const trimmed = b2bInn.trim();
    if (!trimmed) return "empty" as const;
    return validateInn(trimmed) ? ("valid" as const) : ("invalid" as const);
  }, [b2bInn]);

  if (authLoading || loading || !billing) {
    return <PageLoader label="Загрузка подписки и биллинга..." />;
  }

  if (!activeStore) {
    return (
      <EmptyState
        icon={<CreditCard className="h-6 w-6" />}
        title="Магазин не выбран"
        description="Выберите магазин для управления тарифным планом и счетами."
      />
    );
  }

  const { subscription, plan, usage, invoices, storeStatus } = billing;
  const subStatusMeta = getSubStatusMeta(subscription.status);
  const plansList = billing.plans.length > 0 ? billing.plans : PLAN_LIST;

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="desk-heading">Тариф и счета</h1>
          <p className="desk-lede">
            Управляйте подпиской и скачивайте документы об оплате.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          loading={refreshing}
          onClick={() => void loadBilling(true)}
          leftIcon={<RefreshCw className="h-4 w-4" />}
        >
          Обновить
        </Button>
      </div>

      {/* Dunning / Suspension Alert */}
      {subscription.status === "past_due" || storeStatus === "suspended" ? (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-6 w-6 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-display text-base font-bold text-rose-900">
                {storeStatus === "suspended"
                  ? "Магазин приостановлен из-за неоплаты подписки"
                  : `Просрочен платёж по подписке (попытка ${subscription.dunningAttempts} из 3)`}
              </p>
              <p className="text-sm text-rose-800">
                {subscription.lastPaymentError ||
                  "Не удалось списать оплату по привязанной карте. Оплатите просроченный счёт в таблице ниже, чтобы сохранить работу витрины."}
              </p>
              {subscription.nextRetryAt ? (
                <p className="text-xs text-rose-700">
                  Следующая автоматическая попытка списания:{" "}
                  <strong>
                    {formatDateRu(subscription.nextRetryAt, { withTime: true })}
                  </strong>{" "}
                  (график Dunning: День +1, +3, +7).
                </p>
              ) : null}
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            loading={actionBusy === "recover"}
            onClick={() => void handleSimulateDunning("recover")}
            className="shrink-0 bg-emerald-600 hover:bg-emerald-700"
          >
            Восстановить оплату (Sandbox)
          </Button>
        </div>
      ) : null}

      {/* Hero Current Subscription + Usage Quotas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Current Subscription Hero Card */}
        <Card className="lg:col-span-7 overflow-hidden">
          <div className="bg-slate-950 px-6 py-5 text-white flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-brand-300">
                  Текущий тариф
                </span>
                <Badge variant={subStatusMeta.variant} dot>
                  {subStatusMeta.label}
                </Badge>
                {subscription.cancelAtPeriodEnd ? (
                  <Badge variant="warning">Отмена в конце периода</Badge>
                ) : null}
              </div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight">
                Витрина — {plan.name}
              </h2>
              <p className="text-xs text-slate-300">{plan.tagline}</p>
            </div>
            <div className="text-right tabular-nums">
              <div className="font-display text-2xl font-extrabold">
                {formatRub(subscription.priceKopecks)}
              </div>
              <div className="text-xs text-slate-400">
                {subscription.billingCycle === "annual"
                  ? "Оплата раз в год (-25%)"
                  : "Ежемесячное продление"}
              </div>
            </div>
          </div>

          <CardContent className="p-6 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Calendar className="h-3.5 w-3.5 text-brand-600" />
                  {subscription.status === "trialing"
                    ? "Пробный период действует до"
                    : "Текущий период оплачен до"}
                </div>
                <p className="mt-1.5 font-display text-base font-bold text-slate-900">
                  {formatDateRu(subscription.currentPeriodEnd)}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {subscription.autoRenew && !subscription.cancelAtPeriodEnd
                    ? "Автопродление включено"
                    : "Автопродление отключено"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <CreditCard className="h-3.5 w-3.5 text-brand-600" />
                  Способ рекуррентной оплаты
                </div>
                <p className="mt-1.5 font-display text-base font-bold text-slate-900">
                  {subscription.paymentMethodLabel || "Карта не привязана"}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {subscription.hasSavedPaymentMethod
                    ? "Используется для автоматических списаний"
                    : "Привяжите карту при оплате тарифа"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2.5">
                {subscription.cancelAtPeriodEnd ||
                subscription.status === "cancelled" ? (
                  <Button
                    variant="primary"
                    size="sm"
                    loading={actionBusy === "reactivate"}
                    onClick={() => void handleReactivateSubscription()}
                    leftIcon={<RotateCcw className="h-4 w-4" />}
                  >
                    Возобновить подписку
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    loading={actionBusy === "cancel"}
                    onClick={() => void handleCancelSubscription()}
                    leftIcon={<XCircle className="h-4 w-4 text-slate-500" />}
                  >
                    Отменить автопродление
                  </Button>
                )}
              </div>

              {/* Discreet dev/test Dunning Simulator */}
              <Button
                variant="ghost"
                size="sm"
                loading={actionBusy === "fail_once"}
                onClick={() => void handleSimulateDunning("fail_once")}
                leftIcon={
                  <FlaskConical className="h-3.5 w-3.5 text-amber-600" />
                }
                className="text-xs text-slate-500 hover:text-amber-700 hover:bg-amber-50"
              >
                Симулировать неуспешное списание (Dunning)
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Quotas & Usage Card */}
        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle>Лимиты и использование</CardTitle>
            <CardDescription>
              Квоты вашего тарифа «{plan.name}» в реальном времени
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <QuotaBar
              label="Товары в каталоге"
              used={usage.products.used}
              limit={usage.products.limit}
            />
            <QuotaBar
              label="Сотрудники команды"
              used={usage.staff.used}
              limit={usage.staff.limit}
            />
            <QuotaBar
              label="Магазины на аккаунте"
              used={usage.stores.used}
              limit={usage.stores.limit}
            />

            <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                <span className="text-slate-400 block">Синк Ozon / WB</span>
                <span className="mt-0.5 font-semibold text-slate-900 block">
                  {plan.quotas.syncIntervalMinutes < 60
                    ? `Каждые ${plan.quotas.syncIntervalMinutes} мин.`
                    : `Каждые ${Math.round(plan.quotas.syncIntervalMinutes / 60)} ч.`}
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                <span className="text-slate-400 block">
                  Комиссия сторонних шлюзов
                </span>
                <span className="mt-0.5 font-semibold text-slate-900 block tabular-nums">
                  {(plan.externalGatewayFeeBps / 100).toLocaleString("ru-RU", {
                    minimumFractionDigits: 1,
                  })}
                  % (0% Витрина Pay)
                </span>
              </div>
              <div className="col-span-2 rounded-xl bg-brand-50/50 p-3 border border-brand-100 flex items-center justify-between">
                <span className="text-slate-600">
                  Начисленные комиссии (к оплате)
                </span>
                <span className="font-display text-sm font-bold text-brand-700 tabular-nums">
                  {formatRub(usage.unbilledPlatformFeesKopecks)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ==================================================================== */}
      {/* PLANS SECTION */}
      {/* ==================================================================== */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Тарифные планы
            </h2>
            <p className="text-sm text-slate-500">
              При повышении тарифа в середине периода остаток оплаченных дней
              засчитывается автоматически.
            </p>
          </div>

          {/* Monthly / Annual (-25%) Switcher */}
          <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 self-start">
            <button
              type="button"
              onClick={() => setSelectedCycle("monthly")}
              className={cn(
                "rounded-lg px-4 py-2 text-xs font-semibold transition-all",
                selectedCycle === "monthly"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              Ежемесячно
            </button>
            <button
              type="button"
              onClick={() => setSelectedCycle("annual")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-all",
                selectedCycle === "annual"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              За год
              <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                −{ANNUAL_DISCOUNT_PERCENT}%
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {plansList.map((p) => {
            const isCurrent =
              p.code === subscription.planCode &&
              selectedCycle === subscription.billingCycle &&
              subscription.status === "active";
            const isCurrentPlanDifferentCycle =
              p.code === subscription.planCode && !isCurrent;
            const monthlyEquivalent =
              selectedCycle === "annual"
                ? p.annualMonthlyPriceKopecks
                : p.monthlyPriceKopecks;
            const totalCharge = calculatePlanPriceKopecks(
              p.code,
              selectedCycle,
            );

            return (
              <Card
                key={p.code}
                hoverable
                className={cn(
                  "flex flex-col justify-between relative overflow-hidden",
                  p.popular && "border-brand-500 ring-2 ring-brand-500/15",
                )}
              >
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-lg">{p.name}</CardTitle>
                    {p.badge ? (
                      <Badge variant={p.popular ? "brand" : "default"}>
                        {p.badge}
                      </Badge>
                    ) : null}
                  </div>
                  <CardDescription className="text-xs min-h-[36px]">
                    {p.tagline}
                  </CardDescription>

                  <div className="pt-3 tabular-nums">
                    <div className="flex items-baseline gap-1">
                      <span className="font-display text-2xl font-extrabold text-slate-900">
                        {formatRub(monthlyEquivalent)}
                      </span>
                      <span className="text-xs text-slate-500">/ мес</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {selectedCycle === "annual"
                        ? `${formatRub(totalCharge)} при оплате за год`
                        : `Или ${formatRub(p.annualMonthlyPriceKopecks)}/мес при оплате за год`}
                    </p>
                  </div>
                </CardHeader>

                <CardContent className="pt-4 pb-5 flex-1">
                  <ul className="space-y-2.5 text-xs text-slate-600">
                    {p.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>

                <CardFooter>
                  <Button
                    fullWidth
                    variant={
                      isCurrent
                        ? "outline"
                        : p.popular
                          ? "primary"
                          : "secondary"
                    }
                    disabled={isCurrent}
                    onClick={() => openCheckoutModal(p)}
                  >
                    {isCurrent
                      ? "Текущий тариф"
                      : isCurrentPlanDifferentCycle
                        ? selectedCycle === "annual"
                          ? "Перейти на год (−25%)"
                          : "Оплатить тариф"
                        : "Выбрать тариф"}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* INVOICES & CLOSING DOCUMENTS (СЧЁТ / УПД) */}
      {/* ==================================================================== */}
      <Card className="min-w-0 overflow-hidden">
        <CardHeader>
          <CardTitle>
            История счетов и закрывающие документы (Счёт / УПД)
          </CardTitle>
          <CardDescription>
            Скачивайте и печатайте счета на оплату и универсальные передаточные
            документы (УПД / Акт) для вашей бухгалтерии.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 min-w-0">
          {invoices.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<FileSpreadsheet className="h-6 w-6" />}
                title="Счетов пока нет"
                description="Выберите тарифный план выше, чтобы сформировать первый онлайн- или B2B-счёт."
              />
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[760px] divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold">
                      Номер / Описание
                    </th>
                    <th className="px-3 py-3 text-left font-semibold whitespace-nowrap">
                      Период
                    </th>
                    <th className="px-3 py-3 text-left font-semibold whitespace-nowrap">
                      Статус
                    </th>
                    <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                      Сумма
                    </th>
                    <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">
                      Документы и оплата
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {invoices.map((inv) => {
                    const st = getInvoiceStatusMeta(inv.status);
                    const canPay =
                      inv.status === "pending" || inv.status === "overdue";
                    return (
                      <tr
                        key={inv.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="px-4 py-3.5 max-w-[240px]">
                          <div className="font-mono text-xs font-bold text-slate-900 truncate">
                            {inv.invoiceNumber}
                          </div>
                          <div
                            className="text-xs text-slate-500 mt-0.5 truncate"
                            title={inv.description}
                          >
                            {inv.description}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                          {inv.periodStart && inv.periodEnd ? (
                            <span>
                              {formatDateRu(inv.periodStart, { short: true })} —{" "}
                              {formatDateRu(inv.periodEnd, { short: true })}
                            </span>
                          ) : (
                            formatDateRu(inv.createdAt, { short: true })
                          )}
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <Badge variant={st.variant} dot>
                            {st.label}
                          </Badge>
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap text-right font-display font-bold text-slate-900 tabular-nums">
                          {formatRub(inv.amountKopecks)}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              className="px-2.5 whitespace-nowrap"
                              loading={docLoadingKey === `${inv.id}-invoice`}
                              onClick={() =>
                                void handleOpenDocument(inv, "invoice")
                              }
                              leftIcon={<Printer className="h-3.5 w-3.5" />}
                            >
                              Счёт PDF
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="px-2.5 whitespace-nowrap"
                              loading={docLoadingKey === `${inv.id}-upd`}
                              onClick={() =>
                                void handleOpenDocument(inv, "upd")
                              }
                              leftIcon={<FileText className="h-3.5 w-3.5" />}
                            >
                              УПД / Акт
                            </Button>
                            {canPay ? (
                              <Button
                                variant="primary"
                                size="sm"
                                className="px-2.5 whitespace-nowrap"
                                onClick={() => {
                                  setPayingInvoice(inv);
                                  setPayInvoiceMethod("yookassa");
                                  setPayInvoiceInstant(false);
                                }}
                              >
                                Оплатить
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

      {/* ==================================================================== */}
      {/* UPGRADE / CHECKOUT MODAL */}
      {/* ==================================================================== */}
      <Modal
        open={Boolean(checkoutPlan)}
        onClose={() => setCheckoutPlan(null)}
        size="lg"
        title={
          checkoutPlan ? `Подключение тарифа «${checkoutPlan.name}»` : undefined
        }
        description="Выберите удобный способ оплаты. Доступ к новым лимитам откроется сразу после подтверждения."
        footer={
          <>
            <Button variant="outline" onClick={() => setCheckoutPlan(null)}>
              Отмена
            </Button>
            <Button
              type="submit"
              form="billing-checkout-form"
              loading={checkoutSubmitting}
              leftIcon={
                checkoutMethod === "invoice_b2b" ? (
                  <Printer className="h-4 w-4" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )
              }
            >
              {checkoutMethod === "invoice_b2b"
                ? "Сформировать счёт на оплату"
                : instantSandboxPay
                  ? "Подтвердить тестовую оплату"
                  : "Перейти к оплате"}
            </Button>
          </>
        }
      >
        {checkoutPlan ? (
          <form
            id="billing-checkout-form"
            onSubmit={handleCheckoutSubmit}
            className="space-y-5"
          >
            {/* Summary Banner */}
            <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Витрина — {checkoutPlan.name} (
                  {selectedCycle === "annual"
                    ? "годовая оплата −25%"
                    : "ежемесячная оплата"}
                  )
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  При переходе на более высокий тариф в середине оплаченного
                  периода действует автоматический зачёт неиспользованных дней
                  (proration).
                </p>
              </div>
              <div className="text-right tabular-nums">
                <div className="font-display text-xl font-extrabold text-brand-700">
                  {formatRub(
                    calculatePlanPriceKopecks(checkoutPlan.code, selectedCycle),
                  )}
                </div>
                <div className="text-[11px] text-slate-500">
                  включая НДС 20%
                </div>
              </div>
            </div>

            {/* Payment Method Picker */}
            <div className="space-y-2.5">
              <span className="block text-sm font-semibold text-slate-800">
                Способ оплаты
              </span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {PAYMENT_METHODS.map((pm) => {
                  const active = checkoutMethod === pm.code;
                  return (
                    <button
                      key={pm.code}
                      type="button"
                      onClick={() => setCheckoutMethod(pm.code)}
                      className={cn(
                        "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all",
                        active
                          ? "border-brand-600 bg-brand-50/50 ring-2 ring-brand-500/20"
                          : "border-slate-200 bg-white hover:border-slate-300",
                      )}
                    >
                      <div className="mt-0.5 shrink-0">{pm.icon}</div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 leading-snug">
                          {pm.title}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {pm.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Conditional B2B Fields OR Sandbox Instant Checkbox */}
            {checkoutMethod === "invoice_b2b" ? (
              <div className="space-y-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Building2 className="h-4 w-4 text-brand-600" />
                  Реквизиты плательщика (ИП / ООО)
                </div>
                <Input
                  label="Полное наименование организации или ИП"
                  required
                  placeholder="ООО «Северная Форма» или ИП Соколова А.В."
                  value={b2bLegalName}
                  onChange={(e) => setB2bLegalName(e.target.value)}
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="ИНН"
                    required
                    placeholder="7707083893"
                    value={b2bInn}
                    onChange={(e) =>
                      setB2bInn(e.target.value.replace(/\D/g, "").slice(0, 12))
                    }
                    error={
                      innValidationState === "invalid"
                        ? "Неверная контрольная сумма ИНН ФНС"
                        : undefined
                    }
                    rightAddon={
                      innValidationState === "valid" ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : innValidationState === "invalid" ? (
                        <AlertTriangle className="h-4 w-4 text-rose-500" />
                      ) : null
                    }
                  />
                  <Input
                    label="КПП (для ООО)"
                    placeholder="770701001"
                    value={b2bKpp}
                    onChange={(e) =>
                      setB2bKpp(e.target.value.replace(/\D/g, "").slice(0, 9))
                    }
                  />
                </div>
                <Input
                  label="Юридический адрес"
                  placeholder="125009, г. Москва, ул. Тверская, д. 7"
                  value={b2bLegalAddress}
                  onChange={(e) => setB2bLegalAddress(e.target.value)}
                />
              </div>
            ) : (
              <label className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={instantSandboxPay}
                  onChange={(e) => setInstantSandboxPay(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600"
                />
                <div className="text-xs">
                  <span className="font-semibold text-slate-900 block">
                    Мгновенное подтверждение в песочнице (без перехода на
                    платёжную страницу)
                  </span>
                  <span className="text-slate-600">
                    Если не отмечено — откроется интерактивная тестовая страница
                    оплаты картой РФ или СБП QR.
                  </span>
                </div>
              </label>
            )}
          </form>
        ) : null}
      </Modal>

      {/* ==================================================================== */}
      {/* PAY EXISTING INVOICE MODAL */}
      {/* ==================================================================== */}
      <Modal
        open={Boolean(payingInvoice)}
        onClose={() => setPayingInvoice(null)}
        size="md"
        title={
          payingInvoice
            ? `Оплата счёта ${payingInvoice.invoiceNumber}`
            : undefined
        }
        description={
          payingInvoice
            ? `${payingInvoice.description} · К оплате: ${formatRub(payingInvoice.amountKopecks)}`
            : undefined
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setPayingInvoice(null)}>
              Отмена
            </Button>
            <Button
              type="submit"
              form="pay-invoice-form"
              loading={payInvoiceSubmitting}
            >
              Оплатить{" "}
              {payingInvoice ? formatRub(payingInvoice.amountKopecks) : ""}
            </Button>
          </>
        }
      >
        {payingInvoice ? (
          <form
            id="pay-invoice-form"
            onSubmit={handlePayInvoiceSubmit}
            className="space-y-4"
          >
            <div className="space-y-2">
              {PAYMENT_METHODS.map((pm) => {
                const active = payInvoiceMethod === pm.code;
                return (
                  <button
                    key={pm.code}
                    type="button"
                    onClick={() => setPayInvoiceMethod(pm.code)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-all",
                      active
                        ? "border-brand-600 bg-brand-50/50 ring-2 ring-brand-500/20"
                        : "border-slate-200 bg-white hover:border-slate-300",
                    )}
                  >
                    {pm.icon}
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {pm.code === "invoice_b2b"
                          ? "Подтвердить безналичный платёж B2B (Sandbox)"
                          : pm.title}
                      </div>
                      <div className="text-xs text-slate-500">
                        {pm.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {payInvoiceMethod !== "invoice_b2b" ? (
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={payInvoiceInstant}
                  onChange={(e) => setPayInvoiceInstant(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600"
                />
                Подтвердить тестовую оплату сразу
              </label>
            ) : null}
          </form>
        ) : null}
      </Modal>
    </div>
  );
}

function QuotaBar({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number;
}) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const isNearLimit = pct >= 85;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span
          className={cn(
            "font-semibold tabular-nums",
            isNearLimit ? "text-rose-600" : "text-slate-900",
          )}
        >
          {new Intl.NumberFormat("ru-RU").format(used)} /{" "}
          {new Intl.NumberFormat("ru-RU").format(limit)}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={cn(
            "h-full rounded-full transition-all",
            isNearLimit ? "bg-rose-500" : "bg-brand-600",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
