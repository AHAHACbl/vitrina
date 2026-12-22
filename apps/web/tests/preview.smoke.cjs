"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { JSDOM, VirtualConsole } = require("jsdom");

const htmlPath = path.resolve(__dirname, "../../../Vitrina.html");

const ALL_THEMES = [
  { code: "sever", name: "Форма" },
  { code: "klassika", name: "Ателье" },
  { code: "techno", name: "Сигнал" },
  { code: "botanika", name: "Роса" },
  { code: "urban", name: "Ритм" },
];

function delay(ms = 15) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function flushEffects(cycles = 3) {
  for (let i = 0; i < cycles; i += 1) {
    await Promise.resolve();
    await delay(15);
  }
}

async function waitFor(fn, label, timeoutMs = 4000) {
  const deadline = Date.now() + timeoutMs;
  let lastErr = null;
  while (Date.now() < deadline) {
    try {
      const value = fn();
      if (value) return value;
    } catch (err) {
      lastErr = err;
    }
    await delay(15);
  }
  const suffix = lastErr ? ` (${lastErr.message})` : "";
  throw new Error(`Таймаут ожидания условия: ${label}${suffix}`);
}

function click(win, el) {
  assert.ok(el, "Элемент для клика должен существовать");
  el.dispatchEvent(
    new win.MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
    }),
  );
}

function setControlValue(win, el, value) {
  assert.ok(el, "Поле ввода должно существовать");
  const proto =
    el instanceof win.HTMLSelectElement
      ? win.HTMLSelectElement.prototype
      : win.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  assert.ok(descriptor && descriptor.set, "Не найден сеттер value у поля");
  descriptor.set.call(el, String(value));
  el.dispatchEvent(new win.Event("input", { bubbles: true }));
  el.dispatchEvent(new win.Event("change", { bubbles: true }));
}

function assertAllImagesInlined(container, label, minCount = 1) {
  const images = Array.from(container.querySelectorAll("img"));
  assert.ok(
    images.length >= minCount,
    `${label}: ожидалось минимум ${minCount} изображений, найдено ${images.length}`,
  );
  for (const img of images) {
    const src = img.getAttribute("src") || "";
    assert.ok(
      src.startsWith("data:image/"),
      `${label}: изображение должно быть data:-URI, получено "${src.slice(0, 80)}"`,
    );
    assert.ok(
      src.length > 128,
      `${label}: подозрительно короткий data:-URI у изображения`,
    );
  }
}

function findByText(root, selector, text) {
  return Array.from(root.querySelectorAll(selector)).find((el) =>
    (el.textContent || "").trim().includes(text),
  );
}

test("Vitrina.html: автономная работа в изолированном jsdom, все разделы, модалки 5 тем, онбординг и повторный выбор темы из галереи", async () => {
  assert.ok(fs.existsSync(htmlPath), `Файл не найден: ${htmlPath}`);
  const html = fs.readFileSync(htmlPath, "utf8");

  // Статическая проверка отсутствия внешних скриптов/стилей и прямых вызовов fetch
  assert.ok(!/<script[^>]+src=/i.test(html), "В Vitrina.html не должно быть внешних <script src>");
  assert.ok(
    !/<link[^>]+rel=["']stylesheet["']/i.test(html),
    "В Vitrina.html не должно быть внешних таблиц стилей",
  );

  const networkAttempts = [];
  const pageErrors = [];

  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (err) => {
    if (/Not implemented: window\.scrollTo/i.test(err.message)) return;
    pageErrors.push(err);
  });

  const dom = new JSDOM(html, {
    url: "https://vitrina.local/Vitrina.html",
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole,
    beforeParse(win) {
      const forbidFetch = (...args) => {
        networkAttempts.push(["fetch", String(args[0] ?? "")]);
        return Promise.reject(new Error("Сетевой fetch запрещён в автономном демо"));
      };
      win.fetch = forbidFetch;

      if (win.XMLHttpRequest && win.XMLHttpRequest.prototype) {
        win.XMLHttpRequest.prototype.open = function forbidXhr(method, url) {
          networkAttempts.push(["xhr", `${method} ${url}`]);
          throw new Error("Сетевой XMLHttpRequest запрещён в автономном демо");
        };
      }
    },
  });

  try {
    const { window: win } = dom;
    const { document: doc } = win;

    // 1. Главная страница, индикатор демо и инлайн-фотографии data:
    await waitFor(
      () => doc.querySelector(".v-hero h1") && doc.querySelector(".v-demo-bar"),
      "первичный рендер главной страницы и демо-панели",
    );

    assert.match(
      doc.querySelector(".v-demo-bar").textContent || "",
      /Демо/i,
      "Должен отображаться индикатор демо-режима",
    );
    assert.match(
      doc.querySelector(".v-hero h1").textContent || "",
      /Интернет-магазин/,
      "Должен отображаться заголовок главной страницы",
    );
    assertAllImagesInlined(doc, "Главная страница", 15);

    // 2. Переход в галерею /themes
    const galleryNavLink = findByText(doc, ".v-head nav a", "Шаблоны");
    click(win, galleryNavLink);

    await waitFor(
      () =>
        (doc.querySelector(".v-intro h1")?.textContent || "").includes("Шаблоны магазинов") &&
        doc.querySelectorAll(".v-shelf > button").length === 5,
      "переход в галерею всех пяти шаблонов",
    );

    assertAllImagesInlined(doc, "Галерея /themes", 25);

    // 3. Открытие и закрытие модалок всех пяти тем + переключение на телефон
    for (const theme of ALL_THEMES) {
      const cardBtn = doc.querySelector(
        `button[aria-label="Посмотреть шаблон ${theme.name}"]`,
      );
      assert.ok(cardBtn, `Кнопка карточки темы «${theme.name}» должна быть в галерее`);
      click(win, cardBtn);

      const dialog = await waitFor(
        () => doc.querySelector(`dialog.v-preview[open][aria-label="Шаблон ${theme.name}"]`),
        `открытие модалки темы «${theme.name}»`,
      );

      assertAllImagesInlined(dialog, `Модалка темы «${theme.name}» (десктоп)`, 5);

      const desktopBtn = dialog.querySelector('button[aria-label="Компьютер"]');
      const phoneBtn = dialog.querySelector('button[aria-label="Телефон"]');
      assert.ok(desktopBtn && phoneBtn, `Переключатели вида в модалке «${theme.name}»`);
      assert.equal(desktopBtn.getAttribute("aria-pressed"), "true");
      assert.equal(dialog.querySelector(".sample.sf-mobile"), null);

      click(win, phoneBtn);
      await waitFor(
        () =>
          phoneBtn.getAttribute("aria-pressed") === "true" &&
          dialog.querySelector(`.sample.sf-mobile[data-theme="${theme.code}"]`),
        `переключение темы «${theme.name}» на мобильную примерку`,
      );

      const stageBox = dialog.querySelector(".v-preview-stage > div");
      assert.ok(
        stageBox && /375/.test(stageBox.getAttribute("style") || ""),
        `Ширина мобильной сцены темы «${theme.name}» должна быть 375px`,
      );
      assertAllImagesInlined(dialog, `Модалка темы «${theme.name}» (телефон)`, 5);

      const closeBtn = dialog.querySelector('button[aria-label="Закрыть"]');
      click(win, closeBtn);

      await waitFor(
        () => doc.querySelector("dialog.v-preview") === null,
        `закрытие модалки темы «${theme.name}»`,
      );
    }

    // 4. Страница тарифов /pricing и калькулятор
    const pricingLink = findByText(doc, ".v-head nav a", "Тарифы");
    click(win, pricingLink);

    await waitFor(
      () =>
        (doc.querySelector(".v-intro h1")?.textContent || "").includes("Тарифы") &&
        doc.querySelectorAll(".v-rates article").length === 4,
      "переход на страницу тарифов",
    );

    for (const planName of ["Старт", "Базовый", "Рост", "Бизнес"]) {
      assert.ok(
        (doc.querySelector(".v-rates")?.textContent || "").includes(planName),
        `На странице тарифов должен быть тариф «${planName}»`,
      );
    }

    const annualBtn = findByText(doc, ".v-switch button", "За год");
    click(win, annualBtn);
    await waitFor(
      () =>
        annualBtn.getAttribute("aria-pressed") === "true" &&
        (doc.querySelector(".v-rates")?.textContent || "").includes("одним платежом"),
      "переключение тарифов на годовую оплату",
    );

    const calcOutput = doc.querySelector(".v-calc output");
    const calcRange = doc.querySelector('.v-calc input[type="range"]');
    assert.ok(calcOutput && calcRange, "Калькулятор выгоды должен присутствовать");
    const initialCalcText = calcOutput.textContent;
    setControlValue(win, calcRange, "1500000");
    await waitFor(
      () => calcOutput.textContent !== initialCalcText,
      "пересчёт калькулятора расходов",
    );

    // 5. Два шага локального пробного онбординга
    const tryPlanLink = findByText(doc, ".v-rates a", "Попробовать");
    click(win, tryPlanLink);

    await waitFor(
      () =>
        doc.querySelector("main.setup") &&
        (doc.querySelector(".setup-progress")?.textContent || "").includes("Шаг 1 из 2"),
      "открытие шага 1 пробного онбординга",
    );

    assertAllImagesInlined(doc.querySelector("main.setup"), "Онбординг шаг 1", 5);

    const step1Inputs = doc.querySelectorAll(".entry-fields input");
    assert.equal(step1Inputs.length, 3, "На шаге 1 должно быть 3 текстовых поля магазина");
    const [nameInput, slugInput, cityInput] = step1Inputs;
    const sourceSelect = doc.querySelector(".entry-fields select");

    setControlValue(win, nameInput, "Северный Берег");
    await waitFor(
      () => (slugInput.value || "").length >= 2,
      "автогенерация адреса магазина из названия",
    );
    setControlValue(win, slugInput, "sever-bereg");
    setControlValue(win, cityInput, "Санкт-Петербург");
    setControlValue(win, sourceSelect, "ozon");

    const step1Submit = doc.querySelector('.setup-controls button[type="submit"]');
    click(win, step1Submit);

    await waitFor(
      () => (doc.querySelector(".setup-progress")?.textContent || "").includes("Шаг 2 из 2"),
      "переход ко 2 шагу онбординга",
    );

    const optionButtons = Array.from(doc.querySelectorAll(".setup-options button"));
    assert.equal(optionButtons.length, 5, "На шаге 2 должны быть все 5 шаблонов");
    assertAllImagesInlined(doc.querySelector("main.setup"), "Онбординг шаг 2", 10);

    const atelierOption = optionButtons.find((btn) =>
      (btn.textContent || "").includes("Ателье"),
    );
    click(win, atelierOption);
    await waitFor(
      () =>
        atelierOption.getAttribute("aria-pressed") === "true" &&
        doc.querySelector('main.setup aside .sample[data-theme="klassika"]'),
      "выбор шаблона «Ателье» на шаге 2 онбординга",
    );

    const step2Submit = doc.querySelector('.setup-controls button[type="submit"]');
    click(win, step2Submit);

    // 6. Демо-студия созданной пробной витрины и ручная смена оформления
    await waitFor(
      () =>
        doc.querySelector(".v-demo-studio") &&
        (doc.querySelector(".v-demo-card h1")?.textContent || "").includes("Северный Берег"),
      "переход в демо-студию созданной пробной витрины",
    );

    assert.ok(
      (doc.querySelector(".v-demo-meta")?.textContent || "").includes("sever-bereg.vitrina.ru"),
      "В студии должен отображаться выбранный домен витрины",
    );
    assert.ok(
      doc.querySelector('.v-demo-stage-canvas .sample[data-theme="klassika"]'),
      "Созданная витрина должна открыться с выбранной темой «Ателье»",
    );
    assertAllImagesInlined(doc.querySelector(".v-demo-studio"), "Демо-студия", 5);

    // Проверка мобильной примерки и ручного переключения темы в демо-студии
    const studioPhoneBtn = doc.querySelector('button[aria-label="Мобильная примерка"]');
    click(win, studioPhoneBtn);
    await waitFor(
      () => doc.querySelector('.v-demo-stage-canvas .sample.sf-mobile[data-theme="klassika"]'),
      "переключение демо-студии в мобильный вид",
    );

    const signalPill = findByText(doc, ".v-demo-theme-pills button", "Сигнал");
    click(win, signalPill);
    await waitFor(
      () =>
        signalPill.getAttribute("aria-pressed") === "true" &&
        doc.querySelector('.v-demo-stage-canvas .sample[data-theme="techno"]'),
      "ручное переключение созданной витрины на тему «Сигнал»",
    );

    // 7. ЯВНЫЙ ТЕСТ: повторный выбор темы из галереи после создания витрины
    // и проверка, что параметр ?theme=... в адресе НЕ сбрасывает последующий ручной выбор в демо-студии
    const backToGalleryLink = findByText(doc, ".v-demo-studio a", "Галерея шаблонов");
    click(win, backToGalleryLink);

    await waitFor(
      () => doc.querySelectorAll(".v-shelf > button").length === 5,
      "возврат в галерею шаблонов после создания витрины",
    );

    click(win, doc.querySelector('button[aria-label="Посмотреть шаблон Роса"]'));
    const rosaDialog = await waitFor(
      () => doc.querySelector('dialog.v-preview[open][aria-label="Шаблон Роса"]'),
      "открытие модалки «Роса» для существующей витрины",
    );

    const applyFromGalleryLink = findByText(rosaDialog, "footer a", "Открыть в кабинете");
    assert.ok(
      applyFromGalleryLink &&
        (applyFromGalleryLink.getAttribute("href") || "").includes("theme=botanika"),
      "Ссылка в модалке должна вести в кабинет с параметром ?theme=botanika",
    );
    click(win, applyFromGalleryLink);

    await waitFor(
      () =>
        doc.querySelector(".v-demo-studio") &&
        doc.querySelector('.v-demo-stage-canvas .sample[data-theme="botanika"]'),
      "применение темы «Роса» (botanika) при переходе из галереи",
    );

    // Теперь вручную меняем тему прямо в демо-студии (пока мы пришли по ссылке с ?theme=botanika)
    const ritmPill = findByText(doc, ".v-demo-theme-pills button", "Ритм");
    click(win, ritmPill);
    await flushEffects(5);

    assert.equal(
      ritmPill.getAttribute("aria-pressed"),
      "true",
      "Ручной выбор «Ритм» в демо-студии не должен сбрасываться параметром theme из адреса",
    );
    assert.ok(
      doc.querySelector('.v-demo-stage-canvas .sample[data-theme="urban"]'),
      "Сцена демо-студии должна оставаться на теме «Ритм» (urban) после стабилизации эффектов",
    );
    assert.match(
      doc.querySelector(".v-demo-url")?.textContent || "",
      /шаблон «Ритм»/,
      "Строка адреса предпросмотра должна показывать «Ритм», а не возвращаться к «Роса»",
    );

    // Дополнительно меняем название витрины и выбираем ещё одну тему вручную («Форма»),
    // убеждаясь, что ни одно обновление состояния не откатывает тему к старому ?theme=botanika
    const studioNameInput = doc.querySelector('.v-demo-control-group input[type="text"]');
    setControlValue(win, studioNameInput, "Северный Берег Студия");
    const formaPill = findByText(doc, ".v-demo-theme-pills button", "Форма");
    click(win, formaPill);
    await flushEffects(5);

    assert.equal(formaPill.getAttribute("aria-pressed"), "true");
    assert.ok(
      doc.querySelector('.v-demo-stage-canvas .sample[data-theme="sever"]'),
      "Ручной выбор темы «Форма» должен сохраняться после редактирования названия витрины",
    );

    // Повторный заход в галерею за той же темой «Роса» должен снова корректно её применить,
    // и снова позволить вручную переключить на другую тему без отката
    click(win, findByText(doc, ".v-demo-studio a", "Галерея шаблонов"));
    await waitFor(
      () => doc.querySelectorAll(".v-shelf > button").length === 5,
      "повторный возврат в галерею шаблонов",
    );
    click(win, doc.querySelector('button[aria-label="Посмотреть шаблон Роса"]'));
    const rosaDialogAgain = await waitFor(
      () => doc.querySelector('dialog.v-preview[open][aria-label="Шаблон Роса"]'),
      "повторное открытие модалки «Роса»",
    );
    click(win, findByText(rosaDialogAgain, "footer a", "Открыть в кабинете"));
    await waitFor(
      () => doc.querySelector('.v-demo-stage-canvas .sample[data-theme="botanika"]'),
      "повторное применение темы «Роса» из галереи",
    );

    const atelierPill = findByText(doc, ".v-demo-theme-pills button", "Ателье");
    click(win, atelierPill);
    await flushEffects(5);
    assert.equal(
      atelierPill.getAttribute("aria-pressed"),
      "true",
      "Повторный ручной выбор «Ателье» после второго перехода из галереи должен сохраняться",
    );
    assert.ok(doc.querySelector('.v-demo-stage-canvas .sample[data-theme="klassika"]'));

    // 8. Клик по логотипу ведёт на главную страницу
    const logoLink = doc.querySelector(".v-demo-studio-head a.v-logo");
    click(win, logoLink);
    await waitFor(
      () => doc.querySelector(".v-hero h1"),
      "возврат на главную страницу по клику на логотип",
    );

    assert.deepEqual(networkAttempts, [], "За время сценария не должно быть сетевых запросов");
    assert.deepEqual(
      pageErrors.map((e) => e.message),
      [],
      "Не должно возникать непойманных ошибок выполнения в jsdom",
    );
  } finally {
    dom.window.close();
  }
});
