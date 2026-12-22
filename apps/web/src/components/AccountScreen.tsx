"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, ArrowRight, Loader2 } from "lucide-react";
import { TRIAL_DAYS } from "@vitrina/shared";
import { Wordmark } from "./marketing/MarketingHeader";
import { PageLoader } from "./ui";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api";
import { accountReturn } from "@/lib/navigation";

export function AccountScreen({ register = false }: { register?: boolean }) {
  return (
    <Suspense fallback={<PageLoader fullScreen />}>
      <AccountForm signup={register} />
    </Suspense>
  );
}
function AccountForm({ signup }: { signup: boolean }) {
  const query = useSearchParams(),
    router = useRouter();
  const { login, register, user, loading, stores } = useAuth();
  const [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const choices = new URLSearchParams();
  for (const k of ["theme", "plan"]) {
    const val = query.get(k);
    if (val) choices.set(k, val);
  }
  const suffix = choices.size ? "?" + choices : "";
  const next = accountReturn(query.get("next"));
  const redirect =
    next ??
    (signup || (!stores.length && user?.platformRole !== "super_admin")
      ? "/onboarding" + suffix
      : stores.length
        ? "/admin"
        : "/platform");
  useEffect(() => {
    if (user && !loading) router.replace(redirect);
  }, [redirect, user, loading, router]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || user) return;
    setError("");
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email")).trim(),
      password = String(form.get("password"));
    setBusy(true);
    try {
      if (signup)
        await register({
          email,
          password,
          fullName: String(form.get("fullName")).trim(),
        });
      else await login({ email, password });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Не удалось войти. Попробуйте ещё раз.",
      );
      setBusy(false);
    }
  }
  const other = new URLSearchParams(choices);
  if (next) other.set("next", next);
  return (
    <main className="entry account">
      <div className="account-pane">
        <Wordmark />
        <div>
          <h1>{signup ? "Создайте аккаунт" : "Вход в кабинет"}</h1>
          <p>
            {signup
              ? TRIAL_DAYS + " дней бесплатно. Карта не понадобится."
              : "Укажите почту и пароль от Витрины."}
          </p>
          <form onSubmit={submit} className="entry-fields">
            {signup && (
              <label>
                Как вас зовут?
                <input
                  autoComplete="name"
                  name="fullName"
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder="Александр Иванов"
                />
              </label>
            )}
            <label>
              Электронная почта
              <input
                type="email"
                name="email"
                defaultValue={query.get("email") ?? ""}
                autoComplete="email"
                placeholder="name@company.ru"
                required
              />
            </label>
            <label>
              Пароль
              <span className="password-field">
                <input
                  type={show ? "text" : "password"}
                  name="password"
                  required
                  minLength={signup ? 8 : 1}
                  maxLength={signup ? 128 : undefined}
                  autoComplete={signup ? "new-password" : "current-password"}
                  placeholder={signup ? "Минимум 8 символов" : "Введите пароль"}
                />
                <button
                  type="button"
                  aria-label={show ? "Скрыть пароль" : "Показать пароль"}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </span>
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={loading || busy || !!user} className="v-pill">
              {signup ? "Продолжить" : "Войти"}
              {busy ? (
                <Loader2 size={19} className="animate-spin" />
              ) : (
                <ArrowRight size={18} />
              )}
            </button>
          </form>
          <p className="account-alt">
            {signup ? "Уже есть аккаунт? " : "Впервые здесь? "}
            <Link
              href={
                (signup ? "/auth/login" : "/auth/register") +
                (other.size ? "?" + other : "")
              }
            >
              {signup ? "Войти" : "Создать аккаунт"}
            </Link>
          </p>
        </div>
        <nav>
          <Link href="/themes">Шаблоны</Link>
          <Link href="/pricing">Тарифы</Link>
        </nav>
      </div>
      <div className="account-art">
        <img
          src={
            signup
              ? "/images/landing/merchant-solo.jpg"
              : "/images/landing/merchant-team.jpg"
          }
          alt=""
        />
      </div>
    </main>
  );
}
