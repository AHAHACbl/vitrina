"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  FileCode2,
  Globe,
  Megaphone,
  Percent,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Truck,
} from "lucide-react";
import {
  formatDateRu,
  formatRub,
  type PromoDiscountType,
} from "@vitrina/shared";
import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  ApiError,
  getApiBaseUrl,
} from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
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
  useToast,
} from "@/components/ui";

interface PromoCodeRecord {
  id: string;
  code: string;
  description: string | null;
  discountType: PromoDiscountType;
  discountValue: number;
  minOrderKopecks: number;
  maxDiscountKopecks: number | null;
  maxUses: number | null;
  usedCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  createdAt: string;
}

interface PromoFormState {
  code: string;
  description: string;
  discountType: PromoDiscountType;
  discountValueInput: string;
  minOrderRub: string;
  maxDiscountRub: string;
  maxUses: string;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}

function emptyPromoForm(): PromoFormState {
  return {
    code: "",
    description: "",
    discountType: "percent",
    discountValueInput: "10",
    minOrderRub: "0",
    maxDiscountRub: "",
    maxUses: "",
    startsAt: "",
    endsAt: "",
    isActive: true,
  };
}

function isoToDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function rubToKopecks(raw: string): number {
  const num = Number(raw.replace(/\s+/g, "").replace(",", "."));
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

function kopecksToRubString(kopecks: number | null): string {
  if (kopecks === null || kopecks === undefined) return "";
  const rub = kopecks / 100;
  return Number.isInteger(rub) ? String(rub) : rub.toFixed(2);
}

function formatDiscountLabel(promo: PromoCodeRecord): string {
  if (promo.discountType === "percent") {
    return `−${promo.discountValue}%`;
  }
  if (promo.discountType === "fixed_kopecks") {
    return `−${formatRub(promo.discountValue)}`;
  }
  return "Бесплатная доставка";
}

export default function AdminMarketingPage() {
  const { activeStore } = useAuth();
  const { toast } = useToast();
  const storeId = activeStore?.id;

  const [activeTab, setActiveTab] = useState<"promo" | "yml">("promo");

  // Promo codes state
  const [promoCodes, setPromoCodes] = useState<PromoCodeRecord[]>([]);
  const [loadingPromos, setLoadingPromos] = useState(true);
  const [search, setSearch] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<PromoCodeRecord | null>(
    null,
  );
  const [form, setForm] = useState<PromoFormState>(emptyPromoForm);
  const [savingPromo, setSavingPromo] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PromoCodeRecord | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  // Copy feedback state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadPromos = useCallback(async () => {
    if (!storeId) return;
    setLoadingPromos(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (activeOnly) qs.set("activeOnly", "true");
      const res = await apiGet<{ promoCodes: PromoCodeRecord[] }>(
        `/api/stores/${storeId}/promo-codes${qs.toString() ? `?${qs.toString()}` : ""}`,
      );
      setPromoCodes(res.promoCodes ?? []);
    } catch (err) {
      toast.error(
        "Не удалось загрузить промокоды",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setLoadingPromos(false);
    }
  }, [storeId, search, activeOnly, toast]);

  useEffect(() => {
    void loadPromos();
  }, [loadPromos]);

  const copyText = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(`${label} скопирован в буфер обмена`);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2200);
    } catch {
      toast.error("Не удалось скопировать текст");
    }
  };

  const openCreateModal = () => {
    setEditingPromo(null);
    setForm(emptyPromoForm());
    setModalOpen(true);
  };

  const openEditModal = (promo: PromoCodeRecord) => {
    setEditingPromo(promo);
    setForm({
      code: promo.code,
      description: promo.description ?? "",
      discountType: promo.discountType,
      discountValueInput:
        promo.discountType === "fixed_kopecks"
          ? kopecksToRubString(promo.discountValue)
          : String(promo.discountValue),
      minOrderRub: kopecksToRubString(promo.minOrderKopecks) || "0",
      maxDiscountRub: kopecksToRubString(promo.maxDiscountKopecks),
      maxUses: promo.maxUses !== null ? String(promo.maxUses) : "",
      startsAt: isoToDatetimeLocal(promo.startsAt),
      endsAt: isoToDatetimeLocal(promo.endsAt),
      isActive: promo.isActive,
    });
    setModalOpen(true);
  };

  const generatePromoCode = () => {
    const prefixes = ["WELCOME", "SALE", "VITRINA", "SPRING", "VIP", "BONUS"];
    const prefix =
      prefixes[Math.floor(Math.random() * prefixes.length)] ?? "SALE";
    const suffix = Math.floor(10 + Math.random() * 89);
    setForm((p) => ({ ...p, code: `${prefix}${suffix}` }));
  };

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeId) return;

    const cleanCode = form.code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,40}$/.test(cleanCode)) {
      toast.error(
        "Некорректный промокод",
        "Используйте от 3 до 40 символов: латинские буквы, цифры, _ или -",
      );
      return;
    }

    let discountValue = 0;
    if (form.discountType === "percent") {
      discountValue = Math.trunc(Number(form.discountValueInput) || 0);
      if (discountValue < 1 || discountValue > 100) {
        toast.error("Процент скидки должен быть от 1% до 100%");
        return;
      }
    } else if (form.discountType === "fixed_kopecks") {
      discountValue = rubToKopecks(form.discountValueInput);
      if (discountValue < 100) {
        toast.error("Фиксированная скидка должна быть не менее 1 ₽");
        return;
      }
    }

    const payload = {
      code: cleanCode,
      description: form.description.trim() || null,
      discountType: form.discountType,
      discountValue,
      minOrderKopecks: rubToKopecks(form.minOrderRub),
      maxDiscountKopecks: form.maxDiscountRub.trim()
        ? rubToKopecks(form.maxDiscountRub)
        : null,
      maxUses: form.maxUses.trim()
        ? Math.max(1, Math.trunc(Number(form.maxUses) || 1))
        : null,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      isActive: form.isActive,
    };

    setSavingPromo(true);
    try {
      if (editingPromo) {
        await apiPatch(
          `/api/stores/${storeId}/promo-codes/${editingPromo.id}`,
          payload,
        );
        toast.success(`Промокод «${cleanCode}» обновлён`);
      } else {
        await apiPost(`/api/stores/${storeId}/promo-codes`, payload);
        toast.success(`Промокод «${cleanCode}» создан`);
      }
      setModalOpen(false);
      await loadPromos();
    } catch (err) {
      toast.error(
        "Ошибка сохранения промокода",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setSavingPromo(false);
    }
  };

  const togglePromoActive = async (promo: PromoCodeRecord) => {
    if (!storeId) return;
    setTogglingId(promo.id);
    try {
      await apiPatch(`/api/stores/${storeId}/promo-codes/${promo.id}`, {
        isActive: !promo.isActive,
      });
      setPromoCodes((prev) =>
        prev.map((p) =>
          p.id === promo.id ? { ...p, isActive: !promo.isActive } : p,
        ),
      );
      toast.success(
        !promo.isActive
          ? `Промокод «${promo.code}» активирован`
          : `Промокод «${promo.code}» приостановлен`,
      );
    } catch (err) {
      toast.error(
        "Не удалось изменить статус промокода",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setTogglingId(null);
    }
  };

  const confirmDeletePromo = async () => {
    if (!storeId || !deleteTarget) return;
    setDeleting(true);
    try {
      await apiDelete(`/api/stores/${storeId}/promo-codes/${deleteTarget.id}`);
      toast.success(`Промокод «${deleteTarget.code}» удалён`);
      setDeleteTarget(null);
      await loadPromos();
    } catch (err) {
      toast.error(
        "Не удалось удалить промокод",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setDeleting(false);
    }
  };

  if (!activeStore) return null;

  const apiBase = getApiBaseUrl();
  const ymlFeedUrl = `${apiBase}/api/storefront/${activeStore.slug}/feed.yml`;
  const sitemapUrl = `${apiBase}/api/storefront/${activeStore.slug}/sitemap.xml`;
  const robotsUrl = `${apiBase}/api/storefront/${activeStore.slug}/robots.txt`;

  const feedCards = [
    {
      key: "yml",
      title: "Яндекс Маркет / Яндекс Товары YML-фид 2.0",
      badge: "YML / XML",
      description:
        "Автоматически обновляемый товарный фид стандарта YML с ценами, остатками, фото и характеристиками для Яндекс Товаров, Яндекс Директа и ВКонтакте.",
      url: ymlFeedUrl,
    },
    {
      key: "sitemap",
      title: "Карта сайта (sitemap.xml)",
      badge: "SEO",
      description:
        "Динамическая XML-карта всех активных товаров, коллекций и страниц магазина для быстрой индексации в Яндекс и Google.",
      url: sitemapUrl,
    },
    {
      key: "robots",
      title: "Инструкции для поисковых роботов (robots.txt)",
      badge: "Индексация",
      description:
        "Корректно настроенный robots.txt с автоматической директивой Sitemap для поисковых систем.",
      url: robotsUrl,
    },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="desk-heading">Маркетинг</h1>
          <p className="desk-lede">
            Создавайте промокоды и выгружайте каталог для рекламы.
          </p>
        </div>

        {activeTab === "promo" ? (
          <Button
            variant="primary"
            size="sm"
            onClick={openCreateModal}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Создать промокод
          </Button>
        ) : null}
      </div>

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onChange={(id) => setActiveTab(id as "promo" | "yml")}
        items={[
          {
            id: "promo",
            label: "Промокоды и акции",
            badge: promoCodes.length,
            icon: <Tag className="h-4 w-4" />,
          },
          {
            id: "yml",
            label: "Яндекс YML-фид и SEO",
            icon: <FileCode2 className="h-4 w-4" />,
          },
        ]}
      />

      {/* TAB 1: PROMO CODES */}
      {activeTab === "promo" ? (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="w-full sm:max-w-md">
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Поиск по коду или описанию акции..."
                  leftAddon={<Search className="h-4 w-4" />}
                />
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={activeOnly}
                  onChange={(e) => setActiveOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                Показать только активные
              </label>
            </div>
          </Card>

          <Card className="overflow-hidden">
            {loadingPromos ? (
              <PageLoader label="Загружаем промокоды..." />
            ) : promoCodes.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Megaphone className="h-6 w-6" />}
                  title="Промокодов пока нет"
                  description="Создайте первый промокод на скидку в процентах, рублях или бесплатную доставку по России."
                  action={
                    <Button
                      onClick={openCreateModal}
                      leftIcon={<Plus className="h-4 w-4" />}
                    >
                      Создать промокод
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="w-full overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-6 py-3">Промокод</th>
                      <th className="px-4 py-3">Скидка</th>
                      <th className="px-4 py-3">Условия</th>
                      <th className="px-4 py-3">Использования</th>
                      <th className="px-4 py-3">Срок действия</th>
                      <th className="px-4 py-3">Статус</th>
                      <th className="px-6 py-3 text-right">Действия</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {promoCodes.map((promo) => (
                      <tr
                        key={promo.id}
                        className="transition-colors hover:bg-slate-50/80"
                      >
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 font-mono text-xs font-bold text-brand-700">
                              {promo.code}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void copyText(
                                  `promo-${promo.id}`,
                                  promo.code,
                                  `Промокод ${promo.code}`,
                                )
                              }
                              title="Скопировать код"
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                              {copiedKey === `promo-${promo.id}` ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                          {promo.description ? (
                            <p className="mt-1 text-xs text-slate-500">
                              {promo.description}
                            </p>
                          ) : null}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                            {promo.discountType === "free_shipping" ? (
                              <Truck className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Percent className="h-3.5 w-3.5 text-brand-600" />
                            )}
                            {formatDiscountLabel(promo)}
                          </span>
                          {promo.maxDiscountKopecks ? (
                            <p className="text-[11px] text-slate-400">
                              макс. {formatRub(promo.maxDiscountKopecks)}
                            </p>
                          ) : null}
                        </td>

                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          {promo.minOrderKopecks > 0
                            ? `От ${formatRub(promo.minOrderKopecks)}`
                            : "Без мин. суммы"}
                        </td>

                        <td className="px-4 py-3.5 tabular-nums text-xs font-semibold text-slate-800">
                          {promo.usedCount} / {promo.maxUses ?? "∞"}
                        </td>

                        <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                          {promo.startsAt || promo.endsAt ? (
                            <div className="space-y-0.5">
                              {promo.startsAt ? (
                                <p>
                                  с{" "}
                                  {formatDateRu(promo.startsAt, {
                                    short: true,
                                  })}
                                </p>
                              ) : null}
                              {promo.endsAt ? (
                                <p>
                                  до{" "}
                                  {formatDateRu(promo.endsAt, { short: true })}
                                </p>
                              ) : null}
                            </div>
                          ) : (
                            "Бессрочный"
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            disabled={togglingId === promo.id}
                            onClick={() => void togglePromoActive(promo)}
                            title="Нажмите, чтобы переключить активность"
                          >
                            <Badge
                              variant={promo.isActive ? "success" : "default"}
                              dot
                            >
                              {promo.isActive ? "Активен" : "Выключен"}
                            </Badge>
                          </button>
                        </td>

                        <td className="px-6 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(promo)}
                              title="Редактировать"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(promo)}
                              title="Удалить"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : (
        /* TAB 2: YML FEED & SEO */
        <div className="space-y-6">
          <div className="space-y-4">
            {feedCards.map((feed) => (
              <Card key={feed.key}>
                <CardContent className="p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-base font-bold text-slate-900">
                          {feed.title}
                        </h3>
                        <Badge variant="brand">{feed.badge}</Badge>
                      </div>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        {feed.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void copyText(feed.key, feed.url, "URL-адрес")
                        }
                        leftIcon={
                          copiedKey === feed.key ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )
                        }
                      >
                        {copiedKey === feed.key
                          ? "Скопировано"
                          : "Скопировать URL"}
                      </Button>
                      <a
                        href={feed.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button
                          variant="primary"
                          size="sm"
                          rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
                        >
                          Открыть
                        </Button>
                      </a>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                    <Globe className="h-4 w-4 shrink-0 text-slate-400" />
                    <code className="truncate font-mono text-xs text-slate-700 select-all">
                      {feed.url}
                    </code>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Setup Instructions for Yandex Webmaster & VK */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Яндекс Вебмастер и Яндекс Товары</CardTitle>
                  <Badge variant="warning">Бесплатный трафик</Badge>
                </div>
                <CardDescription>
                  Пошаговая инструкция по индексации каталога в поиске Яндекса
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-700">
                <ol className="list-decimal space-y-2.5 pl-5 text-xs leading-relaxed">
                  <li>
                    Перейдите в{" "}
                    <span className="font-semibold text-slate-900">
                      Яндекс Вебмастер → Индексирование → Файлы Sitemap
                    </span>{" "}
                    и добавьте ссылку на ваш{" "}
                    <code className="font-mono text-brand-700">
                      sitemap.xml
                    </code>
                    .
                  </li>
                  <li>
                    В разделе{" "}
                    <span className="font-semibold text-slate-900">
                      Товары и предложения → Источники данных
                    </span>{" "}
                    нажмите «Загрузить фид» и вставьте ссылку на ваш{" "}
                    <code className="font-mono text-brand-700">feed.yml</code>.
                  </li>
                  <li>
                    Яндекс начнёт показывать карточки вашего магазина в товарной
                    галерее поиска с актуальными ценами, фотографиями и
                    наличием.
                  </li>
                  <li>
                    Эту же ссылку{" "}
                    <code className="font-mono text-brand-700">feed.yml</code>{" "}
                    можно указать в{" "}
                    <span className="font-semibold text-slate-900">
                      Яндекс Директе
                    </span>{" "}
                    для запуска Товарной кампании и смарт-баннеров.
                  </li>
                </ol>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>ВКонтакте (VK Товары и VK Реклама)</CardTitle>
                  <Badge variant="info">Автосинк прайс-листа</Badge>
                </div>
                <CardDescription>
                  Автоматическая загрузка каталога в сообщество ВКонтакте и
                  динамический ретаргетинг
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-700">
                <ol className="list-decimal space-y-2.5 pl-5 text-xs leading-relaxed">
                  <li>
                    Откройте настройки сообщества ВКонтакте →{" "}
                    <span className="font-semibold text-slate-900">
                      Разделы → Товары → Импорт из YML
                    </span>
                    .
                  </li>
                  <li>
                    Вставьте ссылку{" "}
                    <code className="font-mono text-brand-700">feed.yml</code> и
                    включите автоматическое обновление каталога по расписанию.
                  </li>
                  <li>
                    В кабинете{" "}
                    <span className="font-semibold text-slate-900">
                      VK Реклама → Центр коммерции → Создать каталог
                    </span>{" "}
                    выберите тип источника «Фид или сообщество» и укажите
                    YML-ссылку.
                  </li>
                  <li>
                    Все изменения цен, скидок и остатков в «Витрине» будут
                    автоматически попадать в фид в реальном времени.
                  </li>
                </ol>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Create / Edit Promo Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingPromo ? `Редактировать ${editingPromo.code}` : "Новый промокод"
        }
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Отмена
            </Button>
            <Button
              loading={savingPromo}
              onClick={(e) => void handleSavePromo(e)}
            >
              {editingPromo ? "Сохранить изменения" : "Создать промокод"}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleSavePromo(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-slate-700">
                  Код промокода <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={generatePromoCode}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  <Sparkles className="h-3 w-3" />
                  Сгенерировать
                </button>
              </div>
              <Input
                required
                value={form.code}
                onChange={(e) =>
                  setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                }
                placeholder="WELCOME10"
                className="font-mono uppercase"
              />
            </div>

            <Select
              label="Тип скидки"
              value={form.discountType}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  discountType: e.target.value as PromoDiscountType,
                }))
              }
              options={[
                { value: "percent", label: "Процент от корзины (%)" },
                { value: "fixed_kopecks", label: "Фиксированная сумма (₽)" },
                { value: "free_shipping", label: "Бесплатная доставка" },
              ]}
            />
          </div>

          <Input
            label="Описание акции (для администратора)"
            value={form.description}
            onChange={(e) =>
              setForm((p) => ({ ...p, description: e.target.value }))
            }
            placeholder="Скидка 10% на первый заказ из Telegram-канала"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {form.discountType !== "free_shipping" ? (
              <Input
                label={
                  form.discountType === "percent"
                    ? "Размер скидки (%)"
                    : "Размер скидки (₽)"
                }
                required
                type="number"
                min={1}
                max={form.discountType === "percent" ? 100 : undefined}
                step={form.discountType === "percent" ? "1" : "0.01"}
                value={form.discountValueInput}
                onChange={(e) =>
                  setForm((p) => ({ ...p, discountValueInput: e.target.value }))
                }
              />
            ) : null}

            <Input
              label="Мин. сумма заказа (₽)"
              type="number"
              min={0}
              step="1"
              value={form.minOrderRub}
              onChange={(e) =>
                setForm((p) => ({ ...p, minOrderRub: e.target.value }))
              }
            />

            {form.discountType === "percent" ? (
              <Input
                label="Макс. скидка (₽)"
                type="number"
                min={0}
                step="1"
                value={form.maxDiscountRub}
                onChange={(e) =>
                  setForm((p) => ({ ...p, maxDiscountRub: e.target.value }))
                }
                placeholder="Без лимита"
              />
            ) : null}

            <Input
              label="Лимит использований"
              type="number"
              min={1}
              value={form.maxUses}
              onChange={(e) =>
                setForm((p) => ({ ...p, maxUses: e.target.value }))
              }
              placeholder="Без лимита"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Дата начала действия"
              type="datetime-local"
              value={form.startsAt}
              onChange={(e) =>
                setForm((p) => ({ ...p, startsAt: e.target.value }))
              }
            />
            <Input
              label="Дата окончания действия"
              type="datetime-local"
              value={form.endsAt}
              onChange={(e) =>
                setForm((p) => ({ ...p, endsAt: e.target.value }))
              }
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 select-none">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) =>
                setForm((p) => ({ ...p, isActive: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Промокод активен и доступен для применения в корзине
          </label>
        </form>
      </Modal>

      {/* Delete Promo Confirm */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Удалить промокод?"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Отмена
            </Button>
            <Button
              variant="danger"
              loading={deleting}
              onClick={() => void confirmDeletePromo()}
            >
              Удалить
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Промокод{" "}
          <span className="font-mono font-bold text-slate-900">
            {deleteTarget?.code}
          </span>{" "}
          будет удалён без возможности восстановления.
        </p>
      </Modal>
    </div>
  );
}
