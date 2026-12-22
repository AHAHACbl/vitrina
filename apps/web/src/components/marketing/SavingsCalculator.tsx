"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { PLAN_LIST, PLANS, formatRub, type PlanCode } from "@vitrina/shared";

export function SavingsCalculator({
  variant = "stone",
}: {
  variant?: "stone" | "forest";
}) {
  const [sales, setSales] = useState(500_000);
  const [pct, setPct] = useState(22);
  const [fee, setFee] = useState(1.2);
  const [plan, setPlan] = useState<PlanCode>("grow");

  const marketplaceCostKopecks = Math.round(sales * pct);
  const acquiringCostKopecks = Math.round(sales * fee);
  const subscriptionKopecks = PLANS[plan].monthlyPriceKopecks;
  const d2cTotalKopecks = acquiringCostKopecks + subscriptionKopecks;
  const monthlySavedKopecks = marketplaceCostKopecks - d2cTotalKopecks;
  const annualSavedKopecks = monthlySavedKopecks * 12;
  const positive = monthlySavedKopecks >= 0;

  return (
    <section
      className={
        "vc-calc" + (variant === "forest" ? " vc-calc-forest" : " vc-calc-stone")
      }
      aria-label="Калькулятор маржи прямых продаж"
    >
      <div className="vc-calc-summary">
        <span className="v-kicker">Экономика D2C</span>
        <h3>Маржа при переводе повторных заказов на собственный сайт</h3>
        <p className="vc-calc-desc">
          Сравнение удержаний маркетплейса со стоимостью прямого приёма оплаты
          через Витрина Pay и месячной подписки.
        </p>

        <div className="vc-calc-result">
          <span className="vc-calc-caption">
            {positive
              ? "Сохраняемая выручка в месяц"
              : "Разница расходов в месяц"}
          </span>
          <output aria-live="polite" className="vc-calc-figure">
            {positive ? "+" : "−"}
            {formatRub(Math.abs(monthlySavedKopecks))}
          </output>
        </div>

        <dl className="vc-calc-ledger">
          <div>
            <dt>Эффект за 12 месяцев</dt>
            <dd>
              {positive ? "+" : "−"}
              {formatRub(Math.abs(annualSavedKopecks))}
            </dd>
          </div>
          <div>
            <dt>Удержание маркетплейса ({pct}%)</dt>
            <dd>{formatRub(marketplaceCostKopecks)} / мес.</dd>
          </div>
          <div>
            <dt>Эквайринг и тариф «{PLANS[plan].name}»</dt>
            <dd>{formatRub(d2cTotalKopecks)} / мес.</dd>
          </div>
        </dl>
      </div>

      <div className="vc-calc-controls">
        <label className="vc-field">
          <span className="vc-field-row">
            <span>Прямой оборот в месяц</span>
            <b>{formatRub(sales * 100)}</b>
          </span>
          <input
            type="range"
            min="50000"
            max="10000000"
            step="50000"
            value={sales}
            onChange={(e) => setSales(Number(e.target.value))}
          />
        </label>

        <label className="vc-field">
          <span className="vc-field-row">
            <span>Комиссия маркетплейса в категории</span>
            <b>{pct}%</b>
          </span>
          <input
            type="range"
            min="5"
            max="45"
            step="1"
            value={pct}
            onChange={(e) => setPct(Number(e.target.value))}
          />
        </label>

        <label className="vc-field">
          <span className="vc-field-row">
            <span>Эквайринг или СБП на сайте</span>
            <b>{fee.toLocaleString("ru-RU")}%</b>
          </span>
          <input
            type="range"
            min="0.4"
            max="4"
            step="0.1"
            value={fee}
            onChange={(e) => setFee(Number(e.target.value))}
          />
        </label>

        <label className="vc-field vc-field-select">
          <span className="vc-field-row">
            <span>Тариф платформы</span>
          </span>
          <span className="vc-select-wrap">
            <select
              className="vitrina-select vc-select pr-9"
              value={plan}
              onChange={(e) => setPlan(e.target.value as PlanCode)}
            >
              {PLAN_LIST.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name} · {formatRub(p.monthlyPriceKopecks)} в месяц
                </option>
              ))}
            </select>
            <ChevronDown
              size={15}
              className="vc-select-chevron"
              aria-hidden="true"
            />
          </span>
        </label>

        <small className="vc-calc-footnote">
          В расчёте учитываются комиссия площадки, ставка эквайринга и подписка.
          Тарифы логистики и рекламные бюджеты рассчитываются отдельно.
        </small>
      </div>
    </section>
  );
}
