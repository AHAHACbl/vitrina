"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import {
  MarketingHeader,
  StartLink,
} from "@/components/marketing/MarketingHeader";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { ThemeShelf } from "@/components/marketing/ThemeShowcasePreview";
import { PricingSection } from "@/components/marketing/PricingSection";
import { SavingsCalculator } from "@/components/marketing/SavingsCalculator";
import { LandingFaq } from "@/components/marketing/LandingFaq";

const HERO_WORLDS = [
  {
    num: "01",
    themeName: "Creative",
    image: "/images/landing/hero-main.jpg",
    alt: "Ателье одежды и аксессуаров в демо-магазине Creative на платформе Витрина",
    demoHref: "/s/creative-demo",
    position: "74% center",
  },
  {
    num: "02",
    themeName: "Bass",
    image: "/images/heroes/bass-hero-dark.jpg",
    alt: "Флагманская электроника и персональное аудио в демо-магазине Bass",
    demoHref: "/s/bass-demo",
    position: "68% center",
  },
  {
    num: "03",
    themeName: "Nuxio",
    image: "/images/heroes/nuxio-hero-living.jpg",
    alt: "Архитектурная мебель и свет для дома в демо-магазине Nuxio",
    demoHref: "/s/nuxio-demo",
    position: "56% center",
  },
] as const;

const PLATFORM_SPECS = [
  {
    num: "01",
    title: "Импорт с Ozon и Wildberries",
    body: "Перенос карточек, вариантов, штрихкодов и фотографий по API или из YML/XLSX с автоматическим правилом цен.",
    image: "/images/landing/merchant-team.jpg",
    alt: "Команда бренда проверяет перенесённый каталог товаров",
    specs: [
      ["Источники", "Ozon Seller API · WB API · YML · XLSX · CSV"],
      ["Синхронизация", "Остатки и цены каждые 5–360 минут"],
      ["Атрибуты", "Варианты, габариты, баркоды и ставки НДС"],
    ],
  },
  {
    num: "02",
    title: "Оплата 0% и чеки 54-ФЗ",
    body: "Витрина Pay без комиссии платформы, СБП, карты «Мир», ЮKassa, Т-Касса и счета с УПД для юрлиц.",
    image: "/images/landing/merchant-solo.jpg",
    alt: "Управление заказами и платёжными реестрами магазина",
    specs: [
      ["Комиссия платформы", "0% при оплате через Витрина Pay и СБП"],
      ["Платёжные методы", "СБП · Мир · ЮKassa · Т-Касса · Счёт B2B"],
      ["Фискализация", "Автоматическая отправка чеков по 54-ФЗ"],
    ],
  },
  {
    num: "03",
    title: "Доставка в 60 000+ ПВЗ",
    body: "Единый расчёт сроков и тарифов СДЭК, Ozon Доставки, Яндекса, Boxberry, 5Post и Почты России на карте чекаута.",
    image: "/images/landing/showcase-fulfillment.jpg",
    alt: "Упаковка и отгрузка заказов покупателям по России",
    specs: [
      ["Перевозчики", "СДЭК · Ozon · Яндекс · Boxberry · 5Post · Почта"],
      ["Оформление", "Выбор ПВЗ и курьера с точным сроком в чекауте"],
      ["Документы", "Печать термоэтикеток 100×150 мм и трек-номера"],
    ],
  },
  {
    num: "04",
    title: "Редактор Online Store 2.0",
    body: "Живое дерево секций, настройка типографики и палитры, собственный домен с автоматическим SSL.",
    image: "/images/landing/showcase-storefront.jpg",
    alt: "Настройка дизайна витрины и мобильной версии магазина",
    specs: [
      ["Архитектура", "12 модульных секций с предпросмотром телефона"],
      ["Черновики", "Безопасная настройка дизайна до публикации"],
      ["Домен", "Подключение RU/РФ-домена с автовыпуском SSL"],
    ],
  },
] as const;

const FOREST_FIGURES = [
  {
    value: "0%",
    label: "комиссия платформы при оплате через Витрина Pay и СБП",
  },
  {
    value: "6 служб",
    label: "доставки по России с печатью этикеток 100×150 мм",
  },
  {
    value: "14 дней",
    label: "полный доступ ко всем инструментам без привязки карты",
  },
] as const;

const HERO_DURATION_MS = 6500;

function useArchitecturalReveal(
  rootRef: React.RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const nodes = Array.from(
      root.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    if (nodes.length === 0) return;

    const viewportH = window.innerHeight;
    for (const el of nodes) {
      const rect = el.getBoundingClientRect();
      if (rect.top > viewportH + 200) {
        el.classList.add("is-hidden");
      } else {
        el.classList.add("is-visible");
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const target = entry.target as HTMLElement;
            target.classList.remove("is-hidden");
            target.classList.add("is-visible");
            observer.unobserve(target);
          }
        }
      },
      { threshold: 0.01, rootMargin: "0px 0px 200px 0px" },
    );

    for (const el of nodes) {
      if (el.classList.contains("is-hidden")) {
        observer.observe(el);
      }
    }

    return () => observer.disconnect();
  }, [rootRef]);
}

export default function HomePage() {
  const pageRef = useRef<HTMLDivElement>(null);
  useArchitecturalReveal(pageRef);

  const [worldIdx, setWorldIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeSpec, setActiveSpec] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (paused) return;

    let last = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      setProgress((prev) => {
        const next = prev + dt / HERO_DURATION_MS;
        if (next >= 1) {
          setWorldIdx((i) => (i + 1) % HERO_WORLDS.length);
          return 0;
        }
        return next;
      });
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [paused, worldIdx]);

  const selectWorld = (index: number) => {
    setWorldIdx(index);
    setProgress(0);
  };

  const currentWorld = HERO_WORLDS[worldIdx]!;
  const currentSpec = PLATFORM_SPECS[activeSpec]!;

  return (
    <div ref={pageRef} className="v-public">
      <MarketingHeader transparentOverlay />

      <main>
        {/* Section 1: Full-Bleed Architectural Hero */}
        <section
          className="vh-hero"
          aria-label="Собственный магазин вашего бренда"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="vh-media" aria-hidden="true">
            {HERO_WORLDS.map((world, i) => (
              <img
                key={world.image}
                src={world.image}
                alt={world.alt}
                className={"vh-photo" + (i === worldIdx ? " is-active" : "")}
                style={{ objectPosition: world.position }}
                fetchPriority={i === 0 ? "high" : "auto"}
              />
            ))}
            <div className="vh-scrim" />
          </div>

          <div className="v-wrap vh-inner">
            <div className="vh-copy">
              <h1>
                Собственный магазин
                <br />
                вашего бренда
              </h1>
              <p className="vh-lead">
                Витрина, прямой перенос каталога с Ozon и Wildberries, оплата по
                СБП и картам с чеками 54-ФЗ и доставка по всей России.
              </p>
              <div className="vh-actions">
                <StartLink className="v-pill v-pill-white">
                  Открыть магазин
                  <ArrowUpRight size={17} className="v-arrow-glide" />
                </StartLink>
                <Link href="/#themes" className="v-pill v-pill-glass">
                  Смотреть живые магазины
                </Link>
              </div>
            </div>

            <div className="vh-statusbar">
              <div className="vh-switcher" role="tablist" aria-label="Примеры витрин">
                <span className="vh-counter">
                  {currentWorld.num} / 0{HERO_WORLDS.length}
                </span>
                <div className="vh-rails">
                  {HERO_WORLDS.map((world, i) => {
                    const fill =
                      i < worldIdx ? 1 : i === worldIdx ? progress : 0;
                    return (
                      <button
                        key={world.num}
                        type="button"
                        role="tab"
                        aria-selected={i === worldIdx}
                        aria-label={"Показать витрину " + world.themeName}
                        className={
                          "vh-rail-btn" + (i === worldIdx ? " is-active" : "")
                        }
                        onClick={() => selectWorld(i)}
                      >
                        <span className="vh-rail-track">
                          <i
                            style={{
                              transform: `scaleX(${fill.toFixed(4)})`,
                            }}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <Link
                href={currentWorld.demoHref}
                className="vh-demo-link"
                aria-live="polite"
              >
                <span>Открыть демо {currentWorld.themeName}</span>
                <ArrowUpRight size={15} className="v-arrow-glide" />
              </Link>
            </div>
          </div>
        </section>

        {/* Section 2: Overlapping Dark Storefront Showcase */}
        <section id="themes" className="vs-showcase">
          <div className="v-wrap">
            <div className="vs-showcase-head" data-reveal>
              <div className="vs-head-left">
                <span className="v-kicker v-kicker-dark">01 / Витрины</span>
                <h2>
                  Пять живых магазинов. Откройте любой и оформите тестовый
                  заказ.
                </h2>
              </div>
              <div className="vs-head-right">
                <p>
                  Нажмите на любую тему, чтобы перейти на работающий сайт с
                  товарами, корзиной, выбором ПВЗ и тестовой оплатой.
                </p>
                <Link href="/themes" className="vs-all-link">
                  Все 5 тем
                  <ArrowRight size={16} className="v-arrow-glide-right" />
                </Link>
              </div>
            </div>

            <div data-reveal>
              <ThemeShelf featured dark />
            </div>
          </div>
        </section>

        {/* Section 3: Warm Architectural Stone Specification */}
        <section id="platform" className="va-stone">
          <div id="features" className="va-anchor" aria-hidden="true" />
          <div className="v-wrap">
            <div className="va-stone-top" data-reveal>
              <span className="v-kicker">02 / Платформа</span>
              <h2>Единая операционная среда для прямых продаж</h2>
            </div>

            <div className="va-spec-grid">
              <div className="va-spec-list" role="tablist" aria-label="Модули платформы">
                {PLATFORM_SPECS.map((item, i) => {
                  const active = i === activeSpec;
                  return (
                    <div
                      key={item.num}
                      className={"va-spec-row" + (active ? " is-active" : "")}
                      onMouseEnter={() => setActiveSpec(i)}
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveSpec(i)}
                        className="va-spec-btn"
                      >
                        <span className="va-spec-num">{item.num}</span>
                        <div className="va-spec-text">
                          <h3>{item.title}</h3>
                          <p>{item.body}</p>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="va-spec-stage" data-reveal>
                <div className="va-spec-figure">
                  {PLATFORM_SPECS.map((item, i) => (
                    <img
                      key={item.image}
                      src={item.image}
                      alt={item.alt}
                      loading="lazy"
                      className={
                        "va-spec-photo" + (i === activeSpec ? " is-active" : "")
                      }
                    />
                  ))}
                </div>

                <dl className="va-spec-caption">
                  {currentSpec.specs.map(([label, val]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{val}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Deep Forest Green Commerce Economics */}
        <section className="vf-forest">
          <div className="v-wrap">
            <div className="vf-forest-head" data-reveal>
              <span className="v-kicker v-kicker-dark">03 / Экономика</span>
              <h2>Прямые отношения с покупателем и контроль маржи</h2>
            </div>

            <div className="vf-metrics" data-reveal>
              {FOREST_FIGURES.map((stat) => (
                <div key={stat.value} className="vf-metric-col">
                  <strong>{stat.value}</strong>
                  <p>{stat.label}</p>
                </div>
              ))}
            </div>

            <div className="vf-calc-wrap" data-reveal>
              <SavingsCalculator variant="forest" />
            </div>
          </div>
        </section>

        {/* Section 5: Clean White Editorial Pricing & FAQ */}
        <section className="vw-pricing-band">
          <div className="v-wrap" data-reveal>
            <PricingSection showHeading />
          </div>
        </section>

        <LandingFaq />
      </main>

      <MarketingFooter />
    </div>
  );
}
