"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Lock, Plus, Eye } from "lucide-react";
import {
  THEME_CATALOG,
  PLANS,
  formatDateRu,
  type ThemeCode,
} from "@vitrina/shared";
import { useAuth } from "@/lib/auth-context";
import { useSearchParams } from "next/navigation";
import { themeCodeSchema } from "@vitrina/shared";
import { apiGet, apiPost, ApiError } from "@/lib/api";
import { Button, PageLoader, useToast, Modal } from "@/components/ui";
import {
  ThemeShowcasePreview,
  ThemeDialog,
} from "@/components/marketing/ThemeShowcasePreview";
import type {
  AdminThemesResponse,
  StoreThemeRecord,
} from "@/components/storefront/types";

export default function Themes() {
  const { activeStore } = useAuth(),
    router = useRouter(),
    toast = useToast();
  const [data, setData] = useState<AdminThemesResponse>(),
    [error, setError] = useState(""),
    [pending, setPending] = useState(""),
    [preview, setPreview] = useState<ThemeCode | null>(null),
    [publish, setPublish] = useState<StoreThemeRecord | null>(null);
  const params = useSearchParams();
  useEffect(() => {
    const selected = themeCodeSchema.safeParse(params.get("theme"));
    if (selected.success) setPreview(selected.data);
  }, [params]);
  const storeId = activeStore?.id;
  const path = storeId ? "/api/stores/" + storeId + "/themes" : "";
  const reqSeq = useRef(0);
  const storeIdRef = useRef(storeId);
  storeIdRef.current = storeId;
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!path) return;
      const seq = ++reqSeq.current;
      setError("");
      try {
        const res = await apiGet<AdminThemesResponse>(path, { signal });
        if (!signal?.aborted && seq === reqSeq.current) setData(res);
      } catch (err) {
        if (!signal?.aborted && seq === reqSeq.current) {
          setError(
            err instanceof Error ? err.message : "Не удалось загрузить шаблоны",
          );
        }
      }
    },
    [path],
  );
  useEffect(() => {
    setPublish(null);
    setPending("");
    if (!path) return;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [path, load]);
  if (error)
    return (
      <div className="desk-card">
        <p role="alert">{error}</p>
        <Button onClick={() => void load()}>Повторить</Button>
      </div>
    );
  if (!data || !activeStore) return <PageLoader />;
  const manage = ["owner", "admin", "super_admin"].includes(
    activeStore.membershipRole,
  );
  const active = data.themes.find((t) => t.isPublished);
  const edit = (id: string) => "/admin/themes/" + id + "/editor";
  async function install(code: ThemeCode) {
    if (pending || !path) return;
    const targetStoreId = storeId;
    setPending(code);
    try {
      const res = await apiPost<{ theme: StoreThemeRecord }>(path, {
        themeCode: code,
        publish: false,
      });
      if (!mountedRef.current || storeIdRef.current !== targetStoreId) return;
      router.push(edit(res.theme.id));
    } catch (err) {
      if (!mountedRef.current || storeIdRef.current !== targetStoreId) return;
      toast.error(
        "Не удалось создать черновик",
        err instanceof ApiError ? err.message : undefined,
      );
      setPending("");
    }
  }
  async function activate() {
    if (!publish || pending || !activeStore || !path) return;
    const targetStoreId = activeStore.id;
    const targetId = publish.id;
    const isPrivate = activeStore.privateStore;
    setPending(targetId);
    try {
      await apiPost(path + "/" + targetId + "/publish", {});
      if (!mountedRef.current || storeIdRef.current !== targetStoreId) return;
      if (isPrivate) {
        toast.success(
          "Тема назначена основной (магазин закрыт)",
          "Новый дизайн виден только команде в предпросмотре. Открыть магазин для покупателей можно в кабинете в разделе «Главная».",
        );
      } else {
        toast.success(
          "Шаблон опубликован",
          "Магазин открыт — новый дизайн уже виден покупателям на витрине.",
        );
      }
      setPublish(null);
      await load();
    } catch (err) {
      if (!mountedRef.current || storeIdRef.current !== targetStoreId) return;
      toast.error(
        "Не удалось опубликовать шаблон",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      if (mountedRef.current && storeIdRef.current === targetStoreId) {
        setPending("");
      }
    }
  }
  const drafts = data.themes.filter((t) => !t.isPublished);
  return (
    <div className="desk-themes">
      <div className="desk-title">
        <h1>Шаблоны</h1>
        <a
          className="desk-btn"
          target="_blank"
          rel="noopener noreferrer"
          href={"/s/" + activeStore.slug}
        >
          {activeStore.privateStore
            ? "Предпросмотр магазина"
            : "Посмотреть магазин"}{" "}
          <ArrowUpRight size={16} />
        </a>
      </div>
      {active && (
        <section className="desk-card theme-current">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="desk-badge">Тема опубликована</span>
              {activeStore.privateStore ? (
                <span
                  className="desk-badge"
                  style={{ background: "#fef3c7", color: "#92400e" }}
                >
                  Магазин закрыт · только команде
                </span>
              ) : (
                <span className="desk-badge">Магазин открыт</span>
              )}
            </div>
            <h2>{THEME_CATALOG[active.themeCode].name}</h2>
            <p>
              {activeStore.privateStore
                ? "Шаблон выбран основным, но магазин пока закрыт — витрина видна только команде. Открыть магазин для покупателей можно в кабинете в разделе «Главная»."
                : "Магазин открыт — этот опубликованный шаблон сейчас видят ваши покупатели."}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {manage && (
                <Link className="desk-btn primary" href={edit(active.id)}>
                  Настроить шаблон
                </Link>
              )}
              {activeStore.privateStore && (
                <Link className="desk-btn" href="/admin">
                  Открыть магазин на главной
                </Link>
              )}
            </div>
          </div>
          <div className="v-frame">
            <ThemeShowcasePreview
              themeCode={active.themeCode}
              config={active.publishedConfig ?? active.draftConfig}
            />
          </div>
        </section>
      )}
      {drafts.length > 0 && (
        <section className="desk-card">
          <h2>Другие версии</h2>
          {drafts.map((t) => (
            <div key={t.id} className="theme-row">
              <div className="v-frame">
                <ThemeShowcasePreview
                  themeCode={t.themeCode}
                  config={t.draftConfig}
                />
              </div>
              <div>
                <strong>{THEME_CATALOG[t.themeCode].name}</strong>
                <small>Черновик · Изменено {formatDateRu(t.updatedAt)}</small>
              </div>
              {manage && (
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={edit(t.id)} className="desk-btn">
                    Настроить
                  </Link>
                  <button
                    type="button"
                    className="desk-btn"
                    disabled={!!pending}
                    onClick={() => setPublish(t)}
                  >
                    Опубликовать
                  </button>
                </div>
              )}
            </div>
          ))}
        </section>
      )}
      <div>
        <h2>Библиотека шаблонов</h2>
        <p>
          Тариф «{PLANS[data.currentPlanCode].name}». Новый шаблон сохраняется в
          черновиках.
        </p>
      </div>
      <section className="theme-grid">
        {data.catalog.map((t) => (
          <article className="desk-card" key={t.code}>
            <button
              className="v-frame"
              aria-label={"Посмотреть " + t.name}
              onClick={() => setPreview(t.code)}
            >
              <ThemeShowcasePreview themeCode={t.code} />
            </button>
            <div>
              <h3>{t.name}</h3>
              <p>{t.tagline}</p>
              <footer>
                <button className="desk-btn" onClick={() => setPreview(t.code)}>
                  <Eye size={15} />
                  Пример
                </button>
                {manage &&
                  (t.availableOnPlan ? (
                    <Button
                      size="sm"
                      loading={pending === t.code}
                      disabled={!!pending}
                      onClick={() => install(t.code)}
                      leftIcon={<Plus size={14} />}
                    >
                      {t.installed ? "Ещё версия" : "Добавить"}
                    </Button>
                  ) : (
                    <Link href="/admin/billing" className="desk-btn">
                      <Lock size={13} />
                      От «{PLANS[t.minPlan].name}»
                    </Link>
                  ))}
              </footer>
            </div>
          </article>
        ))}
      </section>
      {preview && (
        <ThemeDialog
          code={preview}
          close={() => setPreview(null)}
          action={
            manage &&
            data.catalog.find((t) => t.code === preview)?.availableOnPlan ? (
              <Button
                onClick={() => install(preview)}
                loading={pending === preview}
                disabled={!!pending}
              >
                Создать черновик
              </Button>
            ) : (
              <button
                type="button"
                className="desk-btn"
                onClick={() => setPreview(null)}
              >
                Закрыть
              </button>
            )
          }
        />
      )}
      <Modal
        open={!!publish}
        title="Заменить текущий шаблон?"
        onClose={() => {
          if (!pending) setPublish(null);
        }}
        footer={
          <>
            <Button
              variant="outline"
              disabled={!!pending}
              onClick={() => setPublish(null)}
            >
              Отмена
            </Button>
            <Button loading={!!pending} onClick={activate}>
              Опубликовать
            </Button>
          </>
        }
      >
        {activeStore.privateStore ? (
          <div className="space-y-2">
            <p>
              Выбранный шаблон станет основной темой витрины, а предыдущая
              версия сохранится в черновиках.
            </p>
            <p className="font-medium text-amber-900">
              Магазин сейчас закрыт — публикация темы не открывает его для
              покупателей, новый дизайн будет виден только команде в
              предпросмотре. Открыть магазин можно в кабинете в разделе
              «Главная».
            </p>
          </div>
        ) : (
          <p>
            Магазин открыт для покупателей — новый шаблон сразу станет виден
            посетителям витрины. Предыдущая версия останется в черновиках.
          </p>
        )}
      </Modal>
    </div>
  );
}
