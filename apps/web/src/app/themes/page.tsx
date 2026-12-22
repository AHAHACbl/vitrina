import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { themeCodeSchema } from "@vitrina/shared";
import { MarketingHeader } from "@/components/marketing/MarketingHeader";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { ThemeShelf } from "@/components/marketing/ThemeShowcasePreview";

export const metadata = {
  title: "Магазин тем",
  description:
    "Выберите тему для интернет-магазина. Откройте любой живой демо-магазин, изучите каталог и проведите тестовую оплату.",
};

export default async function ThemesPage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string }>;
}) {
  const parsed = themeCodeSchema.safeParse((await searchParams).theme);

  return (
    <div className="v-public">
      <MarketingHeader />

      <main>
        <section className="vt-hero">
          <div className="v-wrap vt-hero-grid">
            <div className="vt-hero-left">
              <span className="v-kicker">Магазин тем</span>
              <h1>Выберите тему для вашего магазина</h1>
            </div>
            <div className="vt-hero-right">
              <p>
                Откройте любой демо-магазин, изучите каталог и проведите
                тестовую оплату.
              </p>
            </div>
          </div>
        </section>

        <section className="vt-gallery">
          <div className="v-wrap">
            <ThemeShelf initial={parsed.success ? parsed.data : null} />
          </div>
        </section>

        <section className="vt-architecture">
          <div className="v-wrap">
            <div className="vt-arch-grid">
              <div className="vt-arch-item">
                <span>01</span>
                <h3>Архитектура Online Store 2.0</h3>
                <p>
                  Каждая тема построена на едином дереве секций. Меняйте порядок
                  блоков, сетку карточек и пропорции фотографий в реальном
                  времени.
                </p>
              </div>
              <div className="vt-arch-item">
                <span>02</span>
                <h3>Готовый российский чекаут</h3>
                <p>
                  Во все темы встроены корзина с промокодами, выбор ПВЗ на карте,
                  оплата по СБП и картам, а также страница статуса заказа.
                </p>
              </div>
              <div className="vt-arch-item">
                <span>03</span>
                <h3>Смена дизайна без остановки</h3>
                <p>
                  Готовьте сезонное оформление в черновике, проверяйте мобильную
                  версию и публикуйте обновлённую витрину в один клик.
                </p>
              </div>
            </div>

            <div className="vt-arch-foot">
              <span>Четыре базовые темы включены во все тарифы со старта.</span>
              <Link href="/pricing" className="vt-pricing-link">
                Посмотреть доступность тем по тарифам
                <ArrowRight size={15} className="v-arrow-glide-right" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
