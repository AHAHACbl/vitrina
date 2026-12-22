import dns from "node:dns/promises";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  and,
  asc,
  auditLogs,
  count,
  deliveryProviderConfigs,
  desc,
  eq,
  getDb,
  gt,
  inArray,
  ne,
  orders,
  paymentProviderConfigs,
  products,
  storeInvitations,
  storeMembers,
  storeMenus,
  storePages,
  stores,
  storeThemes,
  subscriptions,
  users,
  webhooks,
  type StoreRow,
  type StoreThemeRow,
  type SubscriptionRow,
  type VitrinaDb,
  type WebhookRow,
} from "@vitrina/db";
import {
  calculatePlanPriceKopecks,
  createPageSchema,
  createStoreSchema,
  createWebhookSchema,
  DELIVERY_PROVIDERS_CATALOG,
  generateSecureToken,
  getDefaultThemeConfig,
  inviteStaffSchema,
  isThemeAllowedForPlan,
  maskSecret,
  paginationQuerySchema,
  PAYMENT_PROVIDERS_CATALOG,
  PLANS,
  sha256Hex,
  slugifyRu,
  THEME_CATALOG,
  THEME_CATALOG_LIST,
  themeCodeSchema,
  TRIAL_DAYS,
  updateMenuSchema,
  updatePageSchema,
  updateStoreSchema,
  updateThemeConfigSchema,
  uuidSchema,
  WEBHOOK_EVENTS,
  type DeliveryProviderCode,
  type PaymentProviderCode,
  type PlanCode,
  type ThemeCode,
} from "@vitrina/shared";
import {
  enforcePlanQuota,
  getClientIp,
  recordAuditLog,
  requireAuth,
  requireStoreAccess,
} from "../../lib/auth.js";
import { getEnv } from "../../lib/env.js";
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
  parseBody,
  paymentRequired,
} from "../../lib/errors.js";
import { deliverWebhookNow } from "../../lib/webhooks.js";
import { assertSafeOutboundUrl } from "../../lib/url-safety.js";

type DbExecutor = Pick<VitrinaDb, "select" | "insert" | "update" | "delete">;

export interface ProvisionStoreParams {
  privateStore?: boolean;
  catalogSource?: "manual" | "file" | "ozon" | "wildberries";
  ownerId: string;
  name: string;
  slug?: string;
  description?: string;
  city?: string;
  contactEmail?: string;
  contactPhone?: string;
  themeCode?: ThemeCode;
  planCode?: PlanCode;
}

export interface ProvisionedStoreResult {
  store: StoreRow;
  subscription: SubscriptionRow;
  theme: StoreThemeRow;
}

const DEFAULT_DELIVERY_PROVIDERS: readonly DeliveryProviderCode[] = [
  "ozon_delivery",
  "cdek",
  "yandex_delivery",
  "boxberry",
  "fivepost",
  "russian_post",
  "custom_pickup",
];

const DEFAULT_PAYMENT_PROVIDERS: readonly {
  code: PaymentProviderCode;
  sortOrder: number;
  fiscalProvider: "yookassa_54fz" | "none";
}[] = [
  { code: "vitrina_pay", sortOrder: 1, fiscalProvider: "yookassa_54fz" },
  { code: "sbp", sortOrder: 2, fiscalProvider: "yookassa_54fz" },
  { code: "cod", sortOrder: 3, fiscalProvider: "none" },
];

async function resolveUniqueStoreSlug(
  db: DbExecutor,
  name: string,
  requestedSlug?: string,
): Promise<string> {
  if (requestedSlug) {
    const clean = requestedSlug.trim().toLowerCase();
    if (clean.length > 63 || ["app", "www", "api"].includes(clean))
      throw badRequest("Выберите другой поддомен длиной до 63 символов.");
    const [existing] = await db
      .select({ id: stores.id })
      .from(stores)
      .where(eq(stores.slug, clean))
      .limit(1);
    if (existing) {
      throw conflict(
        `Поддомен «${clean}» уже занят. Укажите другой адрес магазина.`,
      );
    }
    return clean;
  }

  let base = slugifyRu(name, 60);
  if (base.length < 2 || ["app", "www", "api"].includes(base)) {
    base = "magazin";
  }

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const [existing] = await db
      .select({ id: stores.id })
      .from(stores)
      .where(eq(stores.slug, candidate))
      .limit(1);
    if (!existing) {
      return candidate;
    }
  }

  return `${base.slice(0, 48)}-${Date.now().toString(36)}`;
}

function deriveOrderPrefix(slug: string): string {
  const letters = slug.replace(/[^a-z0-9]/gi, "").toUpperCase();
  if (letters.length >= 2) {
    return letters.slice(0, 3);
  }
  return "VT";
}

function buildDefaultPages(storeName: string, city: string) {
  return [
    {
      slug: "dostavka-i-oplata",
      title: "Доставка и оплата",
      seoTitle: `Доставка и оплата — ${storeName}`,
      seoDescription: `Условия доставки по России и способы оплаты в магазине ${storeName}.`,
      bodyMarkdown: [
        `# Доставка и оплата в ${storeName}`,
        "",
        "## Службы доставки по всей России",
        "- **Ozon Доставка** — выдача в 55 000+ ПВЗ и постаматах по всей РФ.",
        "- **СДЭК** — пункты выдачи с примеркой и курьерская доставка до двери.",
        "- **Яндекс Доставка** — быстрая доставка в ПВЗ Яндекс Маркета и курьером.",
        "- **Boxberry и 5Post** — удобное получение рядом с домом.",
        "- **Почта России** — доставка в любой населённый пункт страны.",
        `- **Самовывоз** — бесплатное получение в г. ${city}.`,
        "",
        "## Способы оплаты",
        "- **Витрина Pay** — банковские карты Мир, Visa, Mastercard, SberPay, T-Pay.",
        "- **СБП (Система быстрых платежей)** — мгновенная оплата по QR-коду.",
        "- **Оплата при получении** — наличными или картой в ПВЗ / курьеру.",
        "",
        "На каждую онлайн-покупку автоматически формируется и отправляется электронный чек по 54-ФЗ.",
      ].join("\n"),
    },
    {
      slug: "vozvrat",
      title: "Обмен и возврат",
      seoTitle: `Обмен и возврат — ${storeName}`,
      seoDescription: `Правила обмена и возврата товаров надлежащего и ненадлежащего качества в ${storeName}.`,
      bodyMarkdown: [
        `# Обмен и возврат в ${storeName}`,
        "",
        "Вы можете вернуть или обменять товар надлежащего качества в течение **14 календарных дней** с момента получения заказа при сохранении товарного вида, бирок и потребительских свойств (в соответствии с Законом РФ «О защите прав потребителей»).",
        "",
        "## Как оформить возврат",
        "1. Напишите нам на контактный e-mail или в Telegram поддержки с номером заказа.",
        "2. Передайте посылку в ближайший пункт СДЭК, Ozon или Почты России по согласованной накладной.",
        "3. Денежные средства возвращаются на ту же банковскую карту или счёт СБП в течение 3–5 рабочих дней после проверки товара.",
      ].join("\n"),
    },
    {
      slug: "o-nas",
      title: "О магазине",
      seoTitle: `О магазине ${storeName}`,
      seoDescription: `История бренда и преимущества официального интернет-магазина ${storeName}.`,
      bodyMarkdown: [
        `# О магазине ${storeName}`,
        "",
        `Добро пожаловать в официальный интернет-магазин **${storeName}**! Мы работаем из г. ${city} и отправляем заказы по всей России.`,
        "",
        "Покупая напрямую на нашем сайте, вы получаете официальную гарантию, актуальное наличие со склада, персональные промокоды и прямую поддержку нашей команды.",
      ].join("\n"),
    },
    {
      slug: "politika-konfidentsialnosti",
      title: "Политика конфиденциальности",
      seoTitle: `Политика конфиденциальности — ${storeName}`,
      seoDescription: `Порядок обработки персональных данных покупателей ${storeName} в соответствии с 152-ФЗ.`,
      bodyMarkdown: [
        `# Политика обработки персональных данных (${storeName})`,
        "",
        "Настоящая политика составлена в соответствии с требованиями Федерального закона от 27.07.2006 № 152-ФЗ «О персональных данных».",
        "",
        "## Какие данные мы обрабатываем",
        "- Фамилия, имя, отчество получателя;",
        "- Номер телефона и адрес электронной почты (для уведомлений и отправки чеков 54-ФЗ);",
        "- Адрес доставки или выбранный пункт выдачи заказов.",
        "",
        "Мы не передаём персональные данные третьим лицам, за исключением служб доставки и платёжных провайдеров строго в объёме, необходимом для исполнения вашего заказа.",
      ].join("\n"),
    },
    {
      slug: "oferta",
      title: "Публичная оферта",
      seoTitle: `Публичная оферта — ${storeName}`,
      seoDescription: `Договор публичной оферты интернет-магазина ${storeName}.`,
      bodyMarkdown: [
        `# Договор публичной оферты (${storeName})`,
        "",
        `Настоящий документ является официальным предложением (публичной офертой) интернет-магазина **${storeName}** заключить договор розничной купли-продажи дистанционным способом.`,
        "",
        "## Основные положения",
        "- Акцептом оферты считается оформление и подтверждение заказа на сайте магазина.",
        "- Цены на товары указаны в российских рублях (₽).",
        "- Продавец обязуется передать товар в службу доставки в согласованные сроки и предоставить фискальный чек в соответствии с 54-ФЗ.",
      ].join("\n"),
    },
  ];
}

function buildDefaultMenus() {
  return [
    {
      location: "header" as const,
      title: "Главное меню",
      items: [
        {
          id: "hdr-catalog",
          label: "Каталог",
          url: "/catalog",
          openInNewTab: false,
        },
        {
          id: "hdr-delivery",
          label: "Доставка и оплата",
          url: "/pages/dostavka-i-oplata",
          openInNewTab: false,
        },
        {
          id: "hdr-about",
          label: "О нас",
          url: "/pages/o-nas",
          openInNewTab: false,
        },
        {
          id: "hdr-track",
          label: "Отследить заказ",
          url: "/track",
          openInNewTab: false,
        },
      ],
    },
    {
      location: "footer_shop" as const,
      title: "Покупателям",
      items: [
        {
          id: "fs-catalog",
          label: "Весь каталог",
          url: "/catalog",
          openInNewTab: false,
        },
        {
          id: "fs-delivery",
          label: "Доставка и оплата",
          url: "/pages/dostavka-i-oplata",
          openInNewTab: false,
        },
        {
          id: "fs-returns",
          label: "Обмен и возврат",
          url: "/pages/vozvrat",
          openInNewTab: false,
        },
        {
          id: "fs-track",
          label: "Статус заказа",
          url: "/track",
          openInNewTab: false,
        },
      ],
    },
    {
      location: "footer_info" as const,
      title: "Информация",
      items: [
        {
          id: "fi-about",
          label: "О магазине",
          url: "/pages/o-nas",
          openInNewTab: false,
        },
        {
          id: "fi-oferta",
          label: "Публичная оферта",
          url: "/pages/oferta",
          openInNewTab: false,
        },
        {
          id: "fi-privacy",
          label: "Политика конфиденциальности",
          url: "/pages/politika-konfidentsialnosti",
          openInNewTab: false,
        },
      ],
    },
  ];
}

/**
 * Atomically provisions a complete store: store record, owner membership, 14-day trial
 * subscription, published theme, default Russian static pages, header/footer menus,
 * sandbox delivery providers, and default payment providers.
 */
export async function provisionStore(
  db: DbExecutor,
  params: ProvisionStoreParams,
): Promise<ProvisionedStoreResult> {
  const planCode: PlanCode = params.planCode ?? "starter";
  const themeCode: ThemeCode = params.themeCode ?? "sever";
  const city = params.city?.trim() || "Москва";

  if (!isThemeAllowedForPlan(themeCode, planCode)) {
    const themeMeta = THEME_CATALOG[themeCode];
    const planMeta = PLANS[planCode];
    throw paymentRequired(
      `Тема «${themeMeta.name}» недоступна на тарифе «${planMeta.name}». Выберите тему из вашего тарифа или повысьте план.`,
      { themeCode, planCode, minPlan: themeMeta.minPlan },
    );
  }

  const slug = await resolveUniqueStoreSlug(db, params.name, params.slug);
  const now = new Date();
  const trialEndsAt = new Date(
    now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000,
  );

  const [store] = await db
    .insert(stores)
    .values({
      ownerId: params.ownerId,
      name: params.name.trim(),
      slug,
      description: params.description?.trim() ?? null,
      city,
      contactEmail: params.contactEmail?.trim() ?? null,
      contactPhone: params.contactPhone?.trim() ?? null,
      orderPrefix: deriveOrderPrefix(slug),
      status: "active",
      settings: {
        privateStore: params.privateStore ?? false,
        catalogSource: params.catalogSource ?? "manual",
        freeShippingThresholdKopecks: 500_000,
        minOrderKopecks: 0,
        enableReviews: true,
        enablePromoCodes: true,
      },
    })
    .returning();

  if (!store) {
    throw new Error("Не удалось создать магазин в базе данных.");
  }

  await db.insert(storeMembers).values({
    storeId: store.id,
    userId: params.ownerId,
    role: "owner",
    permissions: ["*"],
  });

  const [subscription] = await db
    .insert(subscriptions)
    .values({
      storeId: store.id,
      planCode,
      billingCycle: "monthly",
      status: "trialing",
      priceKopecks: calculatePlanPriceKopecks(planCode, "monthly"),
      trialEndsAt,
      currentPeriodStart: now,
      currentPeriodEnd: trialEndsAt,
      cancelAtPeriodEnd: false,
      autoRenew: true,
    })
    .returning();

  if (!subscription) {
    throw new Error("Не удалось создать пробную подписку.");
  }

  const defaultThemeConfig = getDefaultThemeConfig(themeCode, store.name);
  const [theme] = await db
    .insert(storeThemes)
    .values({
      storeId: store.id,
      themeCode,
      name: THEME_CATALOG[themeCode].name,
      isPublished: true,
      draftConfig: defaultThemeConfig,
      publishedConfig: defaultThemeConfig,
      publishedAt: now,
    })
    .returning();

  if (!theme) {
    throw new Error("Не удалось установить тему витрины.");
  }

  const defaultPages = buildDefaultPages(store.name, city);
  await db.insert(storePages).values(
    defaultPages.map((page) => ({
      storeId: store.id,
      slug: page.slug,
      title: page.title,
      bodyMarkdown: page.bodyMarkdown,
      seoTitle: page.seoTitle,
      seoDescription: page.seoDescription,
      isPublished: true,
    })),
  );

  const defaultMenus = buildDefaultMenus();
  await db.insert(storeMenus).values(
    defaultMenus.map((menu) => ({
      storeId: store.id,
      location: menu.location,
      title: menu.title,
      items: menu.items,
    })),
  );

  await db.insert(deliveryProviderConfigs).values(
    DEFAULT_DELIVERY_PROVIDERS.map((providerCode) => {
      const meta = DELIVERY_PROVIDERS_CATALOG[providerCode];
      return {
        storeId: store.id,
        providerCode,
        displayName: meta.shortName,
        isEnabled: true,
        isSandbox: providerCode !== "custom_pickup",
        senderCity: city,
        handlingFeeKopecks: 0,
        etaOffsetDays: 0,
        settings: {
          enabledModes: [...meta.supportedModes],
          ...(providerCode === "custom_pickup"
            ? {
                pickupAddress: `г. ${city}, пункт самовывоза «${store.name}»`,
                pickupHours: "Ежедневно с 10:00 до 21:00",
              }
            : {}),
        },
      };
    }),
  );

  await db.insert(paymentProviderConfigs).values(
    DEFAULT_PAYMENT_PROVIDERS.map((item) => {
      const meta = PAYMENT_PROVIDERS_CATALOG[item.code];
      return {
        storeId: store.id,
        providerCode: item.code,
        displayName: meta.shortName,
        isEnabled: true,
        isSandbox: meta.supportsSandbox,
        fiscalProvider: item.fiscalProvider,
        taxSystem: "usn_income" as const,
        defaultVatCode: 1 as const,
        sortOrder: item.sortOrder,
        settings: {},
      };
    }),
  );

  return { store, subscription, theme };
}

function maskWebhookRow(hook: WebhookRow) {
  return {
    id: hook.id,
    storeId: hook.storeId,
    url: hook.url,
    events: hook.events,
    secretMask: maskSecret(hook.secret),
    isActive: hook.isActive,
    lastDeliveredAt: hook.lastDeliveredAt,
    lastStatusCode: hook.lastStatusCode,
    failureCount: hook.failureCount,
    createdAt: hook.createdAt,
    updatedAt: hook.updatedAt,
  };
}

function normalizeOptionalString(
  val: string | null | undefined,
): string | null | undefined {
  if (val === undefined) {
    return undefined;
  }
  if (val === null) {
    return null;
  }
  const trimmed = val.trim();
  return trimmed.length === 0 ? null : trimmed;
}

const installThemeSchema = z.object({
  themeCode: themeCodeSchema,
  name: z.string().trim().min(1).max(120).optional(),
  publish: z.boolean().default(false),
});

const resetThemeSchema = z.object({
  target: z.enum(["published", "default"]).optional(),
});

const verifyDomainBodySchema = z
  .object({
    domain: z
      .string()
      .trim()
      .toLowerCase()
      .regex(
        /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/,
        "Укажите корректное доменное имя, например shop.brand.ru",
      )
      .optional(),
  })
  .optional();

const updateStaffMemberSchema = z.object({
  role: z.enum(["admin", "manager", "fulfillment", "analyst"]).optional(),
  permissions: z.array(z.string().trim().min(1).max(64)).max(50).optional(),
});

const updateMenusPayloadSchema = z.union([
  updateMenuSchema,
  z.object({
    menus: z.array(updateMenuSchema).min(1).max(3),
  }),
]);

const auditLogsQuerySchema = paginationQuerySchema.extend({
  action: z.string().trim().max(120).optional(),
  entityType: z.string().trim().max(64).optional(),
});

function assertActiveSubscriptionForTheme(
  subscription: SubscriptionRow | null,
  themeCode: ThemeCode,
  action: "install" | "update" | "publish",
): void {
  if (
    subscription &&
    subscription.status !== "active" &&
    subscription.status !== "trialing"
  ) {
    throw paymentRequired(
      subscription.status === "past_due"
        ? "Подписка магазина просрочена. Оплатите счёт в разделе «Биллинг», чтобы устанавливать или публиковать темы."
        : "Подписка магазина отменена. Активируйте тариф в разделе «Биллинг», чтобы устанавливать или публиковать темы.",
      {
        quota: "themes",
        subscriptionStatus: subscription.status,
        planCode: subscription.planCode,
      },
    );
  }

  const planCode: PlanCode = subscription?.planCode ?? "starter";
  if (!isThemeAllowedForPlan(themeCode, planCode)) {
    const meta = THEME_CATALOG[themeCode];
    const message =
      action === "publish"
        ? `Для публикации темы «${meta.name}» требуется тариф «${PLANS[meta.minPlan].name}» или выше.`
        : action === "install"
          ? `Тема «${meta.name}» доступна начиная с тарифа «${PLANS[meta.minPlan].name}». Обновите тариф в разделе «Биллинг».`
          : `Тема «${meta.name}» недоступна на текущем тарифе «${PLANS[planCode].name}».`;
    throw paymentRequired(message, {
      themeCode,
      currentPlan: planCode,
      requiredPlan: meta.minPlan,
    });
  }
}

export async function registerStoreRoutes(app: FastifyInstance): Promise<void> {
  // --------------------------------------------------------------------------
  // Internal Caddy On-Demand TLS domain verification
  // GET /api/internal/domains/verify?domain=example.ru
  // --------------------------------------------------------------------------
  app.get("/api/internal/domains/verify", async (request, reply) => {
    const query = request.query as { domain?: string };
    const rawDomain = (query.domain ?? "").trim().toLowerCase();
    const domain = rawDomain.replace(/:\d+$/, "");

    if (!domain) {
      return reply.status(400).send({
        allowed: false,
        error: "Параметр domain обязателен.",
      });
    }

    const platformDomain = getEnv().platformDomain;

    if (
      domain === platformDomain ||
      domain === `www.${platformDomain}` ||
      domain === "localhost"
    ) {
      return reply.status(200).send({
        allowed: true,
        reason: "platform_domain",
        domain,
      });
    }

    const db = await getDb();

    // Check <slug>.<platformDomain>
    const suffix = `.${platformDomain}`;
    if (domain.endsWith(suffix)) {
      const subdomain = domain.slice(0, -suffix.length);
      if (subdomain.length > 0 && !subdomain.includes(".")) {
        const [store] = await db
          .select({ id: stores.id, slug: stores.slug, status: stores.status })
          .from(stores)
          .where(
            and(eq(stores.slug, subdomain), ne(stores.status, "suspended")),
          )
          .limit(1);

        if (store) {
          return reply.status(200).send({
            allowed: true,
            reason: "store_subdomain",
            storeId: store.id,
            slug: store.slug,
            domain,
          });
        }
      }
    }

    // Check verified customDomain
    const [customStore] = await db
      .select({ id: stores.id, slug: stores.slug, status: stores.status })
      .from(stores)
      .where(
        and(
          eq(stores.customDomain, domain),
          eq(stores.customDomainVerified, true),
          ne(stores.status, "suspended"),
        ),
      )
      .limit(1);

    if (customStore) {
      return reply.status(200).send({
        allowed: true,
        reason: "custom_domain",
        storeId: customStore.id,
        slug: customStore.slug,
        domain,
      });
    }

    return reply.status(404).send({
      allowed: false,
      error: "Домен не зарегистрирован или не подтверждён в системе Витрина.",
      domain,
    });
  });

  // --------------------------------------------------------------------------
  // Stores CRUD
  // --------------------------------------------------------------------------
  app.get("/api/stores", async (request) => {
    const auth = await requireAuth(request);
    const query = request.query as { all?: string };
    const db = await getDb();

    if (auth.platformRole === "super_admin" && query.all === "true") {
      const allStores = await db
        .select()
        .from(stores)
        .orderBy(desc(stores.createdAt));
      const storeIds = allStores.map((s) => s.id);
      const subs =
        storeIds.length > 0
          ? await db
              .select()
              .from(subscriptions)
              .where(inArray(subscriptions.storeId, storeIds))
          : [];
      const subMap = new Map(subs.map((s) => [s.storeId, s]));

      return {
        items: allStores.map((store) => {
          const sub = subMap.get(store.id) ?? null;
          return {
            store,
            membershipRole: "super_admin" as const,
            subscription: sub
              ? {
                  id: sub.id,
                  planCode: sub.planCode,
                  planName: PLANS[sub.planCode].name,
                  billingCycle: sub.billingCycle,
                  status: sub.status,
                  priceKopecks: sub.priceKopecks,
                  trialEndsAt: sub.trialEndsAt,
                  currentPeriodEnd: sub.currentPeriodEnd,
                }
              : null,
          };
        }),
      };
    }

    const memberships = await db
      .select({
        role: storeMembers.role,
        store: stores,
      })
      .from(storeMembers)
      .innerJoin(stores, eq(storeMembers.storeId, stores.id))
      .where(eq(storeMembers.userId, auth.userId))
      .orderBy(desc(stores.createdAt));

    const storeIds = memberships.map((m) => m.store.id);
    const subs =
      storeIds.length > 0
        ? await db
            .select()
            .from(subscriptions)
            .where(inArray(subscriptions.storeId, storeIds))
        : [];
    const subMap = new Map(subs.map((s) => [s.storeId, s]));

    return {
      items: memberships.map((m) => {
        const sub = subMap.get(m.store.id) ?? null;
        return {
          store: m.store,
          membershipRole: m.role,
          subscription: sub
            ? {
                id: sub.id,
                planCode: sub.planCode,
                planName: PLANS[sub.planCode].name,
                billingCycle: sub.billingCycle,
                status: sub.status,
                priceKopecks: sub.priceKopecks,
                trialEndsAt: sub.trialEndsAt,
                currentPeriodEnd: sub.currentPeriodEnd,
              }
            : null,
        };
      }),
    };
  });

  app.post("/api/stores", async (request, reply) => {
    const auth = await requireAuth(request);
    const input = parseBody(createStoreSchema, request.body);
    const db = await getDb();

    // Enforce maxStores quota if user already owns at least one store
    const existingOwned = await db
      .select({ id: stores.id })
      .from(stores)
      .where(eq(stores.ownerId, auth.userId))
      .limit(1);

    if (existingOwned[0]) {
      await enforcePlanQuota(existingOwned[0].id, "stores", 1);
    }

    const provisioned = await db.transaction(async (tx) => {
      return provisionStore(tx, {
        ownerId: auth.userId,
        name: input.name,
        slug: input.slug,
        description: input.description,
        city: input.city,
        privateStore: input.privateStore,
        catalogSource: input.catalogSource,
        contactEmail: input.contactEmail ?? auth.email,
        contactPhone: input.contactPhone,
        themeCode: input.themeCode,
        planCode: input.planCode,
      });
    });

    await recordAuditLog({
      storeId: provisioned.store.id,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "store.created",
      entityType: "store",
      entityId: provisioned.store.id,
      metadata: {
        slug: provisioned.store.slug,
        planCode: provisioned.subscription.planCode,
        themeCode: provisioned.theme.themeCode,
      },
      ipAddress: getClientIp(request),
    });

    return reply.status(201).send(provisioned);
  });

  app.get("/api/stores/:storeId", async (request) => {
    const { storeId } = request.params as { storeId: string };
    const { access } = await requireStoreAccess(request, storeId);
    const db = await getDb();

    const [activeTheme] = await db
      .select()
      .from(storeThemes)
      .where(
        and(
          eq(storeThemes.storeId, storeId),
          eq(storeThemes.isPublished, true),
        ),
      )
      .limit(1);

    const [[productsCountRow], [ordersCountRow], [staffCountRow]] =
      await Promise.all([
        db
          .select({ total: count() })
          .from(products)
          .where(eq(products.storeId, storeId)),
        db
          .select({ total: count() })
          .from(orders)
          .where(eq(orders.storeId, storeId)),
        db
          .select({ total: count() })
          .from(storeMembers)
          .where(eq(storeMembers.storeId, storeId)),
      ]);

    const plan = PLANS[access.subscription?.planCode ?? "starter"];

    return {
      store: access.store,
      membershipRole: access.membershipRole,
      subscription: access.subscription
        ? {
            ...access.subscription,
            encryptedPaymentToken: undefined,
          }
        : null,
      plan,
      activeTheme: activeTheme ?? null,
      stats: {
        productsCount: Number(productsCountRow?.total ?? 0),
        ordersCount: Number(ordersCountRow?.total ?? 0),
        staffCount: Number(staffCountRow?.total ?? 0),
      },
    };
  });

  app.patch("/api/stores/:storeId", async (request) => {
    const { storeId } = request.params as { storeId: string };
    const { auth, access } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    const input = parseBody(updateStoreSchema, request.body);
    const db = await getDb();

    const updateValues: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (input.name !== undefined) updateValues["name"] = input.name;
    if (input.description !== undefined)
      updateValues["description"] = normalizeOptionalString(input.description);
    if (input.logoUrl !== undefined)
      updateValues["logoUrl"] = normalizeOptionalString(input.logoUrl);
    if (input.faviconUrl !== undefined)
      updateValues["faviconUrl"] = normalizeOptionalString(input.faviconUrl);
    if (input.contactEmail !== undefined)
      updateValues["contactEmail"] = normalizeOptionalString(
        input.contactEmail,
      );
    if (input.contactPhone !== undefined)
      updateValues["contactPhone"] = normalizeOptionalString(
        input.contactPhone,
      );
    if (input.supportTelegram !== undefined)
      updateValues["supportTelegram"] = normalizeOptionalString(
        input.supportTelegram,
      );
    if (input.city !== undefined) updateValues["city"] = input.city;
    if (input.orderPrefix !== undefined)
      updateValues["orderPrefix"] = input.orderPrefix.toUpperCase();

    // Legal entity details
    if (input.legalName !== undefined)
      updateValues["legalName"] = normalizeOptionalString(input.legalName);
    if (input.inn !== undefined)
      updateValues["inn"] = normalizeOptionalString(input.inn);
    if (input.ogrn !== undefined)
      updateValues["ogrn"] = normalizeOptionalString(input.ogrn);
    if (input.kpp !== undefined)
      updateValues["kpp"] = normalizeOptionalString(input.kpp);
    if (input.legalAddress !== undefined)
      updateValues["legalAddress"] = normalizeOptionalString(
        input.legalAddress,
      );
    if (input.bankName !== undefined)
      updateValues["bankName"] = normalizeOptionalString(input.bankName);
    if (input.bik !== undefined)
      updateValues["bik"] = normalizeOptionalString(input.bik);
    if (input.checkingAccount !== undefined)
      updateValues["checkingAccount"] = normalizeOptionalString(
        input.checkingAccount,
      );
    if (input.taxSystem !== undefined)
      updateValues["taxSystem"] = input.taxSystem;
    if (input.defaultVatCode !== undefined)
      updateValues["defaultVatCode"] = input.defaultVatCode;

    if (input.settings !== undefined) {
      updateValues["settings"] = {
        ...access.store.settings,
        ...input.settings,
      };
    }

    if (input.customDomain !== undefined) {
      if (input.customDomain === null) {
        updateValues["customDomain"] = null;
        updateValues["customDomainVerified"] = false;
      } else {
        const plan = PLANS[access.subscription?.planCode ?? "starter"];
        if (!plan.quotas.customDomainAllowed) {
          throw paymentRequired(
            `Подключение собственного домена недоступно на тарифе «${plan.name}».`,
          );
        }
        const normalizedDomain = input.customDomain.trim().toLowerCase();
        const [taken] = await db
          .select({ id: stores.id })
          .from(stores)
          .where(
            and(
              eq(stores.customDomain, normalizedDomain),
              ne(stores.id, storeId),
            ),
          )
          .limit(1);
        if (taken) {
          throw conflict(
            `Домен «${normalizedDomain}» уже подключён к другому магазину.`,
          );
        }
        updateValues["customDomain"] = normalizedDomain;
        if (normalizedDomain !== access.store.customDomain) {
          updateValues["customDomainVerified"] = false;
        }
      }
    }

    const [updated] = await db
      .update(stores)
      .set(updateValues)
      .where(eq(stores.id, storeId))
      .returning();

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "store.updated",
      entityType: "store",
      entityId: storeId,
      metadata: { updatedFields: Object.keys(input) },
      ipAddress: getClientIp(request),
    });

    return { store: updated };
  });

  app.post("/api/stores/:storeId/domain/verify", async (request) => {
    const { storeId } = request.params as { storeId: string };
    const { auth, access } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    const body = parseBody(verifyDomainBodySchema, request.body);
    const db = await getDb();

    const targetDomain = (body?.domain ?? access.store.customDomain ?? "")
      .trim()
      .toLowerCase();

    if (!targetDomain) {
      throw badRequest(
        "Сначала укажите пользовательский домен в настройках магазина или передайте его в запросе.",
      );
    }

    const [taken] = await db
      .select({ id: stores.id })
      .from(stores)
      .where(and(eq(stores.customDomain, targetDomain), ne(stores.id, storeId)))
      .limit(1);

    if (taken) {
      throw conflict(
        `Домен «${targetDomain}» уже используется другим магазином.`,
      );
    }

    const platformDomain = getEnv().platformDomain;
    const expectedCname = `${access.store.slug}.${platformDomain}`;

    let cnameRecords: string[] = [];
    let aRecords: string[] = [];
    let dnsMatched = false;

    try {
      const lookupPromise = Promise.allSettled([
        dns.resolveCname(targetDomain),
        dns.resolve4(targetDomain),
      ]);
      const timeoutPromise = new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), 2_000),
      );
      const settled = await Promise.race([lookupPromise, timeoutPromise]);
      if (Array.isArray(settled)) {
        const [cnameRes, aRes] = settled;
        if (cnameRes?.status === "fulfilled") {
          cnameRecords = cnameRes.value.map((r) => r.toLowerCase());
          if (
            cnameRecords.some(
              (r) =>
                r === expectedCname ||
                r.endsWith(`.${platformDomain}`) ||
                r === platformDomain,
            )
          ) {
            dnsMatched = true;
          }
        }
        if (aRes?.status === "fulfilled") {
          aRecords = aRes.value;
          if (aRecords.length > 0) {
            dnsMatched = true;
          }
        }
      }
    } catch {
      // Best-effort DNS inspection; strict mode handled below
    }

    if (process.env["VERIFY_DNS_STRICT"] === "true" && !dnsMatched) {
      throw badRequest(
        `DNS-запись для «${targetDomain}» ещё не указывает на «${expectedCname}». Добавьте CNAME-запись у регистратора и повторите проверку.`,
        { expectedCname, cnameRecords, aRecords },
      );
    }

    const [updated] = await db
      .update(stores)
      .set({
        customDomain: targetDomain,
        customDomainVerified: true,
        updatedAt: new Date(),
      })
      .where(eq(stores.id, storeId))
      .returning();

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "store.domain_verified",
      entityType: "store",
      entityId: storeId,
      metadata: {
        domain: targetDomain,
        expectedCname,
        dnsMatched,
      },
      ipAddress: getClientIp(request),
    });

    return {
      verified: true,
      domain: targetDomain,
      expectedCname,
      dnsMatched,
      cnameRecords,
      aRecords,
      tlsStatus: "active",
      store: updated,
    };
  });

  // --------------------------------------------------------------------------
  // Themes
  // --------------------------------------------------------------------------
  app.get("/api/stores/:storeId/themes", async (request) => {
    const { storeId } = request.params as { storeId: string };
    const { access } = await requireStoreAccess(request, storeId);
    const db = await getDb();

    const installed = await db
      .select()
      .from(storeThemes)
      .where(eq(storeThemes.storeId, storeId))
      .orderBy(desc(storeThemes.isPublished), asc(storeThemes.createdAt));

    const currentPlanCode: PlanCode =
      access.subscription?.planCode ?? "starter";
    const isSubActive =
      !access.subscription ||
      access.subscription.status === "active" ||
      access.subscription.status === "trialing";
    const installedCodes = new Set(installed.map((item) => item.themeCode));

    const catalog = THEME_CATALOG_LIST.map((entry) => ({
      code: entry.code,
      name: entry.name,
      tagline: entry.tagline,
      description: entry.description,
      recommendedNiches: entry.recommendedNiches,
      minPlan: entry.minPlan,
      minPlanName: PLANS[entry.minPlan].name,
      previewImageUrl: entry.previewImageUrl,
      previewPalette: entry.previewPalette,
      availableOnPlan:
        isSubActive && isThemeAllowedForPlan(entry.code, currentPlanCode),
      installed: installedCodes.has(entry.code),
    }));

    return {
      themes: installed,
      catalog,
      currentPlanCode,
    };
  });

  app.post("/api/stores/:storeId/themes", async (request, reply) => {
    const { storeId } = request.params as { storeId: string };
    const { auth, access } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    const input = parseBody(installThemeSchema, request.body);
    assertActiveSubscriptionForTheme(
      access.subscription,
      input.themeCode,
      input.publish ? "publish" : "install",
    );

    const db = await getDb();
    const config = getDefaultThemeConfig(input.themeCode, access.store.name);
    const themeName = input.name ?? THEME_CATALOG[input.themeCode].name;
    const now = new Date();

    const created = await db.transaction(async (tx) => {
      if (input.publish) {
        await tx
          .update(storeThemes)
          .set({ isPublished: false, updatedAt: now })
          .where(eq(storeThemes.storeId, storeId));
      }

      const [row] = await tx
        .insert(storeThemes)
        .values({
          storeId,
          themeCode: input.themeCode,
          name: themeName,
          isPublished: input.publish,
          draftConfig: config,
          publishedConfig: input.publish ? config : null,
          publishedAt: input.publish ? now : null,
        })
        .returning();

      return row;
    });

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "theme.installed",
      entityType: "store_theme",
      entityId: created?.id ?? null,
      metadata: { themeCode: input.themeCode, publish: input.publish },
      ipAddress: getClientIp(request),
    });

    return reply.status(201).send({ theme: created });
  });

  app.get("/api/stores/:storeId/themes/:themeId", async (request) => {
    const { storeId, themeId } = request.params as {
      storeId: string;
      themeId: string;
    };
    await requireStoreAccess(request, storeId);
    if (!uuidSchema.safeParse(themeId).success) {
      throw badRequest("Некорректный идентификатор темы.");
    }

    const db = await getDb();
    const [theme] = await db
      .select()
      .from(storeThemes)
      .where(and(eq(storeThemes.id, themeId), eq(storeThemes.storeId, storeId)))
      .limit(1);

    if (!theme) {
      throw notFound("Тема не найдена.");
    }

    return {
      theme,
      catalogMeta: THEME_CATALOG[theme.themeCode],
    };
  });

  app.put("/api/stores/:storeId/themes/:themeId", async (request) => {
    const { storeId, themeId } = request.params as {
      storeId: string;
      themeId: string;
    };
    const { auth, access } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    if (!uuidSchema.safeParse(themeId).success) {
      throw badRequest("Некорректный идентификатор темы.");
    }

    const input = parseBody(updateThemeConfigSchema, request.body);
    const db = await getDb();

    const [existing] = await db
      .select()
      .from(storeThemes)
      .where(and(eq(storeThemes.id, themeId), eq(storeThemes.storeId, storeId)))
      .limit(1);

    if (!existing) {
      throw notFound("Тема не найдена.");
    }

    const nextThemeCode = input.themeCode ?? input.config.themeCode;
    if (
      nextThemeCode !== input.config.themeCode ||
      nextThemeCode !== existing.themeCode
    )
      throw badRequest("Для смены шаблона установите его отдельной темой.");
    assertActiveSubscriptionForTheme(
      access.subscription,
      nextThemeCode,
      input.publish ? "publish" : "update",
    );

    const now = new Date();
    const updated = await db.transaction(async (tx) => {
      if (input.publish) {
        await tx
          .update(storeThemes)
          .set({ isPublished: false, updatedAt: now })
          .where(
            and(eq(storeThemes.storeId, storeId), ne(storeThemes.id, themeId)),
          );
      }

      const nextCustomCss =
        input.customCss === undefined
          ? undefined
          : input.customCss === null || input.customCss.trim().length === 0
            ? null
            : input.customCss;

      const [row] = await tx
        .update(storeThemes)
        .set({
          themeCode: nextThemeCode,
          name: input.name ?? existing.name,
          draftConfig: input.config,
          ...(nextCustomCss !== undefined
            ? { customCss: nextCustomCss }
            : {}),
          ...(input.publish
            ? {
                isPublished: true,
                publishedConfig: input.config,
                publishedCss:
                  nextCustomCss === undefined
                    ? existing.customCss
                    : nextCustomCss,
                publishedAt: now,
              }
            : {}),
          updatedAt: now,
        })
        .where(
          and(eq(storeThemes.id, themeId), eq(storeThemes.storeId, storeId)),
        )
        .returning();

      return row;
    });

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: input.publish ? "theme.saved_and_published" : "theme.draft_saved",
      entityType: "store_theme",
      entityId: themeId,
      metadata: { themeCode: nextThemeCode, publish: input.publish },
      ipAddress: getClientIp(request),
    });

    return { theme: updated };
  });

  app.post("/api/stores/:storeId/themes/:themeId/publish", async (request) => {
    const { storeId, themeId } = request.params as {
      storeId: string;
      themeId: string;
    };
    const { auth, access } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    if (!uuidSchema.safeParse(themeId).success) {
      throw badRequest("Некорректный идентификатор темы.");
    }

    const db = await getDb();
    const [existing] = await db
      .select()
      .from(storeThemes)
      .where(and(eq(storeThemes.id, themeId), eq(storeThemes.storeId, storeId)))
      .limit(1);

    if (!existing) {
      throw notFound("Тема не найдена.");
    }

    assertActiveSubscriptionForTheme(
      access.subscription,
      existing.themeCode,
      "publish",
    );

    const now = new Date();
    const published = await db.transaction(async (tx) => {
      await tx
        .update(storeThemes)
        .set({ isPublished: false, updatedAt: now })
        .where(
          and(eq(storeThemes.storeId, storeId), ne(storeThemes.id, themeId)),
        );

      const [row] = await tx
        .update(storeThemes)
        .set({
          isPublished: true,
          publishedConfig: existing.draftConfig,
          publishedCss: existing.customCss,
          publishedAt: now,
          updatedAt: now,
        })
        .where(
          and(eq(storeThemes.id, themeId), eq(storeThemes.storeId, storeId)),
        )
        .returning();

      return row;
    });

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "theme.published",
      entityType: "store_theme",
      entityId: themeId,
      metadata: { themeCode: existing.themeCode },
      ipAddress: getClientIp(request),
    });

    return { theme: published };
  });

  app.post("/api/stores/:storeId/themes/:themeId/reset", async (request) => {
    const { storeId, themeId } = request.params as {
      storeId: string;
      themeId: string;
    };
    const { auth, access } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    if (!uuidSchema.safeParse(themeId).success) {
      throw badRequest("Некорректный идентификатор темы.");
    }

    const input = parseBody(resetThemeSchema, request.body ?? {});
    const db = await getDb();

    const [existing] = await db
      .select()
      .from(storeThemes)
      .where(and(eq(storeThemes.id, themeId), eq(storeThemes.storeId, storeId)))
      .limit(1);

    if (!existing) {
      throw notFound("Тема не найдена.");
    }

    assertActiveSubscriptionForTheme(
      access.subscription,
      existing.themeCode,
      "update",
    );

    const usePublished =
      input.target !== "default" && existing.publishedConfig !== null;

    const nextDraft = usePublished
      ? existing.publishedConfig!
      : getDefaultThemeConfig(existing.themeCode, access.store.name);
    const nextCss = usePublished ? existing.publishedCss : null;

    const [updated] = await db
      .update(storeThemes)
      .set({
        draftConfig: nextDraft,
        customCss: nextCss,
        updatedAt: new Date(),
      })
      .where(and(eq(storeThemes.id, themeId), eq(storeThemes.storeId, storeId)))
      .returning();

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "theme.reset",
      entityType: "store_theme",
      entityId: themeId,
      metadata: { target: usePublished ? "published" : "default" },
      ipAddress: getClientIp(request),
    });

    return { theme: updated };
  });

  // --------------------------------------------------------------------------
  // Pages & Menus
  // --------------------------------------------------------------------------
  app.get("/api/stores/:storeId/pages", async (request) => {
    const { storeId } = request.params as { storeId: string };
    await requireStoreAccess(request, storeId);
    const db = await getDb();

    const items = await db
      .select()
      .from(storePages)
      .where(eq(storePages.storeId, storeId))
      .orderBy(asc(storePages.createdAt));

    return { items };
  });

  app.post("/api/stores/:storeId/pages", async (request, reply) => {
    const { storeId } = request.params as { storeId: string };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    const input = parseBody(createPageSchema, request.body);
    const db = await getDb();

    const [dup] = await db
      .select({ id: storePages.id })
      .from(storePages)
      .where(
        and(eq(storePages.storeId, storeId), eq(storePages.slug, input.slug)),
      )
      .limit(1);

    if (dup) {
      throw conflict(`Страница с адресом «${input.slug}» уже существует.`);
    }

    const [page] = await db
      .insert(storePages)
      .values({
        storeId,
        slug: input.slug,
        title: input.title,
        bodyMarkdown: input.bodyMarkdown,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
        isPublished: input.isPublished,
      })
      .returning();

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "page.created",
      entityType: "store_page",
      entityId: page?.id ?? null,
      metadata: { slug: input.slug },
      ipAddress: getClientIp(request),
    });

    return reply.status(201).send({ page });
  });

  app.patch("/api/stores/:storeId/pages/:pageId", async (request) => {
    const { storeId, pageId } = request.params as {
      storeId: string;
      pageId: string;
    };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    if (!uuidSchema.safeParse(pageId).success) {
      throw badRequest("Некорректный идентификатор страницы.");
    }

    const input = parseBody(updatePageSchema, request.body);
    const db = await getDb();

    const [existing] = await db
      .select()
      .from(storePages)
      .where(and(eq(storePages.id, pageId), eq(storePages.storeId, storeId)))
      .limit(1);

    if (!existing) {
      throw notFound("Страница не найдена.");
    }

    if (input.slug && input.slug !== existing.slug) {
      const [dup] = await db
        .select({ id: storePages.id })
        .from(storePages)
        .where(
          and(
            eq(storePages.storeId, storeId),
            eq(storePages.slug, input.slug),
            ne(storePages.id, pageId),
          ),
        )
        .limit(1);
      if (dup) {
        throw conflict(`Страница с адресом «${input.slug}» уже существует.`);
      }
    }

    const [updated] = await db
      .update(storePages)
      .set({
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.bodyMarkdown !== undefined
          ? { bodyMarkdown: input.bodyMarkdown }
          : {}),
        ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
        ...(input.seoDescription !== undefined
          ? { seoDescription: input.seoDescription }
          : {}),
        ...(input.isPublished !== undefined
          ? { isPublished: input.isPublished }
          : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(storePages.id, pageId), eq(storePages.storeId, storeId)))
      .returning();

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "page.updated",
      entityType: "store_page",
      entityId: pageId,
      metadata: { slug: updated?.slug },
      ipAddress: getClientIp(request),
    });

    return { page: updated };
  });

  app.delete("/api/stores/:storeId/pages/:pageId", async (request) => {
    const { storeId, pageId } = request.params as {
      storeId: string;
      pageId: string;
    };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    if (!uuidSchema.safeParse(pageId).success) {
      throw badRequest("Некорректный идентификатор страницы.");
    }

    const db = await getDb();
    const [deleted] = await db
      .delete(storePages)
      .where(and(eq(storePages.id, pageId), eq(storePages.storeId, storeId)))
      .returning({ id: storePages.id, slug: storePages.slug });

    if (!deleted) {
      throw notFound("Страница не найдена.");
    }

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "page.deleted",
      entityType: "store_page",
      entityId: pageId,
      metadata: { slug: deleted.slug },
      ipAddress: getClientIp(request),
    });

    return { ok: true, id: deleted.id };
  });

  app.get("/api/stores/:storeId/menus", async (request) => {
    const { storeId } = request.params as { storeId: string };
    await requireStoreAccess(request, storeId);
    const db = await getDb();

    const items = await db
      .select()
      .from(storeMenus)
      .where(eq(storeMenus.storeId, storeId))
      .orderBy(asc(storeMenus.location));

    return { items };
  });

  app.put("/api/stores/:storeId/menus", async (request) => {
    const { storeId } = request.params as { storeId: string };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    const parsed = parseBody(updateMenusPayloadSchema, request.body);
    const menuUpdates = "menus" in parsed ? parsed.menus : [parsed];
    const db = await getDb();
    const now = new Date();

    await db.transaction(async (tx) => {
      for (const menu of menuUpdates) {
        await tx
          .insert(storeMenus)
          .values({
            storeId,
            location: menu.location,
            title: menu.title,
            items: menu.items,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [storeMenus.storeId, storeMenus.location],
            set: {
              title: menu.title,
              items: menu.items,
              updatedAt: now,
            },
          });
      }
    });

    const items = await db
      .select()
      .from(storeMenus)
      .where(eq(storeMenus.storeId, storeId))
      .orderBy(asc(storeMenus.location));

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "menus.updated",
      entityType: "store_menu",
      entityId: storeId,
      metadata: { locations: menuUpdates.map((m) => m.location) },
      ipAddress: getClientIp(request),
    });

    return { items };
  });

  // --------------------------------------------------------------------------
  // Staff & Invitations
  // --------------------------------------------------------------------------
  app.get("/api/stores/:storeId/staff", async (request) => {
    const { storeId } = request.params as { storeId: string };
    const { access } = await requireStoreAccess(request, storeId);
    const db = await getDb();

    const members = await db
      .select({
        id: storeMembers.id,
        storeId: storeMembers.storeId,
        userId: storeMembers.userId,
        role: storeMembers.role,
        permissions: storeMembers.permissions,
        createdAt: storeMembers.createdAt,
        user: {
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          phone: users.phone,
          lastLoginAt: users.lastLoginAt,
          isActive: users.isActive,
        },
      })
      .from(storeMembers)
      .innerJoin(users, eq(storeMembers.userId, users.id))
      .where(eq(storeMembers.storeId, storeId))
      .orderBy(asc(storeMembers.createdAt));

    const invitations = await db
      .select({
        id: storeInvitations.id,
        storeId: storeInvitations.storeId,
        email: storeInvitations.email,
        role: storeInvitations.role,
        status: storeInvitations.status,
        expiresAt: storeInvitations.expiresAt,
        acceptedAt: storeInvitations.acceptedAt,
        createdAt: storeInvitations.createdAt,
      })
      .from(storeInvitations)
      .where(eq(storeInvitations.storeId, storeId))
      .orderBy(desc(storeInvitations.createdAt));

    const now = new Date();
    const activeInvitesCount = invitations.filter(
      (i) => i.status === "pending" && i.expiresAt > now,
    ).length;
    const plan = PLANS[access.subscription?.planCode ?? "starter"];

    return {
      members,
      invitations,
      quota: {
        used: members.length + activeInvitesCount,
        limit: plan.quotas.maxStaff,
        planCode: plan.code,
      },
    };
  });

  app.post("/api/stores/:storeId/staff/invite", async (request, reply) => {
    const { storeId } = request.params as { storeId: string };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    const input = parseBody(inviteStaffSchema, request.body);

    await enforcePlanQuota(storeId, "staff", 1);

    const db = await getDb();

    // Check if already a member
    const [existingUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, input.email))
      .limit(1);

    if (existingUser) {
      const [existingMember] = await db
        .select({ id: storeMembers.id })
        .from(storeMembers)
        .where(
          and(
            eq(storeMembers.storeId, storeId),
            eq(storeMembers.userId, existingUser.id),
          ),
        )
        .limit(1);
      if (existingMember) {
        throw conflict(
          "Пользователь с этим e-mail уже состоит в команде магазина.",
        );
      }
    }

    // Check existing active pending invitation
    const [existingInvite] = await db
      .select({ id: storeInvitations.id })
      .from(storeInvitations)
      .where(
        and(
          eq(storeInvitations.storeId, storeId),
          eq(storeInvitations.email, input.email),
          eq(storeInvitations.status, "pending"),
          gt(storeInvitations.expiresAt, new Date()),
        ),
      )
      .limit(1);

    if (existingInvite) {
      throw conflict(
        "Активное приглашение на этот адрес уже существует. Отзовите его перед повторной отправкой.",
      );
    }

    const rawToken = generateSecureToken(24);
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const [invitation] = await db
      .insert(storeInvitations)
      .values({
        storeId,
        invitedByUserId: auth.userId,
        email: input.email,
        role: input.role,
        tokenHash,
        status: "pending",
        expiresAt,
      })
      .returning();

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "staff.invited",
      entityType: "store_invitation",
      entityId: invitation?.id ?? null,
      metadata: { email: input.email, role: input.role },
      ipAddress: getClientIp(request),
    });

    const inviteUrl = `${getEnv().webUrl}/invite/${rawToken}`;

    return reply.status(201).send({
      invitation: invitation
        ? {
            id: invitation.id,
            storeId: invitation.storeId,
            email: invitation.email,
            role: invitation.role,
            status: invitation.status,
            expiresAt: invitation.expiresAt,
            createdAt: invitation.createdAt,
          }
        : null,
      token: rawToken,
      inviteUrl,
    });
  });

  app.post("/api/invitations/:token/accept", async (request) => {
    const { token } = request.params as { token: string };
    const auth = await requireAuth(request);

    if (!token || token.trim().length < 12) {
      throw badRequest("Некорректный токен приглашения.");
    }

    const db = await getDb();
    const tokenHash = sha256Hex(token.trim());

    const [invitation] = await db
      .select()
      .from(storeInvitations)
      .where(eq(storeInvitations.tokenHash, tokenHash))
      .limit(1);

    if (!invitation) {
      throw notFound("Приглашение не найдено.");
    }

    if (invitation.status !== "pending") {
      throw conflict("Приглашение уже использовано или было отозвано.");
    }

    if (invitation.expiresAt <= new Date()) {
      await db
        .update(storeInvitations)
        .set({ status: "expired" })
        .where(eq(storeInvitations.id, invitation.id));
      throw badRequest("Срок действия приглашения истёк.");
    }

    if (invitation.email.toLowerCase() !== auth.email.toLowerCase()) {
      throw forbidden(
        `Приглашение выдано для адреса ${invitation.email}. Войдите под этим e-mail для принятия.`,
      );
    }

    const now = new Date();
    const member = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(storeMembers)
        .where(
          and(
            eq(storeMembers.storeId, invitation.storeId),
            eq(storeMembers.userId, auth.userId),
          ),
        )
        .limit(1);

      let row = existing;
      if (!row) {
        const [inserted] = await tx
          .insert(storeMembers)
          .values({
            storeId: invitation.storeId,
            userId: auth.userId,
            role: invitation.role,
            permissions: [],
          })
          .returning();
        row = inserted;
      }

      await tx
        .update(storeInvitations)
        .set({ status: "accepted", acceptedAt: now })
        .where(eq(storeInvitations.id, invitation.id));

      return row;
    });

    const [store] = await db
      .select()
      .from(stores)
      .where(eq(stores.id, invitation.storeId))
      .limit(1);

    await recordAuditLog({
      storeId: invitation.storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "staff.invitation_accepted",
      entityType: "store_member",
      entityId: member?.id ?? null,
      metadata: { role: invitation.role, invitationId: invitation.id },
      ipAddress: getClientIp(request),
    });

    return {
      ok: true,
      storeId: invitation.storeId,
      role: invitation.role,
      member,
      store: store ?? null,
    };
  });

  app.patch("/api/stores/:storeId/staff/:memberId", async (request) => {
    const { storeId, memberId } = request.params as {
      storeId: string;
      memberId: string;
    };
    const { auth, access } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    if (!uuidSchema.safeParse(memberId).success) {
      throw badRequest("Некорректный идентификатор сотрудника.");
    }

    const input = parseBody(updateStaffMemberSchema, request.body);
    const db = await getDb();

    const [target] = await db
      .select()
      .from(storeMembers)
      .where(
        and(eq(storeMembers.id, memberId), eq(storeMembers.storeId, storeId)),
      )
      .limit(1);

    if (!target) {
      throw notFound("Сотрудник не найден.");
    }

    if (target.role === "owner") {
      throw forbidden("Нельзя изменить роль владельца магазина.");
    }

    if (
      target.role === "admin" &&
      access.membershipRole !== "owner" &&
      access.membershipRole !== "super_admin"
    ) {
      throw forbidden(
        "Только владелец магазина может изменять права администраторов.",
      );
    }

    const [updated] = await db
      .update(storeMembers)
      .set({
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.permissions !== undefined
          ? { permissions: input.permissions }
          : {}),
        updatedAt: new Date(),
      })
      .where(
        and(eq(storeMembers.id, memberId), eq(storeMembers.storeId, storeId)),
      )
      .returning();

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "staff.updated",
      entityType: "store_member",
      entityId: memberId,
      metadata: { previousRole: target.role, nextRole: updated?.role },
      ipAddress: getClientIp(request),
    });

    return { member: updated };
  });

  app.delete("/api/stores/:storeId/staff/:memberId", async (request) => {
    const { storeId, memberId } = request.params as {
      storeId: string;
      memberId: string;
    };
    const { auth, access } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    if (!uuidSchema.safeParse(memberId).success) {
      throw badRequest("Некорректный идентификатор сотрудника.");
    }

    const db = await getDb();
    const [target] = await db
      .select()
      .from(storeMembers)
      .where(
        and(eq(storeMembers.id, memberId), eq(storeMembers.storeId, storeId)),
      )
      .limit(1);

    if (!target) {
      throw notFound("Сотрудник не найден.");
    }

    if (target.role === "owner") {
      throw forbidden("Нельзя удалить владельца магазина.");
    }

    if (
      target.role === "admin" &&
      access.membershipRole !== "owner" &&
      access.membershipRole !== "super_admin"
    ) {
      throw forbidden("Только владелец магазина может удалить администратора.");
    }

    await db
      .delete(storeMembers)
      .where(
        and(eq(storeMembers.id, memberId), eq(storeMembers.storeId, storeId)),
      );

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "staff.removed",
      entityType: "store_member",
      entityId: memberId,
      metadata: { removedUserId: target.userId, removedRole: target.role },
      ipAddress: getClientIp(request),
    });

    return { ok: true, id: memberId };
  });

  app.delete(
    "/api/stores/:storeId/staff/invitations/:invitationId",
    async (request) => {
      const { storeId, invitationId } = request.params as {
        storeId: string;
        invitationId: string;
      };
      const { auth } = await requireStoreAccess(request, storeId, [
        "owner",
        "admin",
      ]);
      if (!uuidSchema.safeParse(invitationId).success) {
        throw badRequest("Некорректный идентификатор приглашения.");
      }

      const db = await getDb();
      const [updated] = await db
        .update(storeInvitations)
        .set({ status: "revoked" })
        .where(
          and(
            eq(storeInvitations.id, invitationId),
            eq(storeInvitations.storeId, storeId),
          ),
        )
        .returning({ id: storeInvitations.id, email: storeInvitations.email });

      if (!updated) {
        throw notFound("Приглашение не найдено.");
      }

      await recordAuditLog({
        storeId,
        actorUserId: auth.userId,
        actorEmail: auth.email,
        action: "staff.invitation_revoked",
        entityType: "store_invitation",
        entityId: invitationId,
        metadata: { email: updated.email },
        ipAddress: getClientIp(request),
      });

      return { ok: true, id: updated.id, status: "revoked" };
    },
  );

  // --------------------------------------------------------------------------
  // Webhooks & Audit Logs
  // --------------------------------------------------------------------------
  app.get("/api/stores/:storeId/webhooks", async (request) => {
    const { storeId } = request.params as { storeId: string };
    await requireStoreAccess(request, storeId, ["owner", "admin"]);
    const db = await getDb();

    const rows = await db
      .select()
      .from(webhooks)
      .where(eq(webhooks.storeId, storeId))
      .orderBy(desc(webhooks.createdAt));

    return {
      items: rows.map(maskWebhookRow),
      availableEvents: WEBHOOK_EVENTS,
    };
  });

  app.post("/api/stores/:storeId/webhooks", async (request, reply) => {
    const { storeId } = request.params as { storeId: string };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    await enforcePlanQuota(storeId, "webhooks", 1);

    const input = parseBody(createWebhookSchema, request.body);
    await assertSafeOutboundUrl(input.url, { requireDnsResolution: false });
    const db = await getDb();
    const secret = `whsec_${generateSecureToken(24)}`;

    const [created] = await db
      .insert(webhooks)
      .values({
        storeId,
        url: input.url,
        events: input.events,
        secret,
        isActive: input.isActive,
      })
      .returning();

    if (!created) {
      throw new Error("Не удалось создать вебхук.");
    }

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "webhook.created",
      entityType: "webhook",
      entityId: created.id,
      metadata: { url: created.url, events: created.events },
      ipAddress: getClientIp(request),
    });

    return reply.status(201).send({
      webhook: maskWebhookRow(created),
      // Shown once upon creation so the merchant can save it for HMAC verification
      secret,
    });
  });

  app.patch("/api/stores/:storeId/webhooks/:webhookId", async (request) => {
    const { storeId, webhookId } = request.params as {
      storeId: string;
      webhookId: string;
    };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    if (!uuidSchema.safeParse(webhookId).success) {
      throw badRequest("Некорректный идентификатор вебхука.");
    }

    const input = parseBody(createWebhookSchema.partial(), request.body);
    if (input.url !== undefined) {
      await assertSafeOutboundUrl(input.url, { requireDnsResolution: false });
    }
    const db = await getDb();

    const [updated] = await db
      .update(webhooks)
      .set({
        ...(input.url !== undefined ? { url: input.url } : {}),
        ...(input.events !== undefined ? { events: input.events } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(webhooks.id, webhookId), eq(webhooks.storeId, storeId)))
      .returning();

    if (!updated) {
      throw notFound("Вебхук не найден.");
    }

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "webhook.updated",
      entityType: "webhook",
      entityId: webhookId,
      metadata: { url: updated.url, isActive: updated.isActive },
      ipAddress: getClientIp(request),
    });

    return { webhook: maskWebhookRow(updated) };
  });

  app.delete("/api/stores/:storeId/webhooks/:webhookId", async (request) => {
    const { storeId, webhookId } = request.params as {
      storeId: string;
      webhookId: string;
    };
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    if (!uuidSchema.safeParse(webhookId).success) {
      throw badRequest("Некорректный идентификатор вебхука.");
    }

    const db = await getDb();
    const [deleted] = await db
      .delete(webhooks)
      .where(and(eq(webhooks.id, webhookId), eq(webhooks.storeId, storeId)))
      .returning({ id: webhooks.id, url: webhooks.url });

    if (!deleted) {
      throw notFound("Вебхук не найден.");
    }

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "webhook.deleted",
      entityType: "webhook",
      entityId: webhookId,
      metadata: { url: deleted.url },
      ipAddress: getClientIp(request),
    });

    return { ok: true, id: deleted.id };
  });

  app.post("/api/stores/:storeId/webhooks/:webhookId/test", async (request) => {
    const { storeId, webhookId } = request.params as {
      storeId: string;
      webhookId: string;
    };
    const { access } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
    ]);
    if (!uuidSchema.safeParse(webhookId).success) {
      throw badRequest("Некорректный идентификатор вебхука.");
    }

    const db = await getDb();
    const [hook] = await db
      .select()
      .from(webhooks)
      .where(and(eq(webhooks.id, webhookId), eq(webhooks.storeId, storeId)))
      .limit(1);

    if (!hook) {
      throw notFound("Вебхук не найден.");
    }

    const delivery = await deliverWebhookNow(hook, "webhook.test", {
      storeId,
      storeName: access.store.name,
      message: "Тестовое уведомление из панели управления Витрина",
    });

    return { delivery };
  });

  app.get("/api/stores/:storeId/audit-logs", async (request) => {
    const { storeId } = request.params as { storeId: string };
    await requireStoreAccess(request, storeId, ["owner", "admin", "analyst"]);
    const query = parseBody(auditLogsQuerySchema, request.query);
    const db = await getDb();

    const conditions = [eq(auditLogs.storeId, storeId)];
    if (query.action) {
      conditions.push(eq(auditLogs.action, query.action));
    }
    if (query.entityType) {
      conditions.push(eq(auditLogs.entityType, query.entityType));
    }

    const whereClause = and(...conditions);
    const offset = (query.page - 1) * query.limit;

    const [items, [totalRow]] = await Promise.all([
      db
        .select()
        .from(auditLogs)
        .where(whereClause)
        .orderBy(desc(auditLogs.createdAt))
        .limit(query.limit)
        .offset(offset),
      db.select({ total: count() }).from(auditLogs).where(whereClause),
    ]);

    const total = Number(totalRow?.total ?? 0);

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  });
}
