"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import {
  THEME_CATALOG,
  PLAN_LIST,
  PLANS,
  TRIAL_DAYS,
  themeCodeSchema,
  planCodeSchema,
  isThemeAllowedForPlan,
  getDefaultThemeConfig,
  slugifyRu,
  formatRub,
  type ThemeCode,
  type PlanCode,
} from "@vitrina/shared";
import { Wordmark } from "@/components/marketing/MarketingHeader";
import { ThemeShowcasePreview } from "@/components/marketing/ThemeShowcasePreview";
import { PageLoader } from "@/components/ui";
import { apiPost, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const options: ThemeCode[] = [
  "sever",
  "borders",
  "ignite",
  "klassika",
  "techno",
  "botanika",
  "prestige",
  "impact",
  "urban",
  "broadcast",
  "symmetry",
  "copenhagen",
  "beyours",
  "local",
  "pipeline",
];
function Setup() {
  const router = useRouter(),
    params = useSearchParams();
  const { user, stores, loading, refreshAuth, setActiveStoreId, logout } =
    useAuth();
  const initial =
    themeCodeSchema.safeParse(params.get("theme")).data ?? "sever";
  const requested = planCodeSchema.safeParse(params.get("plan")).data;
  const [theme, setTheme] = useState<ThemeCode>(initial);
  const [plan, setPlan] = useState<PlanCode>(
    requested && isThemeAllowedForPlan(initial, requested)
      ? requested
      : THEME_CATALOG[initial].minPlan,
  );
  const [preference, prefer] = useState<PlanCode | undefined>(requested);
  const [step, setStep] = useState(1),
    [name, setName] = useState(""),
    [city, setCity] = useState("Москва"),
    [address, setAddress] = useState<string | null>(null);
  const [source, setSource] = useState("manual"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const slug = address ?? slugifyRu(name, 48);
  const domain = process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || "vitrina.ru";
  const preset = THEME_CATALOG[theme],
    preview = getDefaultThemeConfig(theme, name || preset.name);
  useEffect(() => {
    if (!loading && !user)
      router.replace(
        "/auth/login?next=" + encodeURIComponent("/onboarding?" + params),
      );
  }, [loading, user, router, params]);
  if (!user || loading) return <PageLoader fullScreen />;
  function choose(code: ThemeCode) {
    setTheme(code);
    // Revert to the requested plan after trying an option with a higher minimum.
    setPlan(
      preference && isThemeAllowedForPlan(code, preference)
        ? preference
        : THEME_CATALOG[code].minPlan,
    );
  }
  async function proceed(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    if (
      !name.trim() ||
      name.trim().length < 2 ||
      city.trim().length < 2 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      slug.length < 2 ||
      ["www", "api", "app"].includes(slug)
    ) {
      setError(
        "Проверьте название, город и адрес. Выберите свободный адрес из латинских букв, цифр и дефисов.",
      );
      setStep(1);
      return;
    }
    if (step === 1) {
      setStep(2);
      window.scrollTo(0, 0);
      return;
    }
    setBusy(true);
    try {
      const { store } = await apiPost<{ store: { id: string } }>(
        "/api/stores",
        {
          name: name.trim(),
          city: city.trim(),
          slug,
          planCode: plan,
          themeCode: theme,
          privateStore: true,
          catalogSource: source,
        },
      );
      const fresh = await refreshAuth();
      setActiveStoreId(store.id);
      if (!fresh.stores.some((item) => item.id === store.id)) {
        window.location.assign("/admin");
        return;
      }
      router.replace("/admin");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setStep(1);
      setError(
        err instanceof ApiError
          ? err.message
          : "Не удалось создать магазин. Повторите попытку.",
      );
      setBusy(false);
    }
  }
  return (
    <main className="entry setup">
      <header>
        <Wordmark />
        {stores.length ? (
          <Link href="/admin">Вернуться в кабинет</Link>
        ) : (
          <button
            onClick={async () => {
              if (!(await logout())) return;
              router.replace("/");
            }}
          >
            Выйти
          </button>
        )}
      </header>
      <div className="setup-body">
        <div>
          <div className="setup-progress">
            Шаг {step} из 2 <progress value={step} max="2" />
          </div>
          <h1>{step === 1 ? "Ваш магазин" : "Выберите оформление"}</h1>
          <p>
            {step === 1
              ? "Укажите адрес и город, из которого будете отправлять заказы."
              : "Изменить шаблон и настроить детали можно и после запуска."}
          </p>
          <form key={step} className="entry-fields" onSubmit={proceed}>
            {step === 1 ? (
              <>
                <label>
                  Название магазина
                  <input
                    required
                    autoFocus
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Например, Линия"
                  />
                </label>
                <label>
                  Адрес магазина
                  <span className="addr">
                    <input
                      value={slug}
                      onChange={(e) => setAddress(e.target.value.toLowerCase())}
                      required
                      minLength={2}
                      maxLength={63}
                      pattern="[a-z0-9]+(-[a-z0-9]+)*"
                      placeholder="liniya"
                      spellCheck={false}
                      autoCapitalize="none"
                    />
                    <span>.{domain}</span>
                  </span>
                </label>
                <label>
                  Город отправки
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    autoComplete="address-level2"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </label>
                <label>
                  Откуда добавить товары?
                  <select
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                  >
                    <option value="manual">Добавлю вручную</option>
                    <option value="ozon">Из Ozon</option>
                    <option value="wildberries">Из Wildberries</option>
                    <option value="file">Из файла CSV, XLSX или YML</option>
                  </select>
                </label>
              </>
            ) : (
              <>
                <div className="setup-options">
                  {options.map((code) => {
                    const p = THEME_CATALOG[code];
                    return (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={code === theme}
                        onClick={() => choose(code)}
                      >
                        <img src={p.previewImageUrl} alt="" />
                        <span>
                          {p.name}
                          <small>
                            {p.recommendedNiches.slice(0, 2).join(" · ")}
                          </small>
                        </span>
                        {theme === code && <Check size={18} />}
                      </button>
                    );
                  })}
                </div>
                <label>
                  Тариф после пробного периода
                  <select
                    value={plan}
                    onChange={(e) => {
                      prefer(e.target.value as PlanCode);
                      setPlan(e.target.value as PlanCode);
                    }}
                  >
                    {PLAN_LIST.map((p) => (
                      <option
                        value={p.code}
                        key={p.code}
                        disabled={!isThemeAllowedForPlan(theme, p.code)}
                      >
                        {p.name} · {formatRub(p.monthlyPriceKopecks)}/мес.
                        {!isThemeAllowedForPlan(theme, p.code)
                          ? " · недоступен"
                          : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <small>
                  {TRIAL_DAYS} дней бесплатно на тарифе «{PLANS[plan].name}».
                  Магазин будет виден только команде, пока вы не откроете его
                  для покупателей.
                </small>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="setup-controls">
              {step === 2 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setStep(1);
                    setError("");
                  }}
                >
                  <ArrowLeft size={17} /> Назад
                </button>
              )}
              <button className="v-pill" type="submit" disabled={busy}>
                {step === 1 ? "Продолжить" : "Создать магазин"}
                {busy ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <ArrowRight size={18} />
                )}
              </button>
            </div>
          </form>
        </div>
        <aside>
          <span>
            {slug || "shop"}.{domain}
          </span>
          <div>
            <ThemeShowcasePreview themeCode={theme} config={preview} />
          </div>
          <p>
            {preset.name} · {preset.tagline}
          </p>
        </aside>
      </div>
    </main>
  );
}
export default function Page() {
  return (
    <Suspense fallback={<PageLoader fullScreen />}>
      <Setup />
    </Suspense>
  );
}
