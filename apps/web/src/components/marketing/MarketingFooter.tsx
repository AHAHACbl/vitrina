import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  THEME_CATALOG,
  getDemoStoreSlug,
  type ThemeCode,
} from "@vitrina/shared";
import { StartLink, Wordmark } from "./MarketingHeader";

const DEMO_ORDER: readonly ThemeCode[] = [
  "sever",
  "techno",
  "klassika",
  "botanika",
  "urban",
];

export function MarketingFooter() {
  return (
    <footer className="v-footer">
      <div className="v-wrap">
        <div className="v-footer-cta">
          <div>
            <span className="v-kicker v-kicker-dark">Запуск</span>
            <h2>Запустите собственный магазин за один вечер</h2>
          </div>
          <StartLink className="v-pill v-pill-white">
            Начать бесплатно
            <ArrowUpRight size={17} className="v-arrow-glide" />
          </StartLink>
        </div>

        <div className="v-footer-grid">
          <div className="v-footer-col">
            <h3>Платформа</h3>
            <ul>
              <li>
                <Link href="/#themes">Витрины</Link>
              </li>
              <li>
                <Link href="/#platform">Инфраструктура</Link>
              </li>
              <li>
                <Link href="/themes">Магазин тем</Link>
              </li>
              <li>
                <Link href="/#faq">Частые вопросы</Link>
              </li>
            </ul>
          </div>

          <div className="v-footer-col">
            <h3>Живые демо-магазины</h3>
            <ul>
              {DEMO_ORDER.map((code) => {
                const theme = THEME_CATALOG[code];
                return (
                  <li key={code}>
                    <Link href={"/s/" + getDemoStoreSlug(code)}>
                      {theme.name}
                      <ArrowUpRight size={13} className="v-arrow-glide" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="v-footer-col">
            <h3>Тарифы</h3>
            <ul>
              <li>
                <Link href="/pricing">Обзор тарифов</Link>
              </li>
              <li>
                <Link href="/pricing#compare">Сравнение квот</Link>
              </li>
              <li>
                <Link href="/pricing#calculator">Расчёт экономии</Link>
              </li>
              <li>
                <Link href="/auth/register">14 дней бесплатно</Link>
              </li>
            </ul>
          </div>

          <div className="v-footer-col">
            <h3>Кабинет</h3>
            <ul>
              <li>
                <Link href="/auth/login">Войти</Link>
              </li>
              <li>
                <Link href="/auth/register">Создать аккаунт</Link>
              </li>
              <li>
                <Link href="/onboarding">Новый магазин</Link>
              </li>
              <li>
                <Link href="/admin">Панель управления</Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="v-footer-bottom">
          <Wordmark />
          <div className="v-footer-legal">
            <span>© 2026 Витрина</span>
            <span aria-hidden="true">·</span>
            <span>Россия</span>
            <span aria-hidden="true">·</span>
            <span>₽ RUB</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
