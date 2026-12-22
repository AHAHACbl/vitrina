"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronDown,
  Check,
  Circle,
  Eye,
  RefreshCw,
  LockKeyhole,
  Globe,
  Plus,
  ArrowRight,
} from "lucide-react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  formatRub,
  formatDateRu,
  ORDER_STATUS_LABELS_RU,
  PAYMENT_STATUS_LABELS_RU,
  THEME_CATALOG,
  type DeliveryProviderCode,
  type OrderStatus,
  type PaymentStatus,
  type PaymentProviderCode,
} from "@vitrina/shared";
import { useAuth } from "@/lib/auth-context";
import { apiGet, apiPatch } from "@/lib/api";
import { Button, Modal, PageLoader, useToast } from "@/components/ui";
import { ThemeShowcasePreview } from "@/components/marketing/ThemeShowcasePreview";
import type { AdminThemesResponse } from "@/components/storefront/types";
interface AnalyticsResponse {
  setup: { delivery: boolean; payment: boolean };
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
  onboardingChecklist: {
    hasProducts: boolean;
    hasMarketplaceSync: boolean;
    hasCustomizedTheme: boolean;
    hasDeliveryEnabled: boolean;
    hasPaymentEnabled: boolean;
    hasLegalDetails: boolean;
    hasFirstOrder: boolean;
    completedCount: number;
    totalCount: number;
  };
}

interface RecentOrderRow {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentProvider: PaymentProviderCode;
  customerName: string;
  deliveryCity: string;
  deliveryProvider: DeliveryProviderCode;
  totalKopecks: number;
  createdAt: string;
  items: Array<{ id: string; quantity: number }>;
}

interface OrdersListResponse {
  orders: RecentOrderRow[];
  total: number;
}

export default function Dashboard() {
  const { activeStore: store, refreshAuth } = useAuth(),
    toast = useToast();
  const [report, setReport] = useState<AnalyticsResponse>(),
    [orders, setOrders] = useState<RecentOrderRow[]>([]),
    [themes, setThemes] = useState<AdminThemesResponse>();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [expanded, setExpanded] = useState<number | null>(null);
  const [confirm, setConfirm] = useState(false),
    [saving, setSaving] = useState(false),
    [days, setDays] = useState(30);
  const [metric, setMetric] = useState<"ordersCount" | "revenueKopecks">(
    "revenueKopecks",
  );
  const base = "/api/stores/" + store?.id;
  const load = useCallback(
    async (signal?: AbortSignal) => {
      setError("");
      setBusy(true);
      try {
        const [analytics, recent, library] = await Promise.all([
          apiGet<AnalyticsResponse>(base + "/analytics?days=" + days, {
            signal,
          }),
          apiGet<OrdersListResponse>(base + "/orders?limit=6", { signal }),
          apiGet<AdminThemesResponse>(base + "/themes", { signal }),
        ]);
        if (!signal?.aborted) {
          setReport(analytics);
          setOrders(recent.orders);
          setThemes(library);
        }
      } catch (e) {
        if (!signal?.aborted)
          setError(
            e instanceof Error ? e.message : "Не удалось загрузить данные",
          );
      } finally {
        if (!signal?.aborted) setBusy(false);
      }
    },
    [base, days],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  if (!store) return null;
  if (error && !report)
    return (
      <div className="desk-card">
        <p role="alert">{error}</p>
        <Button onClick={() => load()}>Повторить</Button>
      </div>
    );
  if (!report) return <PageLoader label="Открываем сводку…" />;
  const { kpis: k, onboardingChecklist: c, setup } = report;
  const live = themes?.themes.find((t) => t.isPublished);
  const canEdit = ["owner", "admin", "super_admin"].includes(
    store.membershipRole,
  );
  const first = store.privateStore || !c.hasFirstOrder;
  const source = store.catalogSource ?? "manual";
  const sourceName = {
    manual: "вручную",
    ozon: "из Ozon",
    wildberries: "из Wildberries",
    file: "из файла",
  }[source];
  const steps = [
    {
      title:
        k.productsCount > 0 && !k.activeProductsCount
          ? "Опубликуйте первый товар"
          : "Добавьте товары " + sourceName,
      done: k.activeProductsCount > 0,
      text: "Добавьте фото, укажите цену и остаток. Покупатели увидят только товары со статусом «Активен».",
      action: k.productsCount
        ? "Перейти к товарам"
        : source === "manual"
          ? "Добавить товар"
          : "Начать импорт",
      link: k.productsCount
        ? "/admin/products"
        : source === "manual"
          ? "/admin/products?create=1"
          : "/admin/imports?source=" + source,
    },
    {
      title: "Настройте витрину",
      done: c.hasCustomizedTheme,
      text: "Замените фотографии и тексты шаблона своими. Проверьте вид на телефоне и опубликуйте тему.",
      action: "Открыть редактор",
      link: live ? "/admin/themes/" + live.id + "/editor" : "/admin/themes",
    },
    {
      title: "Укажите реквизиты",
      done: c.hasLegalDetails,
      text: "Добавьте название компании и ИНН. Проверьте контакты и документы для покупателей.",
      action: "Заполнить данные",
      link: "/admin/settings?tab=legal",
    },
    {
      title: "Настройте доставку",
      done: setup.delivery,
      text: "Укажите адрес самовывоза или подключите службу доставки. Проверьте тарифы для своего города.",
      action: "Настроить доставку",
      link: "/admin/delivery",
    },
    {
      title: "Выберите способ оплаты",
      done: setup.payment,
      text: "Проверьте работу оплаты в тестовом режиме. Для продаж сохраните хотя бы один рабочий способ оплаты.",
      action: "Настроить оплату",
      link: "/admin/payments",
    },
  ];
  const done = steps.filter((s) => s.done).length;
  const active = expanded ?? steps.findIndex((s) => !s.done);
  const preview = "/s/" + store.slug;
  async function visibility() {
    if (!store || saving) return;
    setSaving(true);
    try {
      await apiPatch(base, { settings: { privateStore: !store.privateStore } });
      await refreshAuth();
      setConfirm(false);
      toast.success(
        store.privateStore
          ? "Магазин открыт для покупателей"
          : "Магазин виден только команде",
      );
    } catch (e) {
      toast.error(
        "Не удалось изменить видимость",
        e instanceof Error ? e.message : undefined,
      );
    } finally {
      setSaving(false);
    }
  }
  const visibilityControl = canEdit && (
    <button
      className={"desk-btn " + (store.privateStore ? "primary" : "")}
      onClick={() => setConfirm(true)}
    >
      {store.privateStore ? <Globe size={15} /> : <LockKeyhole size={15} />}
      {store.privateStore ? "Открыть для покупателей" : "Закрыть на время"}
    </button>
  );
  const newOrders = report.byStatus.find((s) => s.status === "new")?.count ?? 0;
  const overview = (
    <section className="desk-card overview">
      <header>
        <h2>Продажи</h2>
        <select
          aria-label="Период продаж"
          value={days}
          disabled={busy}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          {[7, 30, 90].map((n) => (
            <option key={n} value={n}>
              За {n} дней
            </option>
          ))}
        </select>
      </header>
      <div className="overview-kpi">
        <button
          aria-pressed={metric === "revenueKopecks"}
          onClick={() => setMetric("revenueKopecks")}
        >
          Выручка<strong>{formatRub(k.revenueKopecks)}</strong>
        </button>
        <button
          aria-pressed={metric === "ordersCount"}
          onClick={() => setMetric("ordersCount")}
        >
          Заказы<strong>{k.ordersCount}</strong>
        </button>
        <div>
          Средний чек<strong>{formatRub(k.averageOrderValueKopecks)}</strong>
        </div>
        <div>
          Оплачено заказов<strong>{k.paidOrdersCount}</strong>
        </div>
      </div>
      <div className="desk-chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={report.revenueByDay}
            margin={{ left: 16, right: 16, top: 10, bottom: 0 }}
          >
            <CartesianGrid vertical={false} stroke="#e6e9e7" />
            <XAxis
              dataKey="date"
              minTickGap={32}
              tickFormatter={(v) => v.slice(5).split("-").reverse().join(".")}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11 }}
            />
            <Tooltip
              labelFormatter={(v) => formatDateRu(String(v), { short: true })}
              formatter={(v: number) =>
                metric === "ordersCount"
                  ? [v, "Заказы"]
                  : [formatRub(v), "Выручка"]
              }
            />
            <Area
              type="monotone"
              dataKey={metric}
              fill="#e7f2ec"
              stroke="#267958"
              strokeWidth={2}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
  return (
    <div className="home-stack">
      <header className="desk-title">
        <h1>{first ? "Запуск магазина" : "Главная"}</h1>
        <div>
          <button
            className="desk-btn"
            aria-label="Обновить данные"
            onClick={() => load()}
            disabled={busy}
          >
            <RefreshCw className={busy ? "animate-spin" : ""} size={15} />
          </button>
          <Link className="desk-btn primary" href="/admin/products?create=1">
            <Plus size={16} />
            Добавить товар
          </Link>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      {first && canEdit ? (
        <div className="launch-grid">
          <section className="desk-card launch">
            <header>
              <h2>Подготовка к продажам</h2>
              <span>
                {done} из {steps.length}
              </span>
            </header>
            <progress value={done} max={steps.length} />
            {steps.map((s, i) => (
              <div
                key={s.link}
                className={"launch-row " + (i === active ? "expanded" : "")}
              >
                <button
                  aria-expanded={i === active}
                  onClick={() => setExpanded(i === active ? -1 : i)}
                >
                  {s.done ? (
                    <Check className="done" size={19} />
                  ) : (
                    <Circle size={18} />
                  )}
                  <span>{s.title}</span>
                  <ChevronDown size={17} />
                </button>
                {i === active && (
                  <div>
                    <p>{s.text}</p>
                    <Link className="desk-btn primary" href={s.link}>
                      {s.action}
                    </Link>
                    {i === 0 && (
                      <Link
                        href={
                          s.link.includes("imports")
                            ? "/admin/products?create=1"
                            : "/admin/imports"
                        }
                      >
                        {s.link.includes("imports")
                          ? "Добавить вручную"
                          : "Импортировать"}
                      </Link>
                    )}
                  </div>
                )}
              </div>
            ))}
          </section>
          <aside className="desk-card launch-store">
            {live && (
              <Link
                href={"/admin/themes/" + live.id + "/editor"}
                className="v-frame"
                aria-label="Настроить дизайн"
              >
                <ThemeShowcasePreview
                  themeCode={live.themeCode}
                  config={live.publishedConfig ?? live.draftConfig}
                />
              </Link>
            )}
            <h2>{store.name}</h2>
            <p>
              {store.privateStore
                ? "Виден только команде"
                : "Доступен покупателям"}
              {live ? " · " + THEME_CATALOG[live.themeCode].name : ""}
            </p>
            <a
              href={preview}
              className="desk-btn"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Eye size={16} />
              Проверить магазин
            </a>
            {visibilityControl}
          </aside>
        </div>
      ) : (
        <>
          {overview}
          <section className="desk-card desk-alerts">
            <Link href="/admin/orders?status=new">
              Новые заказы за {days} дн. <b>{newOrders}</b>
            </Link>
            <Link href="/admin/products?stock=low_stock">
              Заканчиваются товары <b>{k.lowStockCount}</b>
            </Link>
            <Link href="/admin/analytics">
              Аналитика <ArrowUpRight size={16} />
            </Link>
          </section>
        </>
      )}
      {(!first || !canEdit || orders.length > 0) && (
        <div className="desk-card desk-recent">
          <header>
            <h2>Последние заказы</h2>
            <Link href="/admin/orders">
              Все заказы <ArrowRight size={15} />
            </Link>
          </header>
          {orders.length ? (
            orders.map((o) => (
              <Link key={o.id} href={"/admin/orders/" + o.id}>
                <strong>{o.orderNumber}</strong>
                <span>{o.customerName}</span>
                <span>{ORDER_STATUS_LABELS_RU[o.status]}</span>
                <small>{PAYMENT_STATUS_LABELS_RU[o.paymentStatus]}</small>
                <b>{formatRub(o.totalKopecks)}</b>
              </Link>
            ))
          ) : (
            <p>Здесь появится первый заказ.</p>
          )}
        </div>
      )}
      {first && canEdit && orders.length > 0 && overview}
      {!first && canEdit && (
        <div className="desk-visibility">
          <span>{store.name} · Магазин открыт</span>
          {visibilityControl}
        </div>
      )}
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title={
          store.privateStore
            ? "Открыть магазин для покупателей?"
            : "Временно закрыть магазин?"
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Отмена
            </Button>
            <Button loading={saving} onClick={visibility}>
              {store.privateStore ? "Открыть магазин" : "Закрыть магазин"}
            </Button>
          </>
        }
      >
        {store.privateStore ? (
          <>
            <p>
              Покупатели смогут открыть сайт и оформить заказ. Проверьте товары,
              условия продажи и доступные способы оплаты и доставки.
            </p>
            {done < steps.length && (
              <p className="mt-3 text-amber-800">
                Осталось шагов подготовки — {steps.length - done}. Тестовые
                интеграции не принимают реальные платежи и отправления.
              </p>
            )}
          </>
        ) : (
          <p>
            Только команда сможет открыть магазин. Покупателям станут недоступны
            каталог, оформление и отслеживание заказов.
          </p>
        )}
      </Modal>
    </div>
  );
}
