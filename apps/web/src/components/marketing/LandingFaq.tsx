"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { TRIAL_DAYS } from "@vitrina/shared";

const FAQ_ITEMS = [
  {
    q: "Что нужно для запуска магазина?",
    a: "Создайте учётную запись, укажите название бренда и город отправки. Вы сразу получите рабочий адрес витрины, доступ к редактору тем, импорту каталога и тестовому оформлению заказа.",
  },
  {
    q: "Как работает бесплатный период 14 дней?",
    a: `Первые ${TRIAL_DAYS} дней доступны все функции выбранного тарифа без привязки банковской карты. Выбрать план и период оплаты (месяц или год со скидкой 25%) можно в кабинете перед открытием продаж.`,
  },
  {
    q: "Как устроен перенос карточек с Ozon и Wildberries?",
    a: "В разделе «Импорт» подключите ключи API Ozon или Wildberries либо загрузите файл YML, XLSX или CSV. Платформа переносит варианты, артикулы, штрихкоды, габариты и фотографии с возможностью задать правило пересчёта цен.",
  },
  {
    q: "Как принимаются платежи и формируются чеки 54-ФЗ?",
    a: "Поддерживаются Витрина Pay (0% комиссии платформы), СБП, карты «Мир», ЮKassa, Т-Касса и выставление счетов с УПД для юридических лиц. Фискальные чеки отправляются покупателю и в ФНС автоматически.",
  },
  {
    q: "Какие службы доставки доступны на чекауте?",
    a: "Покупатель выбирает курьера или один из 60 000+ пунктов выдачи СДЭК, Ozon Доставки, Яндекс Доставки, Boxberry, 5Post и Почты России с живым расчётом сроков и стоимости. В кабинете формируются накладные и этикетки 100×150 мм.",
  },
  {
    q: "Можно ли подключить собственный домен и сменить тему после старта?",
    a: "Да. Собственный домен подключается через DNS-запись с автоматическим выпуском SSL-сертификата. Новую тему можно настроить в черновике и опубликовать в один клик без остановки приёма заказов.",
  },
] as const;

export function LandingFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="vf-faq-section">
      <div className="v-wrap vf-faq-grid">
        <div className="vf-faq-aside">
          <span className="v-kicker">Вопросы</span>
          <h2>Ответы перед запуском</h2>
          <p>
            Хотите проверить корзину, расчёт ПВЗ и оплату в действии? Откройте
            любой из пяти работающих демо-магазинов.
          </p>
          <Link href="/s/warehouse-demo" className="vf-faq-demo-link">
            Проверить тестовый чекаут
            <ArrowUpRight size={15} className="v-arrow-glide" />
          </Link>
        </div>

        <div className="vf-faq-list">
          {FAQ_ITEMS.map((item, index) => {
            const isOpen = openIndex === index;
            const panelId = "vf-faq-panel-" + index;
            const btnId = "vf-faq-btn-" + index;
            return (
              <div
                key={item.q}
                className={"vf-faq-item" + (isOpen ? " is-open" : "")}
              >
                <h3>
                  <button
                    id={btnId}
                    type="button"
                    className="vf-faq-trigger"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                  >
                    <span className="vf-faq-num">0{index + 1}</span>
                    <span className="vf-faq-q">{item.q}</span>
                    <Plus size={18} className="vf-faq-icon" />
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={btnId}
                  className="vf-faq-collapse"
                >
                  <div className="vf-faq-collapse-inner">
                    <p>{item.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
