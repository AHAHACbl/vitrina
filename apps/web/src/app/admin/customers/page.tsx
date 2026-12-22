"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Repeat,
  Save,
  Search,
  ShoppingCart,
  Tag,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  DELIVERY_PROVIDERS_CATALOG,
  ORDER_STATUS_LABELS_RU,
  formatCountRu,
  formatDateRu,
  formatPhoneRu,
  formatRub,
  type DeliveryProviderCode,
  type OrderStatus,
} from "@vitrina/shared";
import { apiGet, apiPatch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  Input,
  PageLoader,
  Select,
  Spinner,
  StatCard,
  Tabs,
  Textarea,
  useToast,
  type BadgeVariant,
} from "@/components/ui";

interface CustomerRecord {
  id: string;
  email: string;
  phone: string | null;
  fullName: string;
  city: string | null;
  acceptsMarketing: boolean;
  ordersCount: number;
  totalSpentKopecks: number;
  tags: string[];
  note: string | null;
  lastOrderAt: string | null;
  createdAt: string;
}

interface CustomersListResponse {
  customers: CustomerRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  summary: {
    totalCustomers: number;
    marketingSubscribedCount: number;
    repeatCustomersCount: number;
    totalLifetimeValueKopecks: number;
  };
}

interface CustomerDetailResponse {
  customer: CustomerRecord;
  orders: Array<{
    id: string;
    orderNumber: string;
    status: OrderStatus;
    totalKopecks: number;
    createdAt: string;
    items: Array<{
      id: string;
      title: string;
      quantity: number;
      unitPriceKopecks: number;
    }>;
  }>;
}

interface AbandonedCartRecord {
  id: string;
  sessionTokenMasked: string;
  customer: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    city: string | null;
  } | null;
  items: Array<{
    productId: string;
    variantId: string;
    title: string;
    variantTitle: string;
    sku: string;
    imageUrl?: string | null;
    quantity: number;
    unitPriceKopecks: number;
  }>;
  itemsCount: number;
  subtotalKopecks: number;
  promoCode: string | null;
  deliveryCity: string | null;
  selectedDeliveryProvider: DeliveryProviderCode | null;
  isExpired: boolean;
  updatedAt: string;
}

interface AbandonedCartsResponse {
  carts: AbandonedCartRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  totalAbandonedValueKopecks: number;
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

const SUGGESTED_TAGS = [
  "VIP",
  "Постоянный",
  "Опт",
  "Telegram",
  "Возврат",
  "Заявка на подписку",
];

const MARKETING_LABELS: Record<string, string> = {
  all: "Любой статус подписки",
  yes: "Согласны на рассылки",
  no: "Без подписки",
};

export default function AdminCustomersPage() {
  const searchParams = useSearchParams();
  const { activeStore } = useAuth();
  const { toast } = useToast();
  const storeId = activeStore?.id;

  const role = activeStore?.membershipRole;
  const canManageCustomers =
    role === "owner" ||
    role === "admin" ||
    role === "manager" ||
    role === "super_admin";

  const [activeTab, setActiveTab] = useState<"customers" | "abandoned">(() =>
    searchParams.get("tab") === "abandoned" ? "abandoned" : "customers",
  );

  // Customers Filters & Data (initialized directly from URL query params)
  const [searchInput, setSearchInput] = useState(
    () => searchParams.get("search")?.trim() ?? "",
  );
  const [search, setSearch] = useState(
    () => searchParams.get("search")?.trim() ?? "",
  );
  const [sort, setSort] = useState<string>("totalSpentKopecks");
  const [marketingFilter, setMarketingFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string>(
    () => searchParams.get("tag")?.trim() ?? "",
  );
  const [page, setPage] = useState(1);

  const [customersData, setCustomersData] = useState<CustomersListResponse | null>(
    null,
  );
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [customersError, setCustomersError] = useState<string | null>(null);

  // Abandoned Carts Data
  const [abandonedPage, setAbandonedPage] = useState(1);
  const [abandonedData, setAbandonedData] = useState<AbandonedCartsResponse | null>(
    null,
  );
  const [loadingAbandoned, setLoadingAbandoned] = useState(true);
  const [abandonedError, setAbandonedError] = useState<string | null>(null);

  // Customer Detail Drawer
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CustomerDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const detailReqCounterRef = useRef(0);

  // Editable CRM fields
  const [editFullName, setEditFullName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editTags, setEditTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editAcceptsMarketing, setEditAcceptsMarketing] = useState(false);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Sync URL query param updates
  const searchParamsKey = searchParams.toString();
  const prevParamsKeyRef = useRef(searchParamsKey);
  useEffect(() => {
    if (prevParamsKeyRef.current === searchParamsKey) return;
    prevParamsKeyRef.current = searchParamsKey;

    const q = searchParams.get("search")?.trim() ?? "";
    setSearchInput(q);
    setSearch(q);
    setTagFilter(searchParams.get("tag")?.trim() ?? "");
    if (searchParams.get("tab") === "abandoned") {
      setActiveTab("abandoned");
    } else if (searchParams.get("tab") === "customers" || q) {
      setActiveTab("customers");
    }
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

  const loadCustomers = useCallback(
    async (signal?: AbortSignal) => {
      if (!storeId) return;
      setLoadingCustomers(true);
      setCustomersError(null);
      try {
        const qs = new URLSearchParams();
        qs.set("page", String(page));
        qs.set("limit", "20");
        qs.set("sort", sort);
        if (search) qs.set("search", search);
        if (marketingFilter === "yes") qs.set("acceptsMarketing", "true");
        if (marketingFilter === "no") qs.set("acceptsMarketing", "false");
        if (tagFilter) qs.set("tag", tagFilter);

        const res = await apiGet<CustomersListResponse>(
          `/api/stores/${storeId}/customers?${qs.toString()}`,
          { signal },
        );
        if (signal?.aborted) return;
        setCustomersData(res);
      } catch (err) {
        if (signal?.aborted) return;
        setCustomersError(
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить базу клиентов.",
        );
      } finally {
        if (!signal?.aborted) {
          setLoadingCustomers(false);
        }
      }
    },
    [storeId, page, sort, search, marketingFilter, tagFilter],
  );

  const loadAbandoned = useCallback(
    async (signal?: AbortSignal) => {
      if (!storeId) return;
      setLoadingAbandoned(true);
      setAbandonedError(null);
      try {
        const qs = new URLSearchParams();
        qs.set("page", String(abandonedPage));
        qs.set("limit", "20");
        const res = await apiGet<AbandonedCartsResponse>(
          `/api/stores/${storeId}/carts/abandoned?${qs.toString()}`,
          { signal },
        );
        if (signal?.aborted) return;
        setAbandonedData(res);
      } catch (err) {
        if (signal?.aborted) return;
        setAbandonedError(
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить брошенные корзины.",
        );
      } finally {
        if (!signal?.aborted) {
          setLoadingAbandoned(false);
        }
      }
    },
    [storeId, abandonedPage],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadCustomers(controller.signal);
    return () => controller.abort();
  }, [loadCustomers]);

  useEffect(() => {
    const controller = new AbortController();
    void loadAbandoned(controller.signal);
    return () => controller.abort();
  }, [loadAbandoned]);

  const openCustomerById = async (
    customerId: string,
    seed?: Partial<CustomerRecord>,
  ) => {
    if (!storeId) return;
    const reqId = ++detailReqCounterRef.current;

    setSelectedCustomerId(customerId);
    setEditFullName(seed?.fullName ?? "");
    setEditPhone(seed?.phone ?? "");
    setEditCity(seed?.city ?? "");
    setEditTags(seed?.tags ?? []);
    setEditNote(seed?.note ?? "");
    setEditAcceptsMarketing(seed?.acceptsMarketing ?? false);
    setNewTagInput("");
    setDetail(null);
    setLoadingDetail(true);

    try {
      const res = await apiGet<CustomerDetailResponse>(
        `/api/stores/${storeId}/customers/${customerId}`,
      );
      if (detailReqCounterRef.current !== reqId) return;
      setDetail(res);
      setEditFullName(res.customer.fullName);
      setEditPhone(res.customer.phone ?? "");
      setEditCity(res.customer.city ?? "");
      setEditTags(res.customer.tags ?? []);
      setEditNote(res.customer.note ?? "");
      setEditAcceptsMarketing(res.customer.acceptsMarketing);
    } catch (err) {
      if (detailReqCounterRef.current !== reqId) return;
      toast.error(
        "Не удалось загрузить профиль клиента",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      if (detailReqCounterRef.current === reqId) {
        setLoadingDetail(false);
      }
    }
  };

  const closeCustomerDrawer = () => {
    detailReqCounterRef.current += 1;
    setSelectedCustomerId(null);
  };

  const addTag = (raw: string) => {
    if (!canManageCustomers) return;
    const clean = raw.trim();
    if (!clean) return;
    setEditTags((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setNewTagInput("");
  };

  const removeTag = (tag: string) => {
    if (!canManageCustomers) return;
    setEditTags((prev) => prev.filter((t) => t !== tag));
  };

  const handleSaveCustomer = async () => {
    if (!storeId || !selectedCustomerId || !canManageCustomers) return;
    if (editFullName.trim().length < 2) {
      toast.error("Укажите имя клиента (минимум 2 символа)");
      return;
    }
    setSavingCustomer(true);
    try {
      const res = await apiPatch<{ customer: CustomerRecord }>(
        `/api/stores/${storeId}/customers/${selectedCustomerId}`,
        {
          fullName: editFullName.trim(),
          phone: editPhone.trim() || null,
          city: editCity.trim() || null,
          tags: editTags,
          note: editNote.trim() || null,
          acceptsMarketing: editAcceptsMarketing,
        },
      );
      setDetail((prev) => (prev ? { ...prev, customer: res.customer } : prev));
      toast.success("Профиль клиента обновлён");
      await loadCustomers();
    } catch (err) {
      toast.error(
        "Не удалось сохранить изменения",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setSavingCustomer(false);
    }
  };

  const copyText = async (value: string, label: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(`${label} скопирован`);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      toast.error("Не удалось скопировать в буфер обмена");
    }
  };

  const availableTagOptions = useMemo(() => {
    const tagSet = new Set<string>(SUGGESTED_TAGS);
    for (const c of customersData?.customers ?? []) {
      for (const t of c.tags ?? []) {
        if (t.trim()) tagSet.add(t.trim());
      }
    }
    if (tagFilter) tagSet.add(tagFilter);
    return Array.from(tagSet);
  }, [customersData?.customers, tagFilter]);

  if (!activeStore) return null;

  const summary = customersData?.summary;
  const hasCustomerFilters = Boolean(
    search || marketingFilter !== "all" || tagFilter,
  );

  const resetCustomerFilters = () => {
    setSearchInput("");
    setSearch("");
    setMarketingFilter("all");
    setTagFilter("");
    setSort("totalSpentKopecks");
    setPage(1);
  };

  const custRangeStart =
    customersData && customersData.total > 0
      ? (customersData.page - 1) * customersData.limit + 1
      : 0;
  const custRangeEnd = customersData
    ? Math.min(customersData.page * customersData.limit, customersData.total)
    : 0;

  return (
    <div className="ops-page animate-fade-in">
      {/* Header */}
      <div className="ops-header">
        <div className="min-w-0">
          <div className="ops-header-title">
            <h1 className="desk-heading">Клиенты</h1>
            {summary ? (
              <Badge variant="default" size="md">
                {formatCountRu(summary.totalCustomers, [
                  "клиент",
                  "клиента",
                  "клиентов",
                ])}
              </Badge>
            ) : null}
            {!canManageCustomers ? (
              <Badge variant="info" size="sm">
                Только просмотр
              </Badge>
            ) : null}
          </div>
          <p className="desk-lede">
            История покупок, сегментация по тегам, заметки и возврат брошенных корзин.
          </p>
        </div>

        <div className="ops-header-actions">
          <button
            type="button"
            className="desk-btn"
            aria-label="Обновить данные клиентов"
            disabled={loadingCustomers || loadingAbandoned}
            onClick={() => {
              void loadCustomers();
              void loadAbandoned();
            }}
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5",
                (loadingCustomers || loadingAbandoned) && "animate-spin",
              )}
            />
            <span className="hidden sm:inline">Обновить</span>
          </button>
        </div>
      </div>

      {/* CRM Summary KPIs */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Всего клиентов"
          value={new Intl.NumberFormat("ru-RU").format(
            summary?.totalCustomers ?? 0,
          )}
          subtitle={`Согласны на рассылки: ${summary?.marketingSubscribedCount ?? 0}`}
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          title="Суммарный LTV"
          value={formatRub(summary?.totalLifetimeValueKopecks ?? 0)}
          subtitle="Общая сумма покупок клиентов"
          icon={<Wallet className="h-5 w-5" />}
        />
        <StatCard
          title="Повторные покупатели"
          value={new Intl.NumberFormat("ru-RU").format(
            summary?.repeatCustomersCount ?? 0,
          )}
          subtitle="Клиенты с 2 и более заказами"
          icon={<Repeat className="h-5 w-5" />}
        />
        <StatCard
          title="Брошенные корзины"
          value={formatRub(abandonedData?.totalAbandonedValueKopecks ?? 0)}
          delta={formatCountRu(abandonedData?.total ?? 0, [
            "корзина",
            "корзины",
            "корзин",
          ])}
          deltaType={
            (abandonedData?.total ?? 0) > 0 ? "negative" : "neutral"
          }
          subtitle="Потенциальная выручка на возврат"
          icon={<ShoppingCart className="h-5 w-5" />}
        />
      </div>

      {/* Unified Customers & Abandoned Carts Index Card */}
      <Card className="ops-index">
        <div className="ops-tabs-bar">
          <Tabs
            value={activeTab}
            onChange={(id) => setActiveTab(id as "customers" | "abandoned")}
            items={[
              {
                id: "customers",
                label: "База клиентов",
                badge: customersData?.total ?? 0,
                icon: <Users className="h-4 w-4" />,
              },
              {
                id: "abandoned",
                label: "Брошенные корзины",
                badge: abandonedData?.total ?? 0,
                icon: <ShoppingCart className="h-4 w-4" />,
              },
            ]}
          />
          {(activeTab === "customers" && loadingCustomers && customersData) ||
          (activeTab === "abandoned" && loadingAbandoned && abandonedData) ? (
            <Spinner size="sm" className="shrink-0 text-slate-400" />
          ) : null}
        </div>

        {/* TAB 1: CUSTOMERS */}
        {activeTab === "customers" ? (
          <>
            <div className="ops-toolbar">
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
                <div className="md:col-span-5">
                  <Input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Поиск по ФИО, e-mail, телефону или городу..."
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

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:col-span-7">
                  <Select
                    aria-label="Фильтр по тегу"
                    value={tagFilter}
                    onChange={(e) => {
                      setTagFilter(e.target.value);
                      setPage(1);
                    }}
                    options={[
                      { value: "", label: "Все теги CRM" },
                      ...availableTagOptions.map((t) => ({
                        value: t,
                        label: t,
                      })),
                    ]}
                  />

                  <Select
                    aria-label="Согласие на рассылки"
                    value={marketingFilter}
                    onChange={(e) => {
                      setMarketingFilter(e.target.value);
                      setPage(1);
                    }}
                    options={[
                      { value: "all", label: "Все по рассылке" },
                      { value: "yes", label: "Согласны на рассылки" },
                      { value: "no", label: "Без подписки" },
                    ]}
                  />

                  <Select
                    aria-label="Сортировка клиентов"
                    value={sort}
                    onChange={(e) => {
                      setSort(e.target.value);
                      setPage(1);
                    }}
                    wrapperClassName="col-span-2 sm:col-span-1"
                    options={[
                      { value: "totalSpentKopecks", label: "Сначала высокий LTV" },
                      { value: "ordersCount", label: "По числу заказов" },
                      { value: "lastOrderAt", label: "По дате заказа" },
                      { value: "createdAt", label: "Сначала новые" },
                    ]}
                  />
                </div>
              </div>

              {hasCustomerFilters ? (
                <div className="ops-meta-row">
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
                    {tagFilter ? (
                      <span className="ops-chip">
                        Тег: {tagFilter}
                        <button
                          type="button"
                          aria-label="Сбросить тег"
                          onClick={() => {
                            setTagFilter("");
                            setPage(1);
                          }}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ) : null}
                    {marketingFilter !== "all" ? (
                      <span className="ops-chip">
                        {MARKETING_LABELS[marketingFilter]}
                        <button
                          type="button"
                          aria-label="Сбросить фильтр рассылки"
                          onClick={() => {
                            setMarketingFilter("all");
                            setPage(1);
                          }}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={resetCustomerFilters}
                      className="text-xs font-semibold text-slate-700 underline underline-offset-2 hover:text-slate-950"
                    >
                      Сбросить всё
                    </button>
                  </div>
                  {customersData ? (
                    <span>
                      Найдено:{" "}
                      {formatCountRu(customersData.total, [
                        "клиент",
                        "клиента",
                        "клиентов",
                      ])}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>

            {loadingCustomers && !customersData ? (
              <PageLoader label="Загружаем базу клиентов..." />
            ) : customersError ? (
              <div className="p-6">
                <EmptyState
                  title="Не удалось загрузить базу клиентов"
                  description={customersError}
                  action={
                    <Button onClick={() => void loadCustomers()}>
                      Повторить
                    </Button>
                  }
                />
              </div>
            ) : !customersData || customersData.customers.length === 0 ? (
              <div className="p-6">
                {hasCustomerFilters ? (
                  <EmptyState
                    icon={<Search className="h-6 w-6" />}
                    title="По выбранным фильтрам клиенты не найдены"
                    description="Измените поисковый запрос или сбросьте фильтры по тегам и подписке."
                    action={
                      <Button variant="outline" onClick={resetCustomerFilters}>
                        Сбросить фильтры
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    icon={<Users className="h-6 w-6" />}
                    title="Клиентов пока нет"
                    description="Покупатели и подписчики автоматически добавляются в базу после первого заказа или заявки на витрине."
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
                        <th className="px-5 py-3">Клиент</th>
                        <th className="px-4 py-3">Контакты / Город</th>
                        <th className="px-4 py-3">Заказы</th>
                        <th className="px-4 py-3">LTV</th>
                        <th className="px-4 py-3">Последний заказ</th>
                        <th className="px-5 py-3 text-right">Рассылки</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {customersData.customers.map((customer) => (
                        <tr
                          key={customer.id}
                          onClick={() =>
                            void openCustomerById(customer.id, customer)
                          }
                          className="cursor-pointer transition-colors"
                        >
                          <td className="px-5 py-3.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void openCustomerById(customer.id, customer);
                              }}
                              className="text-left font-semibold text-slate-900 hover:underline"
                            >
                              {customer.fullName}
                            </button>
                            <p className="text-xs text-slate-500">
                              {customer.email}
                            </p>
                            {customer.tags && customer.tags.length > 0 ? (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {customer.tags.map((tag) => (
                                  <button
                                    key={tag}
                                    type="button"
                                    title={`Фильтровать по тегу «${tag}»`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setTagFilter(tag);
                                      setPage(1);
                                    }}
                                    className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-200/70"
                                  >
                                    {tag}
                                  </button>
                                ))}
                              </div>
                            ) : null}
                          </td>

                          <td className="px-4 py-3.5 text-xs">
                            <p className="font-medium text-slate-800">
                              {customer.phone
                                ? formatPhoneRu(customer.phone)
                                : "—"}
                            </p>
                            <p className="mt-0.5 text-slate-500">
                              {customer.city || "Город не указан"}
                            </p>
                          </td>

                          <td className="px-4 py-3.5 tabular-nums font-semibold text-slate-800 whitespace-nowrap">
                            {formatCountRu(customer.ordersCount, [
                              "заказ",
                              "заказа",
                              "заказов",
                            ])}
                          </td>

                          <td className="px-4 py-3.5 tabular-nums font-bold text-slate-900 whitespace-nowrap">
                            {formatRub(customer.totalSpentKopecks)}
                          </td>

                          <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                            {customer.lastOrderAt
                              ? formatDateRu(customer.lastOrderAt, {
                                  short: true,
                                })
                              : "Нет заказов"}
                          </td>

                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <Badge
                              variant={
                                customer.acceptsMarketing
                                  ? "success"
                                  : "default"
                              }
                            >
                              {customer.acceptsMarketing ? "Подписан" : "Нет"}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards (< 768px) */}
                <div className="ops-mobile-list">
                  {customersData.customers.map((customer) => (
                    <div
                      key={customer.id}
                      onClick={() =>
                        void openCustomerById(customer.id, customer)
                      }
                      className="ops-mobile-card cursor-pointer hover:bg-slate-50/70"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void openCustomerById(customer.id, customer);
                            }}
                            className="text-left text-sm font-semibold text-slate-900 hover:underline"
                          >
                            {customer.fullName}
                          </button>
                          <p className="truncate text-xs text-slate-500">
                            {customer.email}
                          </p>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <p className="text-sm font-bold text-slate-900">
                            {formatRub(customer.totalSpentKopecks)}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {formatCountRu(customer.ordersCount, [
                              "заказ",
                              "заказа",
                              "заказов",
                            ])}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          {customer.phone ? formatPhoneRu(customer.phone) : "Без телефона"}
                          {customer.city ? ` · ${customer.city}` : ""}
                        </span>
                        <Badge
                          variant={
                            customer.acceptsMarketing ? "success" : "default"
                          }
                        >
                          {customer.acceptsMarketing
                            ? "Подписан"
                            : "Без рассылки"}
                        </Badge>
                      </div>

                      {customer.tags && customer.tags.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {customer.tags.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setTagFilter(tag);
                                setPage(1);
                              }}
                              className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              {tag}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>

                {/* Pagination */}
                {customersData.totalPages > 1 || customersData.total > 0 ? (
                  <div className="ops-pagination">
                    <span>
                      Показано{" "}
                      <strong className="font-semibold text-slate-800">
                        {custRangeStart}–{custRangeEnd}
                      </strong>{" "}
                      из{" "}
                      <strong className="font-semibold text-slate-800">
                        {customersData.total}
                      </strong>
                    </span>
                    {customersData.totalPages > 1 ? (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={page <= 1 || loadingCustomers}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          leftIcon={<ChevronLeft className="h-4 w-4" />}
                        >
                          Назад
                        </Button>
                        <span className="px-1 text-xs tabular-nums">
                          {customersData.page} / {customersData.totalPages}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={
                            page >= customersData.totalPages || loadingCustomers
                          }
                          onClick={() =>
                            setPage((p) =>
                              Math.min(customersData.totalPages, p + 1),
                            )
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
          </>
        ) : (
          /* TAB 2: ABANDONED CARTS */
          <div className="p-4 sm:p-5 space-y-4">
            {abandonedData && abandonedData.total > 0 ? (
              <div className="ops-workflow-bar">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Потенциал возврата:{" "}
                    {formatRub(abandonedData.totalAbandonedValueKopecks)}
                  </p>
                  <p className="text-xs text-slate-600">
                    {formatCountRu(abandonedData.total, [
                      "незавершённая корзина",
                      "незавершённые корзины",
                      "незавершённых корзин",
                    ])}{" "}
                    с товарами — свяжитесь с покупателем или предложите промокод.
                  </p>
                </div>
                {canManageCustomers ? (
                  <Link href="/admin/marketing" className="shrink-0">
                    <Button variant="primary" size="sm">
                      Создать промокод
                    </Button>
                  </Link>
                ) : null}
              </div>
            ) : null}

            {loadingAbandoned && !abandonedData ? (
              <PageLoader label="Загружаем брошенные корзины..." />
            ) : abandonedError ? (
              <EmptyState
                title="Не удалось загрузить брошенные корзины"
                description={abandonedError}
                action={
                  <Button onClick={() => void loadAbandoned()}>Повторить</Button>
                }
              />
            ) : !abandonedData || abandonedData.carts.length === 0 ? (
              <EmptyState
                icon={<ShoppingCart className="h-6 w-6" />}
                title="Брошенных корзин нет"
                description="Все активные корзины покупателей либо оформлены в заказы, либо пока пусты."
              />
            ) : (
              <div className="space-y-3">
                {abandonedData.carts.map((cart) => {
                  const carrierMeta = cart.selectedDeliveryProvider
                    ? DELIVERY_PROVIDERS_CATALOG[cart.selectedDeliveryProvider]
                    : null;
                  return (
                    <div
                      key={cart.id}
                      className="rounded-xl border border-slate-200 bg-white p-4"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            {cart.customer ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void openCustomerById(cart.customer!.id, {
                                    fullName: cart.customer!.fullName,
                                    email: cart.customer!.email,
                                    phone: cart.customer!.phone,
                                    city: cart.customer!.city,
                                  })
                                }
                                className="text-left text-sm font-bold text-slate-900 hover:underline"
                              >
                                {cart.customer.fullName}
                              </button>
                            ) : (
                              <span className="text-sm font-bold text-slate-900">
                                Гость ({cart.sessionTokenMasked})
                              </span>
                            )}
                            {cart.isExpired ? (
                              <Badge variant="default">Сессия истекла</Badge>
                            ) : (
                              <Badge variant="warning" dot>
                                Активная корзина
                              </Badge>
                            )}
                            {cart.promoCode ? (
                              <Badge variant="brand" className="font-mono">
                                {cart.promoCode}
                              </Badge>
                            ) : null}
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            {cart.customer ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void copyText(
                                      cart.customer!.email,
                                      "E-mail покупателя",
                                      `cart-em-${cart.id}`,
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-slate-700 hover:underline"
                                >
                                  <Mail className="h-3 w-3 text-slate-400" />
                                  {cart.customer.email}
                                  {copiedKey === `cart-em-${cart.id}` ? (
                                    <Check className="h-3 w-3 text-emerald-600" />
                                  ) : null}
                                </button>
                                {cart.customer.phone ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void copyText(
                                        cart.customer!.phone!,
                                        "Телефон покупателя",
                                        `cart-ph-${cart.id}`,
                                      )
                                    }
                                    className="inline-flex items-center gap-1 text-slate-700 hover:underline"
                                  >
                                    <Phone className="h-3 w-3 text-slate-400" />
                                    {formatPhoneRu(cart.customer.phone)}
                                    {copiedKey === `cart-ph-${cart.id}` ? (
                                      <Check className="h-3 w-3 text-emerald-600" />
                                    ) : null}
                                  </button>
                                ) : null}
                              </>
                            ) : null}
                            {cart.deliveryCity ? (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {cart.deliveryCity}
                              </span>
                            ) : null}
                            {carrierMeta ? (
                              <span>Доставка: {carrierMeta.shortName}</span>
                            ) : null}
                            <span>
                              Обновлена{" "}
                              {formatDateRu(cart.updatedAt, {
                                short: true,
                                withTime: true,
                              })}
                            </span>
                          </div>
                        </div>

                        <div className="shrink-0 text-left sm:text-right">
                          <p className="text-base font-bold text-slate-900 tabular-nums">
                            {formatRub(cart.subtotalKopecks)}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatCountRu(cart.itemsCount, [
                              "товар",
                              "товара",
                              "товаров",
                            ])}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3.5 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/60">
                        {cart.items.map((item, idx) => (
                          <div
                            key={`${item.variantId}-${idx}`}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-800">
                                {item.title}
                                {item.variantTitle
                                  ? ` — ${item.variantTitle}`
                                  : ""}
                              </p>
                              <p className="font-mono text-[11px] text-slate-400">
                                SKU: {item.sku}
                              </p>
                            </div>
                            <div className="shrink-0 text-right tabular-nums">
                              <span className="text-slate-500">
                                {item.quantity} ×{" "}
                                {formatRub(item.unitPriceKopecks)}
                              </span>
                              <p className="font-semibold text-slate-900">
                                {formatRub(
                                  item.quantity * item.unitPriceKopecks,
                                )}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}

                {abandonedData.totalPages > 1 ? (
                  <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
                    <span>
                      Страница {abandonedData.page} из{" "}
                      {abandonedData.totalPages}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={abandonedPage <= 1 || loadingAbandoned}
                        onClick={() =>
                          setAbandonedPage((p) => Math.max(1, p - 1))
                        }
                        leftIcon={<ChevronLeft className="h-4 w-4" />}
                      >
                        Назад
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={
                          abandonedPage >= abandonedData.totalPages ||
                          loadingAbandoned
                        }
                        onClick={() =>
                          setAbandonedPage((p) =>
                            Math.min(abandonedData.totalPages, p + 1),
                          )
                        }
                        rightIcon={<ChevronRight className="h-4 w-4" />}
                      >
                        Вперёд
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Customer Detail Drawer */}
      <Drawer
        open={Boolean(selectedCustomerId)}
        onClose={closeCustomerDrawer}
        title={detail?.customer.fullName || editFullName || "Карточка клиента"}
        description={detail?.customer.email}
        size="lg"
        footer={
          <div className="flex items-center justify-between gap-3">
            <Button variant="outline" onClick={closeCustomerDrawer}>
              Закрыть
            </Button>
            {canManageCustomers ? (
              <Button
                variant="primary"
                loading={savingCustomer}
                disabled={loadingDetail}
                onClick={() => void handleSaveCustomer()}
                leftIcon={<Save className="h-4 w-4" />}
              >
                Сохранить изменения
              </Button>
            ) : null}
          </div>
        }
      >
        {loadingDetail && !detail ? (
          <div className="flex items-center justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : (
          <div className="space-y-5">
            {/* Quick Metrics */}
            {detail ? (
              <div className="grid grid-cols-3 gap-3">
                <div className="ops-drawer-sub">
                  <p className="text-[11px] font-medium text-slate-500">
                    Всего покупок (LTV)
                  </p>
                  <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                    {formatRub(detail.customer.totalSpentKopecks)}
                  </p>
                </div>
                <div className="ops-drawer-sub">
                  <p className="text-[11px] font-medium text-slate-500">
                    Заказов
                  </p>
                  <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                    {detail.customer.ordersCount}
                  </p>
                </div>
                <div className="ops-drawer-sub">
                  <p className="text-[11px] font-medium text-slate-500">
                    Средний чек
                  </p>
                  <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                    {detail.customer.ordersCount > 0
                      ? formatRub(
                          Math.round(
                            detail.customer.totalSpentKopecks /
                              detail.customer.ordersCount,
                          ),
                        )
                      : "0 ₽"}
                  </p>
                </div>
              </div>
            ) : null}

            {/* Contact Links & Copy Buttons */}
            {detail ? (
              <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                <a
                  href={`mailto:${detail.customer.email}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 hover:border-slate-300 hover:text-slate-900"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {detail.customer.email}
                </a>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      detail.customer.email,
                      "E-mail клиента",
                      "drw-email",
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 hover:bg-slate-50"
                  title="Скопировать e-mail"
                >
                  {copiedKey === "drw-email" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>

                {detail.customer.phone ? (
                  <>
                    <a
                      href={`tel:${detail.customer.phone}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 hover:border-slate-300 hover:text-slate-900"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {formatPhoneRu(detail.customer.phone)}
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          detail.customer.phone!,
                          "Телефон клиента",
                          "drw-phone",
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 hover:bg-slate-50"
                      title="Скопировать телефон"
                    >
                      {copiedKey === "drw-phone" ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </>
                ) : null}
              </div>
            ) : null}

            {/* Editable CRM Fields */}
            <fieldset
              disabled={!canManageCustomers || savingCustomer}
              className="ops-drawer-block space-y-4 min-w-0"
            >
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Данные и сегментация CRM
                </h3>
                <p className="text-xs text-slate-500">
                  Контакты, теги и внутренние заметки по покупателю.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="ФИО клиента"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  wrapperClassName="sm:col-span-2"
                />
                <Input
                  label="Телефон"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+7 (999) 123-45-67"
                />
                <Input
                  label="Город"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  placeholder="Москва"
                />
              </div>

              {/* Tags Editor */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700">
                  Теги сегментации
                </label>
                {editTags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {editTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800"
                      >
                        <Tag className="h-3 w-3" />
                        {tag}
                        {canManageCustomers ? (
                          <button
                            type="button"
                            onClick={() => removeTag(tag)}
                            className="ml-0.5 rounded-full p-0.5 hover:bg-slate-200"
                            aria-label={`Удалить тег ${tag}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        ) : null}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">Теги пока не назначены</p>
                )}

                {canManageCustomers ? (
                  <>
                    <div className="flex gap-2">
                      <Input
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addTag(newTagInput);
                          }
                        }}
                        placeholder="Новый тег (например: VIP)..."
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => addTag(newTagInput)}
                        disabled={!newTagInput.trim()}
                        leftIcon={<Plus className="h-4 w-4" />}
                      >
                        Добавить
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {SUGGESTED_TAGS.filter((t) => !editTags.includes(t)).map(
                        (tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => addTag(tag)}
                            className="rounded-md border border-dashed border-slate-300 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:border-slate-500 hover:text-slate-900"
                          >
                            + {tag}
                          </button>
                        ),
                      )}
                    </div>
                  </>
                ) : null}
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={editAcceptsMarketing}
                  onChange={(e) => setEditAcceptsMarketing(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Согласие на маркетинговые рассылки (e-mail / SMS / Telegram)
              </label>

              <Textarea
                label="Заметка о клиенте"
                rows={3}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="Предпочтения по размерам, удобное время доставки, история обращений..."
              />
            </fieldset>

            {/* Customer Order History */}
            <div className="ops-drawer-block space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  История заказов ({detail?.orders.length ?? 0})
                </h3>
                {detail && detail.orders.length > 0 ? (
                  <Link
                    href={`/admin/orders?search=${encodeURIComponent(detail.customer.email)}`}
                    className="text-xs font-semibold text-slate-700 underline underline-offset-2 hover:text-slate-950"
                  >
                    Все в заказах
                  </Link>
                ) : null}
              </div>

              {!detail || detail.orders.length === 0 ? (
                <p className="text-xs text-slate-500">
                  У клиента пока нет оформленных заказов.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {detail.orders.map((order) => (
                    <Link
                      key={order.id}
                      href={`/admin/orders/${order.id}`}
                      className="block rounded-xl border border-slate-200 p-3.5 transition-colors hover:border-slate-300 hover:bg-slate-50/70"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-slate-900">
                            {order.orderNumber}
                          </span>
                          <Badge
                            variant={ORDER_STATUS_VARIANT[order.status]}
                            size="sm"
                          >
                            {ORDER_STATUS_LABELS_RU[order.status]}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-slate-900 tabular-nums">
                            {formatRub(order.totalKopecks)}
                          </span>
                          <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatDateRu(order.createdAt, {
                          short: true,
                          withTime: true,
                        })}{" "}
                        ·{" "}
                        {order.items
                          .map((i) => `${i.title} ×${i.quantity}`)
                          .join(", ")}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
