"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CreditCard,
  Download,
  Package,
  ShoppingBag,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  DELIVERY_PROVIDERS_CATALOG,
  formatCountRu,
  formatDateRu,
  formatRub,
  type DeliveryProviderCode,
  type OrderStatus,
  type PaymentProviderCode,
} from "@vitrina/shared";
import { apiGet, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  PageLoader,
  StatCard,
  useToast,
  type BadgeVariant,
} from "@/components/ui";

interface AnalyticsData {
  periodDays: number;
  kpis: {
    revenueKopecks: number;
    ordersCount: number;
    paidOrdersCount: number;
    averageOrderValueKopecks: number;
    customersCount: number;
    productsCount: number;
    activeProductsCount: number;
    ozonSyncedCount: number;
    wbSyncedCount: number;
    platformFeesKopecks: number;
    lowStockCount: number;
  };
  revenueByDay: Array<{
    date: string;
    revenueKopecks: number;
    ordersCount: number;
  }>;
  topProducts: Array<{
    productId: string | null;
    title: string;
    sku: string;
    imageUrl: string | null;
    unitsSold: number;
    revenueKopecks: number;
    ordersCount: number;
  }>;
  byDeliveryProvider: Array<{
    providerCode: DeliveryProviderCode;
    providerName: string;
    ordersCount: number;
    revenueKopecks: number;
  }>;
  byPaymentProvider: Array<{
    providerCode: PaymentProviderCode;
    providerName: string;
    ordersCount: number;
    paidOrdersCount: number;
    revenueKopecks: number;
  }>;
  byStatus: Array<{
    status: OrderStatus;
    label: string;
    count: number;
    revenueKopecks: number;
  }>;
}

const PERIOD_OPTIONS = [
  { days: 7, label: "7 дней" },
  { days: 30, label: "30 дней" },
  { days: 90, label: "90 дней" },
] as const;

const STATUS_BADGE_VARIANT: Record<OrderStatus, BadgeVariant> = {
  new: "info",
  confirmed: "brand",
  processing: "warning",
  shipped: "brand",
  delivered: "success",
  cancelled: "danger",
  refunded: "default",
};

const STATUS_BAR_COLOR: Record<OrderStatus, string> = {
  new: "bg-sky-500",
  confirmed: "bg-brand-500",
  processing: "bg-amber-500",
  shipped: "bg-indigo-500",
  delivered: "bg-emerald-500",
  cancelled: "bg-rose-500",
  refunded: "bg-slate-400",
};

function formatAxisDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}`;
}

export default function AdminAnalyticsPage() {
  const { activeStore } = useAuth();
  const { toast } = useToast();
  const storeId = activeStore?.id;

  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [areaMetric, setAreaMetric] = useState<"revenue" | "orders">("revenue");

  const loadAnalytics = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<AnalyticsData>(
        `/api/stores/${storeId}/analytics?days=${days}`,
      );
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Не удалось загрузить аналитику.",
      );
    } finally {
      setLoading(false);
    }
  }, [storeId, days]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const handleExportCsv = async () => {
    if (!storeId || !activeStore) return;
    setExporting(true);
    try {
      const csvText = await apiGet<string>(
        `/api/stores/${storeId}/analytics/export/csv?days=${days}`,
      );
      const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `vitrina-analytics-${activeStore.slug}-${days}d.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success(`Отчёт аналитики за ${days} дн. выгружен в CSV`);
    } catch (err) {
      toast.error(
        "Не удалось экспортировать отчёт",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setExporting(false);
    }
  };

  const areaChartData = useMemo(() => {
    if (!data) return [];
    return data.revenueByDay.map((d) => ({
      ...d,
      label: formatAxisDate(d.date),
      revenueRub: Math.round(d.revenueKopecks / 100),
    }));
  }, [data]);

  const deliveryChartData = useMemo(() => {
    if (!data) return [];
    return data.byDeliveryProvider.map((item) => ({
      ...item,
      revenueRub: Math.round(item.revenueKopecks / 100),
      color:
        DELIVERY_PROVIDERS_CATALOG[item.providerCode]?.badgeColor ?? "#4F46E5",
    }));
  }, [data]);

  const totalStatusCount = useMemo(() => {
    if (!data) return 0;
    return data.byStatus.reduce((sum, s) => sum + s.count, 0);
  }, [data]);

  const topProductsRevenueTotal = useMemo(() => {
    if (!data) return 0;
    return data.topProducts.reduce((sum, p) => sum + p.revenueKopecks, 0);
  }, [data]);

  if (!activeStore) return null;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header with Period Switcher & CSV Export */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="desk-heading">Аналитика</h1>
          <p className="desk-lede">
            Сравните продажи, оплату и доставку за выбранный период.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => setDays(opt.days)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                  days === opt.days
                    ? "bg-brand-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            variant="outline"
            size="sm"
            loading={exporting}
            onClick={() => void handleExportCsv()}
            leftIcon={<Download className="h-4 w-4" />}
          >
            Экспорт CSV
          </Button>
        </div>
      </div>

      {loading && !data ? (
        <PageLoader label="Строим отчёты и графики..." />
      ) : error && !data ? (
        <EmptyState
          title="Не удалось загрузить аналитику"
          description={error}
          action={
            <Button onClick={() => void loadAnalytics()}>Повторить</Button>
          }
        />
      ) : data ? (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title={`Выручка (${days} дн.)`}
              value={formatRub(data.kpis.revenueKopecks)}
              subtitle={`Комиссия платформы: ${formatRub(data.kpis.platformFeesKopecks)}`}
              icon={<Wallet className="h-5 w-5" />}
            />
            <StatCard
              title="Заказы"
              value={new Intl.NumberFormat("ru-RU").format(
                data.kpis.ordersCount,
              )}
              delta={
                data.kpis.ordersCount > 0
                  ? `${Math.round((data.kpis.paidOrdersCount / data.kpis.ordersCount) * 100)}% оплачено`
                  : "0 оплачено"
              }
              deltaType={data.kpis.paidOrdersCount > 0 ? "positive" : "neutral"}
              subtitle={`Оплаченных заказов: ${data.kpis.paidOrdersCount}`}
              icon={<ShoppingBag className="h-5 w-5" />}
            />
            <StatCard
              title="Средний чек (AOV)"
              value={formatRub(data.kpis.averageOrderValueKopecks)}
              subtitle={`За выбранный период (${days} дн.)`}
              icon={<TrendingUp className="h-5 w-5" />}
            />
            <StatCard
              title="Клиенты и каталог"
              value={formatCountRu(data.kpis.customersCount, [
                "клиент",
                "клиента",
                "клиентов",
              ])}
              subtitle={`Активных товаров: ${data.kpis.activeProductsCount} из ${data.kpis.productsCount}`}
              icon={<Users className="h-5 w-5" />}
            />
          </div>

          {/* Primary Charts: AreaChart (Revenue by Day) + BarChart (Delivery Providers) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Revenue by Day AreaChart */}
            <Card className="min-w-0 lg:col-span-7">
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Выручка по дням</CardTitle>
                  <CardDescription>
                    Ежедневная динамика продаж за {days} дней
                  </CardDescription>
                </div>
                <div className="inline-flex rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setAreaMetric("revenue")}
                    className={cn(
                      "rounded-md px-3 py-1 text-xs font-semibold transition-all",
                      areaMetric === "revenue"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900",
                    )}
                  >
                    Выручка (₽)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAreaMetric("orders")}
                    className={cn(
                      "rounded-md px-3 py-1 text-xs font-semibold transition-all",
                      areaMetric === "orders"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900",
                    )}
                  >
                    Заказы
                  </button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={areaChartData}
                      margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient
                          id="anlBrandGrad"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="#4F46E5"
                            stopOpacity={0.28}
                          />
                          <stop
                            offset="95%"
                            stopColor="#4F46E5"
                            stopOpacity={0.01}
                          />
                        </linearGradient>
                        <linearGradient
                          id="anlGreenGrad"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="#10B981"
                            stopOpacity={0.28}
                          />
                          <stop
                            offset="95%"
                            stopColor="#10B981"
                            stopOpacity={0.01}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#E2E8F0"
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#64748B" }}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={20}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: "#64748B" }}
                        tickLine={false}
                        axisLine={false}
                        width={64}
                        tickFormatter={(v: number) =>
                          areaMetric === "revenue"
                            ? `${new Intl.NumberFormat("ru-RU").format(v)} ₽`
                            : String(v)
                        }
                      />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) {
                            return null;
                          }
                          const pt = payload[0]?.payload as
                            | {
                                date: string;
                                revenueKopecks: number;
                                ordersCount: number;
                              }
                            | undefined;
                          if (!pt) return null;
                          return (
                            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-elevated">
                              <p className="text-xs font-semibold text-slate-900">
                                {formatDateRu(pt.date)}
                              </p>
                              <div className="mt-1.5 space-y-1 text-xs">
                                <p className="flex justify-between gap-4 text-slate-600">
                                  <span>Выручка:</span>
                                  <span className="font-bold text-slate-900 tabular-nums">
                                    {formatRub(pt.revenueKopecks)}
                                  </span>
                                </p>
                                <p className="flex justify-between gap-4 text-slate-600">
                                  <span>Заказов:</span>
                                  <span className="font-bold text-slate-900 tabular-nums">
                                    {pt.ordersCount}
                                  </span>
                                </p>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey={
                          areaMetric === "revenue"
                            ? "revenueRub"
                            : "ordersCount"
                        }
                        stroke={
                          areaMetric === "revenue" ? "#4F46E5" : "#10B981"
                        }
                        strokeWidth={2.5}
                        fill={
                          areaMetric === "revenue"
                            ? "url(#anlBrandGrad)"
                            : "url(#anlGreenGrad)"
                        }
                        activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Delivery Providers BarChart */}
            <Card className="min-w-0 lg:col-span-5">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Доставка по перевозчикам</CardTitle>
                  <CardDescription>
                    Количество отправлений по службам РФ
                  </CardDescription>
                </div>
                <Truck className="h-5 w-5 text-slate-400" />
              </CardHeader>
              <CardContent>
                {deliveryChartData.length > 0 ? (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={deliveryChartData}
                        layout="vertical"
                        margin={{ top: 6, right: 16, left: 8, bottom: 6 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          horizontal={false}
                          stroke="#E2E8F0"
                        />
                        <XAxis
                          type="number"
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: "#64748B" }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="providerName"
                          width={116}
                          tick={{
                            fontSize: 11,
                            fill: "#334155",
                            fontWeight: 500,
                          }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(148, 163, 184, 0.1)" }}
                          content={({ active, payload }) => {
                            if (!active || !payload || payload.length === 0) {
                              return null;
                            }
                            const pt = payload[0]?.payload as
                              | {
                                  providerName: string;
                                  ordersCount: number;
                                  revenueKopecks: number;
                                }
                              | undefined;
                            if (!pt) return null;
                            return (
                              <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-elevated text-xs">
                                <p className="font-bold text-slate-900">
                                  {pt.providerName}
                                </p>
                                <p className="mt-1 text-slate-600">
                                  Заказов:{" "}
                                  <span className="font-semibold text-slate-900 tabular-nums">
                                    {pt.ordersCount}
                                  </span>
                                </p>
                                <p className="text-slate-600">
                                  Выручка:{" "}
                                  <span className="font-semibold text-slate-900 tabular-nums">
                                    {formatRub(pt.revenueKopecks)}
                                  </span>
                                </p>
                              </div>
                            );
                          }}
                        />
                        <Bar
                          dataKey="ordersCount"
                          radius={[0, 8, 8, 0]}
                          barSize={22}
                        >
                          {deliveryChartData.map((entry) => (
                            <Cell key={entry.providerCode} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex h-72 flex-col items-center justify-center text-center">
                    <BarChart3 className="h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-sm font-medium text-slate-600">
                      Нет доставок за выбранный период
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Payment Gateways Breakdown & Order Status Distribution */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Payment Gateways */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Платёжные шлюзы</CardTitle>
                  <CardDescription>
                    Структура оплат и конверсия по способам оплаты
                  </CardDescription>
                </div>
                <CreditCard className="h-5 w-5 text-slate-400" />
              </CardHeader>
              <CardContent className="p-0">
                {data.byPaymentProvider.length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-500">
                    За выбранный период оплат не было.
                  </div>
                ) : (
                  <div className="w-full overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-6 py-2.5">Способ оплаты</th>
                          <th className="px-4 py-2.5 text-center">Заказов</th>
                          <th className="px-4 py-2.5 text-center">Оплачено</th>
                          <th className="px-6 py-2.5 text-right">Выручка</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.byPaymentProvider.map((gateway) => {
                          const conv =
                            gateway.ordersCount > 0
                              ? Math.round(
                                  (gateway.paidOrdersCount /
                                    gateway.ordersCount) *
                                    100,
                                )
                              : 0;
                          return (
                            <tr key={gateway.providerCode}>
                              <td className="px-6 py-3.5">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-slate-900">
                                    {gateway.providerName}
                                  </span>
                                  {gateway.providerCode === "vitrina_pay" ? (
                                    <Badge variant="success" size="sm">
                                      0%
                                    </Badge>
                                  ) : null}
                                </div>
                              </td>
                              <td className="px-4 py-3.5 text-center font-medium text-slate-700 tabular-nums">
                                {gateway.ordersCount}
                              </td>
                              <td className="px-4 py-3.5 text-center tabular-nums">
                                <span className="font-semibold text-emerald-700">
                                  {gateway.paidOrdersCount}
                                </span>
                                <span className="ml-1 text-xs text-slate-400">
                                  ({conv}%)
                                </span>
                              </td>
                              <td className="px-6 py-3.5 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                {formatRub(gateway.revenueKopecks)}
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

            {/* Order Status Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>Распределение по статусам заказов</CardTitle>
                <CardDescription>
                  Воронка исполнения заказов за {days} дней
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3.5">
                {data.byStatus.map((row) => {
                  const pct =
                    totalStatusCount > 0
                      ? Math.round((row.count / totalStatusCount) * 100)
                      : 0;
                  return (
                    <div key={row.status} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={STATUS_BADGE_VARIANT[row.status]}
                            size="sm"
                          >
                            {row.label}
                          </Badge>
                          <span className="text-slate-500 tabular-nums">
                            {formatCountRu(row.count, [
                              "заказ",
                              "заказа",
                              "заказов",
                            ])}{" "}
                            ({pct}%)
                          </span>
                        </div>
                        <span className="font-semibold text-slate-800 tabular-nums">
                          {formatRub(row.revenueKopecks)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-500",
                            STATUS_BAR_COLOR[row.status],
                          )}
                          style={{
                            width:
                              row.count > 0 ? `${Math.max(3, pct)}%` : "0%",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          {/* Top Products Table */}
          <Card className="overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Топ товаров по выручке</CardTitle>
                <CardDescription>
                  Самые продаваемые позиции каталога за последние {days} дней
                </CardDescription>
              </div>
              <Package className="h-5 w-5 text-slate-400" />
            </CardHeader>
            <CardContent className="p-0">
              {data.topProducts.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<Package className="h-6 w-6" />}
                    title="Нет проданных товаров за период"
                    description="После оформления заказов здесь появится рейтинг самых доходных позиций."
                  />
                </div>
              ) : (
                <div className="w-full overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <th className="w-12 px-6 py-3">#</th>
                        <th className="px-4 py-3">Товар</th>
                        <th className="px-4 py-3 text-center">Заказов</th>
                        <th className="px-4 py-3 text-center">Продано шт.</th>
                        <th className="px-4 py-3">Доля в топе</th>
                        <th className="px-6 py-3 text-right">Выручка</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.topProducts.map((prod, idx) => {
                        const sharePct =
                          topProductsRevenueTotal > 0
                            ? Math.round(
                                (prod.revenueKopecks /
                                  topProductsRevenueTotal) *
                                  100,
                              )
                            : 0;
                        return (
                          <tr
                            key={`${prod.productId ?? prod.sku}-${idx}`}
                            className="hover:bg-slate-50/70"
                          >
                            <td className="px-6 py-3.5 font-display font-bold text-slate-400 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center">
                                  {prod.imageUrl ? (
                                    <img
                                      src={prod.imageUrl}
                                      alt={prod.title}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <Package className="h-4 w-4 text-slate-400" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-slate-900 max-w-xs">
                                    {prod.title}
                                  </p>
                                  <p className="font-mono text-xs text-slate-500">
                                    SKU: {prod.sku}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-center font-medium text-slate-700 tabular-nums">
                              {prod.ordersCount}
                            </td>
                            <td className="px-4 py-3.5 text-center font-semibold text-slate-900 tabular-nums">
                              {formatCountRu(prod.unitsSold, [
                                "шт.",
                                "шт.",
                                "шт.",
                              ])}
                            </td>
                            <td className="px-4 py-3.5 w-44">
                              <div className="flex items-center gap-2">
                                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className="h-full rounded-full bg-brand-600"
                                    style={{
                                      width: `${Math.max(4, sharePct)}%`,
                                    }}
                                  />
                                </div>
                                <span className="w-9 text-right text-xs font-medium text-slate-500 tabular-nums">
                                  {sharePct}%
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-3.5 text-right font-display font-bold text-slate-900 tabular-nums whitespace-nowrap">
                              {formatRub(prod.revenueKopecks)}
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
        </>
      ) : null}
    </div>
  );
}
