"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Link2,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { formatDateRu, slugifyRu } from "@vitrina/shared";
import {
  ApiError,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  apiPut,
} from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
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
  Tabs,
  Textarea,
  useToast,
} from "@/components/ui";

// ============================================================================
// Types matching apps/api/src/modules/stores/routes.ts
// ============================================================================

interface StorePageItem {
  id: string;
  storeId: string;
  slug: string;
  title: string;
  bodyMarkdown: string;
  seoTitle: string | null;
  seoDescription: string | null;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

type MenuLocation = "header" | "footer_shop" | "footer_info";

interface StoreMenuLinkItem {
  id: string;
  label: string;
  url: string;
  openInNewTab: boolean;
}

interface StoreMenuRecord {
  id?: string;
  location: MenuLocation;
  title: string;
  items: StoreMenuLinkItem[];
}

const MENU_LOCATION_META: Readonly<
  Record<
    MenuLocation,
    { name: string; defaultTitle: string; description: string }
  >
> = {
  header: {
    name: "Главное меню (Шапка)",
    defaultTitle: "Главное меню",
    description: "Ссылки в верхней навигации витрины рядом с логотипом.",
  },
  footer_shop: {
    name: "Подвал — Покупателям",
    defaultTitle: "Покупателям",
    description:
      "Первая колонка ссылок в подвале (каталог, доставка, возврат).",
  },
  footer_info: {
    name: "Подвал — Информация",
    defaultTitle: "Информация",
    description: "Вторая колонка в подвале (о компании, оферта, 152-ФЗ).",
  },
};

const MENU_LOCATIONS: readonly MenuLocation[] = [
  "header",
  "footer_shop",
  "footer_info",
];

// ============================================================================
// Page Component
// ============================================================================

export default function AdminContentPage() {
  const { activeStore, loading: authLoading } = useAuth();
  const toast = useToast();
  const storeId = activeStore?.id ?? null;

  const [activeTab, setActiveTab] = useState<string>("pages");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [pages, setPages] = useState<StorePageItem[]>([]);
  const [menusByLocation, setMenusByLocation] = useState<
    Record<MenuLocation, StoreMenuRecord>
  >({
    header: { location: "header", title: "Главное меню", items: [] },
    footer_shop: { location: "footer_shop", title: "Покупателям", items: [] },
    footer_info: { location: "footer_info", title: "Информация", items: [] },
  });

  // Page Editor Modal state
  const [pageModalOpen, setPageModalOpen] = useState(false);
  const [editingPage, setEditingPage] = useState<StorePageItem | null>(null);
  const [pageTitle, setPageTitle] = useState("");
  const [pageSlug, setPageSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [pageBody, setPageBody] = useState("");
  const [pageSeoTitle, setPageSeoTitle] = useState("");
  const [pageSeoDesc, setPageSeoDesc] = useState("");
  const [pagePublished, setPagePublished] = useState(true);
  const [pageSaving, setPageSaving] = useState(false);
  const [deletingPageId, setDeletingPageId] = useState<string | null>(null);

  // Menu saving state
  const [savingMenuLoc, setSavingMenuLoc] = useState<MenuLocation | null>(null);

  const loadContent = useCallback(
    async (silent = false) => {
      if (!storeId) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const [pagesRes, menusRes] = await Promise.all([
          apiGet<{ items: StorePageItem[] }>(`/api/stores/${storeId}/pages`),
          apiGet<{ items: StoreMenuRecord[] }>(`/api/stores/${storeId}/menus`),
        ]);
        setPages(pagesRes.items);

        const nextMenus: Record<MenuLocation, StoreMenuRecord> = {
          header: {
            location: "header",
            title: MENU_LOCATION_META.header.defaultTitle,
            items: [],
          },
          footer_shop: {
            location: "footer_shop",
            title: MENU_LOCATION_META.footer_shop.defaultTitle,
            items: [],
          },
          footer_info: {
            location: "footer_info",
            title: MENU_LOCATION_META.footer_info.defaultTitle,
            items: [],
          },
        };
        for (const m of menusRes.items) {
          if (m.location in nextMenus) {
            nextMenus[m.location] = {
              id: m.id,
              location: m.location,
              title: m.title,
              items: (m.items ?? []).map((item) => ({
                id: item.id,
                label: item.label,
                url: item.url,
                openInNewTab: Boolean(item.openInNewTab),
              })),
            };
          }
        }
        setMenusByLocation(nextMenus);
      } catch (err) {
        toast.error(
          "Ошибка загрузки контента",
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить страницы и меню.",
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
      void loadContent(false);
    }
  }, [storeId, loadContent]);

  // Auto-generate slug when creating a new page
  useEffect(() => {
    if (!editingPage && !slugTouched) {
      setPageSlug(slugifyRu(pageTitle, 80));
    }
  }, [pageTitle, editingPage, slugTouched]);

  function openCreatePageModal() {
    setEditingPage(null);
    setPageTitle("");
    setPageSlug("");
    setSlugTouched(false);
    setPageBody(
      "# Заголовок страницы\n\nДобавьте текст с поддержкой **Markdown**, списков и ссылок.",
    );
    setPageSeoTitle("");
    setPageSeoDesc("");
    setPagePublished(true);
    setPageModalOpen(true);
  }

  function openEditPageModal(page: StorePageItem) {
    setEditingPage(page);
    setPageTitle(page.title);
    setPageSlug(page.slug);
    setSlugTouched(true);
    setPageBody(page.bodyMarkdown);
    setPageSeoTitle(page.seoTitle ?? "");
    setPageSeoDesc(page.seoDescription ?? "");
    setPagePublished(page.isPublished);
    setPageModalOpen(true);
  }

  async function handleSavePage(e: React.FormEvent) {
    e.preventDefault();
    if (!storeId) return;
    setPageSaving(true);
    try {
      const payload = {
        title: pageTitle.trim(),
        slug: pageSlug.trim().toLowerCase(),
        bodyMarkdown: pageBody,
        seoTitle: pageSeoTitle.trim() || null,
        seoDescription: pageSeoDesc.trim() || null,
        isPublished: pagePublished,
      };

      if (editingPage) {
        await apiPatch(
          `/api/stores/${storeId}/pages/${editingPage.id}`,
          payload,
        );
        toast.success(
          "Страница обновлена",
          `Изменения на /pages/${payload.slug} сохранены.`,
        );
      } else {
        await apiPost(`/api/stores/${storeId}/pages`, payload);
        toast.success(
          "Страница создана",
          `Доступна по адресу /pages/${payload.slug}.`,
        );
      }
      setPageModalOpen(false);
      await loadContent(true);
    } catch (err) {
      toast.error(
        "Не удалось сохранить страницу",
        err instanceof ApiError ? err.message : "Проверьте заполнение полей.",
      );
    } finally {
      setPageSaving(false);
    }
  }

  async function handleTogglePagePublish(page: StorePageItem) {
    if (!storeId) return;
    try {
      await apiPatch(`/api/stores/${storeId}/pages/${page.id}`, {
        isPublished: !page.isPublished,
      });
      toast.success(
        !page.isPublished
          ? "Страница опубликована"
          : "Страница скрыта (черновик)",
      );
      await loadContent(true);
    } catch (err) {
      toast.error(
        "Ошибка обновления статуса",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    }
  }

  async function handleDeletePage(page: StorePageItem) {
    if (!storeId) return;
    setDeletingPageId(page.id);
    try {
      await apiDelete(`/api/stores/${storeId}/pages/${page.id}`);
      toast.info("Страница удалена", `«${page.title}» удалена с витрины.`);
      await loadContent(true);
    } catch (err) {
      toast.error(
        "Не удалось удалить страницу",
        err instanceof ApiError ? err.message : "Попробуйте снова.",
      );
    } finally {
      setDeletingPageId(null);
    }
  }

  // ============================================================================
  // Menu Handlers
  // ============================================================================

  function updateMenuField(
    loc: MenuLocation,
    updater: (prev: StoreMenuRecord) => StoreMenuRecord,
  ) {
    setMenusByLocation((prev) => ({
      ...prev,
      [loc]: updater(prev[loc]),
    }));
  }

  function addMenuItem(loc: MenuLocation, label = "", url = "") {
    const newItem: StoreMenuLinkItem = {
      id: `${loc}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      url,
      openInNewTab: false,
    };
    updateMenuField(loc, (m) => ({
      ...m,
      items: [...m.items, newItem],
    }));
  }

  function removeMenuItem(loc: MenuLocation, itemId: string) {
    updateMenuField(loc, (m) => ({
      ...m,
      items: m.items.filter((i) => i.id !== itemId),
    }));
  }

  function moveMenuItem(loc: MenuLocation, index: number, direction: -1 | 1) {
    updateMenuField(loc, (m) => {
      const target = index + direction;
      if (target < 0 || target >= m.items.length) return m;
      const copy = [...m.items];
      const temp = copy[index]!;
      copy[index] = copy[target]!;
      copy[target] = temp;
      return { ...m, items: copy };
    });
  }

  function patchMenuItem(
    loc: MenuLocation,
    itemId: string,
    patch: Partial<StoreMenuLinkItem>,
  ) {
    updateMenuField(loc, (m) => ({
      ...m,
      items: m.items.map((item) =>
        item.id === itemId ? { ...item, ...patch } : item,
      ),
    }));
  }

  async function handleSaveMenu(loc: MenuLocation) {
    if (!storeId) return;
    const menu = menusByLocation[loc];
    const invalidItem = menu.items.find(
      (i) => i.label.trim().length === 0 || i.url.trim().length === 0,
    );
    if (invalidItem) {
      toast.error(
        "Заполните все пункты меню",
        "У каждого пункта должны быть указаны название и ссылка (URL).",
      );
      return;
    }

    setSavingMenuLoc(loc);
    try {
      await apiPut(`/api/stores/${storeId}/menus`, {
        location: loc,
        title: menu.title.trim() || MENU_LOCATION_META[loc].defaultTitle,
        items: menu.items.map((i) => ({
          id: i.id,
          label: i.label.trim(),
          url: i.url.trim(),
          openInNewTab: Boolean(i.openInNewTab),
        })),
      });
      toast.success(
        `Меню «${MENU_LOCATION_META[loc].name}» сохранено`,
        "Навигация на витрине обновлена.",
      );
      await loadContent(true);
    } catch (err) {
      toast.error(
        "Ошибка сохранения меню",
        err instanceof ApiError
          ? err.message
          : "Проверьте ссылки и попробуйте снова.",
      );
    } finally {
      setSavingMenuLoc(null);
    }
  }

  const publishedPagesCount = useMemo(
    () => pages.filter((p) => p.isPublished).length,
    [pages],
  );

  if (authLoading || loading) {
    return <PageLoader label="Загрузка страниц и меню навигации..." />;
  }

  if (!activeStore) {
    return (
      <EmptyState
        icon={<FileText className="h-6 w-6" />}
        title="Магазин не выбран"
        description="Выберите магазин для редактирования информационных страниц и навигации."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="desk-heading">Страницы и меню</h1>
          <p className="desk-lede">
            Добавьте условия доставки и возврата, затем разместите ссылки в
            меню.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            loading={refreshing}
            onClick={() => void loadContent(true)}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Обновить
          </Button>
          {activeTab === "pages" ? (
            <Button
              size="sm"
              onClick={openCreatePageModal}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Создать страницу
            </Button>
          ) : null}
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        items={[
          {
            id: "pages",
            label: "Информационные страницы",
            badge: `${publishedPagesCount}/${pages.length}`,
            icon: <FileText className="h-4 w-4" />,
          },
          {
            id: "menus",
            label: "Меню навигации",
            badge: 3,
            icon: <Menu className="h-4 w-4" />,
          },
        ]}
      />

      {/* ==================================================================== */}
      {/* TAB 1: STATIC PAGES */}
      {/* ==================================================================== */}
      {activeTab === "pages" ? (
        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Статические страницы витрины</CardTitle>
              <CardDescription>
                Каждая опубликованная страница доступна по адресу{" "}
                <span className="font-mono text-xs text-brand-700">
                  /s/{activeStore.slug}/pages/&lt;slug&gt;
                </span>
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {pages.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<FileText className="h-6 w-6" />}
                  title="Страниц пока нет"
                  description="Создайте страницы «Доставка и оплата», «О бренде», «Обмен и возврат» или «Публичная оферта»."
                  action={
                    <Button
                      onClick={openCreatePageModal}
                      leftIcon={<Plus className="h-4 w-4" />}
                    >
                      Создать первую страницу
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-3 text-left font-semibold">
                        Название и URL
                      </th>
                      <th className="px-4 py-3 text-left font-semibold">
                        Статус
                      </th>
                      <th className="px-4 py-3 text-left font-semibold">
                        Обновлена
                      </th>
                      <th className="px-6 py-3 text-right font-semibold">
                        Действия
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {pages.map((page) => (
                      <tr
                        key={page.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="px-6 py-4">
                          <div className="font-semibold text-slate-900">
                            {page.title}
                          </div>
                          <div className="mt-0.5 font-mono text-xs text-slate-500">
                            /pages/{page.slug}
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => void handleTogglePagePublish(page)}
                            title="Нажмите, чтобы переключить публикацию"
                          >
                            <Badge
                              variant={page.isPublished ? "success" : "default"}
                              dot
                            >
                              {page.isPublished ? "Опубликована" : "Черновик"}
                            </Badge>
                          </button>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                          {formatDateRu(page.updatedAt, {
                            short: true,
                            withTime: true,
                          })}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <div className="flex items-center justify-end gap-2">
                            <a
                              href={`/s/${activeStore.slug}/pages/${page.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Открыть
                              <ExternalLink className="h-3 w-3 text-slate-400" />
                            </a>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditPageModal(page)}
                              leftIcon={<Pencil className="h-3.5 w-3.5" />}
                            >
                              Изменить
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              loading={deletingPageId === page.id}
                              onClick={() => void handleDeletePage(page)}
                              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                              aria-label="Удалить страницу"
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
      ) : null}

      {/* ==================================================================== */}
      {/* TAB 2: NAVIGATION MENUS */}
      {/* ==================================================================== */}
      {activeTab === "menus" ? (
        <div className="space-y-6">
          {MENU_LOCATIONS.map((loc) => {
            const meta = MENU_LOCATION_META[loc];
            const menu = menusByLocation[loc];
            return (
              <Card key={loc}>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle>{meta.name}</CardTitle>
                      <Badge
                        variant="default"
                        className="font-mono text-[11px]"
                      >
                        {loc}
                      </Badge>
                    </div>
                    <CardDescription>{meta.description}</CardDescription>
                  </div>
                  <Button
                    size="sm"
                    loading={savingMenuLoc === loc}
                    onClick={() => void handleSaveMenu(loc)}
                    leftIcon={<Save className="h-4 w-4" />}
                  >
                    Сохранить меню
                  </Button>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="max-w-sm">
                    <Input
                      label="Заголовок блока меню"
                      value={menu.title}
                      onChange={(e) =>
                        updateMenuField(loc, (m) => ({
                          ...m,
                          title: e.target.value,
                        }))
                      }
                    />
                  </div>

                  {/* Links list */}
                  <div className="space-y-2.5">
                    {menu.items.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
                        В этом меню пока нет ссылок. Нажмите «Добавить пункт»
                        ниже.
                      </div>
                    ) : (
                      menu.items.map((item, index) => (
                        <div
                          key={item.id}
                          className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/40 p-3 md:grid-cols-12 md:items-center"
                        >
                          <div className="md:col-span-4">
                            <Input
                              placeholder="Название ссылки (например, Каталог)"
                              value={item.label}
                              onChange={(e) =>
                                patchMenuItem(loc, item.id, {
                                  label: e.target.value,
                                })
                              }
                            />
                          </div>
                          <div className="md:col-span-4">
                            <Input
                              placeholder="/catalog или /pages/o-nas"
                              value={item.url}
                              onChange={(e) =>
                                patchMenuItem(loc, item.id, {
                                  url: e.target.value,
                                })
                              }
                              leftAddon={<Link2 className="h-3.5 w-3.5" />}
                            />
                          </div>
                          <div className="md:col-span-2">
                            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={item.openInNewTab}
                                onChange={(e) =>
                                  patchMenuItem(loc, item.id, {
                                    openInNewTab: e.target.checked,
                                  })
                                }
                                className="h-4 w-4 rounded border-slate-300 text-brand-600"
                              />
                              Нов. вкладка
                            </label>
                          </div>
                          <div className="md:col-span-2 flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={index === 0}
                              onClick={() => moveMenuItem(loc, index, -1)}
                              aria-label="Переместить вверх"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={index === menu.items.length - 1}
                              onClick={() => moveMenuItem(loc, index, 1)}
                              aria-label="Переместить вниз"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeMenuItem(loc, item.id)}
                              className="text-rose-600 hover:bg-rose-50"
                              aria-label="Удалить ссылку"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>

                <CardFooter className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => addMenuItem(loc)}
                      leftIcon={<Plus className="h-3.5 w-3.5" />}
                    >
                      Добавить пункт
                    </Button>
                    {pages.slice(0, 4).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          addMenuItem(loc, p.title, `/pages/${p.slug}`)
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600 hover:border-brand-300 hover:text-brand-700 transition-colors"
                      >
                        + {p.title}
                      </button>
                    ))}
                  </div>
                  <span className="text-xs text-slate-400">
                    Пунктов: {menu.items.length} / 20
                  </span>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      ) : null}

      {/* ==================================================================== */}
      {/* PAGE CREATE / EDIT MODAL */}
      {/* ==================================================================== */}
      <Modal
        open={pageModalOpen}
        onClose={() => setPageModalOpen(false)}
        size="xl"
        title={
          editingPage ? `Редактировать: ${editingPage.title}` : "Новая страница"
        }
        description="Поддерживается Markdown-разметка: заголовки (#, ##), списки (-), жирный шрифт (**текст**) и ссылки."
        footer={
          <>
            <Button variant="outline" onClick={() => setPageModalOpen(false)}>
              Отмена
            </Button>
            <Button
              type="submit"
              form="cms-page-form"
              loading={pageSaving}
              leftIcon={<Save className="h-4 w-4" />}
            >
              {editingPage ? "Сохранить изменения" : "Создать страницу"}
            </Button>
          </>
        }
      >
        <form
          id="cms-page-form"
          onSubmit={handleSavePage}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Заголовок страницы"
              required
              placeholder="Например, Гарантия и сервис"
              value={pageTitle}
              onChange={(e) => setPageTitle(e.target.value)}
            />
            <Input
              label="URL-адрес (slug)"
              required
              placeholder="garantiya-i-servis"
              value={pageSlug}
              onChange={(e) => {
                setSlugTouched(true);
                setPageSlug(
                  e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                );
              }}
              leftAddon={<Globe className="h-4 w-4" />}
              hint={`Ссылка: /s/${activeStore.slug}/pages/${pageSlug || "slug"}`}
            />
          </div>

          <Textarea
            label="Содержимое страницы (Markdown)"
            required
            rows={10}
            value={pageBody}
            onChange={(e) => setPageBody(e.target.value)}
            className="font-mono text-xs leading-relaxed"
          />

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              SEO-настройки для Яндекса и Google
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="SEO Title"
                placeholder="Заголовок в поисковой выдаче"
                value={pageSeoTitle}
                onChange={(e) => setPageSeoTitle(e.target.value)}
              />
              <Input
                label="SEO Description"
                placeholder="Краткое описание страницы до 160 символов"
                value={pageSeoDesc}
                onChange={(e) => setPageSeoDesc(e.target.value)}
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={pagePublished}
              onChange={(e) => setPagePublished(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Опубликовать страницу на витрине сразу
          </label>
        </form>
      </Modal>
    </div>
  );
}
