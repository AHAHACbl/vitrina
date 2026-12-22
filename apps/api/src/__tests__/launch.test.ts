import { test } from "node:test";
import assert from "node:assert/strict";
import { buildApp } from "../app.js";
import { getDb, customers } from "@vitrina/db";
import { getDefaultThemeConfig, type ThemeConfig } from "@vitrina/shared";

process.env["VITRINA_TEST"] = "1";
delete process.env["FIRST_USER_SUPER_ADMIN"];
const origin = "http://localhost:3000";

test("Интеграционный API-сценарий публикации тем и запуска закрытой витрины", async (t) => {
  const app = await buildApp({ databaseUrl: "memory://", logger: false });
  t.after(() => app.close());

  const registerUser = async (email: string, fullName: string) => {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      headers: { origin },
      payload: {
        email,
        fullName,
        password: "Testing123456!",
      },
    });
    assert.equal(res.statusCode, 201, res.body);
    assert.equal(res.json().user.platformRole, "merchant");
    assert.equal(res.json().accessToken, undefined);
    assert.equal(res.json().refreshToken, undefined);
    assert.ok(res.cookies.length >= 2);
    assert.ok(res.cookies.every((c) => c.httpOnly));
    const userCookie = res.cookies
      .map((c) => c.name + "=" + c.value)
      .join("; ");
    return { res, cookie: userCookie, headers: { origin, cookie: userCookie } };
  };

  const { cookie, headers } = await registerUser(
    "owner@example.org",
    "Ирина Соколова",
  );
  const outsider = await registerUser(
    "outsider@example.org",
    "Павел Сторонний",
  );

  const denied = await app.inject({
    method: "GET",
    url: "/api/auth/me",
    headers: { origin: "http://sample.localhost:3000", cookie },
  });
  assert.equal(denied.statusCode, 403);

  // 1. Создать закрытый магазин на тарифе starter с базовой темой sever
  const store = await app.inject({
    method: "POST",
    url: "/api/stores",
    headers,
    payload: {
      name: "Студия",
      slug: "studio",
      planCode: "starter",
      themeCode: "sever",
      catalogSource: "ozon",
      city: "Москва",
      privateStore: true,
    },
  });
  assert.equal(store.statusCode, 201, store.body);
  const {
    store: { id, settings },
    theme,
  } = store.json();
  assert.equal(settings.catalogSource, "ozon");
  assert.equal(settings.privateStore, true);
  assert.equal(theme.themeCode, "sever");
  assert.equal(theme.isPublished, true);

  const getChecklist = async (reqHeaders: Record<string, string> = headers) => {
    const analyticsRes = await app.inject({
      method: "GET",
      url: `/api/stores/${id}/analytics`,
      headers: reqHeaders,
    });
    assert.equal(analyticsRes.statusCode, 200, analyticsRes.body);
    return analyticsRes.json().onboardingChecklist as {
      hasCustomizedTheme: boolean;
      completedCount: number;
    };
  };

  // Автоматически созданная при старте магазина тема ещё не засчитывает шаг настройки
  assert.equal((await getChecklist()).hasCustomizedTheme, false);

  const url = "/api/storefront/studio";
  const storefrontSuffixes = [
    "",
    "/products",
    "/cart",
    "/feed.yml",
    "/sitemap.xml",
  ] as const;

  for (const suffix of storefrontSuffixes) {
    const guest = await app.inject({ url: url + suffix });
    assert.equal(guest.statusCode, 404, suffix);
  }
  assert.equal(
    (await app.inject({ url, headers: outsider.headers })).statusCode,
    404,
  );
  assert.equal(
    (
      await app.inject({
        url: `/api/stores/${id}/themes`,
        headers: outsider.headers,
      })
    ).statusCode,
    403,
  );

  const preview = await app.inject({ url, headers });
  assert.equal(preview.statusCode, 200, preview.body);
  assert.equal(preview.json().theme.themeCode, "sever");
  assert.equal(preview.json().theme.customCss, null);

  // Сохранение черновика первой темы без публикации не меняет превью и не засчитывает чек-лист
  const initialDraftConfig: ThemeConfig = structuredClone(theme.draftConfig);
  initialDraftConfig.sections.push({
    type: "newsletter_signup",
    id: "subscribe-draft-1",
    enabled: true,
    settings: {
      heading: "Черновик рассылки",
      subheading: "Не опубликовано",
      placeholder: "Ваш e-mail",
      buttonText: "Подписаться",
    },
  });
  const firstDraftRes = await app.inject({
    method: "PUT",
    url: `/api/stores/${id}/themes/${theme.id}`,
    headers,
    payload: {
      config: initialDraftConfig,
      customCss: ".draft-only { color: #123456; }",
      publish: false,
    },
  });
  assert.equal(firstDraftRes.statusCode, 200, firstDraftRes.body);
  const before = (await app.inject({ url, headers })).json();
  assert.equal(before.theme.customCss, preview.json().theme.customCss);
  assert.ok(
    !before.theme.config.sections.some(
      (s: { id: string }) => s.id === "subscribe-draft-1",
    ),
  );
  assert.equal((await getChecklist()).hasCustomizedTheme, false);

  // Ограничения тарифа starter: темы techno (basic+) и botanika (grow+), а также 2-й сотрудник недоступны (402)
  for (const restrictedTheme of ["techno", "botanika"] as const) {
    const deniedTheme = await app.inject({
      method: "POST",
      url: `/api/stores/${id}/themes`,
      headers,
      payload: { themeCode: restrictedTheme, publish: false },
    });
    assert.equal(deniedTheme.statusCode, 402, deniedTheme.body);
    assert.equal(deniedTheme.json().code, "PAYMENT_REQUIRED");
  }
  const deniedStaffOnStarter = await app.inject({
    method: "POST",
    url: `/api/stores/${id}/staff/invite`,
    headers,
    payload: { email: "manager@example.org", role: "manager" },
  });
  assert.equal(deniedStaffOnStarter.statusCode, 402, deniedStaffOnStarter.body);
  assert.equal(deniedStaffOnStarter.json().code, "PAYMENT_REQUIRED");

  // 2. Установить вторую доступную на starter тему (klassika) БЕЗ публикации
  const installSecond = await app.inject({
    method: "POST",
    url: `/api/stores/${id}/themes`,
    headers,
    payload: { themeCode: "klassika", publish: false },
  });
  assert.equal(installSecond.statusCode, 201, installSecond.body);
  const secondTheme = installSecond.json().theme;
  assert.equal(secondTheme.themeCode, "klassika");
  assert.equal(secondTheme.isPublished, false);
  assert.equal(secondTheme.publishedConfig, null);
  assert.equal(secondTheme.customCss, null);
  assert.equal(secondTheme.publishedCss, null);

  // Установка неопубликованной темы НЕ засчитывает шаг настройки витрины в чек-листе
  assert.equal((await getChecklist()).hasCustomizedTheme, false);

  const customCss = ".sf-item { color: #553388; }";
  const publishedKlassikaConfig: ThemeConfig = structuredClone(
    secondTheme.draftConfig,
  );
  publishedKlassikaConfig.header.logoText = "Студия Ателье";
  publishedKlassikaConfig.sections.push({
    type: "newsletter_signup",
    id: "subscribe",
    enabled: true,
    settings: {
      heading: "Новости",
      subheading: "Рассылка",
      placeholder: "Ваш e-mail",
      buttonText: "Подписаться",
    },
  });

  const secondThemePath = `/api/stores/${id}/themes/${secondTheme.id}`;
  const saveSecondDraft = await app.inject({
    method: "PUT",
    url: secondThemePath,
    headers,
    payload: {
      config: publishedKlassikaConfig,
      customCss,
      publish: false,
    },
  });
  assert.equal(saveSecondDraft.statusCode, 200, saveSecondDraft.body);
  assert.equal((await getChecklist()).hasCustomizedTheme, false);

  // На витрине в превью по-прежнему активна первая тема sever без CSS и без секции subscribe
  const previewBeforeSecondPub = (await app.inject({ url, headers })).json();
  assert.equal(previewBeforeSecondPub.theme.themeCode, "sever");
  assert.equal(previewBeforeSecondPub.theme.customCss, null);
  assert.ok(
    !previewBeforeSecondPub.theme.config.sections.some(
      (s: { id: string }) => s.id === "subscribe",
    ),
  );

  // Повышаем тариф до basic (до 3 сотрудников, доступна тема techno, но botanika по-прежнему 402) для проверки ролей
  const upgradeBasic = await app.inject({
    method: "POST",
    url: `/api/stores/${id}/billing/change-plan`,
    headers,
    payload: { planCode: "basic", instantSandboxPay: true },
  });
  assert.equal(upgradeBasic.statusCode, 201, upgradeBasic.body);

  const stillDeniedGrowTheme = await app.inject({
    method: "POST",
    url: `/api/stores/${id}/themes`,
    headers,
    payload: { themeCode: "botanika", publish: false },
  });
  assert.equal(stillDeniedGrowTheme.statusCode, 402, stillDeniedGrowTheme.body);

  const installTechnoDraft = await app.inject({
    method: "POST",
    url: `/api/stores/${id}/themes`,
    headers,
    payload: { themeCode: "techno", publish: false },
  });
  assert.equal(installTechnoDraft.statusCode, 201, installTechnoDraft.body);
  assert.equal((await getChecklist()).hasCustomizedTheme, false);

  // Приглашаем manager и admin, проверяем разграничение прав ролей
  const managerUser = await registerUser(
    "manager@example.org",
    "Максим Менеджер",
  );
  const adminUser = await registerUser(
    "admin@example.org",
    "Анна Администратор",
  );

  for (const [email, role, memberHeaders] of [
    ["manager@example.org", "manager", managerUser.headers],
    ["admin@example.org", "admin", adminUser.headers],
  ] as const) {
    const inviteRes = await app.inject({
      method: "POST",
      url: `/api/stores/${id}/staff/invite`,
      headers,
      payload: { email, role },
    });
    assert.equal(inviteRes.statusCode, 201, inviteRes.body);
    const acceptRes = await app.inject({
      method: "POST",
      url: `/api/invitations/${inviteRes.json().token}/accept`,
      headers: memberHeaders,
    });
    assert.equal(acceptRes.statusCode, 200, acceptRes.body);
  }

  // Manager видит превью закрытого магазина, список тем и аналитику, но не может менять/публиковать/сбрасывать темы или открывать магазин
  assert.equal(
    (await app.inject({ url, headers: managerUser.headers })).statusCode,
    200,
  );
  assert.equal(
    (
      await app.inject({
        url: `/api/stores/${id}/themes`,
        headers: managerUser.headers,
      })
    ).statusCode,
    200,
  );
  assert.equal(
    (await getChecklist(managerUser.headers)).hasCustomizedTheme,
    false,
  );
  assert.equal(
    (
      await app.inject({
        method: "POST",
        url: `/api/stores/${id}/themes`,
        headers: managerUser.headers,
        payload: { themeCode: "klassika", publish: false },
      })
    ).statusCode,
    403,
  );
  assert.equal(
    (
      await app.inject({
        method: "PUT",
        url: secondThemePath,
        headers: managerUser.headers,
        payload: { config: publishedKlassikaConfig, publish: false },
      })
    ).statusCode,
    403,
  );
  assert.equal(
    (
      await app.inject({
        method: "POST",
        url: secondThemePath + "/publish",
        headers: managerUser.headers,
      })
    ).statusCode,
    403,
  );
  assert.equal(
    (
      await app.inject({
        method: "POST",
        url: secondThemePath + "/reset",
        headers: managerUser.headers,
        payload: { target: "default" },
      })
    ).statusCode,
    403,
  );
  assert.equal(
    (
      await app.inject({
        method: "PATCH",
        url: `/api/stores/${id}`,
        headers: managerUser.headers,
        payload: { settings: { privateStore: false } },
      })
    ).statusCode,
    403,
  );

  // 3. Опубликовать вторую тему БЕЗ открытия магазина (ролью admin)
  const pub = await app.inject({
    method: "POST",
    url: secondThemePath + "/publish",
    headers: adminUser.headers,
  });
  assert.equal(pub.statusCode, 200, pub.body);
  assert.equal(pub.json().theme.isPublished, true);
  assert.equal(pub.json().theme.publishedCss, customCss);

  // После реальной публикации шаг настройки витрины в чек-листе засчитан
  assert.equal((await getChecklist()).hasCustomizedTheme, true);

  // Магазин всё ещё закрыт для гостей и сторонних мерчантов, но команда в превью уже видит новую тему и CSS
  assert.equal((await app.inject({ url })).statusCode, 404);
  assert.equal(
    (await app.inject({ url, headers: outsider.headers })).statusCode,
    404,
  );
  const closedTeamPreview = (
    await app.inject({ url, headers: managerUser.headers })
  ).json();
  assert.equal(closedTeamPreview.store.settings.privateStore, true);
  assert.equal(closedTeamPreview.theme.themeCode, "klassika");
  assert.equal(closedTeamPreview.theme.config.header.logoText, "Студия Ателье");
  assert.equal(closedTeamPreview.theme.customCss, customCss);

  // 4. Открыть магазин — посетитель видит только опубликованную конфигурацию и CSS
  const open = await app.inject({
    method: "PATCH",
    url: `/api/stores/${id}`,
    headers,
    payload: { settings: { privateStore: false } },
  });
  assert.equal(open.statusCode, 200, open.body);
  assert.equal(open.json().store.settings.privateStore, false);

  const publicView = await app.inject({ url });
  assert.equal(publicView.statusCode, 200, publicView.body);
  const publicBody = publicView.json();
  assert.equal(publicBody.theme.themeCode, "klassika");
  assert.equal(publicBody.theme.config.header.logoText, "Студия Ателье");
  assert.ok(
    publicBody.theme.config.sections.some(
      (s: { id: string }) => s.id === "subscribe",
    ),
  );
  assert.equal(publicBody.theme.customCss, customCss);
  assert.equal(publicBody.store.settings.catalogSource, undefined);

  const subscribe = (consent: boolean) =>
    app.inject({
      method: "POST",
      url: url + "/newsletter",
      payload: { email: "reader@example.org", consent },
    });
  assert.equal((await subscribe(false)).statusCode, 400);
  for (let i = 0; i < 2; i++) {
    const result = await subscribe(true);
    assert.equal(result.statusCode, 202, result.body);
  }
  const rows = await (await getDb()).select().from(customers);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0]?.tags, ["Заявка на подписку"]);
  assert.equal(rows[0]?.acceptsMarketing, false);

  // 5. Второй черновик на опубликованной теме НЕ меняет вид у гостей
  const secondDraftConfig: ThemeConfig = structuredClone(
    publishedKlassikaConfig,
  );
  secondDraftConfig.header.logoText = "Неопубликованный черновик №2";
  secondDraftConfig.sections.push({
    type: "custom_html",
    id: "draft-html-2",
    enabled: true,
    settings: {
      title: "Черновик",
      html: "<p>Только в редакторе</p>",
      fullWidth: false,
    },
  });
  const secondDraftCss = ".sf-item { color: #ff2200; }";

  const saveDraft2 = await app.inject({
    method: "PUT",
    url: secondThemePath,
    headers,
    payload: {
      config: secondDraftConfig,
      customCss: secondDraftCss,
      publish: false,
    },
  });
  assert.equal(saveDraft2.statusCode, 200, saveDraft2.body);
  assert.equal(
    saveDraft2.json().theme.draftConfig.header.logoText,
    "Неопубликованный черновик №2",
  );
  assert.equal(saveDraft2.json().theme.customCss, secondDraftCss);

  const guestDuringDraft2 = (await app.inject({ url })).json();
  assert.equal(
    guestDuringDraft2.theme.config.header.logoText,
    "Студия Ателье",
  );
  assert.ok(
    !guestDuringDraft2.theme.config.sections.some(
      (s: { id: string }) => s.id === "draft-html-2",
    ),
  );
  assert.equal(guestDuringDraft2.theme.customCss, customCss);

  // 6. Оба способа сброса: откат к опубликованной (target: "published") и к заводским (target: "default")
  const resetToPublished = await app.inject({
    method: "POST",
    url: secondThemePath + "/reset",
    headers,
    payload: { target: "published" },
  });
  assert.equal(resetToPublished.statusCode, 200, resetToPublished.body);
  assert.deepEqual(
    resetToPublished.json().theme.draftConfig,
    publishedKlassikaConfig,
  );
  assert.equal(resetToPublished.json().theme.customCss, customCss);
  assert.equal(resetToPublished.json().theme.publishedCss, customCss);

  // Снова меняем черновик и проверяем сброс к заводским настройкам (target: "default")
  const dirtyAgain = await app.inject({
    method: "PUT",
    url: secondThemePath,
    headers,
    payload: {
      config: secondDraftConfig,
      customCss: ".sf-item { color: #00aa55; }",
      publish: false,
    },
  });
  assert.equal(dirtyAgain.statusCode, 200, dirtyAgain.body);

  const resetToDefault = await app.inject({
    method: "POST",
    url: secondThemePath + "/reset",
    headers: adminUser.headers,
    payload: { target: "default" },
  });
  assert.equal(resetToDefault.statusCode, 200, resetToDefault.body);
  const expectedFactoryKlassika = getDefaultThemeConfig("klassika", "Студия");
  assert.deepEqual(
    resetToDefault.json().theme.draftConfig,
    expectedFactoryKlassika,
  );
  // В черновике CSS очищен (null) и не забрал publishedCss, а опубликованный CSS на витрине сохранён
  assert.equal(resetToDefault.json().theme.customCss, null);
  assert.equal(resetToDefault.json().theme.publishedCss, customCss);
  assert.deepEqual(
    resetToDefault.json().theme.publishedConfig,
    publishedKlassikaConfig,
  );

  const guestAfterFactoryDraftReset = (await app.inject({ url })).json();
  assert.equal(
    guestAfterFactoryDraftReset.theme.config.header.logoText,
    "Студия Ателье",
  );
  assert.equal(guestAfterFactoryDraftReset.theme.customCss, customCss);

  // Повторный откат к опубликованной версии после заводского сброса черновика возвращает и конфиг, и CSS
  const restorePublishedAgain = await app.inject({
    method: "POST",
    url: secondThemePath + "/reset",
    headers,
    payload: { target: "published" },
  });
  assert.equal(
    restorePublishedAgain.statusCode,
    200,
    restorePublishedAgain.body,
  );
  assert.deepEqual(
    restorePublishedAgain.json().theme.draftConfig,
    publishedKlassikaConfig,
  );
  assert.equal(restorePublishedAgain.json().theme.customCss, customCss);

  // 7. Публикация с явным удалением CSS
  const publishWithoutCss = await app.inject({
    method: "PUT",
    url: secondThemePath,
    headers,
    payload: {
      config: publishedKlassikaConfig,
      customCss: null,
      publish: true,
    },
  });
  assert.equal(publishWithoutCss.statusCode, 200, publishWithoutCss.body);
  assert.equal(publishWithoutCss.json().theme.customCss, null);
  assert.equal(publishWithoutCss.json().theme.publishedCss, null);

  const guestAfterCssRemoval = (await app.inject({ url })).json();
  assert.equal(
    guestAfterCssRemoval.theme.config.header.logoText,
    "Студия Ателье",
  );
  assert.equal(guestAfterCssRemoval.theme.customCss, null);

  // 8. Повторное закрытие магазина
  assert.equal(
    (
      await app.inject({
        method: "PATCH",
        url: `/api/stores/${id}`,
        headers: managerUser.headers,
        payload: { settings: { privateStore: true } },
      })
    ).statusCode,
    403,
  );

  const closeAgain = await app.inject({
    method: "PATCH",
    url: `/api/stores/${id}`,
    headers: adminUser.headers,
    payload: { settings: { privateStore: true } },
  });
  assert.equal(closeAgain.statusCode, 200, closeAgain.body);
  assert.equal(closeAgain.json().store.settings.privateStore, true);

  for (const suffix of storefrontSuffixes) {
    const guestClosed = await app.inject({ url: url + suffix });
    assert.equal(guestClosed.statusCode, 404, suffix);
  }
  assert.equal(
    (await app.inject({ url, headers: outsider.headers })).statusCode,
    404,
  );
  assert.equal((await app.inject({ url, headers })).statusCode, 200);
  assert.equal(
    (await app.inject({ url, headers: managerUser.headers })).statusCode,
    200,
  );

  const logout = await app.inject({
    method: "POST",
    url: "/api/auth/logout",
    headers,
  });
  assert.equal(logout.statusCode, 200, logout.body);
  assert.equal(
    (await app.inject({ url: "/api/auth/me", headers })).statusCode,
    401,
  );
});
