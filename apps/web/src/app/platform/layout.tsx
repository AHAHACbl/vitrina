"use client";

import React from "react";
import { VitrinaLogoMark } from "@/components/marketing/MarketingHeader";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  LayoutDashboard,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Store,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Badge, Button, PageLoader, useToast } from "@/components/ui";

export default function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const toast = useToast();

  if (loading) {
    return <PageLoader fullScreen label="Проверка прав администратора..." />;
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-soft space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-950">
            Требуется авторизация
          </h1>
          <p className="text-sm text-slate-500">
            Войдите под учётной записью суперадминистратора платформы Витрина,
            чтобы открыть консоль управления.
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <Link href="/auth/login?next=/platform">
              <Button variant="primary" fullWidth>
                Войти в аккаунт
              </Button>
            </Link>
            <Link href="/">
              <Button variant="ghost" fullWidth>
                На главную
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (user.platformRole !== "super_admin") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-soft space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-950">
            Доступ ограничен
          </h1>
          <p className="text-sm text-slate-500 leading-relaxed">
            Консоль платформы доступна только пользователям с ролью{" "}
            <strong className="text-slate-800">Суперадминистратор</strong>. Ваш
            текущий аккаунт ({user.email}) имеет роль продавца.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Link href="/admin" className="flex-1">
              <Button variant="primary" fullWidth>
                В панель магазина
              </Button>
            </Link>
            <Link href="/" className="flex-1">
              <Button
                variant="outline"
                fullWidth
                leftIcon={<ArrowLeft className="h-4 w-4" />}
              >
                На главную
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function handleLogout() {
    if (!(await logout())) return;
    toast.info("Вы вышли из системы");
    router.push("/auth/login");
  }

  return (
    <div className="desk min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#1b1e1c] text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link href="/platform" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center text-[#dcfa93]">
                <VitrinaLogoMark />
              </span>
              <div className="leading-none">
                <span className="font-display text-base font-extrabold tracking-tight text-white">
                  Витрина
                </span>
                <span className="ml-2 hidden sm:inline text-xs font-medium text-slate-400">
                  Консоль платформы
                </span>
              </div>
            </Link>
            <Badge className="hidden sm:inline-flex bg-white/10 text-white border-white/15">
              <ShieldCheck className="h-3 w-3" />
              Администратор
            </Badge>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/admin">
              <Button
                size="sm"
                variant="outline"
                className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 hover:text-white hover:border-slate-600"
                leftIcon={<LayoutDashboard className="h-3.5 w-3.5" />}
              >
                <span className="hidden sm:inline">Панель продавца</span>
                <span className="sm:hidden">Магазин</span>
              </Button>
            </Link>
            <div className="hidden md:flex flex-col text-right leading-tight">
              <span className="text-xs font-semibold text-white">
                {user.fullName}
              </span>
              <span className="text-[11px] text-slate-400">{user.email}</span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Выйти из аккаунта"
              aria-label="Выйти из аккаунта"
              className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="desk-content mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
