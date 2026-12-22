"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowDownToLine,
  BarChart3,
  Check,
  ChevronDown,
  CreditCard,
  Eye,
  FileText,
  Folder,
  House,
  LogOut,
  Megaphone,
  Menu,
  Palette,
  Plus,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  Truck,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { formatDateRu } from "@vitrina/shared";
import { useAuth } from "@/lib/auth-context";
import { Wordmark } from "@/components/marketing/MarketingHeader";
import { PageLoader, Drawer } from "@/components/ui";
type Item = [label: string, route: string, icon: LucideIcon, keywords?: string];
const sections: { title: string; items: Item[] }[] = [
  {
    title: "",
    items: [
      ["Главная", "", House, "сводка обзор"],
      ["Заказы", "orders", ShoppingBag, "отправки"],
      ["Товары", "products", Tag, "каталог остатки"],
      ["Коллекции", "collections", Folder, "категории"],
      ["Клиенты", "customers", Users, "покупатели"],
      ["Маркетинг", "marketing", Megaphone, "скидки промокоды"],
      ["Аналитика", "analytics", BarChart3, "отчёты выручка"],
    ],
  },
  {
    title: "Интернет-магазин",
    items: [
      ["Шаблоны", "themes", Palette, "дизайн темы редактор"],
      ["Страницы и меню", "content", FileText, "контент"],
    ],
  },
  {
    title: "Управление",
    items: [
      [
        "Импорт",
        "imports",
        ArrowDownToLine,
        "ozon wb wildberries озон вайлдберриз синхронизация",
      ],
      ["Доставка", "delivery", Truck, "сдэк пвз"],
      ["Оплата", "payments", CreditCard, "касса 54-фз чеки"],
      ["Команда", "staff", UserCog, "права сотрудники"],
      ["Тариф и счета", "billing", Receipt, "биллинг подписка"],
      ["Настройки", "settings", Settings, "домены компания реквизиты"],
    ],
  },
];
function href(route: string) {
  return route ? "/admin/" + route : "/admin";
}
const shortcuts: Item[] = [
  ["Добавить товар", "products?create=1", Plus, "новый создать карточку"],
  ["Загрузить файл", "imports?source=file", ArrowDownToLine, "csv xlsx yml"],
  ["Подключить домен", "settings?tab=domain", Settings, "домен dns"],
  ...sections.flatMap((s) => s.items),
];
function SearchPanel({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [q, setQ] = useState(""),
    [idx, setIdx] = useState(0);
  const term = q.trim().toLocaleLowerCase("ru-RU");
  const results: Item[] = shortcuts.filter(([name, , , words]) =>
    (name + " " + (words ?? "")).toLowerCase().includes(term),
  );
  if (term)
    results.push(
      [
        "Искать в товарах «" + q + "»",
        "products?search=" + encodeURIComponent(q),
        Tag,
      ],
      [
        "Искать в заказах «" + q + "»",
        "orders?search=" + encodeURIComponent(q),
        ShoppingBag,
      ],
    );
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector("input")?.focus();
    return () => el.close();
  }, []);
  useEffect(() => {
    ref.current
      ?.querySelector("[aria-selected=true]")
      ?.scrollIntoView({ block: "nearest" });
  }, [idx]);
  function go(i: number) {
    const hit = results[i];
    if (!hit) return;
    close();
    router.push(href(hit[1]));
  }
  return (
    <dialog
      ref={ref}
      aria-label="Быстрый переход"
      className="desk-find"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <header>
          <Search size={19} />
          <input
            placeholder="Раздел, товар или номер заказа"
            aria-label="Поиск"
            role="combobox"
            aria-controls="desk-results"
            aria-expanded="true"
            aria-activedescendant={"hit" + idx}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") go(idx);
              if (["ArrowUp", "ArrowDown"].includes(e.key)) {
                e.preventDefault();
                setIdx(
                  (idx + (e.key === "ArrowUp" ? -1 : 1) + results.length) %
                    results.length,
                );
              }
            }}
          />
          <button onClick={close} aria-label="Закрыть">
            <X size={18} />
          </button>
        </header>
        <div id="desk-results" role="listbox">
          {results.map(([label, route, Icon], i) => (
            <button
              id={"hit" + i}
              role="option"
              aria-selected={idx === i}
              key={route}
              onClick={() => go(i)}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </div>
      </div>
    </dialog>
  );
}
export function AdminShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    stores,
    activeStore: store,
    loading,
    setActiveStoreId,
    logout,
  } = useAuth();
  const path = usePathname(),
    router = useRouter();
  const [mobile, setMobile] = useState(false),
    [find, setFind] = useState(false),
    [menu, setMenu] = useState(false);
  const switcher = useRef<HTMLDivElement>(null);
  const editor = /^\/admin\/themes\/[^/]+\/editor/.test(path);
  useEffect(() => {
    if (loading) return;
    if (!user)
      router.replace(
        "/auth/login?next=" + encodeURIComponent(path + window.location.search),
      );
    else if (!stores.length) router.replace("/onboarding");
  }, [loading, user, stores.length, path, router]);
  useEffect(() => {
    setMobile(false);
    setFind(false);
    setMenu(false);
  }, [path]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
      if (!editor && (e.metaKey || e.ctrlKey) && e.code === "KeyK") {
        e.preventDefault();
        setMobile(false);
        setMenu(false);
        setFind((f) => !f);
      }
    };
    const away = (e: PointerEvent) => {
      if (!switcher.current?.contains(e.target as Node)) setMenu(false);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", away);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", away);
    };
  }, [editor]);
  if (loading || !user || !store)
    return <PageLoader fullScreen label="Открываем кабинет…" />;
  if (editor) return <div key={store.id}>{children}</div>;
  const current = sections
    .flatMap((s) => s.items)
    .find(
      ([, route]) =>
        path === href(route) || (route && path.startsWith(href(route) + "/")),
    );
  const preview = "/s/" + store.slug;
  const nav = (
    <nav className="desk-nav" aria-label="Кабинет магазина">
      {sections.map((s) => (
        <div key={s.title}>
          {s.title && <h2>{s.title}</h2>}
          {s.items.map(([label, route, Icon]) => (
            <Link
              key={route}
              onClick={() => setMobile(false)}
              href={href(route)}
              aria-current={current?.[1] === route ? "page" : undefined}
            >
              <Icon size={17} />
              {label}
            </Link>
          ))}
        </div>
      ))}
      {store.subscription?.status === "trialing" &&
        store.subscription.trialEndsAt && (
          <Link href="/admin/billing" className="trial-link">
            <span>Пробный период</span>
            <small>
              До {formatDateRu(store.subscription.trialEndsAt, { short: true })}
            </small>
          </Link>
        )}
    </nav>
  );
  return (
    <div className="desk">
      <header className="desk-bar">
        <button
          className="desk-menu"
          aria-label="Открыть меню"
          onClick={() => setMobile(true)}
        >
          <Menu size={22} />
        </button>
        <Wordmark />
        <button
          className="desk-search"
          aria-label="Поиск в кабинете"
          onClick={() => setFind(true)}
        >
          <Search size={17} />
          <span>Найти в кабинете</span>
          <kbd>⌘ K</kbd>
        </button>
        <a
          className="desk-eye"
          href={preview}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Посмотреть магазин"
        >
          <Eye size={18} />
          <span>{store.privateStore ? "Предпросмотр" : "В магазин"}</span>
        </a>
        <div ref={switcher} className="desk-account">
          <button aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <b>{store.name.slice(0, 2).toUpperCase()}</b>
            <span>{store.name}</span>
            <ChevronDown size={15} />
          </button>
          {menu && (
            <div className="desk-menu-pop">
              <div>
                <strong>{user.fullName}</strong>
                <small>{user.email}</small>
              </div>
              {stores.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setMenu(false);
                    if (s.id === store.id) return;
                    setActiveStoreId(s.id);
                    router.push("/admin");
                  }}
                >
                  <Store size={16} />
                  {s.name}
                  {s.id === store.id && <Check size={16} />}
                </button>
              ))}
              <Link href="/onboarding">
                <Plus size={16} />
                Создать магазин
              </Link>
              {user.platformRole === "super_admin" && (
                <Link href="/platform">
                  <ShieldCheck size={16} />
                  Управление платформой
                </Link>
              )}
              <button
                onClick={async () => {
                  setMenu(false);
                  if (!(await logout())) return;
                  router.replace("/auth/login");
                }}
              >
                <LogOut size={16} />
                Выйти
              </button>
            </div>
          )}
        </div>
      </header>
      <aside className="desk-side">{nav}</aside>
      <main className="desk-main" key={store.id}>
        <div className="desk-content">{children}</div>
      </main>
      <Drawer
        open={mobile}
        onClose={() => setMobile(false)}
        side="left"
        title={store.name}
        size="sm"
      >
        {nav}
      </Drawer>
      {find && <SearchPanel close={() => setFind(false)} />}
    </div>
  );
}
