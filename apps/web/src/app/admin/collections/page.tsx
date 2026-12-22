"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  Image as ImageIcon,
  MessageSquare,
  MessageSquareReply,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { formatCountRu, formatDateRu, slugifyRu } from "@vitrina/shared";
import { apiDelete, apiGet, apiPatch, apiPost, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageLoader,
  Select,
  Tabs,
  Textarea,
  useToast,
} from "@/components/ui";

interface CollectionItem {
  id: string;
  handle: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isPublished: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  productsCount: number;
  createdAt: string;
}

interface ReviewItem {
  id: string;
  productId: string;
  productTitle: string;
  productHandle: string;
  authorName: string;
  authorCity: string | null;
  rating: number;
  title: string | null;
  body: string;
  isVerifiedPurchase: boolean;
  isPublished: boolean;
  merchantReply: string | null;
  repliedAt: string | null;
  createdAt: string;
}

interface ReviewsResponse {
  items: ReviewItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface CollectionFormState {
  title: string;
  handle: string;
  description: string;
  imageUrl: string;
  sortOrder: string;
  isPublished: boolean;
  seoTitle: string;
  seoDescription: string;
}

function emptyCollectionForm(): CollectionFormState {
  return {
    title: "",
    handle: "",
    description: "",
    imageUrl: "",
    sortOrder: "0",
    isPublished: true,
    seoTitle: "",
    seoDescription: "",
  };
}

export default function AdminCollectionsAndReviewsPage() {
  const { activeStore } = useAuth();
  const { toast } = useToast();
  const storeId = activeStore?.id;

  const [activeTab, setActiveTab] = useState<"collections" | "reviews">(
    "collections",
  );

  // Collections State
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [loadingCols, setLoadingCols] = useState(true);
  const [colModalOpen, setColModalOpen] = useState(false);
  const [editingCol, setEditingCol] = useState<CollectionItem | null>(null);
  const [colForm, setColForm] =
    useState<CollectionFormState>(emptyCollectionForm);
  const [savingCol, setSavingCol] = useState(false);
  const [togglingColId, setTogglingColId] = useState<string | null>(null);
  const [deleteColTarget, setDeleteColTarget] = useState<CollectionItem | null>(
    null,
  );
  const [deletingCol, setDeletingCol] = useState(false);

  // Reviews State
  const [reviewsData, setReviewsData] = useState<ReviewsResponse | null>(null);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [reviewSearch, setReviewSearch] = useState("");
  const [reviewStatusFilter, setReviewStatusFilter] = useState<string>("all");
  const [reviewRatingFilter, setReviewRatingFilter] = useState<string>("all");
  const [reviewPage, setReviewPage] = useState(1);
  const [togglingReviewId, setTogglingReviewId] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<ReviewItem | null>(null);
  const [replyText, setReplyText] = useState("");
  const [savingReply, setSavingReply] = useState(false);
  const [deleteReviewTarget, setDeleteReviewTarget] =
    useState<ReviewItem | null>(null);
  const [deletingReview, setDeletingReview] = useState(false);

  const loadCollections = useCallback(async () => {
    if (!storeId) return;
    setLoadingCols(true);
    try {
      const res = await apiGet<{ items: CollectionItem[] }>(
        `/api/stores/${storeId}/collections`,
      );
      setCollections(res.items ?? []);
    } catch (err) {
      toast.error(
        "Не удалось загрузить коллекции",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setLoadingCols(false);
    }
  }, [storeId, toast]);

  const loadReviews = useCallback(async () => {
    if (!storeId) return;
    setLoadingReviews(true);
    try {
      const qs = new URLSearchParams();
      qs.set("page", String(reviewPage));
      qs.set("limit", "15");
      if (reviewSearch.trim()) qs.set("search", reviewSearch.trim());
      if (reviewStatusFilter === "published") qs.set("isPublished", "true");
      if (reviewStatusFilter === "hidden") qs.set("isPublished", "false");
      if (reviewRatingFilter !== "all") qs.set("rating", reviewRatingFilter);

      const res = await apiGet<ReviewsResponse>(
        `/api/stores/${storeId}/reviews?${qs.toString()}`,
      );
      setReviewsData(res);
    } catch (err) {
      toast.error(
        "Не удалось загрузить отзывы",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setLoadingReviews(false);
    }
  }, [
    storeId,
    reviewPage,
    reviewSearch,
    reviewStatusFilter,
    reviewRatingFilter,
    toast,
  ]);

  useEffect(() => {
    void loadCollections();
  }, [loadCollections]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  // Collection Handlers
  const openCreateCollection = () => {
    setEditingCol(null);
    setColForm(emptyCollectionForm());
    setColModalOpen(true);
  };

  const openEditCollection = (col: CollectionItem) => {
    setEditingCol(col);
    setColForm({
      title: col.title,
      handle: col.handle,
      description: col.description ?? "",
      imageUrl: col.imageUrl ?? "",
      sortOrder: String(col.sortOrder),
      isPublished: col.isPublished,
      seoTitle: col.seoTitle ?? "",
      seoDescription: col.seoDescription ?? "",
    });
    setColModalOpen(true);
  };

  const saveCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeId) return;
    const title = colForm.title.trim();
    if (title.length < 2) {
      toast.error("Название коллекции должно содержать минимум 2 символа");
      return;
    }
    const payload: Record<string, unknown> = {
      title,
      ...(colForm.handle.trim()
        ? { handle: colForm.handle.trim().toLowerCase() }
        : {}),
      description: colForm.description.trim() || null,
      imageUrl: colForm.imageUrl.trim() || null,
      sortOrder: Math.trunc(Number(colForm.sortOrder) || 0),
      isPublished: colForm.isPublished,
      seoTitle: colForm.seoTitle.trim() || null,
      seoDescription: colForm.seoDescription.trim() || null,
    };

    setSavingCol(true);
    try {
      if (editingCol) {
        await apiPatch(
          `/api/stores/${storeId}/collections/${editingCol.id}`,
          payload,
        );
        toast.success(`Коллекция «${title}» обновлена`);
      } else {
        await apiPost(`/api/stores/${storeId}/collections`, payload);
        toast.success(`Коллекция «${title}» создана`);
      }
      setColModalOpen(false);
      await loadCollections();
    } catch (err) {
      toast.error(
        "Ошибка сохранения коллекции",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setSavingCol(false);
    }
  };

  const toggleCollectionPublish = async (col: CollectionItem) => {
    if (!storeId) return;
    setTogglingColId(col.id);
    try {
      await apiPatch(`/api/stores/${storeId}/collections/${col.id}`, {
        isPublished: !col.isPublished,
      });
      setCollections((prev) =>
        prev.map((c) =>
          c.id === col.id ? { ...c, isPublished: !col.isPublished } : c,
        ),
      );
      toast.success(
        !col.isPublished
          ? `Коллекция «${col.title}» опубликована`
          : `Коллекция «${col.title}» скрыта с витрины`,
      );
    } catch (err) {
      toast.error(
        "Не удалось изменить статус",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setTogglingColId(null);
    }
  };

  const confirmDeleteCollection = async () => {
    if (!storeId || !deleteColTarget) return;
    setDeletingCol(true);
    try {
      await apiDelete(
        `/api/stores/${storeId}/collections/${deleteColTarget.id}`,
      );
      toast.success(`Коллекция «${deleteColTarget.title}» удалена`);
      setDeleteColTarget(null);
      await loadCollections();
    } catch (err) {
      toast.error(
        "Ошибка удаления коллекции",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setDeletingCol(false);
    }
  };

  // Review Handlers
  const toggleReviewPublish = async (review: ReviewItem) => {
    if (!storeId) return;
    setTogglingReviewId(review.id);
    try {
      await apiPatch(`/api/stores/${storeId}/reviews/${review.id}`, {
        isPublished: !review.isPublished,
      });
      setReviewsData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((r) =>
                r.id === review.id ? { ...r, isPublished: !r.isPublished } : r,
              ),
            }
          : prev,
      );
      toast.success(
        !review.isPublished
          ? "Отзыв опубликован на витрине"
          : "Отзыв скрыт с витрины",
      );
    } catch (err) {
      toast.error(
        "Не удалось обновить отзыв",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setTogglingReviewId(null);
    }
  };

  const openReplyModal = (review: ReviewItem) => {
    setReplyTarget(review);
    setReplyText(review.merchantReply ?? "");
  };

  const saveMerchantReply = async () => {
    if (!storeId || !replyTarget) return;
    setSavingReply(true);
    try {
      await apiPatch(`/api/stores/${storeId}/reviews/${replyTarget.id}`, {
        merchantReply: replyText.trim() || null,
      });
      toast.success(
        replyText.trim()
          ? "Ответ продавца опубликован"
          : "Ответ продавца удалён",
      );
      setReplyTarget(null);
      await loadReviews();
    } catch (err) {
      toast.error(
        "Не удалось сохранить ответ",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setSavingReply(false);
    }
  };

  const confirmDeleteReview = async () => {
    if (!storeId || !deleteReviewTarget) return;
    setDeletingReview(true);
    try {
      await apiDelete(
        `/api/stores/${storeId}/reviews/${deleteReviewTarget.id}`,
      );
      toast.success("Отзыв удалён");
      setDeleteReviewTarget(null);
      await loadReviews();
    } catch (err) {
      toast.error(
        "Не удалось удалить отзыв",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setDeletingReview(false);
    }
  };

  if (!activeStore) return null;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="desk-heading">Коллекции и отзывы</h1>
          <p className="desk-lede">
            Соберите подборки для витрины и проверьте отзывы покупателей.
          </p>
        </div>

        {activeTab === "collections" ? (
          <Button
            variant="primary"
            size="sm"
            onClick={openCreateCollection}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Создать коллекцию
          </Button>
        ) : null}
      </div>

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onChange={(id) => setActiveTab(id as "collections" | "reviews")}
        items={[
          {
            id: "collections",
            label: "Коллекции",
            badge: collections.length,
            icon: <FolderKanban className="h-4 w-4" />,
          },
          {
            id: "reviews",
            label: "Модерация отзывов",
            badge: reviewsData?.total ?? 0,
            icon: <MessageSquare className="h-4 w-4" />,
          },
        ]}
      />

      {/* TAB 1: COLLECTIONS */}
      {activeTab === "collections" ? (
        loadingCols ? (
          <PageLoader label="Загружаем коллекции..." />
        ) : collections.length === 0 ? (
          <EmptyState
            icon={<FolderKanban className="h-6 w-6" />}
            title="Коллекций пока нет"
            description="Создайте подборки (например, «Новинки», «Хиты продаж», «Зимняя капсула») для удобной навигации покупателей."
            action={
              <Button
                onClick={openCreateCollection}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Создать первую коллекцию
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {collections.map((col) => (
              <Card
                key={col.id}
                hoverable
                className="flex flex-col overflow-hidden"
              >
                <div className="relative h-36 w-full bg-slate-100 border-b border-slate-100">
                  {col.imageUrl ? (
                    <img
                      src={col.imageUrl}
                      alt={col.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-300">
                      <ImageIcon className="h-10 w-10" />
                    </div>
                  )}
                  <div className="absolute right-3 top-3">
                    <Badge
                      variant={col.isPublished ? "success" : "warning"}
                      dot
                      className="shadow-xs backdrop-blur-sm"
                    >
                      {col.isPublished ? "Опубликована" : "Скрыта"}
                    </Badge>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-base font-bold text-slate-900">
                        {col.title}
                      </h3>
                      <p className="mt-0.5 truncate font-mono text-xs text-slate-500">
                        /c/{col.handle}
                      </p>
                    </div>
                    <Badge variant="default">
                      {formatCountRu(col.productsCount, [
                        "товар",
                        "товара",
                        "товаров",
                      ])}
                    </Badge>
                  </div>

                  {col.description ? (
                    <p className="mt-2.5 line-clamp-2 text-xs text-slate-600 leading-relaxed">
                      {col.description}
                    </p>
                  ) : (
                    <p className="mt-2.5 text-xs italic text-slate-400">
                      Без описания
                    </p>
                  )}

                  {col.seoTitle ? (
                    <p className="mt-2 truncate text-[11px] text-slate-400">
                      SEO: {col.seoTitle}
                    </p>
                  ) : null}

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      disabled={togglingColId === col.id}
                      onClick={() => void toggleCollectionPublish(col)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                    >
                      {col.isPublished ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          Скрыть
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5 text-emerald-600" />
                          Опубликовать
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-1">
                      <a
                        href={`/s/${activeStore.slug}/c/${col.handle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Открыть на витрине"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => openEditCollection(col)}
                        title="Редактировать"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteColTarget(col)}
                        title="Удалить"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        /* TAB 2: REVIEWS MODERATION */
        <div className="space-y-4">
          <Card className="p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-6">
                <Input
                  value={reviewSearch}
                  onChange={(e) => {
                    setReviewSearch(e.target.value);
                    setReviewPage(1);
                  }}
                  placeholder="Поиск по автору или тексту отзыва..."
                  leftAddon={<Search className="h-4 w-4" />}
                />
              </div>
              <div className="md:col-span-3">
                <Select
                  value={reviewStatusFilter}
                  onChange={(e) => {
                    setReviewStatusFilter(e.target.value);
                    setReviewPage(1);
                  }}
                  options={[
                    { value: "all", label: "Все отзывы" },
                    { value: "published", label: "Опубликованные" },
                    { value: "hidden", label: "Скрытые" },
                  ]}
                />
              </div>
              <div className="md:col-span-3">
                <Select
                  value={reviewRatingFilter}
                  onChange={(e) => {
                    setReviewRatingFilter(e.target.value);
                    setReviewPage(1);
                  }}
                  options={[
                    { value: "all", label: "Любая оценка" },
                    { value: "5", label: "★★★★★ (5 звёзд)" },
                    { value: "4", label: "★★★★☆ (4 звезды)" },
                    { value: "3", label: "★★★☆☆ (3 звезды)" },
                    { value: "2", label: "★★☆☆☆ (2 звезды)" },
                    { value: "1", label: "★☆☆☆☆ (1 звезда)" },
                  ]}
                />
              </div>
            </div>
          </Card>

          {loadingReviews && !reviewsData ? (
            <PageLoader label="Загружаем отзывы покупателей..." />
          ) : !reviewsData || reviewsData.items.length === 0 ? (
            <EmptyState
              icon={<MessageSquare className="h-6 w-6" />}
              title="Отзывов пока нет"
              description="Отзывы покупателей с витрины будут появляться здесь для модерации и официального ответа магазина."
            />
          ) : (
            <div className="space-y-3">
              {reviewsData.items.map((review) => (
                <Card key={review.id} className="p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-0.5 text-amber-400">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={cn(
                                "h-4 w-4",
                                star <= review.rating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-slate-200",
                              )}
                            />
                          ))}
                        </div>
                        <span className="text-sm font-bold text-slate-900">
                          {review.authorName}
                        </span>
                        {review.authorCity ? (
                          <span className="text-xs text-slate-500">
                            · {review.authorCity}
                          </span>
                        ) : null}
                        {review.isVerifiedPurchase ? (
                          <Badge variant="success">
                            <CheckCircle2 className="h-3 w-3" />
                            Подтверждённая покупка
                          </Badge>
                        ) : null}
                        <Badge
                          variant={review.isPublished ? "info" : "warning"}
                          dot
                        >
                          {review.isPublished ? "Опубликован" : "Скрыт"}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>
                          Товар:{" "}
                          <a
                            href={`/s/${activeStore.slug}/products/${review.productHandle}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-brand-600 hover:underline"
                          >
                            {review.productTitle}
                          </a>
                        </span>
                        <span>·</span>
                        <span>
                          {formatDateRu(review.createdAt, {
                            short: true,
                            withTime: true,
                          })}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        loading={togglingReviewId === review.id}
                        onClick={() => void toggleReviewPublish(review)}
                        leftIcon={
                          review.isPublished ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )
                        }
                      >
                        {review.isPublished ? "Скрыть" : "Опубликовать"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openReplyModal(review)}
                        leftIcon={
                          <MessageSquareReply className="h-3.5 w-3.5" />
                        }
                      >
                        {review.merchantReply ? "Изменить ответ" : "Ответить"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteReviewTarget(review)}
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1">
                    {review.title ? (
                      <p className="text-sm font-semibold text-slate-900">
                        {review.title}
                      </p>
                    ) : null}
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      {review.body}
                    </p>
                  </div>

                  {review.merchantReply ? (
                    <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50/50 p-3.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-brand-800">
                          Ответ магазина «{activeStore.name}»
                        </span>
                        {review.repliedAt ? (
                          <span className="text-slate-500">
                            {formatDateRu(review.repliedAt, { short: true })}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1.5 text-sm text-slate-700 whitespace-pre-line">
                        {review.merchantReply}
                      </p>
                    </div>
                  ) : null}
                </Card>
              ))}

              {reviewsData.totalPages > 1 ? (
                <div className="flex items-center justify-between pt-2">
                  <p className="text-xs text-slate-500">
                    Страница {reviewsData.page} из {reviewsData.totalPages}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={reviewPage <= 1}
                      onClick={() => setReviewPage((p) => Math.max(1, p - 1))}
                      leftIcon={<ChevronLeft className="h-4 w-4" />}
                    >
                      Назад
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={reviewPage >= reviewsData.totalPages}
                      onClick={() =>
                        setReviewPage((p) =>
                          Math.min(reviewsData.totalPages, p + 1),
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

      {/* Create / Edit Collection Modal */}
      <Modal
        open={colModalOpen}
        onClose={() => setColModalOpen(false)}
        title={editingCol ? "Редактировать коллекцию" : "Новая коллекция"}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setColModalOpen(false)}>
              Отмена
            </Button>
            <Button loading={savingCol} onClick={(e) => void saveCollection(e)}>
              {editingCol ? "Сохранить" : "Создать коллекцию"}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void saveCollection(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Название коллекции"
              required
              value={colForm.title}
              onChange={(e) =>
                setColForm((p) => ({ ...p, title: e.target.value }))
              }
              placeholder="Например: Новинки осени"
            />
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-slate-700">
                  URL (handle)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setColForm((p) => ({ ...p, handle: slugifyRu(p.title) }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600"
                >
                  <Sparkles className="h-3 w-3" />
                  Сгенерировать
                </button>
              </div>
              <Input
                value={colForm.handle}
                onChange={(e) =>
                  setColForm((p) => ({ ...p, handle: e.target.value }))
                }
                placeholder="novinki-oseni"
              />
            </div>
          </div>

          <Textarea
            label="Описание коллекции"
            rows={3}
            value={colForm.description}
            onChange={(e) =>
              setColForm((p) => ({ ...p, description: e.target.value }))
            }
            placeholder="Краткое описание подборки для шапки категории..."
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="URL обложки"
              value={colForm.imageUrl}
              onChange={(e) =>
                setColForm((p) => ({ ...p, imageUrl: e.target.value }))
              }
              placeholder="https://..."
              wrapperClassName="sm:col-span-2"
            />
            <Input
              label="Порядок сортировки"
              type="number"
              value={colForm.sortOrder}
              onChange={(e) =>
                setColForm((p) => ({ ...p, sortOrder: e.target.value }))
              }
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 select-none">
            <input
              type="checkbox"
              checked={colForm.isPublished}
              onChange={(e) =>
                setColForm((p) => ({ ...p, isPublished: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Показывать коллекцию на витрине
          </label>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <Input
              label="SEO Title"
              value={colForm.seoTitle}
              onChange={(e) =>
                setColForm((p) => ({ ...p, seoTitle: e.target.value }))
              }
              placeholder="Заголовок для поисковиков"
            />
            <Input
              label="SEO Description"
              value={colForm.seoDescription}
              onChange={(e) =>
                setColForm((p) => ({ ...p, seoDescription: e.target.value }))
              }
              placeholder="Описание для Яндекс / Google"
            />
          </div>
        </form>
      </Modal>

      {/* Delete Collection Confirm */}
      <Modal
        open={Boolean(deleteColTarget)}
        onClose={() => setDeleteColTarget(null)}
        title="Удалить коллекцию?"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteColTarget(null)}>
              Отмена
            </Button>
            <Button
              variant="danger"
              loading={deletingCol}
              onClick={() => void confirmDeleteCollection()}
            >
              Удалить
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Коллекция{" "}
          <span className="font-semibold text-slate-900">
            «{deleteColTarget?.title}»
          </span>{" "}
          будет удалена. Сами товары останутся в каталоге.
        </p>
      </Modal>

      {/* Merchant Reply Modal */}
      <Modal
        open={Boolean(replyTarget)}
        onClose={() => setReplyTarget(null)}
        title="Ответ продавца на отзыв"
        description={
          replyTarget
            ? `${replyTarget.authorName} · ${replyTarget.productTitle}`
            : undefined
        }
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setReplyTarget(null)}>
              Отмена
            </Button>
            <Button
              loading={savingReply}
              onClick={() => void saveMerchantReply()}
            >
              Сохранить ответ
            </Button>
          </>
        }
      >
        {replyTarget ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700 border border-slate-100">
              <p className="font-semibold text-slate-900 mb-1">
                Отзыв покупателя ({replyTarget.rating} / 5):
              </p>
              <p>{replyTarget.body}</p>
            </div>
            <Textarea
              label="Ваш ответ покупателю"
              rows={4}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Благодарим за отзыв! Рады, что покупка вам понравилась..."
              hint="Оставьте поле пустым и нажмите «Сохранить», чтобы удалить ответ."
            />
          </div>
        ) : null}
      </Modal>

      {/* Delete Review Confirm */}
      <Modal
        open={Boolean(deleteReviewTarget)}
        onClose={() => setDeleteReviewTarget(null)}
        title="Удалить отзыв?"
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDeleteReviewTarget(null)}
            >
              Отмена
            </Button>
            <Button
              variant="danger"
              loading={deletingReview}
              onClick={() => void confirmDeleteReview()}
            >
              Удалить отзыв
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Отзыв от{" "}
          <span className="font-semibold text-slate-900">
            {deleteReviewTarget?.authorName}
          </span>{" "}
          будет удалён, а средний рейтинг товара автоматически пересчитан.
        </p>
      </Modal>
    </div>
  );
}
