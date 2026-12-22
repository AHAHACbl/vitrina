"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

export function VitrinaLogoMark({
  className = "h-6 w-6",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="2.25"
        y="2.25"
        width="19.5"
        height="19.5"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M6.6 6.75H9.35L12 15.15L14.65 6.75H17.4L13.4 17.65H10.6L6.6 6.75Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function Wordmark() {
  return (
    <Link className="v-logo" href="/" aria-label="Витрина, главная">
      <VitrinaLogoMark />
      <span>Витрина</span>
    </Link>
  );
}

export function StartLink({
  className,
  children,
  query = "",
}: {
  className?: string;
  children: React.ReactNode;
  query?: string;
}) {
  const { user, stores } = useAuth();
  const manage = !!user && stores.length > 0;
  const href = manage
    ? query.startsWith("?theme=")
      ? "/admin/themes" + query
      : query.startsWith("?plan=")
        ? "/admin/billing"
        : "/admin"
    : (user ? "/onboarding" : "/auth/register") + query;
  return (
    <Link className={className} href={href}>
      {manage ? (query ? "Открыть в кабинете" : "В кабинет") : children}
    </Link>
  );
}

const NAV_LINKS = [
  ["Витрины", "/#themes"],
  ["Платформа", "/#platform"],
  ["Тарифы", "/pricing"],
  ["Магазин тем", "/themes"],
] as const;

export function MarketingHeader({
  transparentOverlay = false,
}: {
  transparentOverlay?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { user } = useAuth();
  const path = usePathname();

  useEffect(() => {
    if (!transparentOverlay) return;
    const onScroll = () => {
      setScrolled(window.scrollY >= 28);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [transparentOverlay]);

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  const ctaLabel = transparentOverlay ? "Начать бесплатно" : "Создать магазин";

  return (
    <header
      className={
        "v-head" +
        (transparentOverlay ? " v-head-overlay" : " v-head-solid") +
        (scrolled ? " is-scrolled" : "") +
        (open ? " v-open" : "")
      }
    >
      <div className="v-wrap v-head-bar">
        <Wordmark />

        <nav id="v-menu" className="v-head-nav" aria-label="Навигация">
          {NAV_LINKS.map(([label, url]) => (
            <Link
              aria-current={path === url ? "page" : undefined}
              key={url}
              href={url}
              onClick={() => setOpen(false)}
            >
              {label}
            </Link>
          ))}
          <div className="v-head-mobile-cta">
            {!user && (
              <Link
                className="v-mobile-signin"
                href="/auth/login"
                onClick={() => setOpen(false)}
              >
                Войти в кабинет
              </Link>
            )}
            <StartLink className="v-pill v-small">
              {ctaLabel}
              <ArrowUpRight size={15} className="v-arrow-glide" />
            </StartLink>
          </div>
        </nav>

        <div className="v-head-actions">
          {!user && (
            <Link className="v-signin" href="/auth/login">
              Войти
            </Link>
          )}
          <StartLink className="v-pill v-small v-head-cta">
            {ctaLabel}
            <ArrowUpRight size={15} className="v-arrow-glide" />
          </StartLink>
          <button
            type="button"
            className="v-nav-toggle"
            aria-expanded={open}
            aria-controls="v-menu"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Закрыть меню" : "Открыть меню"}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}
