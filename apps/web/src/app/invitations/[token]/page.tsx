"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  ShieldCheck,
  Store,
  User,
  UserPlus,
} from "lucide-react";
import type { StoreMemberRole } from "@vitrina/shared";
import { ApiError, apiPost } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Badge, Button, Card, CardContent, Input, PageLoader, useToast } from "@/components/ui";

interface AcceptInvitationResponse {
  ok: true;
  storeId: string;
  role: StoreMemberRole;
  store: {
    id: string;
    name: string;
    slug: string;
  } | null;
}

const ROLE_LABELS_RU: Readonly<Record<StoreMemberRole, string>> = {
  owner: "Владелец",
  admin: "Администратор",
  manager: "Менеджер",
  fulfillment: "Сборка и доставка",
  analyst: "Аналитик",
};

export default function InvitationAcceptPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const toast = useToast();
  const {
    user,
    loading: authLoading,
    refreshAuth,
    setActiveStoreId,
    register,
    logout,
  } = useAuth();

  const token = typeof params?.token === "string" ? params.token : "";

  const [accepting, setAccepting] = useState(false);
  const [acceptedResult, setAcceptedResult] =
    useState<AcceptInvitationResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Quick inline staff registration toggle (so invited staff don't create a redundant store)
  const [showQuickRegister, setShowQuickRegister] = useState(false);
  const [regFullName, setRegFullName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regSubmitting, setRegSubmitting] = useState(false);

  async function acceptWithCurrentSession() {
    if (!token) {
      setErrorMessage("Отсутствует токен приглашения в адресе.");
      return;
    }
    setAccepting(true);
    setErrorMessage(null);
    try {
      const res = await apiPost<AcceptInvitationResponse>(
        `/api/invitations/${encodeURIComponent(token)}/accept`,
        {},
      );
      setAcceptedResult(res);
      await refreshAuth();
      setActiveStoreId(res.storeId);
      toast.success(
        "Приглашение принято!",
        res.store
          ? `Добро пожаловать в команду магазина «${res.store.name}».`
          : "Доступ к панели управления магазином открыт.",
      );
      window.setTimeout(() => {
        router.push("/admin");
      }, 1200);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Не удалось принять приглашение. Проверьте ссылку или войдите под нужным e-mail.";
      setErrorMessage(msg);
      toast.error("Не удалось принять приглашение", msg);
    } finally {
      setAccepting(false);
    }
  }

  async function handleQuickRegisterAndAccept(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    if (regPassword.length < 8) {
      setErrorMessage("Пароль должен содержать минимум 8 символов.");
      return;
    }
    setRegSubmitting(true);
    try {
      await register({
        fullName: regFullName.trim(),
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
      });
      await acceptWithCurrentSession();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Не удалось зарегистрировать аккаунт.";
      setErrorMessage(msg);
      toast.error("Ошибка регистрации", msg);
    } finally {
      setRegSubmitting(false);
    }
  }

  if (authLoading) {
    return <PageLoader fullScreen label="Проверка сессии и приглашения..." />;
  }

  const nextUrl = `/invitations/${encodeURIComponent(token)}`;
  const loginHref = `/auth/login?next=${encodeURIComponent(nextUrl)}`;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 text-white">
              <Store className="h-5 w-5" />
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-slate-950">
              Витрина
            </span>
          </Link>
          {user ? (
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="hidden sm:inline">{user.email}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void logout()}
                leftIcon={<LogOut className="h-3.5 w-3.5" />}
              >
                Сменить аккаунт
              </Button>
            </div>
          ) : null}
        </div>
      </header>

      {/* Center Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <Card className="w-full max-w-lg shadow-elevated">
          <CardContent className="p-7 sm:p-8 space-y-6">
            {acceptedResult ? (
              <div className="text-center space-y-4 py-4 animate-fade-in">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div className="space-y-1.5">
                  <Badge variant="success">Доступ активирован</Badge>
                  <h1 className="font-display text-2xl font-extrabold text-slate-900">
                    Вы присоединились к команде!
                  </h1>
                  <p className="text-sm text-slate-600">
                    Магазин:{" "}
                    <strong>{acceptedResult.store?.name ?? "Интернет-магазин"}</strong> ·
                    Ваша роль:{" "}
                    <strong>{ROLE_LABELS_RU[acceptedResult.role]}</strong>
                  </p>
                </div>
                <Button
                  size="lg"
                  fullWidth
                  onClick={() => router.push("/admin")}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Открыть панель управления
                </Button>
              </div>
            ) : (
              <>
                <div className="text-center space-y-2">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
                    Приглашение в команду магазина
                  </h1>
                  <p className="text-sm text-slate-500">
                    Вас пригласили управлять интернет-магазином на платформе «Витрина».
                  </p>
                </div>

                {errorMessage ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 flex items-start gap-2.5"
                  >
                    <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                ) : null}

                {user ? (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                      <p className="text-xs text-slate-500">Вы вошли как:</p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {user.fullName}
                      </p>
                      <p className="text-xs text-slate-600">{user.email}</p>
                    </div>

                    <Button
                      size="lg"
                      fullWidth
                      loading={accepting}
                      onClick={() => void acceptWithCurrentSession()}
                      rightIcon={<ArrowRight className="h-4 w-4" />}
                    >
                      Принять приглашение
                    </Button>

                    <p className="text-center text-xs text-slate-500">
                      Приглашение отправлено на другой e-mail?{" "}
                      <button
                        type="button"
                        onClick={() => void logout()}
                        className="font-semibold text-brand-600 hover:underline"
                      >
                        Выйти и войти под другим аккаунтом
                      </button>
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {!showQuickRegister ? (
                      <div className="space-y-3">
                        <Link href={loginHref} className="block">
                          <Button
                            size="lg"
                            fullWidth
                            leftIcon={<LogIn className="h-4 w-4" />}
                          >
                            Войти и принять приглашение
                          </Button>
                        </Link>
                        <Button
                          variant="outline"
                          size="lg"
                          fullWidth
                          onClick={() => setShowQuickRegister(true)}
                          leftIcon={<UserPlus className="h-4 w-4" />}
                        >
                          У меня нет аккаунта — зарегистрироваться
                        </Button>
                      </div>
                    ) : (
                      <form
                        onSubmit={handleQuickRegisterAndAccept}
                        className="space-y-4 border-t border-slate-100 pt-4"
                      >
                        <p className="text-xs font-semibold text-slate-700">
                          Регистрация сотрудника (укажите e-mail из приглашения)
                        </p>
                        <Input
                          label="Имя и фамилия"
                          required
                          placeholder="Иван Петров"
                          value={regFullName}
                          onChange={(e) => setRegFullName(e.target.value)}
                          leftAddon={<User className="h-4 w-4" />}
                        />
                        <Input
                          label="Электронная почта (из приглашения)"
                          type="email"
                          required
                          placeholder="manager@brand.ru"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          leftAddon={<Mail className="h-4 w-4" />}
                        />
                        <Input
                          label="Пароль"
                          type="password"
                          required
                          minLength={8}
                          placeholder="Минимум 8 символов"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          leftAddon={<Lock className="h-4 w-4" />}
                        />
                        <Button
                          type="submit"
                          size="lg"
                          fullWidth
                          loading={regSubmitting || accepting}
                          rightIcon={<ArrowRight className="h-4 w-4" />}
                        >
                          Создать аккаунт и принять приглашение
                        </Button>
                        <div className="text-center">
                          <button
                            type="button"
                            onClick={() => setShowQuickRegister(false)}
                            className="text-xs font-medium text-slate-500 hover:text-slate-700"
                          >
                            ← Уже есть аккаунт? Войти
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
