"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Globe,
  History,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  Webhook,
} from "lucide-react";
import {
  formatDateRu,
  RUSSIAN_CITIES,
  TAX_SYSTEM_LABELS_RU,
  TAX_SYSTEMS,
  validateInn,
  VAT_CODE_LABELS_RU,
  VAT_CODES,
  WEBHOOK_EVENTS,
  type TaxSystem,
  type VatCode,
  type WebhookEvent,
} from "@vitrina/shared";
import { ApiError, apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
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
  Input,
  Modal,
  PageLoader,
  Select,
  Tabs,
  Textarea,
  useToast,
} from "@/components/ui";

// ============================================================================
// Types matching apps/api/src/modules/stores/routes.ts
// ============================================================================

interface StoreSettingsJson {
  freeShippingThresholdKopecks?: number | null;
  minOrderKopecks?: number;
  enableReviews?: boolean;
  enablePromoCodes?: boolean;
  metrikaCounterId?: string;
  telegramNotificationsChatId?: string;
}

interface StoreDetail {
  id: string;
  name: string;
  slug: string;
  customDomain: string | null;
  customDomainVerified: boolean;
  description: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  supportTelegram: string | null;
  city: string;
  orderPrefix: string;
  legalName: string | null;
  inn: string | null;
  ogrn: string | null;
  kpp: string | null;
  legalAddress: string | null;
  bankName: string | null;
  bik: string | null;
  checkingAccount: string | null;
  taxSystem: TaxSystem;
  defaultVatCode: VatCode;
  settings: StoreSettingsJson;
}

interface DomainVerifyResponse {
  verified: boolean;
  domain: string;
  expectedCname: string;
  dnsMatched: boolean;
  cnameRecords: string[];
  aRecords: string[];
  tlsStatus: string;
  store: StoreDetail;
}

interface WebhookItem {
  id: string;
  storeId: string;
  url: string;
  events: string[];
  secretMask: string;
  isActive: boolean;
  lastDeliveredAt: string | null;
  lastStatusCode: number | null;
  failureCount: number;
  createdAt: string;
}

interface AuditLogItem {
  id: string;
  storeId: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
}

interface AuditLogsResponse {
  items: AuditLogItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const WEBHOOK_EVENT_LABELS_RU: Readonly<Record<WebhookEvent, string>> = {
  "order.created": "Создан новый заказ (order.created)",
  "order.paid": "Заказ оплачен (order.paid)",
  "order.status_changed": "Изменён статус заказа (order.status_changed)",
  "order.cancelled": "Заказ отменён (order.cancelled)",
  "shipment.created": "Создано отправление (shipment.created)",
  "shipment.delivered": "Отправление доставлено (shipment.delivered)",
  "product.updated": "Товар обновлён / импортирован (product.updated)",
  "inventory.low": "Низкий остаток на складе (inventory.low)",
};

const AUDIT_ENTITY_LABELS_RU: Readonly<Record<string, string>> = {
  store: "Магазин",
  product: "Товар",
  order: "Заказ",
  shipment: "Отправление",
  subscription: "Подписка",
  billing_invoice: "Счёт",
  store_theme: "Тема",
  store_page: "Страница",
  store_menu: "Меню",
  store_member: "Сотрудник",
  store_invitation: "Приглашение",
  webhook: "Вебхук",
  marketplace_connection: "Маркетплейс",
  import_job: "Импорт",
  delivery_provider_config: "Доставка",
  payment_provider_config: "Оплата",
};

// ============================================================================
// Page Component
// ============================================================================

export default function AdminSettingsPage() {
  const { activeStore, loading: authLoading, refreshAuth } = useAuth();
  const toast = useToast();
  const storeId = activeStore?.id ?? null;

  const platformDomain =
    process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || "vitrina.ru";

  const [activeTab, setActiveTab] = useState<string>("general");
  useEffect(() => {
    const choice = new URLSearchParams(window.location.search).get("tab");
    if (
      choice &&
      ["legal", "domain", "audit", "webhooks", "general"].includes(choice)
    )
      setActiveTab(choice);
  }, []);

  const [loading, setLoading] = useState(true);
  const [store, setStore] = useState<StoreDetail | null>(null);

  // Tab 1: General
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [city, setCity] = useState("Москва");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [supportTelegram, setSupportTelegram] = useState("");
  const [orderPrefix, setOrderPrefix] = useState("VT");
  const [freeShippingRub, setFreeShippingRub] = useState("5000");
  const [minOrderRub, setMinOrderRub] = useState("0");
  const [enableReviews, setEnableReviews] = useState(true);
  const [enablePromoCodes, setEnablePromoCodes] = useState(true);
  const [metrikaCounterId, setMetrikaCounterId] = useState("");
  const [telegramChatId, setTelegramChatId] = useState("");
  const [savingGeneral, setSavingGeneral] = useState(false);

  // Tab 2: Legal & Taxes
  const [legalName, setLegalName] = useState("");
  const [inn, setInn] = useState("");
  const [ogrn, setOgrn] = useState("");
  const [kpp, setKpp] = useState("");
  const [legalAddress, setLegalAddress] = useState("");
  const [bankName, setBankName] = useState("");
  const [bik, setBik] = useState("");
  const [checkingAccount, setCheckingAccount] = useState("");
  const [taxSystem, setTaxSystem] = useState<TaxSystem>("usn_income");
  const [defaultVatCode, setDefaultVatCode] = useState<VatCode>(1);
  const [savingLegal, setSavingLegal] = useState(false);

  // Tab 3: Domain & SSL
  const [customDomain, setCustomDomain] = useState("");
  const [savingDomain, setSavingDomain] = useState(false);
  const [verifyingDomain, setVerifyingDomain] = useState(false);
  const [verifyResult, setVerifyResult] = useState<DomainVerifyResponse | null>(
    null,
  );
  const [copiedDomain, setCopiedDomain] = useState(false);

  // Tab 4: Webhooks
  const [webhooks, setWebhooks] = useState<WebhookItem[]>([]);
  const [webhooksLoading, setWebhooksLoading] = useState(false);
  const [webhookModalOpen, setWebhookModalOpen] = useState(false);
  const [newHookUrl, setNewHookUrl] = useState("");
  const [newHookEvents, setNewHookEvents] = useState<WebhookEvent[]>([
    "order.created",
    "order.paid",
  ]);
  const [creatingHook, setCreatingHook] = useState(false);
  const [webhookQuotaError, setWebhookQuotaError] = useState<string | null>(
    null,
  );
  const [revealedSecret, setRevealedSecret] = useState<{
    url: string;
    secret: string;
  } | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [testingHookId, setTestingHookId] = useState<string | null>(null);
  const [togglingHookId, setTogglingHookId] = useState<string | null>(null);
  const [deletingHookId, setDeletingHookId] = useState<string | null>(null);

  // Tab 5: Audit Logs
  const [auditData, setAuditData] = useState<AuditLogsResponse | null>(null);
  const [auditPage, setAuditPage] = useState(1);
  const [auditEntityFilter, setAuditEntityFilter] = useState("");
  const [auditLoading, setAuditLoading] = useState(false);

  const hydrateStoreForm = useCallback((s: StoreDetail) => {
    setStore(s);
    setName(s.name);
    setDescription(s.description ?? "");
    setCity(s.city || "Москва");
    setContactEmail(s.contactEmail ?? "");
    setContactPhone(s.contactPhone ?? "");
    setSupportTelegram(s.supportTelegram ?? "");
    setOrderPrefix(s.orderPrefix || "VT");
    setFreeShippingRub(
      s.settings?.freeShippingThresholdKopecks !== undefined &&
        s.settings?.freeShippingThresholdKopecks !== null
        ? String(Math.round(s.settings.freeShippingThresholdKopecks / 100))
        : "",
    );
    setMinOrderRub(
      s.settings?.minOrderKopecks
        ? String(Math.round(s.settings.minOrderKopecks / 100))
        : "0",
    );
    setEnableReviews(s.settings?.enableReviews ?? true);
    setEnablePromoCodes(s.settings?.enablePromoCodes ?? true);
    setMetrikaCounterId(s.settings?.metrikaCounterId ?? "");
    setTelegramChatId(s.settings?.telegramNotificationsChatId ?? "");

    setLegalName(s.legalName ?? "");
    setInn(s.inn ?? "");
    setOgrn(s.ogrn ?? "");
    setKpp(s.kpp ?? "");
    setLegalAddress(s.legalAddress ?? "");
    setBankName(s.bankName ?? "");
    setBik(s.bik ?? "");
    setCheckingAccount(s.checkingAccount ?? "");
    setTaxSystem(s.taxSystem ?? "usn_income");
    setDefaultVatCode(s.defaultVatCode ?? 1);

    setCustomDomain(s.customDomain ?? "");
  }, []);

  const loadStore = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const res = await apiGet<{ store: StoreDetail }>(
        `/api/stores/${storeId}`,
      );
      hydrateStoreForm(res.store);
    } catch (err) {
      toast.error(
        "Ошибка загрузки настроек",
        err instanceof ApiError
          ? err.message
          : "Не удалось получить данные магазина.",
      );
    } finally {
      setLoading(false);
    }
  }, [storeId, hydrateStoreForm, toast]);

  const loadWebhooks = useCallback(async () => {
    if (!storeId) return;
    setWebhooksLoading(true);
    try {
      const res = await apiGet<{ items: WebhookItem[] }>(
        `/api/stores/${storeId}/webhooks`,
      );
      setWebhooks(res.items);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setWebhooks([]);
      } else {
        toast.error(
          "Ошибка загрузки вебхуков",
          err instanceof ApiError ? err.message : "Попробуйте снова.",
        );
      }
    } finally {
      setWebhooksLoading(false);
    }
  }, [storeId, toast]);

  const loadAuditLogs = useCallback(
    async (pageNum: number, entityType: string) => {
      if (!storeId) return;
      setAuditLoading(true);
      try {
        const qs = new URLSearchParams({
          page: String(pageNum),
          limit: "20",
        });
        if (entityType) qs.set("entityType", entityType);
        const res = await apiGet<AuditLogsResponse>(
          `/api/stores/${storeId}/audit-logs?${qs.toString()}`,
        );
        setAuditData(res);
      } catch (err) {
        toast.error(
          "Ошибка загрузки журнала аудита",
          err instanceof ApiError
            ? err.message
            : "Недостаточно прав или ошибка сервера.",
        );
      } finally {
        setAuditLoading(false);
      }
    },
    [storeId, toast],
  );

  useEffect(() => {
    if (storeId) {
      void loadStore();
    }
  }, [storeId, loadStore]);

  useEffect(() => {
    if (storeId && activeTab === "webhooks") {
      void loadWebhooks();
    }
  }, [storeId, activeTab, loadWebhooks]);

  useEffect(() => {
    if (storeId && activeTab === "audit") {
      void loadAuditLogs(auditPage, auditEntityFilter);
    }
  }, [storeId, activeTab, auditPage, auditEntityFilter, loadAuditLogs]);

  // ============================================================================
  // Handlers
  // ============================================================================

  async function handleSaveGeneral(e: React.FormEvent) {
    e.preventDefault();
    if (!storeId) return;
    setSavingGeneral(true);
    try {
      const freeKopecks =
        freeShippingRub.trim().length > 0
          ? Math.max(0, Math.round(Number(freeShippingRub) * 100))
          : null;
      const minKopecks = Math.max(
        0,
        Math.round((Number(minOrderRub) || 0) * 100),
      );

      const res = await apiPatch<{ store: StoreDetail }>(
        `/api/stores/${storeId}`,
        {
          name: name.trim(),
          description: description.trim() || null,
          city,
          contactEmail: contactEmail.trim()
            ? contactEmail.trim().toLowerCase()
            : null,
          contactPhone: contactPhone.trim() || null,
          supportTelegram: supportTelegram.trim() || null,
          orderPrefix: orderPrefix.trim().toUpperCase(),
          settings: {
            freeShippingThresholdKopecks: freeKopecks,
            minOrderKopecks: minKopecks,
            enableReviews,
            enablePromoCodes,
            metrikaCounterId: metrikaCounterId.trim(),
            telegramNotificationsChatId: telegramChatId.trim(),
          },
        },
      );
      hydrateStoreForm(res.store);
      await refreshAuth();
      toast.success("Основные настройки сохранены");
    } catch (err) {
      toast.error(
        "Не удалось сохранить настройки",
        err instanceof ApiError ? err.message : "Проверьте введённые поля.",
      );
    } finally {
      setSavingGeneral(false);
    }
  }

  async function handleSaveLegal(e: React.FormEvent) {
    e.preventDefault();
    if (!storeId) return;
    if (inn.trim() && !validateInn(inn.trim())) {
      toast.error(
        "Некорректный ИНН",
        "Проверьте 10 цифр (ООО) или 12 цифр (ИП) и контрольную сумму ФНС.",
      );
      return;
    }
    setSavingLegal(true);
    try {
      const res = await apiPatch<{ store: StoreDetail }>(
        `/api/stores/${storeId}`,
        {
          legalName: legalName.trim(),
          inn: inn.trim(),
          ogrn: ogrn.trim(),
          kpp: kpp.trim(),
          legalAddress: legalAddress.trim(),
          bankName: bankName.trim(),
          bik: bik.trim(),
          checkingAccount: checkingAccount.trim(),
          taxSystem,
          defaultVatCode,
        },
      );
      hydrateStoreForm(res.store);
      toast.success(
        "Реквизиты ИП / ООО сохранены",
        "Они будут автоматически подставляться в чеки 54-ФЗ, B2B-счета и УПД.",
      );
    } catch (err) {
      toast.error(
        "Ошибка сохранения реквизитов",
        err instanceof ApiError
          ? err.message
          : "Проверьте формат полей (ИНН, ОГРН, КПП, БИК, р/с).",
      );
    } finally {
      setSavingLegal(false);
    }
  }

  async function handleSaveDomain(e: React.FormEvent) {
    e.preventDefault();
    if (!storeId) return;
    setSavingDomain(true);
    setVerifyResult(null);
    try {
      const cleaned = customDomain.trim().toLowerCase();
      const res = await apiPatch<{ store: StoreDetail }>(
        `/api/stores/${storeId}`,
        {
          customDomain: cleaned.length > 0 ? cleaned : null,
        },
      );
      hydrateStoreForm(res.store);
      await refreshAuth();
      toast.success(
        cleaned ? "Домен сохранён" : "Собственный домен отвязан",
        cleaned
          ? "Настройте DNS-запись у регистратора и нажмите «Проверить и подключить SSL»."
          : undefined,
      );
    } catch (err) {
      toast.error(
        "Не удалось сохранить домен",
        err instanceof ApiError
          ? err.message
          : "Укажите корректное доменное имя.",
      );
    } finally {
      setSavingDomain(false);
    }
  }

  async function handleVerifyDomain() {
    if (!storeId) return;
    const target = customDomain.trim().toLowerCase();
    if (!target) {
      toast.error("Укажите домен", "Введите ваш домен, например shop.brand.ru");
      return;
    }
    setVerifyingDomain(true);
    try {
      const res = await apiPost<DomainVerifyResponse>(
        `/api/stores/${storeId}/domain/verify`,
        { domain: target },
      );
      setVerifyResult(res);
      hydrateStoreForm(res.store);
      await refreshAuth();
      toast.success(
        `Домен ${res.domain} подтверждён!`,
        "Автоматический SSL-сертификат Let's Encrypt активирован.",
      );
    } catch (err) {
      toast.error(
        "Проверка DNS не пройдена",
        err instanceof ApiError
          ? err.message
          : "Проверьте CNAME/A-запись у регистратора.",
      );
    } finally {
      setVerifyingDomain(false);
    }
  }

  async function handleCreateWebhook(e: React.FormEvent) {
    e.preventDefault();
    if (!storeId) return;
    setWebhookQuotaError(null);
    if (newHookEvents.length === 0) {
      toast.error("Выберите хотя бы одно событие");
      return;
    }
    setCreatingHook(true);
    try {
      const res = await apiPost<{ webhook: WebhookItem; secret: string }>(
        `/api/stores/${storeId}/webhooks`,
        {
          url: newHookUrl.trim(),
          events: newHookEvents,
          isActive: true,
        },
      );
      setRevealedSecret({ url: res.webhook.url, secret: res.secret });
      setNewHookUrl("");
      setWebhookModalOpen(false);
      toast.success(
        "Вебхук создан",
        "Скопируйте HMAC-секрет — он показывается только один раз.",
      );
      await loadWebhooks();
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        setWebhookQuotaError(err.message);
      } else {
        toast.error(
          "Не удалось создать вебхук",
          err instanceof ApiError
            ? err.message
            : "Проверьте URL (требуется https://).",
        );
      }
    } finally {
      setCreatingHook(false);
    }
  }

  async function handleToggleWebhook(hook: WebhookItem) {
    if (!storeId) return;
    setTogglingHookId(hook.id);
    try {
      await apiPatch(`/api/stores/${storeId}/webhooks/${hook.id}`, {
        isActive: !hook.isActive,
      });
      await loadWebhooks();
    } catch (err) {
      toast.error(
        "Ошибка обновления вебхука",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setTogglingHookId(null);
    }
  }

  async function handleTestWebhook(hook: WebhookItem) {
    if (!storeId) return;
    setTestingHookId(hook.id);
    try {
      const res = await apiPost<{
        delivery: { ok?: boolean; statusCode?: number | null; error?: string };
      }>(`/api/stores/${storeId}/webhooks/${hook.id}/test`, {});
      if (res.delivery?.ok) {
        toast.success(
          "Тестовое событие доставлено",
          `HTTP ${res.delivery.statusCode ?? 200} от ${hook.url}`,
        );
      } else {
        toast.info(
          "Тестовый запрос отправлен",
          res.delivery?.error ||
            `Статус ответа: ${res.delivery?.statusCode ?? "нет ответа"}`,
        );
      }
      await loadWebhooks();
    } catch (err) {
      toast.error(
        "Ошибка отправки теста",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setTestingHookId(null);
    }
  }

  async function handleDeleteWebhook(hook: WebhookItem) {
    if (!storeId) return;
    setDeletingHookId(hook.id);
    try {
      await apiDelete(`/api/stores/${storeId}/webhooks/${hook.id}`);
      toast.info("Вебхук удалён");
      await loadWebhooks();
    } catch (err) {
      toast.error(
        "Не удалось удалить вебхук",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setDeletingHookId(null);
    }
  }

  const innState = useMemo(() => {
    const trimmed = inn.trim();
    if (!trimmed) return "empty" as const;
    return validateInn(trimmed) ? ("valid" as const) : ("invalid" as const);
  }, [inn]);

  if (authLoading || loading || !store) {
    return <PageLoader label="Загрузка настроек магазина..." />;
  }

  if (!activeStore) {
    return (
      <EmptyState
        icon={<Settings className="h-6 w-6" />}
        title="Магазин не выбран"
        description="Выберите магазин для редактирования настроек."
      />
    );
  }

  const freeSubdomain = `${store.slug}.${platformDomain}`;

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="desk-heading">Настройки магазина</h1>
          <p className="desk-lede">
            Контакты, реквизиты, домен и история изменений.
          </p>
        </div>
        <a
          href={`/s/${store.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 self-start"
        >
          Открыть витрину
          <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
        </a>
      </div>

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        items={[
          {
            id: "general",
            label: "Основные",
            icon: <Settings className="h-4 w-4" />,
          },
          {
            id: "legal",
            label: "Реквизиты ИП / ООО и налоги",
            icon: <Building2 className="h-4 w-4" />,
          },
          {
            id: "domain",
            label: "Домен и SSL",
            icon: <Globe className="h-4 w-4" />,
          },
          {
            id: "webhooks",
            label: "Вебхуки и API",
            icon: <Webhook className="h-4 w-4" />,
          },
          {
            id: "audit",
            label: "Журнал аудита",
            icon: <History className="h-4 w-4" />,
          },
        ]}
      />

      {/* ==================================================================== */}
      {/* TAB 1: GENERAL SETTINGS */}
      {/* ==================================================================== */}
      {activeTab === "general" ? (
        <form onSubmit={handleSaveGeneral} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Профиль магазина и контакты</CardTitle>
              <CardDescription>
                Отображаются в шапке, подвале витрины, письмах покупателям и на
                этикетках доставки.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Название магазина"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <Select
                  label="Основной город магазина"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  options={RUSSIAN_CITIES.map((c) => ({
                    value: c.name,
                    label: `${c.name} (${c.region})`,
                  }))}
                />
              </div>

              <Textarea
                label="Описание магазина"
                rows={3}
                placeholder="Коротко расскажите о вашем бренде и ассортименте..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Input
                  label="Контактный e-mail"
                  type="email"
                  placeholder="hello@brand.ru"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
                <Input
                  label="Контактный телефон"
                  type="tel"
                  placeholder="+7 (495) 123-45-67"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                />
                <Input
                  label="Telegram поддержки"
                  placeholder="@brand_support"
                  value={supportTelegram}
                  onChange={(e) => setSupportTelegram(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Заказы, аналитика и уведомления</CardTitle>
              <CardDescription>
                Префикс нумерации заказов, порог бесплатной доставки, Яндекс
                Метрика и Telegram-уведомления.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Input
                  label="Префикс номера заказа"
                  required
                  value={orderPrefix}
                  onChange={(e) =>
                    setOrderPrefix(
                      e.target.value
                        .replace(/[^a-zA-Z0-9]/g, "")
                        .toUpperCase()
                        .slice(0, 8),
                    )
                  }
                  hint={`Пример номера: ${orderPrefix || "VT"}-1001`}
                />
                <Input
                  label="Бесплатная доставка от, ₽"
                  type="number"
                  min={0}
                  placeholder="5000"
                  value={freeShippingRub}
                  onChange={(e) => setFreeShippingRub(e.target.value)}
                  hint="Оставьте пустым, чтобы отключить порог"
                />
                <Input
                  label="Минимальная сумма заказа, ₽"
                  type="number"
                  min={0}
                  value={minOrderRub}
                  onChange={(e) => setMinOrderRub(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="ID счётчика Яндекс Метрики"
                  placeholder="96482105"
                  value={metrikaCounterId}
                  onChange={(e) => setMetrikaCounterId(e.target.value)}
                  hint="Автоматически отправляет события электронной коммерции (eCommerce)"
                />
                <Input
                  label="Telegram Chat ID для уведомлений о заказах"
                  placeholder="-1001928374650"
                  value={telegramChatId}
                  onChange={(e) => setTelegramChatId(e.target.value)}
                  hint="Мгновенные уведомления в рабочий чат менеджеров"
                />
              </div>

              <div className="flex flex-wrap gap-6 pt-2">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableReviews}
                    onChange={(e) => setEnableReviews(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600"
                  />
                  Включить отзывы покупателей на товарах
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enablePromoCodes}
                    onChange={(e) => setEnablePromoCodes(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600"
                  />
                  Включить поле промокода в корзине
                </label>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button
              type="submit"
              size="lg"
              loading={savingGeneral}
              leftIcon={<Save className="h-4 w-4" />}
            >
              Сохранить основные настройки
            </Button>
          </div>
        </form>
      ) : null}

      {/* ==================================================================== */}
      {/* TAB 2: LEGAL REQUISITES & TAXES (ИП / ООО) */}
      {/* ==================================================================== */}
      {activeTab === "legal" ? (
        <form onSubmit={handleSaveLegal} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>
                Юридическое лицо / ИП и банковские реквизиты
              </CardTitle>
              <CardDescription>
                Используются в кассовых чеках 54-ФЗ, договорах оферты, счетах
                B2B и закрывающих УПД.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Полное наименование организации или ИП"
                placeholder="ООО «Северная Форма» или ИП Соколова Анна Викторовна"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Input
                  label="ИНН (10 цифр для ООО, 12 для ИП)"
                  placeholder="7707083893"
                  value={inn}
                  onChange={(e) =>
                    setInn(e.target.value.replace(/\D/g, "").slice(0, 12))
                  }
                  error={
                    innState === "invalid"
                      ? "Некорректный ИНН (контрольная сумма ФНС не совпадает)"
                      : undefined
                  }
                  hint={
                    innState === "valid"
                      ? "ИНН прошёл проверку контрольной суммы ФНС"
                      : undefined
                  }
                  rightAddon={
                    innState === "valid" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : innState === "invalid" ? (
                      <AlertTriangle className="h-4 w-4 text-rose-500" />
                    ) : null
                  }
                />
                <Input
                  label="ОГРН / ОГРНИП"
                  placeholder="1027700132195"
                  value={ogrn}
                  onChange={(e) =>
                    setOgrn(e.target.value.replace(/\D/g, "").slice(0, 15))
                  }
                  hint="13 цифр (ООО) или 15 цифр (ИП)"
                />
                <Input
                  label="КПП (только для ООО)"
                  placeholder="770701001"
                  value={kpp}
                  onChange={(e) =>
                    setKpp(e.target.value.replace(/\D/g, "").slice(0, 9))
                  }
                />
              </div>

              <Input
                label="Юридический адрес"
                placeholder="125009, г. Москва, ул. Тверская, д. 7, оф. 402"
                value={legalAddress}
                onChange={(e) => setLegalAddress(e.target.value)}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-2 border-t border-slate-100">
                <Input
                  label="Наименование банка"
                  placeholder="АО «ТБанк» / ПАО Сбербанк"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                />
                <Input
                  label="БИК банка (9 цифр)"
                  placeholder="044525974"
                  value={bik}
                  onChange={(e) =>
                    setBik(e.target.value.replace(/\D/g, "").slice(0, 9))
                  }
                />
                <Input
                  label="Расчётный счёт (20 цифр)"
                  placeholder="40702810100000123456"
                  value={checkingAccount}
                  onChange={(e) =>
                    setCheckingAccount(
                      e.target.value.replace(/\D/g, "").slice(0, 20),
                    )
                  }
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Налогообложение и НДС (54-ФЗ)</CardTitle>
              <CardDescription>
                Применяются по умолчанию для всех новых товаров и фискальных
                чеков.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Система налогообложения (СНО)"
                value={taxSystem}
                onChange={(e) => setTaxSystem(e.target.value as TaxSystem)}
                options={TAX_SYSTEMS.map((s) => ({
                  value: s,
                  label: TAX_SYSTEM_LABELS_RU[s],
                }))}
              />
              <Select
                label="Ставка НДС по умолчанию"
                value={String(defaultVatCode)}
                onChange={(e) =>
                  setDefaultVatCode(Number(e.target.value) as VatCode)
                }
                options={VAT_CODES.map((v) => ({
                  value: String(v),
                  label: VAT_CODE_LABELS_RU[v],
                }))}
              />
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button
              type="submit"
              size="lg"
              loading={savingLegal}
              leftIcon={<ShieldCheck className="h-4 w-4" />}
            >
              Сохранить реквизиты и налоги
            </Button>
          </div>
        </form>
      ) : null}

      {/* ==================================================================== */}
      {/* TAB 3: DOMAIN & SSL */}
      {/* ==================================================================== */}
      {activeTab === "domain" ? (
        <div className="space-y-6">
          {/* Free Subdomain Card */}
          <Card>
            <CardHeader>
              <CardTitle>Бесплатный поддомен Витрины</CardTitle>
              <CardDescription>
                Работает сразу после создания магазина с автоматическим
                HTTPS-сертификатом.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5">
                <div className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 text-emerald-600" />
                  <span className="font-mono text-sm font-semibold text-slate-900">
                    https://{freeSubdomain}
                  </span>
                  <Badge variant="success" dot>
                    SSL активен
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void navigator.clipboard.writeText(
                        `https://${freeSubdomain}`,
                      );
                      setCopiedDomain(true);
                      window.setTimeout(() => setCopiedDomain(false), 2000);
                    }}
                    leftIcon={
                      copiedDomain ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )
                    }
                  >
                    {copiedDomain ? "Скопировано" : "Копировать"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Custom Domain Card */}
          <Card>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>
                  Собственный домен (например, shop.brand.ru)
                </CardTitle>
                <CardDescription>
                  Подключите ваш домен в зоне .ru / .рф / .com — Caddy
                  автоматически выпустит бесплатный SSL Let&apos;s Encrypt.
                </CardDescription>
              </div>
              {store.customDomain ? (
                <Badge
                  variant={store.customDomainVerified ? "success" : "warning"}
                  dot
                >
                  {store.customDomainVerified
                    ? "Подтверждён · SSL активен"
                    : "Ожидает проверки DNS"}
                </Badge>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-5">
              <form
                onSubmit={handleSaveDomain}
                className="flex flex-col gap-3 sm:flex-row sm:items-end"
              >
                <Input
                  label="Пользовательский домен"
                  placeholder="shop.brand.ru"
                  value={customDomain}
                  onChange={(e) =>
                    setCustomDomain(e.target.value.toLowerCase())
                  }
                  leftAddon={<Globe className="h-4 w-4" />}
                  hint="Указывайте без https:// и без слеша на конце"
                />
                <div className="flex items-center gap-2 sm:mb-5">
                  <Button
                    type="submit"
                    variant="outline"
                    loading={savingDomain}
                  >
                    Сохранить
                  </Button>
                  <Button
                    type="button"
                    loading={verifyingDomain}
                    onClick={() => void handleVerifyDomain()}
                    leftIcon={<ShieldCheck className="h-4 w-4" />}
                  >
                    Проверить и подключить SSL
                  </Button>
                </div>
              </form>

              {verifyResult ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900 space-y-1">
                  <p className="font-semibold flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Домен {verifyResult.domain} подтверждён · TLS-статус:{" "}
                    {verifyResult.tlsStatus}
                  </p>
                  <p className="text-xs text-emerald-800">
                    Ожидаемая CNAME-запись:{" "}
                    <span className="font-mono">
                      {verifyResult.expectedCname}
                    </span>
                    {verifyResult.dnsMatched
                      ? " (подтверждено по DNS)"
                      : " (подтверждено в режиме песочницы)"}
                  </p>
                </div>
              ) : null}

              {/* DNS Setup Guide */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <p className="text-sm font-semibold text-slate-900">
                  Инструкция по настройке DNS (REG.RU, Timeweb, Cloudflare,
                  Яндекс)
                </p>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-4 text-left font-semibold">
                          Тип записи
                        </th>
                        <th className="py-2 pr-4 text-left font-semibold">
                          Имя (Host)
                        </th>
                        <th className="py-2 text-left font-semibold">
                          Значение (Target)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 font-mono text-slate-800">
                      <tr>
                        <td className="py-2.5 pr-4 font-bold">CNAME</td>
                        <td className="py-2.5 pr-4">shop (или www)</td>
                        <td className="py-2.5">
                          domains.{platformDomain} (или {freeSubdomain})
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-4 font-bold">A</td>
                        <td className="py-2.5 pr-4">@ (корневой домен)</td>
                        <td className="py-2.5">
                          IP-адрес вашего сервера Витрины
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* ==================================================================== */}
      {/* TAB 4: WEBHOOKS & API */}
      {/* ==================================================================== */}
      {activeTab === "webhooks" ? (
        <div className="space-y-6">
          {revealedSecret ? (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 space-y-3 animate-fade-in">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                  <KeyRound className="h-4 w-4 text-emerald-600" />
                  Секрет подписи HMAC-SHA256 для {revealedSecret.url}
                </div>
                <button
                  type="button"
                  onClick={() => setRevealedSecret(null)}
                  className="text-xs font-medium text-emerald-700 hover:underline"
                >
                  Я сохранил секрет
                </button>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  readOnly
                  value={revealedSecret.secret}
                  className="flex-1 rounded-lg border border-emerald-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    void navigator.clipboard.writeText(revealedSecret.secret);
                    setCopiedSecret(true);
                    toast.success("HMAC-секрет скопирован");
                    window.setTimeout(() => setCopiedSecret(false), 2500);
                  }}
                  leftIcon={
                    copiedSecret ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )
                  }
                >
                  {copiedSecret ? "Скопировано" : "Копировать"}
                </Button>
              </div>
              <p className="text-xs text-emerald-800">
                Сохраните ключ сейчас — в целях безопасности он больше не будет
                отображаться целиком. Проверяйте заголовок{" "}
                <code className="font-mono font-semibold">
                  X-Vitrina-Signature
                </code>
                .
              </p>
            </div>
          ) : null}

          <Card className="min-w-0 overflow-hidden">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Исходящие вебхуки (HMAC-SHA256)</CardTitle>
                <CardDescription>
                  Интеграция событий магазина с вашей CRM, 1С, МойСклад или
                  собственным сервером.
                </CardDescription>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setWebhookQuotaError(null);
                  setWebhookModalOpen(true);
                }}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Добавить вебхук
              </Button>
            </CardHeader>

            <CardContent className="p-0 min-w-0">
              {webhooksLoading ? (
                <PageLoader label="Загрузка вебхуков..." />
              ) : webhooks.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<Webhook className="h-6 w-6" />}
                    title="Вебхуков пока нет"
                    description="Создайте вебхук, чтобы получать мгновенные JSON-уведомления о заказах, оплатах и остатках."
                    action={
                      <Button
                        size="sm"
                        onClick={() => {
                          setWebhookQuotaError(null);
                          setWebhookModalOpen(true);
                        }}
                        leftIcon={<Plus className="h-4 w-4" />}
                      >
                        Добавить первый вебхук
                      </Button>
                    }
                  />
                </div>
              ) : (
                <div className="w-full overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-6 py-3 text-left font-semibold">
                          URL и секрет
                        </th>
                        <th className="px-4 py-3 text-left font-semibold">
                          События
                        </th>
                        <th className="px-4 py-3 text-left font-semibold">
                          Статус доставки
                        </th>
                        <th className="px-6 py-3 text-right font-semibold">
                          Действия
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {webhooks.map((hook) => (
                        <tr key={hook.id} className="hover:bg-slate-50/70">
                          <td className="px-6 py-4">
                            <div className="font-mono text-xs font-semibold text-slate-900 break-all">
                              {hook.url}
                            </div>
                            <div className="mt-1 font-mono text-[11px] text-slate-400">
                              Секрет: {hook.secretMask}
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-wrap gap-1 max-w-xs">
                              {hook.events.map((ev) => (
                                <Badge
                                  key={ev}
                                  variant="default"
                                  className="font-mono text-[11px]"
                                >
                                  {ev}
                                </Badge>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={togglingHookId === hook.id}
                                onClick={() => void handleToggleWebhook(hook)}
                              >
                                <Badge
                                  variant={
                                    hook.isActive ? "success" : "default"
                                  }
                                  dot
                                >
                                  {hook.isActive ? "Активен" : "Пауза"}
                                </Badge>
                              </button>
                              {hook.lastStatusCode ? (
                                <Badge
                                  variant={
                                    hook.lastStatusCode >= 200 &&
                                    hook.lastStatusCode < 300
                                      ? "success"
                                      : "danger"
                                  }
                                >
                                  HTTP {hook.lastStatusCode}
                                </Badge>
                              ) : null}
                            </div>
                            {hook.lastDeliveredAt ? (
                              <div className="mt-1 text-[11px] text-slate-400">
                                {formatDateRu(hook.lastDeliveredAt, {
                                  short: true,
                                  withTime: true,
                                })}
                              </div>
                            ) : null}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                loading={testingHookId === hook.id}
                                onClick={() => void handleTestWebhook(hook)}
                                leftIcon={<Send className="h-3.5 w-3.5" />}
                              >
                                Отправить тест
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                loading={deletingHookId === hook.id}
                                onClick={() => void handleDeleteWebhook(hook)}
                                className="text-rose-600 hover:bg-rose-50"
                                aria-label="Удалить вебхук"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* ==================================================================== */}
      {/* TAB 5: AUDIT LOGS */}
      {/* ==================================================================== */}
      {activeTab === "audit" ? (
        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Журнал аудита действий</CardTitle>
              <CardDescription>
                Неизменяемая история всех изменений настроек, заказов, импортов
                и ролей команды.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Select
                value={auditEntityFilter}
                onChange={(e) => {
                  setAuditEntityFilter(e.target.value);
                  setAuditPage(1);
                }}
                wrapperClassName="w-52"
                options={[
                  { value: "", label: "Все разделы" },
                  ...Object.entries(AUDIT_ENTITY_LABELS_RU).map(
                    ([val, label]) => ({
                      value: val,
                      label,
                    }),
                  ),
                ]}
              />
              <Button
                variant="outline"
                size="sm"
                loading={auditLoading}
                onClick={() => void loadAuditLogs(auditPage, auditEntityFilter)}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>

          <CardContent className="p-0 min-w-0">
            {auditLoading && !auditData ? (
              <PageLoader label="Загрузка журнала аудита..." />
            ) : !auditData || auditData.items.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<History className="h-6 w-6" />}
                  title="Записей аудита не найдено"
                  description="Попробуйте сбросить фильтр по разделу."
                />
              </div>
            ) : (
              <>
                <div className="w-full overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-6 py-3 text-left font-semibold">
                          Время
                        </th>
                        <th className="px-4 py-3 text-left font-semibold">
                          Сотрудник
                        </th>
                        <th className="px-4 py-3 text-left font-semibold">
                          Событие
                        </th>
                        <th className="px-4 py-3 text-left font-semibold">
                          Раздел
                        </th>
                        <th className="px-6 py-3 text-left font-semibold">
                          Детали / IP
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {auditData.items.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/70">
                          <td className="px-6 py-3.5 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                            {formatDateRu(row.createdAt, {
                              short: true,
                              withTime: true,
                            })}
                          </td>
                          <td className="px-4 py-3.5 text-xs font-medium text-slate-800 whitespace-nowrap">
                            {row.actorEmail ?? "Система"}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="font-mono text-xs font-semibold text-brand-700">
                              {row.action}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <Badge variant="default">
                              {AUDIT_ENTITY_LABELS_RU[row.entityType] ??
                                row.entityType}
                            </Badge>
                          </td>
                          <td className="px-6 py-3.5 text-xs text-slate-500 max-w-md">
                            <div className="truncate font-mono text-[11px]">
                              {Object.keys(row.metadata ?? {}).length > 0
                                ? JSON.stringify(row.metadata)
                                : "—"}
                            </div>
                            {row.ipAddress ? (
                              <span className="text-[11px] text-slate-400">
                                IP: {row.ipAddress}
                              </span>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="flex items-center justify-between border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
                  <span>
                    Всего записей: <strong>{auditData.total}</strong> · Страница{" "}
                    <strong>{auditData.page}</strong> из{" "}
                    <strong>{auditData.totalPages}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={auditPage <= 1 || auditLoading}
                      onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                      leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                    >
                      Назад
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={
                        auditPage >= auditData.totalPages || auditLoading
                      }
                      onClick={() =>
                        setAuditPage((p) =>
                          Math.min(auditData.totalPages, p + 1),
                        )
                      }
                      rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                    >
                      Вперёд
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* ==================================================================== */}
      {/* CREATE WEBHOOK MODAL */}
      {/* ==================================================================== */}
      <Modal
        open={webhookModalOpen}
        onClose={() => setWebhookModalOpen(false)}
        size="lg"
        title="Новый вебхук"
        description="Укажите HTTPS-адрес вашего сервера и выберите события для отправки."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setWebhookModalOpen(false)}
            >
              Отмена
            </Button>
            <Button
              type="submit"
              form="create-webhook-form"
              loading={creatingHook}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Создать вебхук
            </Button>
          </>
        }
      >
        <form
          id="create-webhook-form"
          onSubmit={handleCreateWebhook}
          className="space-y-5"
        >
          {webhookQuotaError ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2.5 text-sm text-amber-900">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    Вебхуки недоступны на текущем тарифе
                  </p>
                  <p className="text-xs text-amber-800 mt-1">
                    {webhookQuotaError}
                  </p>
                </div>
              </div>
              <Link href="/admin/billing" className="inline-block">
                <Button
                  size="sm"
                  rightIcon={<ArrowUpRight className="h-4 w-4" />}
                >
                  Перейти на тариф «Базовый» или выше
                </Button>
              </Link>
            </div>
          ) : null}

          <Input
            label="URL-адрес получателя (HTTPS)"
            type="url"
            required
            placeholder="https://crm.brand.ru/api/vitrina-webhook"
            value={newHookUrl}
            onChange={(e) => setNewHookUrl(e.target.value)}
          />

          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-700">
              События для отправки ({newHookEvents.length} выбрано)
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {WEBHOOK_EVENTS.map((ev) => {
                const checked = newHookEvents.includes(ev);
                return (
                  <label
                    key={ev}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border p-3 text-xs font-medium cursor-pointer transition-colors",
                      checked
                        ? "border-brand-500 bg-brand-50/50 text-brand-900"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setNewHookEvents((prev) => [...prev, ev]);
                        } else {
                          setNewHookEvents((prev) =>
                            prev.filter((item) => item !== ev),
                          );
                        }
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-brand-600"
                    />
                    <span>{WEBHOOK_EVENT_LABELS_RU[ev]}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
