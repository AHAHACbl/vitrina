import {
  PLAN_LIST,
  THEME_CATALOG,
  TRIAL_DAYS,
  type PlanDefinition,
} from "@vitrina/shared";
import { MarketingHeader } from "@/components/marketing/MarketingHeader";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { PricingSection } from "@/components/marketing/PricingSection";
import { SavingsCalculator } from "@/components/marketing/SavingsCalculator";
import { LandingFaq } from "@/components/marketing/LandingFaq";

export const metadata = {
  title: "Тарифы",
  description:
    "Тарифы платформы Витрина: 14 дней бесплатно без привязки карты, 0% комиссии платформы через Витрина Pay и СБП.",
};

function formatSyncInterval(minutes: number): string {
  return minutes >= 60 ? `Каждые ${minutes / 60} ч` : `Каждые ${minutes} мин`;
}

function formatThemesCell(plan: PlanDefinition): string {
  if (plan.quotas.allowedThemes.length >= 5) {
    return "Все 5 тем";
  }
  return plan.quotas.allowedThemes
    .map((code) => THEME_CATALOG[code].name)
    .join(", ");
}

const COMPARISON_ROWS: readonly {
  readonly label: string;
  readonly render: (plan: PlanDefinition) => string;
}[] = [
  {
    label: "Товары в каталоге",
    render: (p) => "До " + p.quotas.maxProducts.toLocaleString("ru-RU"),
  },
  {
    label: "Магазины на аккаунте",
    render: (p) => String(p.quotas.maxStores),
  },
  {
    label: "Сотрудники и роли",
    render: (p) => String(p.quotas.maxStaff),
  },
  {
    label: "Доступные темы витрины",
    render: formatThemesCell,
  },
  {
    label: "Комиссия с Витрина Pay и СБП",
    render: () => "0%",
  },
  {
    label: "Комиссия стороннего шлюза",
    render: (p) =>
      (p.externalGatewayFeeBps / 100).toLocaleString("ru-RU") + "%",
  },
  {
    label: "Синхронизация с Ozon и Wildberries",
    render: (p) => formatSyncInterval(p.quotas.syncIntervalMinutes),
  },
  {
    label: "Собственный домен и SSL",
    render: (p) => (p.quotas.customDomainAllowed ? "Включено" : "Нет"),
  },
  {
    label: "Фискализация 54-ФЗ и счета B2B",
    render: () => "Включено",
  },
  {
    label: "6 служб доставки и этикетки 100×150 мм",
    render: () => "Включено",
  },
  {
    label: "Вебхуки для CRM и 1С",
    render: (p) => (p.quotas.webhooksAllowed ? "Включено" : "Нет"),
  },
  {
    label: "Открытый REST API",
    render: (p) => (p.quotas.apiAccessAllowed ? "Включено" : "Нет"),
  },
  {
    label: "Поддержка",
    render: (p) => (p.quotas.prioritySupport ? "Приоритетная" : "Стандартная"),
  },
];

export default function PricingPage() {
  return (
    <div className="v-public">
      <MarketingHeader />

      <main>
        <section className="vt-hero">
          <div className="v-wrap vt-hero-grid">
            <div className="vt-hero-left">
              <span className="v-kicker">Тарифы</span>
              <h1>Планы для брендов любого масштаба</h1>
            </div>
            <div className="vt-hero-right">
              <p>
                {TRIAL_DAYS} дней полного доступа ко всем инструментам без
                привязки карты. 0% комиссии платформы при оплате через Витрина
                Pay и СБП.
              </p>
            </div>
          </div>
        </section>

        <section className="vp-page-plans">
          <div className="v-wrap">
            <PricingSection />
          </div>
        </section>

        <section id="compare" className="vp-compare-band">
          <div className="v-wrap">
            <div className="vp-compare-head">
              <span className="v-kicker">Спецификация</span>
              <h2>Сравнение квот и возможностей</h2>
            </div>

            <div className="vp-table-scroll">
              <table className="vp-compare-table">
                <thead>
                  <tr>
                    <th scope="col">Параметр</th>
                    {PLAN_LIST.map((p) => (
                      <th
                        key={p.code}
                        scope="col"
                        className={p.popular ? "is-featured" : undefined}
                      >
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.label}>
                      <th scope="row">{row.label}</th>
                      {PLAN_LIST.map((p) => {
                        const val = row.render(p);
                        return (
                          <td
                            key={p.code}
                            className={
                              (p.popular ? "is-featured " : "") +
                              (val === "Нет" ? "is-muted" : "")
                            }
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="calculator" className="vp-calc-band">
          <div className="v-wrap">
            <SavingsCalculator variant="stone" />
          </div>
        </section>

        <LandingFaq />
      </main>

      <MarketingFooter />
    </div>
  );
}
