"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Ban,
  CheckCircle2,
  Coins,
  CreditCard,
  ExternalLink,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatDateRu,
  formatRub,
  PAYMENT_PROVIDERS_CATALOG,
  PLAN_LIST,
  type BillingCycle,
  type PaymentProviderCode,
  type PlanCode,
} from "@vitrina/shared";
import { ApiError, apiGet, apiPatch } from "@/lib/api";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Modal,
  PageLoader,
  Select,
  Spinner,
  StatCard,
  Tabs,
  Textarea,
  useToast,
  type BadgeVariant,
} from "@/components/ui";

// ============================================================================
// API Response Types (matching apps/api/src/modules/platform/routes.ts)
// ============================================================================

interface PlanDistributionItem {
  planCode: PlanCode;
  planName: string;
  count: number;
  activeCount: number;
  trialingCount: number;
  pastDueCount: number;
  mrrKopecks: number;
}

interface PlatformOverview {
  totalStores: number;
  activeStores: number;
  pausedStores: number;
  suspendedStores: number;
  activeSubscriptions: number;
  trialingSubscriptions: number;
  pastDueSubscriptions: number;
  cancelledSubscriptions: number;
  mrrKopecks: number;
  arrKopecks: number;
  potentialTrialMrrKopecks: number;
  totalGmvKopecks: number;
  paidGmvKopecks: number;
  platformFeeRevenueKopecks: number;
  settledPlatformFeeKopecks: number;
  accruedPlatformFeeKopecks: number;
  paidSubscriptionRevenueKopecks: number;
  totalOrders: number;
  paidOrders: number;
  totalUsers: number;
  merchantUsers: number;
  superAdminUsers: number;
  planDistribution: PlanDistributionItem[];
}

interface PlatformStoreItem {
  id: string;
  name: string;
  slug: string;
  customDomain: string | null;
  city: string;
  status: "active" | "paused" | "suspended";
  createdAt: string;
  owner: {
    id: string;
    email: string;
    fullName: string;
    phone: string | null;
  };
  subscription: {
    id: string;
    planCode: PlanCode;
    planName: string;
    billingCycle: BillingCycle;
    status: "trialing" | "active" | "past_due" | "cancelled";
    priceKopecks: number;
    trialEndsAt: string | null;
    currentPeriodEnd: string;
  } | null;
  productsCount: number;
  ordersCount: number;
  gmvKopecks: number;
}

interface PlatformSubscriptionItem {
  id: string;
  storeId: string;
  planCode: PlanCode;
  planName: string;
  billingCycle: BillingCycle;
  status: "trialing" | "active" | "past_due" | "cancelled";
  priceKopecks: number;
  trialEndsAt: string | null;
  currentPeriodEnd: string;
  autoRenew: boolean;
  paymentProvider: string | null;
  paymentMethodLabel: string | null;
  dunningAttempts: number;
  lastPaymentError: string | null;
  createdAt: string;
  store: {
    id: string;
    name: string;
    slug: string;
    status: "active" | "paused" | "suspended";
  };
  owner: {
    id: string;
    email: string;
    fullName: string;
  };
}

interface PlatformFeeItem {
  id: string;
  storeId: string;
  orderId: string;
  paymentProvider: PaymentProviderCode;
  orderAmountKopecks: number;
  feeRateBps: number;
  feeAmountKopecks: number;
  status: "accrued" | "invoiced" | "settled" | "waived";
  createdAt: string;
  storeName: string;
  storeSlug: string;
  orderNumber: string | null;
}

interface PlatformFeesResponse {
  items: PlatformFeeItem[];
  summary: {
    totalAccruedKopecks: number;
    totalInvoicedKopecks: number;
    totalSettledKopecks: number;
    totalVolumeKopecks: number;
  };
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface PlatformUserItem {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  platformRole: "super_admin" | "merchant" | "customer";
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  storesCount: number;
}

interface PlatformAuditItem {
  id: string;
  storeId: string | null;
  actorUserId: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  storeName: string | null;
  storeSlug: string | null;
}

interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const PLAN_COLORS: Record<PlanCode, string> = {
  starter: "#6366F1",
  basic: "#0EA5E9",
  grow: "#10B981",
  business: "#F59E0B",
};

const STORE_STATUS_BADGE: Record<
  PlatformStoreItem["status"],
  { label: string; variant: BadgeVariant }
> = {
  active: { label: "Активен", variant: "success" },
  paused: { label: "На паузе", variant: "warning" },
  suspended: { label: "Заблокирован", variant: "danger" },
};

const SUB_STATUS_BADGE: Record<
  PlatformSubscriptionItem["status"],
  { label: string; variant: BadgeVariant }
> = {
  active: { label: "Активна", variant: "success" },
  trialing: { label: "Триал", variant: "info" },
  past_due: { label: "Просрочена", variant: "danger" },
  cancelled: { label: "Отменена", variant: "default" },
};

const FEE_STATUS_BADGE: Record<
  PlatformFeeItem["status"],
  { label: string; variant: BadgeVariant }
> = {
  accrued: { label: "Начислена", variant: "warning" },
  invoiced: { label: "В счёте", variant: "info" },
  settled: { label: "Погашена", variant: "success" },
  waived: { label: "Списана", variant: "default" },
};

const USER_ROLE_BADGE: Record<
  PlatformUserItem["platformRole"],
  { label: string; variant: BadgeVariant }
> = {
  super_admin: { label: "Суперадмин", variant: "brand" },
  merchant: { label: "Продавец", variant: "info" },
  customer: { label: "Покупатель", variant: "default" },
};

type ActiveTab = "stores" | "subscriptions" | "fees" | "users" | "audit";

export default function PlatformConsolePage() {
  const toast = useToast();

  const [overview, setOverview] = useState<PlatformOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>("stores");

  // Stores state
  const [storesData, setStoresData] =
    useState<PaginatedResponse<PlatformStoreItem> | null>(null);
  const [storesSearch, setStoresSearch] = useState("");
  const [storesStatusFilter, setStoresStatusFilter] = useState("");
  const [storesPlanFilter, setStoresPlanFilter] = useState("");
  const [storesPage, setStoresPage] = useState(1);

  // Subscriptions state
  const [subsData, setSubsData] =
    useState<PaginatedResponse<PlatformSubscriptionItem> | null>(null);
  const [subsSearch, setSubsSearch] = useState("");
  const [subsStatusFilter, setSubsStatusFilter] = useState("");
  const [subsPage, setSubsPage] = useState(1);

  // Fees state
  const [feesData, setFeesData] = useState<PlatformFeesResponse | null>(null);
  const [feesStatusFilter, setFeesStatusFilter] = useState("");
  const [feesPage, setFeesPage] = useState(1);

  // Users state
  const [usersData, setUsersData] =
    useState<PaginatedResponse<PlatformUserItem> | null>(null);
  const [usersSearch, setUsersSearch] = useState("");
  const [usersRoleFilter, setUsersRoleFilter] = useState("");
  const [usersPage, setUsersPage] = useState(1);

  // Audit logs state
  const [auditData, setAuditData] =
    useState<PaginatedResponse<PlatformAuditItem> | null>(null);
  const [auditSearch, setAuditSearch] = useState("");
  const [auditPage, setAuditPage] = useState(1);

  const [tabLoading, setTabLoading] = useState(false);

  // Status Change Modal
  const [statusModal, setStatusModal] = useState<{
    store: PlatformStoreItem;
    nextStatus: PlatformStoreItem["status"];
  } | null>(null);
  const [statusReason, setStatusReason] = useState("");
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const res = await apiGet<{ overview: PlatformOverview }>(
        "/api/platform/overview",
      );
      setOverview(res.overview);
    } catch (err) {
      toast.error(
        "Не удалось загрузить сводку платформы",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setOverviewLoading(false);
    }
  }, [toast]);

  const loadStores = useCallback(async () => {
    setTabLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(storesPage),
        limit: "15",
      });
      if (storesSearch.trim()) params.set("search", storesSearch.trim());
      if (storesStatusFilter) params.set("status", storesStatusFilter);
      if (storesPlanFilter) params.set("planCode", storesPlanFilter);
      const res = await apiGet<PaginatedResponse<PlatformStoreItem>>(
        `/api/platform/stores?${params.toString()}`,
      );
      setStoresData(res);
    } catch (err) {
      toast.error(
        "Ошибка загрузки магазинов",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setTabLoading(false);
    }
  }, [storesPage, storesSearch, storesStatusFilter, storesPlanFilter, toast]);

  const loadSubscriptions = useCallback(async () => {
    setTabLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(subsPage),
        limit: "15",
      });
      if (subsSearch.trim()) params.set("search", subsSearch.trim());
      if (subsStatusFilter) params.set("status", subsStatusFilter);
      const res = await apiGet<PaginatedResponse<PlatformSubscriptionItem>>(
        `/api/platform/subscriptions?${params.toString()}`,
      );
      setSubsData(res);
    } catch (err) {
      toast.error(
        "Ошибка загрузки подписок",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setTabLoading(false);
    }
  }, [subsPage, subsSearch, subsStatusFilter, toast]);

  const loadFees = useCallback(async () => {
    setTabLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(feesPage),
        limit: "20",
      });
      if (feesStatusFilter) params.set("status", feesStatusFilter);
      const res = await apiGet<PlatformFeesResponse>(
        `/api/platform/fees?${params.toString()}`,
      );
      setFeesData(res);
    } catch (err) {
      toast.error(
        "Ошибка загрузки реестра комиссий",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setTabLoading(false);
    }
  }, [feesPage, feesStatusFilter, toast]);

  const loadUsers = useCallback(async () => {
    setTabLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(usersPage),
        limit: "20",
      });
      if (usersSearch.trim()) params.set("search", usersSearch.trim());
      if (usersRoleFilter) params.set("platformRole", usersRoleFilter);
      const res = await apiGet<PaginatedResponse<PlatformUserItem>>(
        `/api/platform/users?${params.toString()}`,
      );
      setUsersData(res);
    } catch (err) {
      toast.error(
        "Ошибка загрузки пользователей",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setTabLoading(false);
    }
  }, [usersPage, usersSearch, usersRoleFilter, toast]);

  const loadAudit = useCallback(async () => {
    setTabLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(auditPage),
        limit: "25",
      });
      if (auditSearch.trim()) params.set("search", auditSearch.trim());
      const res = await apiGet<PaginatedResponse<PlatformAuditItem>>(
        `/api/platform/audit-logs?${params.toString()}`,
      );
      setAuditData(res);
    } catch (err) {
      toast.error(
        "Ошибка загрузки журнала аудита",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setTabLoading(false);
    }
  }, [auditPage, auditSearch, toast]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === "stores") void loadStores();
    else if (activeTab === "subscriptions") void loadSubscriptions();
    else if (activeTab === "fees") void loadFees();
    else if (activeTab === "users") void loadUsers();
    else if (activeTab === "audit") void loadAudit();
  }, [
    activeTab,
    loadStores,
    loadSubscriptions,
    loadFees,
    loadUsers,
    loadAudit,
  ]);

  async function handleConfirmStatusChange() {
    if (!statusModal) return;
    setStatusSubmitting(true);
    try {
      await apiPatch(`/api/platform/stores/${statusModal.store.id}/status`, {
        status: statusModal.nextStatus,
        ...(statusReason.trim() ? { reason: statusReason.trim() } : {}),
      });
      toast.success(
        "Статус магазина обновлён",
        `«${statusModal.store.name}» → ${STORE_STATUS_BADGE[statusModal.nextStatus].label}`,
      );
      setStatusModal(null);
      setStatusReason("");
      await Promise.all([loadOverview(), loadStores()]);
    } catch (err) {
      toast.error(
        "Не удалось изменить статус",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setStatusSubmitting(false);
    }
  }

  function handleRefreshAll() {
    void loadOverview();
    if (activeTab === "stores") void loadStores();
    else if (activeTab === "subscriptions") void loadSubscriptions();
    else if (activeTab === "fees") void loadFees();
    else if (activeTab === "users") void loadUsers();
    else if (activeTab === "audit") void loadAudit();
  }

  if (overviewLoading && !overview) {
    return <PageLoader label="Загрузка аналитики платформы Витрина..." />;
  }

  const pieData = (overview?.planDistribution ?? []).filter((p) => p.count > 0);
  const barData = (overview?.planDistribution ?? []).map((p) => ({
    name: p.planName,
    Магазины: p.count,
    Активные: p.activeCount,
    Триал: p.trialingCount,
    mrrRub: Math.round(p.mrrKopecks / 100),
  }));

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
            Управление платформой Витрина
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Сводные SaaS-метрики, мультитенантные магазины, подписки, комиссии и
            журнал безопасности.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefreshAll}
          leftIcon={<RefreshCw className="h-4 w-4" />}
        >
          Обновить данные
        </Button>
      </div>

      {/* KPI Grid (7 cards requested) */}
      {overview ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Магазины"
            value={overview.totalStores}
            subtitle={`Активны: ${overview.activeStores} · Пауза: ${overview.pausedStores} · Блок: ${overview.suspendedStores}`}
            icon={<Store className="h-5 w-5" />}
          />
          <StatCard
            title="Активные подписки"
            value={overview.activeSubscriptions}
            delta={
              overview.trialingSubscriptions > 0
                ? `+${overview.trialingSubscriptions} триал`
                : undefined
            }
            deltaType="positive"
            subtitle={`Просрочены: ${overview.pastDueSubscriptions} · Отменены: ${overview.cancelledSubscriptions}`}
            icon={<CreditCard className="h-5 w-5" />}
          />
          <StatCard
            title="MRR (регулярная выручка)"
            value={formatRub(overview.mrrKopecks)}
            subtitle={`Потенциал триалов: +${formatRub(overview.potentialTrialMrrKopecks)}/мес`}
            icon={<TrendingUp className="h-5 w-5" />}
          />
          <StatCard
            title="ARR (годовой темп)"
            value={formatRub(overview.arrKopecks)}
            subtitle={`Оплачено счетов: ${formatRub(overview.paidSubscriptionRevenueKopecks)}`}
            icon={<Activity className="h-5 w-5" />}
          />
          <StatCard
            title="Общий GMV витрин"
            value={formatRub(overview.totalGmvKopecks)}
            subtitle={`Заказов: ${overview.totalOrders} (оплачено: ${overview.paidOrders})`}
            icon={<ShoppingBag className="h-5 w-5" />}
          />
          <StatCard
            title="Комиссии платформы"
            value={formatRub(overview.platformFeeRevenueKopecks)}
            subtitle={`Погашено: ${formatRub(overview.settledPlatformFeeKopecks)} · Начислено: ${formatRub(overview.accruedPlatformFeeKopecks)}`}
            icon={<Coins className="h-5 w-5" />}
          />
          <StatCard
            title="Пользователи"
            value={overview.totalUsers}
            subtitle={`Продавцов: ${overview.merchantUsers} · Админов: ${overview.superAdminUsers}`}
            icon={<Users className="h-5 w-5" />}
            className="sm:col-span-2 lg:col-span-2"
          />
        </div>
      ) : null}

      {/* Recharts Visualizations: Plan Distribution */}
      {overview ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Распределение магазинов и MRR по тарифам</CardTitle>
              <CardDescription>
                Количество активных и пробных подписок по каждому тарифному
                плану
              </CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={barData}
                  margin={{ top: 8, right: 16, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: "#475569" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: "#64748B" }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="Активные"
                    stackId="a"
                    fill="#4F46E5"
                    radius={[0, 0, 4, 4]}
                  />
                  <Bar
                    dataKey="Триал"
                    stackId="a"
                    fill="#38BDF8"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Доля тарифных планов</CardTitle>
              <CardDescription>
                Разбивка всех подписок и текущий MRR по планам
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {pieData.length > 0 ? (
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="count"
                        nameKey="planName"
                        cx="50%"
                        cy="50%"
                        innerRadius={44}
                        outerRadius={72}
                        paddingAngle={3}
                      >
                        {pieData.map((entry) => (
                          <Cell
                            key={entry.planCode}
                            fill={PLAN_COLORS[entry.planCode]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: number) => [`${value} маг.`, "Подписки"]}
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid #E2E8F0",
                          fontSize: "12px",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-slate-400">
                  Подписки ещё не созданы
                </div>
              )}

              <div className="space-y-2 border-t border-slate-100 pt-3">
                {overview.planDistribution.map((plan) => (
                  <div
                    key={plan.planCode}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor: PLAN_COLORS[plan.planCode],
                        }}
                      />
                      <span className="font-medium text-slate-700">
                        {plan.planName}
                      </span>
                      <span className="text-slate-400">({plan.count})</span>
                    </div>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      MRR {formatRub(plan.mrrKopecks)}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Main Tabbed Tables */}
      <Card>
        <div className="px-6 pt-3">
          <Tabs
            value={activeTab}
            onChange={(id) => setActiveTab(id as ActiveTab)}
            items={[
              {
                id: "stores",
                label: "Магазины",
                badge: overview?.totalStores,
                icon: <Store className="h-4 w-4" />,
              },
              {
                id: "subscriptions",
                label: "Подписки",
                badge:
                  overview !== null
                    ? overview.activeSubscriptions +
                      overview.trialingSubscriptions
                    : undefined,
                icon: <CreditCard className="h-4 w-4" />,
              },
              {
                id: "fees",
                label: "Комиссии (Ledger)",
                icon: <Coins className="h-4 w-4" />,
              },
              {
                id: "users",
                label: "Пользователи",
                badge: overview?.totalUsers,
                icon: <Users className="h-4 w-4" />,
              },
              {
                id: "audit",
                label: "Журнал аудита",
                icon: <ShieldCheck className="h-4 w-4" />,
              },
            ]}
          />
        </div>

        <CardContent className="space-y-5">
          {/* ============================================================
              TAB 1: STORES
             ============================================================ */}
          {activeTab === "stores" ? (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Input
                  placeholder="Поиск по названию, поддомену, домену или e-mail владельца..."
                  value={storesSearch}
                  onChange={(e) => {
                    setStoresSearch(e.target.value);
                    setStoresPage(1);
                  }}
                  leftAddon={<Search className="h-4 w-4" />}
                  wrapperClassName="flex-1"
                />
                <Select
                  value={storesStatusFilter}
                  onChange={(e) => {
                    setStoresStatusFilter(e.target.value);
                    setStoresPage(1);
                  }}
                  wrapperClassName="sm:w-44"
                  options={[
                    { value: "", label: "Все статусы" },
                    { value: "active", label: "Активен" },
                    { value: "paused", label: "На паузе" },
                    { value: "suspended", label: "Заблокирован" },
                  ]}
                />
                <Select
                  value={storesPlanFilter}
                  onChange={(e) => {
                    setStoresPlanFilter(e.target.value);
                    setStoresPage(1);
                  }}
                  wrapperClassName="sm:w-44"
                  options={[
                    { value: "", label: "Все тарифы" },
                    ...PLAN_LIST.map((p) => ({ value: p.code, label: p.name })),
                  ]}
                />
              </div>

              {tabLoading && !storesData ? (
                <div className="flex justify-center py-12">
                  <Spinner size="lg" />
                </div>
              ) : !storesData || storesData.items.length === 0 ? (
                <EmptyState
                  icon={<Store className="h-6 w-6" />}
                  title="Магазины не найдены"
                  description="Попробуйте изменить параметры поиска или фильтры."
                />
              ) : (
                <>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full min-w-[920px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-3">Магазин</th>
                          <th className="px-4 py-3">Владелец</th>
                          <th className="px-4 py-3">Тариф</th>
                          <th className="px-4 py-3 text-right">Товары</th>
                          <th className="px-4 py-3 text-right">Заказы</th>
                          <th className="px-4 py-3 text-right">GMV</th>
                          <th className="px-4 py-3">Статус</th>
                          <th className="px-4 py-3 text-right">Управление</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {storesData.items.map((store) => {
                          const statusMeta = STORE_STATUS_BADGE[store.status];
                          return (
                            <tr
                              key={store.id}
                              className="hover:bg-slate-50/70 transition-colors"
                            >
                              <td className="px-4 py-3.5">
                                <div className="font-semibold text-slate-950">
                                  {store.name}
                                </div>
                                <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                                  <span className="font-mono">
                                    /s/{store.slug}
                                  </span>
                                  <Link
                                    href={`/s/${store.slug}`}
                                    target="_blank"
                                    className="inline-flex items-center gap-0.5 text-brand-600 hover:underline"
                                  >
                                    Витрина
                                    <ExternalLink className="h-3 w-3" />
                                  </Link>
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="font-medium text-slate-800">
                                  {store.owner.fullName}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {store.owner.email}
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                {store.subscription ? (
                                  <div className="space-y-1">
                                    <div className="font-semibold text-slate-900">
                                      {store.subscription.planName}
                                    </div>
                                    <Badge
                                      variant={
                                        SUB_STATUS_BADGE[
                                          store.subscription.status
                                        ].variant
                                      }
                                    >
                                      {
                                        SUB_STATUS_BADGE[
                                          store.subscription.status
                                        ].label
                                      }
                                    </Badge>
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-400">
                                    Нет подписки
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3.5 text-right font-medium tabular-nums text-slate-700">
                                {store.productsCount}
                              </td>
                              <td className="px-4 py-3.5 text-right font-medium tabular-nums text-slate-700">
                                {store.ordersCount}
                              </td>
                              <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-950">
                                {formatRub(store.gmvKopecks)}
                              </td>
                              <td className="px-4 py-3.5">
                                <Badge variant={statusMeta.variant} dot>
                                  {statusMeta.label}
                                </Badge>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="flex items-center justify-end gap-1.5">
                                  {store.status !== "active" ? (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                                      leftIcon={
                                        <PlayCircle className="h-3.5 w-3.5" />
                                      }
                                      onClick={() =>
                                        setStatusModal({
                                          store,
                                          nextStatus: "active",
                                        })
                                      }
                                    >
                                      Активировать
                                    </Button>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      leftIcon={
                                        <PauseCircle className="h-3.5 w-3.5" />
                                      }
                                      onClick={() =>
                                        setStatusModal({
                                          store,
                                          nextStatus: "paused",
                                        })
                                      }
                                    >
                                      Пауза
                                    </Button>
                                  )}
                                  {store.status !== "suspended" ? (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                      leftIcon={<Ban className="h-3.5 w-3.5" />}
                                      onClick={() =>
                                        setStatusModal({
                                          store,
                                          nextStatus: "suspended",
                                        })
                                      }
                                    >
                                      Блок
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
                  <PaginationBar
                    page={storesData.page}
                    totalPages={storesData.totalPages}
                    total={storesData.total}
                    onPageChange={setStoresPage}
                  />
                </>
              )}
            </>
          ) : null}

          {/* ============================================================
              TAB 2: SUBSCRIPTIONS
             ============================================================ */}
          {activeTab === "subscriptions" ? (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Input
                  placeholder="Поиск по магазину или e-mail владельца..."
                  value={subsSearch}
                  onChange={(e) => {
                    setSubsSearch(e.target.value);
                    setSubsPage(1);
                  }}
                  leftAddon={<Search className="h-4 w-4" />}
                  wrapperClassName="flex-1"
                />
                <Select
                  value={subsStatusFilter}
                  onChange={(e) => {
                    setSubsStatusFilter(e.target.value);
                    setSubsPage(1);
                  }}
                  wrapperClassName="sm:w-48"
                  options={[
                    { value: "", label: "Все статусы" },
                    { value: "active", label: "Активна" },
                    { value: "trialing", label: "Триал" },
                    { value: "past_due", label: "Просрочена" },
                    { value: "cancelled", label: "Отменена" },
                  ]}
                />
              </div>

              {tabLoading && !subsData ? (
                <div className="flex justify-center py-12">
                  <Spinner size="lg" />
                </div>
              ) : !subsData || subsData.items.length === 0 ? (
                <EmptyState
                  icon={<CreditCard className="h-6 w-6" />}
                  title="Подписок не найдено"
                />
              ) : (
                <>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-3">Магазин</th>
                          <th className="px-4 py-3">Тариф и цикл</th>
                          <th className="px-4 py-3">Статус</th>
                          <th className="px-4 py-3 text-right">Сумма</th>
                          <th className="px-4 py-3">Способ оплаты</th>
                          <th className="px-4 py-3">Период до</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {subsData.items.map((sub) => {
                          const st = SUB_STATUS_BADGE[sub.status];
                          return (
                            <tr key={sub.id} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3.5">
                                <div className="font-semibold text-slate-950">
                                  {sub.store.name}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {sub.owner.email}
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="font-semibold text-slate-900">
                                  {sub.planName}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {sub.billingCycle === "annual"
                                    ? "Годовая (−25%)"
                                    : "Ежемесячная"}
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                <Badge variant={st.variant} dot>
                                  {st.label}
                                </Badge>
                                {sub.dunningAttempts > 0 ? (
                                  <p className="mt-1 text-[11px] text-rose-600">
                                    Попыток списания: {sub.dunningAttempts}
                                  </p>
                                ) : null}
                              </td>
                              <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-950">
                                {formatRub(sub.priceKopecks)}
                              </td>
                              <td className="px-4 py-3.5 text-xs text-slate-600">
                                {sub.paymentMethodLabel || "Карта не привязана"}
                              </td>
                              <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                                {formatDateRu(sub.currentPeriodEnd, {
                                  short: true,
                                })}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar
                    page={subsData.page}
                    totalPages={subsData.totalPages}
                    total={subsData.total}
                    onPageChange={setSubsPage}
                  />
                </>
              )}
            </>
          ) : null}

          {/* ============================================================
              TAB 3: PLATFORM FEES LEDGER
             ============================================================ */}
          {activeTab === "fees" ? (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {feesData ? (
                  <div className="flex flex-wrap gap-3 text-xs">
                    <span className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 font-semibold text-amber-800 tabular-nums">
                      Начислено: {formatRub(feesData.summary.totalAccruedKopecks)}
                    </span>
                    <span className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 font-semibold text-sky-800 tabular-nums">
                      В счетах: {formatRub(feesData.summary.totalInvoicedKopecks)}
                    </span>
                    <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800 tabular-nums">
                      Погашено: {formatRub(feesData.summary.totalSettledKopecks)}
                    </span>
                  </div>
                ) : (
                  <div />
                )}

                <Select
                  value={feesStatusFilter}
                  onChange={(e) => {
                    setFeesStatusFilter(e.target.value);
                    setFeesPage(1);
                  }}
                  wrapperClassName="sm:w-48"
                  options={[
                    { value: "", label: "Все статусы" },
                    { value: "accrued", label: "Начислена" },
                    { value: "invoiced", label: "В счёте" },
                    { value: "settled", label: "Погашена" },
                    { value: "waived", label: "Списана" },
                  ]}
                />
              </div>

              {tabLoading && !feesData ? (
                <div className="flex justify-center py-12">
                  <Spinner size="lg" />
                </div>
              ) : !feesData || feesData.items.length === 0 ? (
                <EmptyState
                  icon={<Coins className="h-6 w-6" />}
                  title="Начислений комиссий пока нет"
                  description="Комиссии появляются автоматически при оплате заказов через сторонние платёжные шлюзы (ЮKassa / Т-Касса / СБП)."
                />
              ) : (
                <>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-3">Дата</th>
                          <th className="px-4 py-3">Магазин</th>
                          <th className="px-4 py-3">Заказ</th>
                          <th className="px-4 py-3">Шлюз</th>
                          <th className="px-4 py-3 text-right">Сумма заказа</th>
                          <th className="px-4 py-3 text-right">Ставка</th>
                          <th className="px-4 py-3 text-right">Комиссия</th>
                          <th className="px-4 py-3">Статус</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {feesData.items.map((fee) => {
                          const st = FEE_STATUS_BADGE[fee.status];
                          const providerName =
                            PAYMENT_PROVIDERS_CATALOG[fee.paymentProvider]
                              ?.shortName ?? fee.paymentProvider;
                          return (
                            <tr key={fee.id} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3 text-xs text-slate-500 tabular-nums">
                                {formatDateRu(fee.createdAt, {
                                  short: true,
                                  withTime: true,
                                })}
                              </td>
                              <td className="px-4 py-3 font-medium text-slate-900">
                                {fee.storeName}
                              </td>
                              <td className="px-4 py-3 font-mono text-xs text-slate-700">
                                {fee.orderNumber ?? "—"}
                              </td>
                              <td className="px-4 py-3 text-xs text-slate-600">
                                {providerName}
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                                {formatRub(fee.orderAmountKopecks)}
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-xs text-slate-500">
                                {(fee.feeRateBps / 100)
                                  .toFixed(2)
                                  .replace(".", ",")}
                                %
                              </td>
                              <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-950">
                                {formatRub(fee.feeAmountKopecks)}
                              </td>
                              <td className="px-4 py-3">
                                <Badge variant={st.variant}>{st.label}</Badge>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar
                    page={feesData.page}
                    totalPages={feesData.totalPages}
                    total={feesData.total}
                    onPageChange={setFeesPage}
                  />
                </>
              )}
            </>
          ) : null}

          {/* ============================================================
              TAB 4: USERS
             ============================================================ */}
          {activeTab === "users" ? (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Input
                  placeholder="Поиск по имени, e-mail или телефону..."
                  value={usersSearch}
                  onChange={(e) => {
                    setUsersSearch(e.target.value);
                    setUsersPage(1);
                  }}
                  leftAddon={<Search className="h-4 w-4" />}
                  wrapperClassName="flex-1"
                />
                <Select
                  value={usersRoleFilter}
                  onChange={(e) => {
                    setUsersRoleFilter(e.target.value);
                    setUsersPage(1);
                  }}
                  wrapperClassName="sm:w-48"
                  options={[
                    { value: "", label: "Все роли" },
                    { value: "super_admin", label: "Суперадмин" },
                    { value: "merchant", label: "Продавец" },
                    { value: "customer", label: "Покупатель" },
                  ]}
                />
              </div>

              {tabLoading && !usersData ? (
                <div className="flex justify-center py-12">
                  <Spinner size="lg" />
                </div>
              ) : !usersData || usersData.items.length === 0 ? (
                <EmptyState
                  icon={<Users className="h-6 w-6" />}
                  title="Пользователи не найдены"
                />
              ) : (
                <>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-3">Пользователь</th>
                          <th className="px-4 py-3">Телефон</th>
                          <th className="px-4 py-3">Роль</th>
                          <th className="px-4 py-3 text-right">Магазины</th>
                          <th className="px-4 py-3">Последний вход</th>
                          <th className="px-4 py-3">Регистрация</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {usersData.items.map((u) => {
                          const roleMeta = USER_ROLE_BADGE[u.platformRole];
                          return (
                            <tr key={u.id} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3.5">
                                <div className="font-semibold text-slate-950">
                                  {u.fullName}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {u.email}
                                </div>
                              </td>
                              <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                                {u.phone || "—"}
                              </td>
                              <td className="px-4 py-3.5">
                                <Badge variant={roleMeta.variant}>
                                  {roleMeta.label}
                                </Badge>
                              </td>
                              <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900">
                                {u.storesCount}
                              </td>
                              <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums">
                                {u.lastLoginAt
                                  ? formatDateRu(u.lastLoginAt, {
                                      short: true,
                                      withTime: true,
                                    })
                                  : "—"}
                              </td>
                              <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums">
                                {formatDateRu(u.createdAt, { short: true })}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar
                    page={usersData.page}
                    totalPages={usersData.totalPages}
                    total={usersData.total}
                    onPageChange={setUsersPage}
                  />
                </>
              )}
            </>
          ) : null}

          {/* ============================================================
              TAB 5: AUDIT LOGS
             ============================================================ */}
          {activeTab === "audit" ? (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Input
                  placeholder="Поиск по действию (например, auth.login), e-mail или типу сущности..."
                  value={auditSearch}
                  onChange={(e) => {
                    setAuditSearch(e.target.value);
                    setAuditPage(1);
                  }}
                  leftAddon={<Search className="h-4 w-4" />}
                  wrapperClassName="flex-1"
                />
              </div>

              {tabLoading && !auditData ? (
                <div className="flex justify-center py-12">
                  <Spinner size="lg" />
                </div>
              ) : !auditData || auditData.items.length === 0 ? (
                <EmptyState
                  icon={<ShieldCheck className="h-6 w-6" />}
                  title="Записей в журнале аудита нет"
                />
              ) : (
                <>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-3">Время (МСК)</th>
                          <th className="px-4 py-3">Событие</th>
                          <th className="px-4 py-3">Инициатор</th>
                          <th className="px-4 py-3">Магазин</th>
                          <th className="px-4 py-3">Сущность</th>
                          <th className="px-4 py-3">IP</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {auditData.items.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                              {formatDateRu(log.createdAt, {
                                short: true,
                                withTime: true,
                              })}
                            </td>
                            <td className="px-4 py-3">
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-800">
                                {log.action}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-700">
                              {log.actorEmail || "Система"}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-700">
                              {log.storeName || "—"}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500">
                              {log.entityType}
                              {log.entityId ? (
                                <span className="ml-1 font-mono text-[11px] text-slate-400">
                                  ({log.entityId.slice(0, 8)})
                                </span>
                              ) : null}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-400">
                              {log.ipAddress || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar
                    page={auditData.page}
                    totalPages={auditData.totalPages}
                    total={auditData.total}
                    onPageChange={setAuditPage}
                  />
                </>
              )}
            </>
          ) : null}
        </CardContent>
      </Card>

      {/* Store Status Confirmation Modal */}
      <Modal
        open={Boolean(statusModal)}
        onClose={() => {
          if (!statusSubmitting) {
            setStatusModal(null);
            setStatusReason("");
          }
        }}
        title="Изменение статуса магазина"
        description={
          statusModal
            ? `Магазин «${statusModal.store.name}» (${statusModal.store.slug})`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              disabled={statusSubmitting}
              onClick={() => {
                setStatusModal(null);
                setStatusReason("");
              }}
            >
              Отмена
            </Button>
            <Button
              variant={
                statusModal?.nextStatus === "suspended" ? "danger" : "primary"
              }
              loading={statusSubmitting}
              onClick={handleConfirmStatusChange}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              Подтвердить
            </Button>
          </>
        }
      >
        {statusModal ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <span>Новый статус:</span>
              <Badge
                variant={STORE_STATUS_BADGE[statusModal.nextStatus].variant}
                dot
              >
                {STORE_STATUS_BADGE[statusModal.nextStatus].label}
              </Badge>
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
              {statusModal.nextStatus === "active"
                ? "Витрина снова станет доступна покупателям, приём заказов и вебхуки возобновятся."
                : statusModal.nextStatus === "paused"
                  ? "Магазин будет временно поставлен на паузу — витрина закроется для новых заказов."
                  : "Магазин будет заблокирован администратором платформы, домен и витрина будут отключены."}
            </p>
            <Textarea
              label="Причина изменения (записывается в журнал аудита)"
              placeholder="Например, запрос владельца или просрочка оплаты подписки"
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
            />
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function PaginationBar({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (nextPage: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-500">
      <span>
        Всего записей: <strong className="text-slate-800">{total}</strong> ·
        Страница {page} из {totalPages}
      </span>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Назад
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Вперёд
        </Button>
      </div>
    </div>
  );
}
