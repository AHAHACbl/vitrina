"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  PLAN_LIST,
  TRIAL_DAYS,
  formatCountRu,
  formatRub,
} from "@vitrina/shared";
import { StartLink } from "./MarketingHeader";

export function PricingSection({ showHeading = false }: { showHeading?: boolean }) {
  const [annual, setAnnual] = useState(false);

  return (
    <div className="vp-pricing">
      <div className="vp-pricing-head">
        {showHeading ? (
          <div className="vp-pricing-title">
            <span className="v-kicker">04 / Тарифы</span>
            <h2>Прозрачная подписка без комиссии с оборота</h2>
          </div>
        ) : (
          <span className="vp-pricing-lead">
            Расчёт в рублях · Скидка 25% при годовой оплате
          </span>
        )}

        <div className="vp-cycle-switch" role="group" aria-label="Период оплаты">
          <button
            type="button"
            aria-pressed={!annual}
            onClick={() => setAnnual(false)}
          >
            Месяц
          </button>
          <button
            type="button"
            aria-pressed={annual}
            onClick={() => setAnnual(true)}
          >
            Год −25%
          </button>
        </div>
      </div>

      <div className="vp-plan-grid">
        {PLAN_LIST.map((p, index) => {
          const activePrice = annual
            ? p.annualMonthlyPriceKopecks
            : p.monthlyPriceKopecks;
          const externalFee = (p.externalGatewayFeeBps / 100).toLocaleString(
            "ru-RU",
          );
          const syncLabel =
            p.quotas.syncIntervalMinutes >= 60
              ? p.quotas.syncIntervalMinutes / 60 + " ч"
              : p.quotas.syncIntervalMinutes + " мин";

          return (
            <article
              key={p.code}
              className={"vp-plan-col" + (p.popular ? " is-featured" : "")}
            >
              <div className="vp-plan-meta">
                <span className="vp-plan-num">0{index + 1}</span>
                {p.popular && (
                  <span className="vp-plan-tag">Выбор брендов</span>
                )}
              </div>

              <h3 className="vp-plan-name">{p.name}</h3>

              <div className="vp-plan-price-block">
                <div className="vp-plan-price">
                  <strong>{formatRub(activePrice)}</strong>
                  <span>/ мес.</span>
                </div>
                <small className="vp-plan-cycle-note">
                  {annual
                    ? formatRub(p.annualTotalKopecks) + " при оплате за год"
                    : "Ежемесячное списание после " + TRIAL_DAYS + " дней"}
                </small>
              </div>

              <StartLink
                className={
                  "vp-plan-cta" + (p.popular ? " vp-plan-cta-solid" : "")
                }
                query={"?plan=" + p.code}
              >
                Начать {TRIAL_DAYS} дней бесплатно
                <ArrowUpRight size={15} className="v-arrow-glide" />
              </StartLink>

              <ul className="vp-plan-specs">
                <li>
                  <span>Каталог</span>
                  <b>До {p.quotas.maxProducts.toLocaleString("ru-RU")} товаров</b>
                </li>
                <li>
                  <span>Витрины</span>
                  <b>
                    {formatCountRu(p.quotas.maxStores, [
                      "магазин",
                      "магазина",
                      "магазинов",
                    ])}
                  </b>
                </li>
                <li>
                  <span>Команда</span>
                  <b>
                    {formatCountRu(p.quotas.maxStaff, [
                      "сотрудник",
                      "сотрудника",
                      "сотрудников",
                    ])}
                  </b>
                </li>
                <li>
                  <span>Темы</span>
                  <b>{p.quotas.allowedThemes.length} из 5 тем</b>
                </li>
                <li>
                  <span>Витрина Pay и СБП</span>
                  <b>0% комиссия</b>
                </li>
                <li>
                  <span>Внешний шлюз</span>
                  <b>{externalFee}%</b>
                </li>
                <li>
                  <span>Остатки Ozon и WB</span>
                  <b>Каждые {syncLabel}</b>
                </li>
                <li>
                  <span>Интеграции</span>
                  <b>
                    {p.quotas.apiAccessAllowed
                      ? "REST API и вебхуки"
                      : p.quotas.webhooksAllowed
                        ? "Вебхуки"
                        : "Домен и SSL"}
                  </b>
                </li>
              </ul>
            </article>
          );
        })}
      </div>

      <p className="vp-pricing-note">
        При приёме платежей через Витрина Pay и СБП комиссия платформы составляет
        0%. Банковский эквайринг и тарифы служб доставки оплачиваются по договору
        с провайдером.
      </p>
    </div>
  );
}
