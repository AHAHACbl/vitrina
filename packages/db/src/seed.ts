import { pathToFileURL } from "node:url";
import { eq, and } from "drizzle-orm";
import {
  calculatePlanPriceKopecks,
  calculatePlatformFeeKopecks,
  encryptJson,
  getDefaultThemeConfig,
  hashPassword,
  maskSecret,
  type DeliveryProviderCode,
  type PaymentProviderCode,
  type PlanCode,
  type ThemeCode,
} from "@vitrina/shared";
import {
  auditLogs,
  billingInvoices,
  collections,
  createDatabase,
  customers,
  deliveryProviderConfigs,
  fiscalReceipts,
  importJobs,
  marketplaceConnections,
  orderItems,
  orders,
  paymentProviderConfigs,
  platformFeeLedger,
  productCollections,
  productReviews,
  products,
  productVariants,
  promoCodes,
  shipments,
  storeMembers,
  storeMenus,
  storePages,
  stores,
  storeThemes,
  subscriptions,
  users,
  webhooks,
  type VitrinaDb,
} from "./index.js";

interface SeedVariantSpec {
  title: string;
  sku: string;
  barcode: string;
  optionValues: Record<string, string>;
  priceKopecks: number;
  compareAtPriceKopecks?: number;
  costKopecks: number;
  inventoryQty: number;
  weightGrams: number;
  ozonSku?: string;
  wbChrtId?: string;
  isDefault?: boolean;
}

interface SeedProductSpec {
  handle: string;
  title: string;
  subtitle: string;
  description: string;
  productType: string;
  vendor: string;
  tags: string[];
  imageUrl: string;
  options: { name: string; values: string[] }[];
  attributes: Record<string, string>;
  priceKopecks: number;
  compareAtPriceKopecks?: number;
  ozonProductId?: string;
  ozonOfferId?: string;
  wbNmId?: string;
  wbVendorCode?: string;
  collectionHandles: string[];
  variants: SeedVariantSpec[];
}

export interface SeedSummary {
  usersCount: number;
  storesCount: number;
  productsCount: number;
  ordersCount: number;
  alreadySeeded: boolean;
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 86_400_000);
}

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 86_400_000);
}

async function ensureUser(
  db: VitrinaDb,
  input: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    platformRole: "super_admin" | "merchant" | "customer";
  },
) {
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  if (existing[0]) {
    return existing[0];
  }

  const passwordHash = await hashPassword(input.password);
  const inserted = await db
    .insert(users)
    .values({
      email: input.email,
      passwordHash,
      fullName: input.fullName,
      phone: input.phone,
      platformRole: input.platformRole,
      emailVerifiedAt: daysAgo(45),
    })
    .returning();

  const row = inserted[0];
  if (!row) {
    throw new Error(`Не удалось создать пользователя ${input.email}`);
  }
  return row;
}

async function seedProductsAndCollections(
  db: VitrinaDb,
  storeId: string,
  collectionDefs: {
    handle: string;
    title: string;
    description: string;
    imageUrl: string;
    sortOrder: number;
  }[],
  productDefs: SeedProductSpec[],
): Promise<
  Map<
    string,
    {
      productId: string;
      title: string;
      imageUrl: string;
      defaultVariant: {
        id: string;
        title: string;
        sku: string;
        priceKopecks: number;
        weightGrams: number;
      };
    }
  >
> {
  const collectionMap = new Map<string, string>();

  for (const col of collectionDefs) {
    const existing = await db
      .select()
      .from(collections)
      .where(and(eq(collections.storeId, storeId), eq(collections.handle, col.handle)))
      .limit(1);

    if (existing[0]) {
      collectionMap.set(col.handle, existing[0].id);
      continue;
    }

    const inserted = await db
      .insert(collections)
      .values({
        storeId,
        handle: col.handle,
        title: col.title,
        description: col.description,
        imageUrl: col.imageUrl,
        sortOrder: col.sortOrder,
        isPublished: true,
        seoTitle: col.title,
        seoDescription: col.description,
      })
      .returning();

    if (inserted[0]) {
      collectionMap.set(col.handle, inserted[0].id);
    }
  }

  const productIndex = new Map<
    string,
    {
      productId: string;
      title: string;
      imageUrl: string;
      defaultVariant: {
        id: string;
        title: string;
        sku: string;
        priceKopecks: number;
        weightGrams: number;
      };
    }
  >();

  for (let pIdx = 0; pIdx < productDefs.length; pIdx += 1) {
    const spec = productDefs[pIdx];
    if (!spec) continue;

    let productRow = (
      await db
        .select()
        .from(products)
        .where(and(eq(products.storeId, storeId), eq(products.handle, spec.handle)))
        .limit(1)
    )[0];

    if (!productRow) {
      const inserted = await db
        .insert(products)
        .values({
          storeId,
          handle: spec.handle,
          title: spec.title,
          subtitle: spec.subtitle,
          description: spec.description,
          status: "active",
          productType: spec.productType,
          vendor: spec.vendor,
          tags: spec.tags,
          images: [{ url: spec.imageUrl, alt: spec.title, position: 0 }],
          options: spec.options,
          attributes: spec.attributes,
          priceKopecks: spec.priceKopecks,
          compareAtPriceKopecks: spec.compareAtPriceKopecks ?? null,
          vatCode: 1,
          ozonProductId: spec.ozonProductId ?? null,
          ozonOfferId: spec.ozonOfferId ?? null,
          wbNmId: spec.wbNmId ?? null,
          wbVendorCode: spec.wbVendorCode ?? null,
          ratingAvg: 4.8,
          reviewsCount: 0,
          seoTitle: spec.title,
          seoDescription: spec.subtitle,
        })
        .returning();
      productRow = inserted[0];
    }

    if (!productRow) continue;

    let defaultVariantInfo: {
      id: string;
      title: string;
      sku: string;
      priceKopecks: number;
      weightGrams: number;
    } | null = null;

    for (let vIdx = 0; vIdx < spec.variants.length; vIdx += 1) {
      const v = spec.variants[vIdx];
      if (!v) continue;

      let variantRow = (
        await db
          .select()
          .from(productVariants)
          .where(and(eq(productVariants.storeId, storeId), eq(productVariants.sku, v.sku)))
          .limit(1)
      )[0];

      if (!variantRow) {
        const insertedV = await db
          .insert(productVariants)
          .values({
            storeId,
            productId: productRow.id,
            title: v.title,
            sku: v.sku,
            barcode: v.barcode,
            optionValues: v.optionValues,
            priceKopecks: v.priceKopecks,
            compareAtPriceKopecks: v.compareAtPriceKopecks ?? null,
            costKopecks: v.costKopecks,
            inventoryQty: v.inventoryQty,
            weightGrams: v.weightGrams,
            imageUrl: spec.imageUrl,
            ozonSku: v.ozonSku ?? null,
            wbChrtId: v.wbChrtId ?? null,
            position: vIdx,
            isDefault: v.isDefault ?? vIdx === 0,
          })
          .returning();
        variantRow = insertedV[0];
      }

      if (variantRow && (!defaultVariantInfo || v.isDefault)) {
        defaultVariantInfo = {
          id: variantRow.id,
          title: variantRow.title,
          sku: variantRow.sku,
          priceKopecks: variantRow.priceKopecks,
          weightGrams: variantRow.weightGrams,
        };
      }
    }

    for (const colHandle of spec.collectionHandles) {
      const colId = collectionMap.get(colHandle);
      if (!colId) continue;

      const existingLink = await db
        .select()
        .from(productCollections)
        .where(
          and(
            eq(productCollections.productId, productRow.id),
            eq(productCollections.collectionId, colId),
          ),
        )
        .limit(1);

      if (!existingLink[0]) {
        await db.insert(productCollections).values({
          storeId,
          productId: productRow.id,
          collectionId: colId,
          position: pIdx,
        });
      }
    }

    if (defaultVariantInfo) {
      productIndex.set(spec.handle, {
        productId: productRow.id,
        title: productRow.title,
        imageUrl: spec.imageUrl,
        defaultVariant: defaultVariantInfo,
      });
    }
  }

  return productIndex;
}

async function seedStoreBase(
  db: VitrinaDb,
  params: {
    ownerId: string;
    name: string;
    slug: string;
    themeCode: ThemeCode;
    planCode: PlanCode;
    description: string;
    contactEmail: string;
    contactPhone: string;
    supportTelegram: string;
    city: string;
    legalName: string;
    inn: string;
    ogrn: string;
    kpp?: string;
    legalAddress: string;
    bankName: string;
    bik: string;
    checkingAccount: string;
    orderPrefix: string;
    nextOrderSeq: number;
    freeShippingThresholdKopecks: number;
  },
) {
  let storeRow = (
    await db.select().from(stores).where(eq(stores.slug, params.slug)).limit(1)
  )[0];

  const existed = Boolean(storeRow);

  if (!storeRow) {
    const inserted = await db
      .insert(stores)
      .values({
        ownerId: params.ownerId,
        name: params.name,
        slug: params.slug,
        description: params.description,
        contactEmail: params.contactEmail,
        contactPhone: params.contactPhone,
        supportTelegram: params.supportTelegram,
        city: params.city,
        legalName: params.legalName,
        inn: params.inn,
        ogrn: params.ogrn,
        kpp: params.kpp ?? null,
        legalAddress: params.legalAddress,
        bankName: params.bankName,
        bik: params.bik,
        checkingAccount: params.checkingAccount,
        taxSystem: "usn_income",
        defaultVatCode: 1,
        orderPrefix: params.orderPrefix,
        nextOrderSeq: params.nextOrderSeq,
        status: "active",
        settings: {
          freeShippingThresholdKopecks: params.freeShippingThresholdKopecks,
          minOrderKopecks: 50_000,
          enableReviews: true,
          enablePromoCodes: true,
        },
      })
      .returning();
    storeRow = inserted[0];
  }

  if (!storeRow) {
    throw new Error(`Не удалось создать магазин ${params.slug}`);
  }

  // Owner membership
  const existingMember = await db
    .select()
    .from(storeMembers)
    .where(
      and(eq(storeMembers.storeId, storeRow.id), eq(storeMembers.userId, params.ownerId)),
    )
    .limit(1);
  if (!existingMember[0]) {
    await db.insert(storeMembers).values({
      storeId: storeRow.id,
      userId: params.ownerId,
      role: "owner",
      permissions: ["*"],
    });
  }

  // Subscription
  let subRow = (
    await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.storeId, storeRow.id))
      .limit(1)
  )[0];
  if (!subRow) {
    const priceKopecks = calculatePlanPriceKopecks(params.planCode, "monthly");
    const insertedSub = await db
      .insert(subscriptions)
      .values({
        storeId: storeRow.id,
        planCode: params.planCode,
        billingCycle: "monthly",
        status: "active",
        priceKopecks,
        currentPeriodStart: daysAgo(12),
        currentPeriodEnd: daysFromNow(18),
        autoRenew: true,
        paymentMethodLabel: "Мир •••• 4421",
      })
      .returning();
    subRow = insertedSub[0];
  }

  // Published theme
  const existingTheme = await db
    .select()
    .from(storeThemes)
    .where(eq(storeThemes.storeId, storeRow.id))
    .limit(1);
  if (!existingTheme[0]) {
    const config = getDefaultThemeConfig(params.themeCode, params.name);
    await db.insert(storeThemes).values({
      storeId: storeRow.id,
      themeCode: params.themeCode,
      name: params.themeCode === "sever" ? "Север — Основная" : "Техно — Основная",
      isPublished: true,
      draftConfig: config,
      publishedConfig: config,
      publishedAt: daysAgo(10),
    });
  }

  return { store: storeRow, subscription: subRow, existed };
}

/**
 * Seeds realistic Russian demo merchants, stores, products, variants, orders, shipments,
 * 54-ФЗ fiscal receipts, billing invoices, and reviews. Strictly idempotent and ONLY
 * intended for explicit local/dev seeding via `pnpm db:seed`.
 */
export async function seedDemoData(db: VitrinaDb): Promise<SeedSummary> {
  // 1. Super Admin & Merchants
  const superAdmin = await ensureUser(db, {
    email: "admin@vitrina.ru",
    password: "Admin123!",
    fullName: "Алексей Волков",
    phone: "+7 (495) 000-01-01",
    platformRole: "super_admin",
  });

  const anna = await ensureUser(db, {
    email: "anna@severforma.ru",
    password: "Demo123!",
    fullName: "Анна Смирнова",
    phone: "+7 (926) 412-88-10",
    platformRole: "merchant",
  });

  const dmitry = await ensureUser(db, {
    email: "dmitry@technolavka.ru",
    password: "Demo123!",
    fullName: "Дмитрий Орлов",
    phone: "+7 (911) 704-32-19",
    platformRole: "merchant",
  });

  // ==========================================================================
  // STORE 1: Северная Форма (slug: severforma, theme: sever, plan: grow)
  // ==========================================================================
  const sfBase = await seedStoreBase(db, {
    ownerId: anna.id,
    name: "Северная Форма",
    slug: "severforma",
    themeCode: "sever",
    planCode: "grow",
    description:
      "Российский бренд лаконичной одежды из натуральной шерсти, льна и плотного хлопка. Собственное производство в Санкт-Петербурге.",
    contactEmail: "hello@severforma.ru",
    contactPhone: "+7 (495) 782-14-90",
    supportTelegram: "@severforma_care",
    city: "Москва",
    legalName: "ИП Смирнова Анна Алексеевна",
    inn: "772816897110",
    ogrn: "321774600519284",
    legalAddress: "117342, г. Москва, ул. Профсоюзная, д. 65, корп. 1",
    bankName: "АО «ТБанк»",
    bik: "044525974",
    checkingAccount: "40802810400003918274",
    orderPrefix: "SF",
    nextOrderSeq: 1007,
    freeShippingThresholdKopecks: 700_000,
  });

  const sfStoreId = sfBase.store.id;

  // Collections + 10 Products for Северная Форма
  const sfProducts = await seedProductsAndCollections(
    db,
    sfStoreId,
    [
      {
        handle: "verkhnyaya-odezhda",
        title: "Верхняя одежда",
        description: "Шерстяные пальто и мембранные парки для прохладной осени и зимы.",
        imageUrl: "/images/heroes/prestige-hero.jpg",
        sortOrder: 0,
      },
      {
        handle: "trikotazh",
        title: "Трикотаж и база",
        description: "Свитера из мериноса, объёмные кардиганы, худи и льняные рубашки.",
        imageUrl: "/images/heroes/dawn-hero.jpg",
        sortOrder: 1,
      },
      {
        handle: "aksessuary",
        title: "Аксессуары",
        description: "Кашемировые шарфы, мериносовые шапки и сумки из вощёного канваса.",
        imageUrl: "/images/products/prod-crossbody-bag.jpg",
        sortOrder: 2,
      },
    ],
    [
      {
        handle: "palto-sherstyanoe-ford",
        title: "Пальто шерстяное «Фьорд»",
        subtitle: "80% шерсть мериноса, прямой двубортный силуэт",
        description:
          "Лаконичное демисезонное пальто свободной посадки из плотной итальянской шерсти с добавлением кашемира. Вискозная подкладка, прорезные карманы и утеплитель до −8 °C.",
        productType: "Пальто",
        vendor: "Северная Форма",
        tags: ["шерсть", "осень-зима", "бестселлер"],
        imageUrl: "/images/products/prod-wool-coat.jpg",
        options: [
          { name: "Размер", values: ["S", "M", "L"] },
          { name: "Цвет", values: ["Графит", "Овсяный"] },
        ],
        attributes: {
          Состав: "80% шерсть мериноса, 15% полиамид, 5% кашемир",
          Подкладка: "100% вискоза",
          Температурный_режим: "до −8 °C",
          Производство: "Санкт-Петербург",
        },
        priceKopecks: 2490_000,
        compareAtPriceKopecks: 2890_000,
        ozonProductId: "148920114",
        ozonOfferId: "SF-COAT-FJORD",
        wbNmId: "219483710",
        wbVendorCode: "SF-COAT-01",
        collectionHandles: ["verkhnyaya-odezhda"],
        variants: [
          {
            title: "S / Графит",
            sku: "SF-COAT-GR-S",
            barcode: "4680123400011",
            optionValues: { Размер: "S", Цвет: "Графит" },
            priceKopecks: 2490_000,
            compareAtPriceKopecks: 2890_000,
            costKopecks: 1120_000,
            inventoryQty: 14,
            weightGrams: 1450,
            ozonSku: "98120001",
            wbChrtId: "33910001",
            isDefault: true,
          },
          {
            title: "M / Графит",
            sku: "SF-COAT-GR-M",
            barcode: "4680123400028",
            optionValues: { Размер: "M", Цвет: "Графит" },
            priceKopecks: 2490_000,
            compareAtPriceKopecks: 2890_000,
            costKopecks: 1120_000,
            inventoryQty: 19,
            weightGrams: 1520,
            ozonSku: "98120002",
            wbChrtId: "33910002",
          },
          {
            title: "L / Овсяный",
            sku: "SF-COAT-OA-L",
            barcode: "4680123400035",
            optionValues: { Размер: "L", Цвет: "Овсяный" },
            priceKopecks: 2490_000,
            compareAtPriceKopecks: 2890_000,
            costKopecks: 1120_000,
            inventoryQty: 8,
            weightGrams: 1580,
            ozonSku: "98120003",
            wbChrtId: "33910003",
          },
        ],
      },
      {
        handle: "parka-membrannaya-kareliya",
        title: "Парка мембранная «Карелия»",
        subtitle: "Мембрана 10 000 мм, утеплитель Shelter до −20 °C",
        description:
          "Непродуваемая городская парка с проклеенными швами, магнитной ветрозащитной планкой и глубоким регулируемым капюшоном. Рассчитана на суровую русскую зиму.",
        productType: "Парка",
        vendor: "Северная Форма",
        tags: ["зима", "мембрана", "бестселлер"],
        imageUrl: "/images/products/prod-puffer-jacket.jpg",
        options: [
          { name: "Размер", values: ["M", "L", "XL"] },
          { name: "Цвет", values: ["Хвойный", "Чёрный"] },
        ],
        attributes: {
          Мембрана: "10 000 мм / 10 000 г/м²",
          Утеплитель: "Shelter Micro 200 г/м²",
          Температурный_режим: "до −20 °C",
        },
        priceKopecks: 2190_000,
        ozonProductId: "148920115",
        ozonOfferId: "SF-PARKA-KAREL",
        wbNmId: "219483711",
        wbVendorCode: "SF-PARKA-02",
        collectionHandles: ["verkhnyaya-odezhda"],
        variants: [
          {
            title: "M / Хвойный",
            sku: "SF-PRK-PN-M",
            barcode: "4680123400042",
            optionValues: { Размер: "M", Цвет: "Хвойный" },
            priceKopecks: 2190_000,
            costKopecks: 980_000,
            inventoryQty: 12,
            weightGrams: 1650,
            ozonSku: "98120004",
            wbChrtId: "33910004",
            isDefault: true,
          },
          {
            title: "L / Хвойный",
            sku: "SF-PRK-PN-L",
            barcode: "4680123400059",
            optionValues: { Размер: "L", Цвет: "Хвойный" },
            priceKopecks: 2190_000,
            costKopecks: 980_000,
            inventoryQty: 15,
            weightGrams: 1710,
            ozonSku: "98120005",
            wbChrtId: "33910005",
          },
          {
            title: "XL / Чёрный",
            sku: "SF-PRK-BK-XL",
            barcode: "4680123400066",
            optionValues: { Размер: "XL", Цвет: "Чёрный" },
            priceKopecks: 2190_000,
            costKopecks: 980_000,
            inventoryQty: 9,
            weightGrams: 1780,
          },
        ],
      },
      {
        handle: "sviter-iz-merinosa-skandi",
        title: "Свитер из мериноса «Сканди»",
        subtitle: "100% тонкорунная шерсть мериноса, рельефная вязка",
        description:
          "Мягкий неколючий свитер с высоким воротом и спущенным плечом. Сохраняет тепло, дышит в помещении и не скатывается при бережной стирке.",
        productType: "Свитер",
        vendor: "Северная Форма",
        tags: ["меринос", "трикотаж", "хит"],
        imageUrl: "/images/products/prod-cashmere-sweater.jpg",
        options: [
          { name: "Размер", values: ["XS/S", "M/L"] },
          { name: "Цвет", values: ["Молочный", "Кедр"] },
        ],
        attributes: {
          Состав: "100% экстратонкий меринос (19,5 мкм)",
          Уход: "Ручная стирка 30 °C, сушка на плоскости",
        },
        priceKopecks: 990_000,
        compareAtPriceKopecks: 1150_000,
        ozonProductId: "148920116",
        ozonOfferId: "SF-SWTR-SKANDI",
        wbNmId: "219483712",
        wbVendorCode: "SF-SWTR-03",
        collectionHandles: ["trikotazh"],
        variants: [
          {
            title: "XS/S / Молочный",
            sku: "SF-SWT-ML-S",
            barcode: "4680123400073",
            optionValues: { Размер: "XS/S", Цвет: "Молочный" },
            priceKopecks: 990_000,
            compareAtPriceKopecks: 1150_000,
            costKopecks: 420_000,
            inventoryQty: 26,
            weightGrams: 480,
            ozonSku: "98120007",
            wbChrtId: "33910007",
            isDefault: true,
          },
          {
            title: "M/L / Молочный",
            sku: "SF-SWT-ML-M",
            barcode: "4680123400080",
            optionValues: { Размер: "M/L", Цвет: "Молочный" },
            priceKopecks: 990_000,
            compareAtPriceKopecks: 1150_000,
            costKopecks: 420_000,
            inventoryQty: 31,
            weightGrams: 520,
            ozonSku: "98120008",
            wbChrtId: "33910008",
          },
          {
            title: "M/L / Кедр",
            sku: "SF-SWT-CD-M",
            barcode: "4680123400097",
            optionValues: { Размер: "M/L", Цвет: "Кедр" },
            priceKopecks: 990_000,
            compareAtPriceKopecks: 1150_000,
            costKopecks: 420_000,
            inventoryQty: 18,
            weightGrams: 520,
          },
        ],
      },
      {
        handle: "kardigan-obemnyy-tundra",
        title: "Кардиган объёмный «Тундра»",
        subtitle: "Перуанская альпака и шерсть, пуговицы из рога",
        description:
          "Уютный кардиган расслабленного кроя с глубокими накладными карманами. Идеально работает вторым слоем поверх рубашки или базовой футболки.",
        productType: "Кардиган",
        vendor: "Северная Форма",
        tags: ["альпака", "трикотаж"],
        imageUrl: "/images/products/prod-cashmere-sweater.jpg",
        options: [{ name: "Размер", values: ["S/M", "L/XL"] }],
        attributes: {
          Состав: "45% бэби-альпака, 40% шерсть, 15% полиамид",
          Посадка: "Оверсайз",
        },
        priceKopecks: 1190_000,
        ozonOfferId: "SF-CARD-TUNDRA",
        wbNmId: "219483713",
        collectionHandles: ["trikotazh"],
        variants: [
          {
            title: "S/M / Тауп",
            sku: "SF-CRD-TP-SM",
            barcode: "4680123400103",
            optionValues: { Размер: "S/M" },
            priceKopecks: 1190_000,
            costKopecks: 510_000,
            inventoryQty: 20,
            weightGrams: 610,
            isDefault: true,
          },
          {
            title: "L/XL / Тауп",
            sku: "SF-CRD-TP-LX",
            barcode: "4680123400110",
            optionValues: { Размер: "L/XL" },
            priceKopecks: 1190_000,
            costKopecks: 510_000,
            inventoryQty: 11,
            weightGrams: 660,
          },
        ],
      },
      {
        handle: "rubashka-iz-lna-beloe-more",
        title: "Рубашка из плотного льна «Белое море»",
        subtitle: "Костромской умягчённый лён 210 г/м²",
        description:
          "Универсальная рубашка прямого кроя с перламутровыми пуговицами. Специальная энзимная стирка делает ткань мягкой с первого дня.",
        productType: "Рубашка",
        vendor: "Северная Форма",
        tags: ["лён", "база"],
        imageUrl: "/images/products/prod-cashmere-sweater.jpg",
        options: [{ name: "Размер", values: ["S", "M", "L"] }],
        attributes: {
          Состав: "100% костромской лён",
          Плотность: "210 г/м²",
        },
        priceKopecks: 690_000,
        ozonOfferId: "SF-SHIRT-LINEN",
        collectionHandles: ["trikotazh"],
        variants: [
          {
            title: "S / Экрю",
            sku: "SF-SHR-EC-S",
            barcode: "4680123400127",
            optionValues: { Размер: "S" },
            priceKopecks: 690_000,
            costKopecks: 270_000,
            inventoryQty: 22,
            weightGrams: 340,
            isDefault: true,
          },
          {
            title: "M / Экрю",
            sku: "SF-SHR-EC-M",
            barcode: "4680123400134",
            optionValues: { Размер: "M" },
            priceKopecks: 690_000,
            costKopecks: 270_000,
            inventoryQty: 28,
            weightGrams: 360,
          },
          {
            title: "L / Экрю",
            sku: "SF-SHR-EC-L",
            barcode: "4680123400141",
            optionValues: { Размер: "L" },
            priceKopecks: 690_000,
            costKopecks: 270_000,
            inventoryQty: 16,
            weightGrams: 380,
          },
        ],
      },
      {
        handle: "bryuki-pryamye-sherstyanye-neva",
        title: "Брюки прямые шерстяные «Нева»",
        subtitle: "Костюмная шерсть с мягкими защипами",
        description:
          "Прямые брюки со средней посадкой и стрелками. Ткань держит форму в течение всего дня и практически не мнётся в поездках.",
        productType: "Брюки",
        vendor: "Северная Форма",
        tags: ["шерсть", "офис", "база"],
        imageUrl: "/images/products/prod-wool-coat.jpg",
        options: [{ name: "Размер", values: ["S", "M", "L"] }],
        attributes: {
          Состав: "70% шерсть, 28% вискоза, 2% эластан",
          Посадка: "Средняя, прямой силуэт",
        },
        priceKopecks: 890_000,
        wbNmId: "219483715",
        collectionHandles: ["trikotazh"],
        variants: [
          {
            title: "S / Графит",
            sku: "SF-TRS-GR-S",
            barcode: "4680123400158",
            optionValues: { Размер: "S" },
            priceKopecks: 890_000,
            costKopecks: 380_000,
            inventoryQty: 17,
            weightGrams: 510,
            isDefault: true,
          },
          {
            title: "M / Графит",
            sku: "SF-TRS-GR-M",
            barcode: "4680123400165",
            optionValues: { Размер: "M" },
            priceKopecks: 890_000,
            costKopecks: 380_000,
            inventoryQty: 24,
            weightGrams: 540,
          },
        ],
      },
      {
        handle: "hudi-iz-plotnogo-futera-ladoga",
        title: "Худи из плотного футера «Ладога»",
        subtitle: "Хлопок 460 г/м² петля, двойной капюшон",
        description:
          "Архитектурный худи из тяжёлого турецкого футера пенье без начёса. Держит объёмный силуэт после десятков стирок.",
        productType: "Худи",
        vendor: "Северная Форма",
        tags: ["хлопок", "база", "унисекс"],
        imageUrl: "/images/products/prod-puffer-jacket.jpg",
        options: [{ name: "Размер", values: ["S", "M", "L", "XL"] }],
        attributes: {
          Состав: "92% хлопок пенье, 8% полиэстер",
          Плотность: "460 г/м²",
        },
        priceKopecks: 749_000,
        ozonOfferId: "SF-HOOD-LADOGA",
        wbNmId: "219483716",
        collectionHandles: ["trikotazh"],
        variants: [
          {
            title: "M / Каменный серый",
            sku: "SF-HD-ST-M",
            barcode: "4680123400172",
            optionValues: { Размер: "M" },
            priceKopecks: 749_000,
            costKopecks: 295_000,
            inventoryQty: 35,
            weightGrams: 740,
            isDefault: true,
          },
          {
            title: "L / Каменный серый",
            sku: "SF-HD-ST-L",
            barcode: "4680123400189",
            optionValues: { Размер: "L" },
            priceKopecks: 749_000,
            costKopecks: 295_000,
            inventoryQty: 29,
            weightGrams: 780,
          },
        ],
      },
      {
        handle: "shopper-iz-voshchenogo-kanvasa-port",
        title: "Шоппер из вощёного канваса «Порт»",
        subtitle: "Водоотталкивающий хлопок 16 oz, кожаные ручки",
        description:
          "Вместительная городская сумка с отделением под ноутбук 16 дюймов, внутренним карманом на молнии и усиленным дном.",
        productType: "Сумка",
        vendor: "Северная Форма",
        tags: ["аксессуары", "канвас"],
        imageUrl: "/images/products/prod-leather-tote.jpg",
        options: [{ name: "Цвет", values: ["Хвойный", "Графит"] }],
        attributes: {
          Материал: "Вощёный хлопок 16 oz + натуральная кожа",
          Размер: "40 × 36 × 14 см",
        },
        priceKopecks: 549_000,
        ozonOfferId: "SF-TOTE-PORT",
        collectionHandles: ["aksessuary"],
        variants: [
          {
            title: "Хвойный",
            sku: "SF-TT-PN-OS",
            barcode: "4680123400196",
            optionValues: { Цвет: "Хвойный" },
            priceKopecks: 549_000,
            costKopecks: 215_000,
            inventoryQty: 40,
            weightGrams: 590,
            isDefault: true,
          },
          {
            title: "Графит",
            sku: "SF-TT-GR-OS",
            barcode: "4680123400202",
            optionValues: { Цвет: "Графит" },
            priceKopecks: 549_000,
            costKopecks: 215_000,
            inventoryQty: 27,
            weightGrams: 590,
          },
        ],
      },
      {
        handle: "sharf-kashemirovyy-vyuga",
        title: "Шарф кашемировый «Вьюга»",
        subtitle: "100% монгольский кашемир, 200 × 45 см",
        description:
          "Невесомый и исключительно тёплый шарф с деликатной бахромой. Поставляется в фирменной подарочной коробке.",
        productType: "Шарф",
        vendor: "Северная Форма",
        tags: ["кашемир", "подарок", "аксессуары"],
        imageUrl: "/images/products/prod-cashmere-sweater.jpg",
        options: [{ name: "Цвет", values: ["Песочный", "Графит"] }],
        attributes: {
          Состав: "100% кашемир",
          Размер: "200 × 45 см",
        },
        priceKopecks: 649_000,
        compareAtPriceKopecks: 749_000,
        wbNmId: "219483718",
        collectionHandles: ["aksessuary"],
        variants: [
          {
            title: "Песочный",
            sku: "SF-SCF-SD-OS",
            barcode: "4680123400219",
            optionValues: { Цвет: "Песочный" },
            priceKopecks: 649_000,
            compareAtPriceKopecks: 749_000,
            costKopecks: 280_000,
            inventoryQty: 42,
            weightGrams: 220,
            isDefault: true,
          },
          {
            title: "Графит",
            sku: "SF-SCF-GR-OS",
            barcode: "4680123400226",
            optionValues: { Цвет: "Графит" },
            priceKopecks: 649_000,
            compareAtPriceKopecks: 749_000,
            costKopecks: 280_000,
            inventoryQty: 31,
            weightGrams: 220,
          },
        ],
      },
      {
        handle: "shapka-bini-polyus",
        title: "Шапка бини из мериноса «Полюс»",
        subtitle: "100% меринос, двойной отворот без сдавливания",
        description:
          "Классическая зимняя шапка в рубчик, которая не электризует волосы и сохраняет тепло при сильном ветре.",
        productType: "Шапка",
        vendor: "Северная Форма",
        tags: ["меринос", "аксессуары"],
        imageUrl: "/images/products/prod-cashmere-sweater.jpg",
        options: [{ name: "Цвет", values: ["Хвойный", "Графит", "Молочный"] }],
        attributes: {
          Состав: "100% шерсть мериноса",
          Размер: "Единый (55–60 см)",
        },
        priceKopecks: 299_000,
        ozonOfferId: "SF-BEANIE-POLYUS",
        wbNmId: "219483719",
        collectionHandles: ["aksessuary"],
        variants: [
          {
            title: "Хвойный",
            sku: "SF-BN-PN-OS",
            barcode: "4680123400233",
            optionValues: { Цвет: "Хвойный" },
            priceKopecks: 299_000,
            costKopecks: 110_000,
            inventoryQty: 55,
            weightGrams: 130,
            isDefault: true,
          },
          {
            title: "Графит",
            sku: "SF-BN-GR-OS",
            barcode: "4680123400240",
            optionValues: { Цвет: "Графит" },
            priceKopecks: 299_000,
            costKopecks: 110_000,
            inventoryQty: 48,
            weightGrams: 130,
          },
        ],
      },
    ],
  );

  // Delivery configs for Северная Форма (6 providers + self-pickup)
  const sfDeliveryProviders: {
    code: DeliveryProviderCode;
    displayName: string;
    freeFrom: number | null;
    settings?: { pickupAddress?: string; pickupHours?: string };
  }[] = [
    { code: "ozon_delivery", displayName: "Ozon Доставка", freeFrom: 700_000 },
    { code: "cdek", displayName: "СДЭК", freeFrom: 700_000 },
    { code: "yandex_delivery", displayName: "Яндекс Доставка", freeFrom: 800_000 },
    { code: "boxberry", displayName: "Boxberry", freeFrom: 700_000 },
    { code: "fivepost", displayName: "5Post (Пятёрочка)", freeFrom: 600_000 },
    { code: "russian_post", displayName: "Почта России", freeFrom: 700_000 },
    {
      code: "custom_pickup",
      displayName: "Самовывоз из шоурума (Москва)",
      freeFrom: 0,
      settings: {
        pickupAddress: "г. Москва, Хлебозавод №9, Новодмитровская ул., д. 1, стр. 16",
        pickupHours: "Ежедневно 11:00–21:00",
      },
    },
  ];

  for (const dp of sfDeliveryProviders) {
    const existing = await db
      .select()
      .from(deliveryProviderConfigs)
      .where(
        and(
          eq(deliveryProviderConfigs.storeId, sfStoreId),
          eq(deliveryProviderConfigs.providerCode, dp.code),
        ),
      )
      .limit(1);
    if (!existing[0]) {
      await db.insert(deliveryProviderConfigs).values({
        storeId: sfStoreId,
        providerCode: dp.code,
        displayName: dp.displayName,
        isEnabled: true,
        isSandbox: dp.code !== "custom_pickup",
        encryptedCredentials:
          dp.code === "custom_pickup"
            ? null
            : encryptJson({ mode: "sandbox", apiKey: `demo_${dp.code}_key_9842` }),
        credentialsMask:
          dp.code === "custom_pickup" ? null : maskSecret(`demo_${dp.code}_key_9842`),
        senderCity: "Москва",
        senderAddress: "г. Москва, Новодмитровская ул., д. 1",
        freeShippingFromKopecks: dp.freeFrom,
        settings: dp.settings ?? {},
      });
    }
  }

  // Payment configs for Северная Форма (Vitrina Pay + ЮKassa + СБП + COD)
  const sfPayments: {
    code: PaymentProviderCode;
    displayName: string;
    sortOrder: number;
    fiscalProvider: "yookassa_54fz" | "atol_online" | "none";
  }[] = [
    { code: "vitrina_pay", displayName: "Витрина Pay (карты РФ, СБП, T-Pay)", sortOrder: 0, fiscalProvider: "yookassa_54fz" },
    { code: "yookassa", displayName: "ЮKassa", sortOrder: 1, fiscalProvider: "yookassa_54fz" },
    { code: "sbp", displayName: "СБП по QR-коду", sortOrder: 2, fiscalProvider: "yookassa_54fz" },
    { code: "cod", displayName: "Оплата при получении в ПВЗ", sortOrder: 3, fiscalProvider: "none" },
  ];

  for (const pm of sfPayments) {
    const existing = await db
      .select()
      .from(paymentProviderConfigs)
      .where(
        and(
          eq(paymentProviderConfigs.storeId, sfStoreId),
          eq(paymentProviderConfigs.providerCode, pm.code),
        ),
      )
      .limit(1);
    if (!existing[0]) {
      await db.insert(paymentProviderConfigs).values({
        storeId: sfStoreId,
        providerCode: pm.code,
        displayName: pm.displayName,
        isEnabled: true,
        isSandbox: pm.code !== "cod",
        encryptedCredentials:
          pm.code === "cod"
            ? null
            : encryptJson({ shopId: "394812", secretKey: `test_sk_${pm.code}_7719` }),
        credentialsMask:
          pm.code === "cod" ? null : maskSecret(`test_sk_${pm.code}_7719`),
        fiscalProvider: pm.fiscalProvider,
        taxSystem: "usn_income",
        defaultVatCode: 1,
        sortOrder: pm.sortOrder,
      });
    }
  }

  // Marketplace connections (Ozon + WB)
  for (const mp of [
    {
      marketplace: "ozon" as const,
      displayName: "Ozon Seller — Северная Форма",
      secret: "ozon_api_live_89f3a91c",
      summary: { syncedProducts: 8, updatedStocks: 18, errors: 0 },
    },
    {
      marketplace: "wildberries" as const,
      displayName: "Wildberries — ИП Смирнова А.А.",
      secret: "wb_token_eyJhbGciOi91ab",
      summary: { syncedProducts: 7, updatedStocks: 16, errors: 0 },
    },
  ]) {
    const existing = await db
      .select()
      .from(marketplaceConnections)
      .where(
        and(
          eq(marketplaceConnections.storeId, sfStoreId),
          eq(marketplaceConnections.marketplace, mp.marketplace),
        ),
      )
      .limit(1);
    if (!existing[0]) {
      await db.insert(marketplaceConnections).values({
        storeId: sfStoreId,
        marketplace: mp.marketplace,
        displayName: mp.displayName,
        status: "connected",
        isSandbox: true,
        encryptedCredentials: encryptJson({ token: mp.secret }),
        credentialsMask: maskSecret(mp.secret),
        syncStockEnabled: true,
        syncPricesEnabled: false,
        lastSyncAt: daysAgo(0),
        lastSyncStatus: "ok",
        lastSyncSummary: mp.summary,
      });
    }
  }

  // Promo codes for Северная Форма
  for (const promo of [
    {
      code: "WELCOME10",
      description: "Скидка 10% на первый заказ",
      discountType: "percent" as const,
      discountValue: 10,
      minOrderKopecks: 300_000,
      maxDiscountKopecks: 500_000,
      usedCount: 14,
    },
    {
      code: "FREESHIP",
      description: "Бесплатная доставка по РФ от 5 000 ₽",
      discountType: "free_shipping" as const,
      discountValue: 0,
      minOrderKopecks: 500_000,
      maxDiscountKopecks: null,
      usedCount: 9,
    },
  ]) {
    const existing = await db
      .select()
      .from(promoCodes)
      .where(and(eq(promoCodes.storeId, sfStoreId), eq(promoCodes.code, promo.code)))
      .limit(1);
    if (!existing[0]) {
      await db.insert(promoCodes).values({
        storeId: sfStoreId,
        code: promo.code,
        description: promo.description,
        discountType: promo.discountType,
        discountValue: promo.discountValue,
        minOrderKopecks: promo.minOrderKopecks,
        maxDiscountKopecks: promo.maxDiscountKopecks,
        usedCount: promo.usedCount,
        isActive: true,
      });
    }
  }

  // Static pages & Menus for Северная Форма
  for (const pg of [
    {
      slug: "about",
      title: "О бренде «Северная Форма»",
      bodyMarkdown:
        "# Северная Форма\n\nМы создаём вневременной гардероб из натуральных тканей в Санкт-Петербурге с 2021 года.\n\n- Собственный экспериментальный цех и контроль каждой партии\n- Натуральный меринос, кашемир, костромской лён и мембрана 10 000 мм\n- Прямые продажи без посредников и честная гарантия",
    },
    {
      slug: "delivery",
      title: "Доставка и оплата",
      bodyMarkdown:
        "# Доставка по всей России\n\nОтправляем заказы со склада в Москве в течение 24 часов через Ozon Доставку, СДЭК, Яндекс Доставку, Boxberry, 5Post и Почту России.\n\n**Бесплатная доставка** действует на заказы от 7 000 ₽.\n\nПри оплате онлайн формируется официальный фискальный чек по 54-ФЗ.",
    },
    {
      slug: "returns",
      title: "Обмен и возврат",
      bodyMarkdown:
        "# Простой возврат за 14 дней\n\nЕсли вещь не подошла по размеру или оттенку, вы можете вернуть её в течение 14 календарных дней через ближайший ПВЗ СДЭК или Ozon.",
    },
  ]) {
    const existing = await db
      .select()
      .from(storePages)
      .where(and(eq(storePages.storeId, sfStoreId), eq(storePages.slug, pg.slug)))
      .limit(1);
    if (!existing[0]) {
      await db.insert(storePages).values({
        storeId: sfStoreId,
        slug: pg.slug,
        title: pg.title,
        bodyMarkdown: pg.bodyMarkdown,
        isPublished: true,
      });
    }
  }

  for (const menu of [
    {
      location: "header" as const,
      title: "Главное меню",
      items: [
        { id: "m1", label: "Каталог", url: "/catalog" },
        { id: "m2", label: "Верхняя одежда", url: "/collections/verkhnyaya-odezhda" },
        { id: "m3", label: "Трикотаж", url: "/collections/trikotazh" },
        { id: "m4", label: "Аксессуары", url: "/collections/aksessuary" },
        { id: "m5", label: "О бренде", url: "/pages/about" },
      ],
    },
    {
      location: "footer_info" as const,
      title: "Покупателям",
      items: [
        { id: "f1", label: "Доставка и оплата", url: "/pages/delivery" },
        { id: "f2", label: "Обмен и возврат", url: "/pages/returns" },
        { id: "f3", label: "О бренде", url: "/pages/about" },
      ],
    },
  ]) {
    const existing = await db
      .select()
      .from(storeMenus)
      .where(and(eq(storeMenus.storeId, sfStoreId), eq(storeMenus.location, menu.location)))
      .limit(1);
    if (!existing[0]) {
      await db.insert(storeMenus).values({
        storeId: sfStoreId,
        location: menu.location,
        title: menu.title,
        items: menu.items,
      });
    }
  }

  // 6 Realistic Orders + Customers + Shipments + 54-ФЗ Receipts for Северная Форма
  const sfOrderSpecs = [
    {
      orderNumber: "SF-1001",
      customerName: "Елена Соколова",
      customerEmail: "elena.sokolova@yandex.ru",
      customerPhone: "+7 (916) 231-44-09",
      city: "Санкт-Петербург",
      address: "ПВЗ СДЭК, Невский пр., д. 88",
      pvzCode: "SPB-142",
      pvzName: "СДЭК Невский 88",
      deliveryProvider: "cdek" as const,
      deliveryMode: "pvz" as const,
      paymentProvider: "vitrina_pay" as const,
      status: "delivered" as const,
      paymentStatus: "paid" as const,
      shipmentStatus: "delivered" as const,
      trackingNumber: "CDEK-1489204412",
      daysAgoCreated: 18,
      productHandles: ["palto-sherstyanoe-ford", "sharf-kashemirovyy-vyuga"],
      promoCode: "WELCOME10",
      discountPercent: 10,
      deliveryKopecks: 0,
    },
    {
      orderNumber: "SF-1002",
      customerName: "Михаил Кузнецов",
      customerEmail: "m.kuznetsov@mail.ru",
      customerPhone: "+7 (903) 519-77-12",
      city: "Москва",
      address: "г. Москва, ул. Покровка, д. 28, кв. 14",
      pvzCode: null,
      pvzName: null,
      deliveryProvider: "yandex_delivery" as const,
      deliveryMode: "courier" as const,
      paymentProvider: "yookassa" as const,
      status: "delivered" as const,
      paymentStatus: "paid" as const,
      shipmentStatus: "delivered" as const,
      trackingNumber: "YNDX-99402811",
      daysAgoCreated: 13,
      productHandles: ["parka-membrannaya-kareliya"],
      promoCode: null,
      discountPercent: 0,
      deliveryKopecks: 0,
    },
    {
      orderNumber: "SF-1003",
      customerName: "Ольга Морозова",
      customerEmail: "olga.morozova@gmail.com",
      customerPhone: "+7 (922) 104-63-88",
      city: "Екатеринбург",
      address: "ПВЗ Ozon, ул. Малышева, д. 51",
      pvzCode: "EKB-OZ-019",
      pvzName: "Ozon Малышева 51",
      deliveryProvider: "ozon_delivery" as const,
      deliveryMode: "pvz" as const,
      paymentProvider: "sbp" as const,
      status: "shipped" as const,
      paymentStatus: "paid" as const,
      shipmentStatus: "in_transit" as const,
      trackingNumber: "OZON-5501928374",
      daysAgoCreated: 6,
      productHandles: ["sviter-iz-merinosa-skandi", "shapka-bini-polyus"],
      promoCode: null,
      discountPercent: 0,
      deliveryKopecks: 0,
    },
    {
      orderNumber: "SF-1004",
      customerName: "Артём Лебедев",
      customerEmail: "artem.lebedev@bk.ru",
      customerPhone: "+7 (917) 884-21-55",
      city: "Казань",
      address: "Постамат 5Post, Пятёрочка, ул. Баумана, д. 44",
      pvzCode: "KZN-5P-204",
      pvzName: "5Post Баумана 44",
      deliveryProvider: "fivepost" as const,
      deliveryMode: "postamat" as const,
      paymentProvider: "vitrina_pay" as const,
      status: "shipped" as const,
      paymentStatus: "paid" as const,
      shipmentStatus: "arrived_at_pvz" as const,
      trackingNumber: "5P-772819002",
      daysAgoCreated: 4,
      productHandles: ["hudi-iz-plotnogo-futera-ladoga", "shopper-iz-voshchenogo-kanvasa-port"],
      promoCode: "FREESHIP",
      discountPercent: 0,
      deliveryKopecks: 0,
    },
    {
      orderNumber: "SF-1005",
      customerName: "Наталья Захарова",
      customerEmail: "n.zakharova@yandex.ru",
      customerPhone: "+7 (913) 402-19-74",
      city: "Новосибирск",
      address: "ПВЗ Boxberry, Красный пр., д. 65",
      pvzCode: "NSK-BB-088",
      pvzName: "Boxberry Красный пр. 65",
      deliveryProvider: "boxberry" as const,
      deliveryMode: "pvz" as const,
      paymentProvider: "yookassa" as const,
      status: "processing" as const,
      paymentStatus: "paid" as const,
      shipmentStatus: "created" as const,
      trackingNumber: "BB-61029384",
      daysAgoCreated: 2,
      productHandles: ["kardigan-obemnyy-tundra", "rubashka-iz-lna-beloe-more"],
      promoCode: null,
      discountPercent: 0,
      deliveryKopecks: 0,
    },
    {
      orderNumber: "SF-1006",
      customerName: "Игорь Павлов",
      customerEmail: "igor.pavlov@list.ru",
      customerPhone: "+7 (928) 650-33-14",
      city: "Краснодар",
      address: "Отделение Почты России 350000, ул. Красная, д. 102",
      pvzCode: "350000",
      pvzName: "Почта России 350000",
      deliveryProvider: "russian_post" as const,
      deliveryMode: "post_office" as const,
      paymentProvider: "cod" as const,
      status: "confirmed" as const,
      paymentStatus: "pending" as const,
      shipmentStatus: "awaiting_pickup" as const,
      trackingNumber: "80081294012841",
      daysAgoCreated: 1,
      productHandles: ["bryuki-pryamye-sherstyanye-neva"],
      promoCode: null,
      discountPercent: 0,
      deliveryKopecks: 39_000,
    },
  ];

  let totalOrdersCreated = 0;

  for (let idx = 0; idx < sfOrderSpecs.length; idx += 1) {
    const spec = sfOrderSpecs[idx];
    if (!spec) continue;

    const existingOrder = await db
      .select()
      .from(orders)
      .where(and(eq(orders.storeId, sfStoreId), eq(orders.orderNumber, spec.orderNumber)))
      .limit(1);
    if (existingOrder[0]) continue;

    // Customer upsert
    let cust = (
      await db
        .select()
        .from(customers)
        .where(and(eq(customers.storeId, sfStoreId), eq(customers.email, spec.customerEmail)))
        .limit(1)
    )[0];

    const itemsToInsert = spec.productHandles
      .map((handle) => sfProducts.get(handle))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));

    const subtotalKopecks = itemsToInsert.reduce(
      (sum, item) => sum + item.defaultVariant.priceKopecks,
      0,
    );
    const discountKopecks =
      spec.discountPercent > 0
        ? Math.min(Math.round((subtotalKopecks * spec.discountPercent) / 100), 500_000)
        : 0;
    const totalKopecks = subtotalKopecks - discountKopecks + spec.deliveryKopecks;
    const { feeRateBps, feeAmountKopecks } = calculatePlatformFeeKopecks(
      totalKopecks,
      "grow",
      spec.paymentProvider,
    );
    const createdAt = daysAgo(spec.daysAgoCreated);

    if (!cust) {
      const insertedCust = await db
        .insert(customers)
        .values({
          storeId: sfStoreId,
          email: spec.customerEmail,
          phone: spec.customerPhone,
          fullName: spec.customerName,
          city: spec.city,
          acceptsMarketing: true,
          ordersCount: 1,
          totalSpentKopecks: totalKopecks,
          lastOrderAt: createdAt,
        })
        .returning();
      cust = insertedCust[0];
    }

    const insertedOrder = await db
      .insert(orders)
      .values({
        storeId: sfStoreId,
        customerId: cust?.id ?? null,
        orderNumber: spec.orderNumber,
        status: spec.status,
        paymentStatus: spec.paymentStatus,
        paymentProvider: spec.paymentProvider,
        externalPaymentId:
          spec.paymentProvider === "cod" ? null : `pay_${spec.orderNumber.toLowerCase()}_91`,
        customerEmail: spec.customerEmail,
        customerPhone: spec.customerPhone,
        customerName: spec.customerName,
        deliveryProvider: spec.deliveryProvider,
        deliveryMode: spec.deliveryMode,
        deliveryCity: spec.city,
        deliveryAddress: spec.address,
        deliveryPvzCode: spec.pvzCode,
        deliveryPvzName: spec.pvzName,
        deliveryTariffCode: `${spec.deliveryProvider}_${spec.deliveryMode}`,
        deliveryEtaText: "2–4 дня",
        promoCode: spec.promoCode,
        subtotalKopecks,
        discountKopecks,
        deliveryKopecks: spec.deliveryKopecks,
        totalKopecks,
        platformFeeKopecks: feeAmountKopecks,
        paidAt: spec.paymentStatus === "paid" ? createdAt : null,
        createdAt,
        updatedAt: createdAt,
      })
      .returning();

    const orderRow = insertedOrder[0];
    if (!orderRow) continue;
    totalOrdersCreated += 1;

    for (const item of itemsToInsert) {
      await db.insert(orderItems).values({
        storeId: sfStoreId,
        orderId: orderRow.id,
        productId: item.productId,
        variantId: item.defaultVariant.id,
        title: item.title,
        variantTitle: item.defaultVariant.title,
        sku: item.defaultVariant.sku,
        imageUrl: item.imageUrl,
        quantity: 1,
        unitPriceKopecks: item.defaultVariant.priceKopecks,
        totalPriceKopecks: item.defaultVariant.priceKopecks,
        vatCode: 1,
        weightGrams: item.defaultVariant.weightGrams,
      });
    }

    // Shipment
    await db.insert(shipments).values({
      storeId: sfStoreId,
      orderId: orderRow.id,
      providerCode: spec.deliveryProvider,
      mode: spec.deliveryMode,
      status: spec.shipmentStatus,
      trackingNumber: spec.trackingNumber,
      pvzCode: spec.pvzCode,
      pvzAddress: spec.address,
      recipientCity: spec.city,
      recipientAddress: spec.address,
      weightGrams: itemsToInsert.reduce((s, i) => s + i.defaultVariant.weightGrams, 0),
      deliveryCostKopecks: spec.deliveryKopecks,
      estimatedDeliveryAt: daysFromNow(Math.max(0, 3 - spec.daysAgoCreated)),
      deliveredAt: spec.shipmentStatus === "delivered" ? daysAgo(spec.daysAgoCreated - 2) : null,
      trackingHistory: [
        {
          timestamp: createdAt.toISOString(),
          status: "created",
          location: "Москва",
          description: "Создана электронная накладная, заказ передан на сборку",
        },
        ...(spec.shipmentStatus !== "created"
          ? [
              {
                timestamp: daysAgo(Math.max(0, spec.daysAgoCreated - 1)).toISOString(),
                status: spec.shipmentStatus,
                location: spec.city,
                description:
                  spec.shipmentStatus === "delivered"
                    ? "Заказ вручён получателю"
                    : spec.shipmentStatus === "arrived_at_pvz"
                      ? "Заказ прибыл в пункт выдачи и готов к получению"
                      : "Посылка в пути в город получателя",
              },
            ]
          : []),
      ],
      createdAt,
    });

    // Platform fee ledger entry
    if (feeAmountKopecks > 0) {
      await db.insert(platformFeeLedger).values({
        storeId: sfStoreId,
        orderId: orderRow.id,
        paymentProvider: spec.paymentProvider,
        orderAmountKopecks: totalKopecks,
        feeRateBps,
        feeAmountKopecks,
        status: "accrued",
        createdAt,
      });
    }

    // 54-ФЗ Fiscal Receipt for paid orders
    if (spec.paymentStatus === "paid") {
      await db.insert(fiscalReceipts).values({
        storeId: sfStoreId,
        orderId: orderRow.id,
        provider: "yookassa_54fz",
        receiptType: "sell",
        status: "issued",
        amountKopecks: totalKopecks,
        taxSystem: "usn_income",
        fiscalDocumentNumber: String(14200 + idx),
        fiscalStorageNumber: "7281440500912834",
        fiscalSign: String(3849201440 + idx * 17),
        ofdName: "Платформа ОФД",
        ofdReceiptUrl: `https://lk.platformaofd.ru/web/noauth/cheque?fn=7281440500912834&fd=${14200 + idx}`,
        payload: {
          inn: "772816897110",
          legalName: "ИП Смирнова Анна Алексеевна",
          customerEmail: spec.customerEmail,
          customerPhone: spec.customerPhone,
          taxSystem: "usn_income",
          items: itemsToInsert.map((item) => ({
            name: `${item.title} (${item.defaultVariant.title})`,
            sku: item.defaultVariant.sku,
            quantity: 1,
            priceKopecks: item.defaultVariant.priceKopecks,
            sumKopecks: item.defaultVariant.priceKopecks,
            vatCode: 1,
            paymentMethod: "full_prepayment",
            paymentSubject: "commodity",
          })),
          totalKopecks,
        },
        issuedAt: createdAt,
        createdAt,
      });
    }
  }

  // Billing invoices for Северная Форма
  for (const inv of [
    {
      invoiceNumber: "INV-2026-SF-001",
      amountKopecks: 799_000,
      description: "Подписка «Витрина — Рост» (ежемесячный период)",
      paidAt: daysAgo(42),
    },
    {
      invoiceNumber: "INV-2026-SF-002",
      amountKopecks: 799_000,
      description: "Подписка «Витрина — Рост» (текущий период)",
      paidAt: daysAgo(12),
    },
  ]) {
    const existingInv = await db
      .select()
      .from(billingInvoices)
      .where(eq(billingInvoices.invoiceNumber, inv.invoiceNumber))
      .limit(1);
    if (!existingInv[0]) {
      await db.insert(billingInvoices).values({
        storeId: sfStoreId,
        subscriptionId: sfBase.subscription?.id ?? null,
        invoiceNumber: inv.invoiceNumber,
        type: "subscription",
        status: "paid",
        amountKopecks: inv.amountKopecks,
        description: inv.description,
        paidAt: inv.paidAt,
        lineItems: [
          {
            title: inv.description,
            quantity: 1,
            unitPriceKopecks: inv.amountKopecks,
            totalKopecks: inv.amountKopecks,
          },
        ],
        createdAt: inv.paidAt,
      });
    }
  }

  // Reviews for Северная Форма
  const sfReviewCount = await db
    .select()
    .from(productReviews)
    .where(eq(productReviews.storeId, sfStoreId))
    .limit(1);

  if (!sfReviewCount[0]) {
    const coat = sfProducts.get("palto-sherstyanoe-ford");
    const sweater = sfProducts.get("sviter-iz-merinosa-skandi");
    const parka = sfProducts.get("parka-membrannaya-kareliya");

    const reviewsData = [
      coat && {
        storeId: sfStoreId,
        productId: coat.productId,
        authorName: "Елена С.",
        authorCity: "Санкт-Петербург",
        rating: 5,
        title: "Идеальная посадка и плотная шерсть",
        body: "Пальто село безупречно, ткань не мнётся и держит тепло даже при сыром питерском ветре. Доставили в ПВЗ СДЭК за 2 дня.",
        isVerifiedPurchase: true,
        merchantReply: "Елена, благодарим за отзыв! Носите с удовольствием в любую погоду.",
        repliedAt: daysAgo(14),
      },
      sweater && {
        storeId: sfStoreId,
        productId: sweater.productId,
        authorName: "Ольга М.",
        authorCity: "Екатеринбург",
        rating: 5,
        title: "Очень мягкий меринос",
        body: "Абсолютно не колется на голое тело, оттенок «Молочный» вживую ещё благороднее, чем на фото.",
        isVerifiedPurchase: true,
      },
      parka && {
        storeId: sfStoreId,
        productId: parka.productId,
        authorName: "Михаил К.",
        authorCity: "Москва",
        rating: 5,
        title: "Тёплая и не продувается",
        body: "Проверил в −15 с сильным ветром — комфортно в одном тонком свитере. Магнитные кнопки — супер удобная деталь.",
        isVerifiedPurchase: true,
      },
    ].filter((r): r is NonNullable<typeof r> => Boolean(r));

    for (const r of reviewsData) {
      await db.insert(productReviews).values(r);
    }
  }

  // Sample completed import job + webhook + audit log for Северная Форма
  const existingJobs = await db
    .select()
    .from(importJobs)
    .where(eq(importJobs.storeId, sfStoreId))
    .limit(1);
  if (!existingJobs[0]) {
    await db.insert(importJobs).values({
      storeId: sfStoreId,
      createdByUserId: anna.id,
      source: "ozon_api",
      status: "completed",
      totalItems: 10,
      processedItems: 10,
      createdItems: 10,
      updatedItems: 0,
      failedItems: 0,
      sourceMeta: { marketplace: "ozon", syncedWarehouses: ["Москва ФБС"] },
      startedAt: daysAgo(20),
      finishedAt: daysAgo(20),
    });
  }

  const existingWh = await db
    .select()
    .from(webhooks)
    .where(eq(webhooks.storeId, sfStoreId))
    .limit(1);
  if (!existingWh[0]) {
    await db.insert(webhooks).values({
      storeId: sfStoreId,
      url: "https://crm.severforma.ru/hooks/vitrina",
      events: ["order.created", "order.paid", "shipment.delivered"],
      secret: "whsec_severforma_demo_9912ab",
      isActive: true,
      lastStatusCode: 200,
      lastDeliveredAt: daysAgo(1),
    });
  }

  // ==========================================================================
  // STORE 2: ТехноЛавка (slug: technolavka, theme: techno, plan: basic)
  // ==========================================================================
  const tlBase = await seedStoreBase(db, {
    ownerId: dmitry.id,
    name: "ТехноЛавка",
    slug: "technolavka",
    themeCode: "techno",
    planCode: "basic",
    description:
      "Официальный магазин современной электроники, кастомной периферии и GaN-аксессуаров с гарантией 12 месяцев.",
    contactEmail: "support@technolavka.ru",
    contactPhone: "+7 (812) 648-90-15",
    supportTelegram: "@technolavka_ru",
    city: "Санкт-Петербург",
    legalName: "ООО «ТехноЛавка»",
    inn: "7810452311",
    ogrn: "1227800149823",
    kpp: "781001001",
    legalAddress: "196084, г. Санкт-Петербург, Московский пр., д. 97, лит. А",
    bankName: "ПАО «Сбербанк»",
    bik: "044030653",
    checkingAccount: "40702810955000048219",
    orderPrefix: "TL",
    nextOrderSeq: 1004,
    freeShippingThresholdKopecks: 1_000_000,
  });

  const tlStoreId = tlBase.store.id;

  const tlProducts = await seedProductsAndCollections(
    db,
    tlStoreId,
    [
      {
        handle: "audio",
        title: "Аудио и стриминг",
        description: "Беспроводные ANC-наушники и 4K-камеры для работы и контента.",
        imageUrl: "/images/products/prod-bt-speaker.jpg",
        sortOrder: 0,
      },
      {
        handle: "rabochee-mesto",
        title: "Рабочее место и питание",
        description: "Механические клавиатуры, ультралёгкие мыши 8K и GaN-зарядки.",
        imageUrl: "/images/heroes/warehouse-hero.jpg",
        sortOrder: 1,
      },
    ],
    [
      {
        handle: "naushniki-pulse-pro-anc",
        title: "Беспроводные наушники Pulse Pro ANC",
        subtitle: "Гибридный ANC −48 дБ, LDAC, до 60 часов работы",
        description:
          "Полноразмерные наушники с 40-мм титановыми драйверами, поддержкой Hi-Res Audio Wireless (LDAC) и одновременным подключением к ноутбуку и смартфону.",
        productType: "Наушники",
        vendor: "Pulse Audio",
        tags: ["ANC", "LDAC", "хит"],
        imageUrl: "/images/products/prod-anc-headphones.jpg",
        options: [{ name: "Цвет", values: ["Графитовый чёрный", "Титановый серый"] }],
        attributes: {
          Шумоподавление: "Гибридное ANC до −48 дБ",
          Кодеки: "LDAC, AAC, SBC",
          Автономность: "60 ч (42 ч с ANC)",
          Интерфейс: "Bluetooth 5.4, USB-C аудио, 3.5 мм",
          Вес: "258 г",
        },
        priceKopecks: 1490_000,
        compareAtPriceKopecks: 1690_000,
        ozonOfferId: "TL-PULSE-ANC",
        collectionHandles: ["audio"],
        variants: [
          {
            title: "Графитовый чёрный",
            sku: "TL-HP-BLK",
            barcode: "4690555000011",
            optionValues: { Цвет: "Графитовый чёрный" },
            priceKopecks: 1490_000,
            compareAtPriceKopecks: 1690_000,
            costKopecks: 820_000,
            inventoryQty: 24,
            weightGrams: 540,
            isDefault: true,
          },
          {
            title: "Титановый серый",
            sku: "TL-HP-TIT",
            barcode: "4690555000028",
            optionValues: { Цвет: "Титановый серый" },
            priceKopecks: 1490_000,
            compareAtPriceKopecks: 1690_000,
            costKopecks: 820_000,
            inventoryQty: 15,
            weightGrams: 540,
          },
        ],
      },
      {
        handle: "klaviatura-keyforge-75-aluminum",
        title: "Механическая клавиатура KeyForge 75% Aluminum",
        subtitle: "Фрезерованный CNC-алюминий, Gasket Mount, Hot-Swap",
        description:
          "Кастомная беспроводная механика с русской и английской гравировкой PBT-кейкапов, шумоизоляцией Poron и трёхрежимным подключением (USB-C / 2.4 ГГц / Bluetooth 5.3).",
        productType: "Клавиатура",
        vendor: "KeyForge",
        tags: ["механика", "hot-swap", "CNC"],
        imageUrl: "/images/products/prod-mech-keyboard.jpg",
        options: [{ name: "Переключатели", values: ["Linear Cream", "Tactile Ice"] }],
        attributes: {
          Формат: "75% (82 клавиши + энкодер)",
          Корпус: "CNC алюминий 6063, анодирование",
          Подключение: "USB-C / 2.4 ГГц / Bluetooth 5.3",
          Аккумулятор: "4000 мА·ч",
          Раскладка: "RU / EN (PBT Double-Shot)",
        },
        priceKopecks: 1290_000,
        ozonOfferId: "TL-KF75-ALU",
        collectionHandles: ["rabochee-mesto"],
        variants: [
          {
            title: "Linear Cream (тихие линейные)",
            sku: "TL-KB-LIN",
            barcode: "4690555000035",
            optionValues: { Переключатели: "Linear Cream" },
            priceKopecks: 1290_000,
            costKopecks: 690_000,
            inventoryQty: 18,
            weightGrams: 1680,
            isDefault: true,
          },
          {
            title: "Tactile Ice (тактильные)",
            sku: "TL-KB-TAC",
            barcode: "4690555000042",
            optionValues: { Переключатели: "Tactile Ice" },
            priceKopecks: 1290_000,
            costKopecks: 690_000,
            inventoryQty: 11,
            weightGrams: 1680,
          },
        ],
      },
      {
        handle: "poverbank-voltcore-25000-140w",
        title: "Внешний аккумулятор VoltCore 25000 мА·ч 140W PD",
        subtitle: "Power Delivery 3.1 для MacBook Pro и игровых ноутбуков",
        description:
          "Мощный пауэрбанк с информативным OLED-экраном мощности в реальном времени. Разрешён к провозу в ручной клади (90 Вт·ч).",
        productType: "Питание",
        vendor: "VoltCore",
        tags: ["PD 3.1", "140W", "путешествия"],
        imageUrl: "/images/products/prod-gan-charger.jpg",
        options: [{ name: "Комплектация", values: ["С кабелем 240W USB-C"] }],
        attributes: {
          Ёмкость: "25 000 мА·ч (90 Вт·ч)",
          Мощность_выхода: "USB-C1 140 Вт, USB-C2 65 Вт, USB-A 30 Вт",
          Дисплей: "OLED (напряжение, ток, температура)",
          Вес: "590 г",
        },
        priceKopecks: 799_000,
        collectionHandles: ["rabochee-mesto"],
        variants: [
          {
            title: "25000 мА·ч + кабель 240W",
            sku: "TL-PB-140W",
            barcode: "4690555000059",
            optionValues: { Комплектация: "С кабелем 240W USB-C" },
            priceKopecks: 799_000,
            costKopecks: 410_000,
            inventoryQty: 32,
            weightGrams: 680,
            isDefault: true,
          },
        ],
      },
      {
        handle: "zaryadka-gan-hub-160w",
        title: "Зарядная станция GaN Hub 160W (4 порта)",
        subtitle: "3× USB-C + 1× USB-A, интеллектуальное распределение тока",
        description:
          "Заменяет сразу четыре блока питания на рабочем столе. Одновременно заряжает два ноутбука, планшет и смартфон без перегрева.",
        productType: "Зарядное устройство",
        vendor: "VoltCore",
        tags: ["GaN", "160W", "USB-C"],
        imageUrl: "/images/products/prod-gan-charger.jpg",
        options: [{ name: "Вилка", values: ["EU (Российская)"] }],
        attributes: {
          Технология: "GaN III Pro",
          Порты: "3× USB-C (до 140 Вт) + 1× USB-A",
          Протоколы: "PD 3.1, PPS, QC 4.0+",
          Защита: "От перегрева, перегрузки и КЗ",
        },
        priceKopecks: 549_000,
        collectionHandles: ["rabochee-mesto"],
        variants: [
          {
            title: "EU / Графит",
            sku: "TL-GAN-160",
            barcode: "4690555000066",
            optionValues: { Вилка: "EU (Российская)" },
            priceKopecks: 549_000,
            costKopecks: 260_000,
            inventoryQty: 45,
            weightGrams: 320,
            isDefault: true,
          },
        ],
      },
      {
        handle: "mysh-airtrack-pro-8k",
        title: "Беспроводная мышь AirTrack Pro 8K",
        subtitle: "54 г, сенсор PAW3950, опрос 8000 Гц, оптические свичи",
        description:
          "Сверхлёгкая симметричная мышь с магниевым каркасом, PTFE-глайдами и комплектным 8K-донглом для минимальной задержки в работе и играх.",
        productType: "Мышь",
        vendor: "KeyForge",
        tags: ["8K", "ультралёгкая", "PAW3950"],
        imageUrl: "/images/products/prod-mech-keyboard.jpg",
        options: [{ name: "Цвет", values: ["Матовый чёрный", "Белый"] }],
        attributes: {
          Сенсор: "PixArt PAW3950 (30 000 DPI)",
          Частота_опроса: "до 8000 Гц (донгл в комплекте)",
          Вес: "54 г",
          Автономность: "до 90 часов",
        },
        priceKopecks: 699_000,
        collectionHandles: ["rabochee-mesto"],
        variants: [
          {
            title: "Матовый чёрный",
            sku: "TL-MS-BLK",
            barcode: "4690555000073",
            optionValues: { Цвет: "Матовый чёрный" },
            priceKopecks: 699_000,
            costKopecks: 340_000,
            inventoryQty: 29,
            weightGrams: 210,
            isDefault: true,
          },
          {
            title: "Белый",
            sku: "TL-MS-WHT",
            barcode: "4690555000080",
            optionValues: { Цвет: "Белый" },
            priceKopecks: 699_000,
            costKopecks: 340_000,
            inventoryQty: 21,
            weightGrams: 210,
          },
        ],
      },
      {
        handle: "veb-kamera-streamlens-4k-hdr",
        title: "Веб-камера StreamLens 4K HDR Автофокус",
        subtitle: "Матрица Sony STARVIS 1/2\", 4K 60fps, PDAF автофокус",
        description:
          "Профессиональная картинка для созвонов и стримов даже при слабом комнатном освещении. Металлическая шторка приватности и магнитное крепление.",
        productType: "Веб-камера",
        vendor: "StreamLens",
        tags: ["4K", "Sony STARVIS", "стриминг"],
        imageUrl: "/images/products/prod-bt-speaker.jpg",
        options: [{ name: "Комплектация", values: ["Камера + настольный штатив"] }],
        attributes: {
          Сенсор: "Sony STARVIS 1/2\"",
          Видео: "4K @ 30fps HDR / 1080p @ 60fps",
          Автофокус: "Фазовый PDAF + трекинг лица",
          Микрофоны: "Два направленных с шумоподавлением",
        },
        priceKopecks: 1090_000,
        collectionHandles: ["audio"],
        variants: [
          {
            title: "Стандарт + мини-штатив",
            sku: "TL-CAM-4K",
            barcode: "4690555000097",
            optionValues: { Комплектация: "Камера + настольный штатив" },
            priceKopecks: 1090_000,
            costKopecks: 560_000,
            inventoryQty: 16,
            weightGrams: 390,
            isDefault: true,
          },
        ],
      },
    ],
  );

  // Delivery & Payment configs for ТехноЛавка
  for (const dp of [
    { code: "cdek" as const, displayName: "СДЭК", freeFrom: 1_000_000 },
    { code: "ozon_delivery" as const, displayName: "Ozon Доставка", freeFrom: 1_000_000 },
    { code: "yandex_delivery" as const, displayName: "Яндекс Доставка", freeFrom: 1_000_000 },
    { code: "boxberry" as const, displayName: "Boxberry", freeFrom: 1_000_000 },
    { code: "russian_post" as const, displayName: "Почта России", freeFrom: 1_000_000 },
    { code: "custom_pickup" as const, displayName: "Самовывоз (СПб, Московский пр. 97)", freeFrom: 0 },
  ]) {
    const existing = await db
      .select()
      .from(deliveryProviderConfigs)
      .where(
        and(
          eq(deliveryProviderConfigs.storeId, tlStoreId),
          eq(deliveryProviderConfigs.providerCode, dp.code),
        ),
      )
      .limit(1);
    if (!existing[0]) {
      await db.insert(deliveryProviderConfigs).values({
        storeId: tlStoreId,
        providerCode: dp.code,
        displayName: dp.displayName,
        isEnabled: true,
        isSandbox: dp.code !== "custom_pickup",
        senderCity: "Санкт-Петербург",
        freeShippingFromKopecks: dp.freeFrom,
      });
    }
  }

  for (const pm of [
    { code: "vitrina_pay" as const, displayName: "Витрина Pay", sortOrder: 0, fiscal: "yookassa_54fz" as const },
    { code: "tkassa" as const, displayName: "Т-Касса (T-Pay и карты)", sortOrder: 1, fiscal: "atol_online" as const },
    { code: "sbp" as const, displayName: "СБП QR", sortOrder: 2, fiscal: "yookassa_54fz" as const },
    { code: "invoice_b2b" as const, displayName: "Счёт для юрлиц и ИП", sortOrder: 3, fiscal: "none" as const },
  ]) {
    const existing = await db
      .select()
      .from(paymentProviderConfigs)
      .where(
        and(
          eq(paymentProviderConfigs.storeId, tlStoreId),
          eq(paymentProviderConfigs.providerCode, pm.code),
        ),
      )
      .limit(1);
    if (!existing[0]) {
      await db.insert(paymentProviderConfigs).values({
        storeId: tlStoreId,
        providerCode: pm.code,
        displayName: pm.displayName,
        isEnabled: true,
        isSandbox: pm.code !== "invoice_b2b",
        fiscalProvider: pm.fiscal,
        taxSystem: "usn_income",
        defaultVatCode: 1,
        sortOrder: pm.sortOrder,
      });
    }
  }

  // Promo code for ТехноЛавка
  const existingTlPromo = await db
    .select()
    .from(promoCodes)
    .where(and(eq(promoCodes.storeId, tlStoreId), eq(promoCodes.code, "TECH500")))
    .limit(1);
  if (!existingTlPromo[0]) {
    await db.insert(promoCodes).values({
      storeId: tlStoreId,
      code: "TECH500",
      description: "Скидка 500 ₽ при заказе от 6 000 ₽",
      discountType: "fixed_kopecks",
      discountValue: 50_000,
      minOrderKopecks: 600_000,
      usedCount: 5,
      isActive: true,
    });
  }

  // 3 Orders for ТехноЛавка
  const tlOrderSpecs = [
    {
      orderNumber: "TL-1001",
      customerName: "Сергей Васильев",
      customerEmail: "sergey.v@devmail.ru",
      customerPhone: "+7 (921) 310-88-40",
      city: "Санкт-Петербург",
      address: "г. Санкт-Петербург, ул. Рубинштейна, д. 15, кв. 9",
      deliveryProvider: "yandex_delivery" as const,
      deliveryMode: "courier" as const,
      paymentProvider: "vitrina_pay" as const,
      status: "delivered" as const,
      paymentStatus: "paid" as const,
      trackingNumber: "YNDX-TL-44812",
      daysAgoCreated: 9,
      handles: ["klaviatura-keyforge-75-aluminum", "mysh-airtrack-pro-8k"],
    },
    {
      orderNumber: "TL-1002",
      customerName: "Виктория Фёдорова",
      customerEmail: "vika.fedorova@yandex.ru",
      customerPhone: "+7 (905) 778-11-23",
      city: "Москва",
      address: "ПВЗ СДЭК, ул. Мясницкая, д. 22",
      deliveryProvider: "cdek" as const,
      deliveryMode: "pvz" as const,
      paymentProvider: "tkassa" as const,
      status: "shipped" as const,
      paymentStatus: "paid" as const,
      trackingNumber: "CDEK-TL-881203",
      daysAgoCreated: 3,
      handles: ["naushniki-pulse-pro-anc"],
    },
    {
      orderNumber: "TL-1003",
      customerName: "Павел Громов",
      customerEmail: "p.gromov@gmail.com",
      customerPhone: "+7 (962) 411-50-77",
      city: "Нижний Новгород",
      address: "ПВЗ Ozon, ул. Большая Покровская, д. 35",
      deliveryProvider: "ozon_delivery" as const,
      deliveryMode: "pvz" as const,
      paymentProvider: "sbp" as const,
      status: "new" as const,
      paymentStatus: "paid" as const,
      trackingNumber: "OZON-TL-990123",
      daysAgoCreated: 1,
      handles: ["poverbank-voltcore-25000-140w", "zaryadka-gan-hub-160w"],
    },
  ];

  for (const spec of tlOrderSpecs) {
    const existingOrder = await db
      .select()
      .from(orders)
      .where(and(eq(orders.storeId, tlStoreId), eq(orders.orderNumber, spec.orderNumber)))
      .limit(1);
    if (existingOrder[0]) continue;

    const itemsToInsert = spec.handles
      .map((h) => tlProducts.get(h))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));

    const subtotalKopecks = itemsToInsert.reduce(
      (s, i) => s + i.defaultVariant.priceKopecks,
      0,
    );
    const { feeRateBps, feeAmountKopecks } = calculatePlatformFeeKopecks(
      subtotalKopecks,
      "basic",
      spec.paymentProvider,
    );
    const createdAt = daysAgo(spec.daysAgoCreated);

    let cust = (
      await db
        .select()
        .from(customers)
        .where(and(eq(customers.storeId, tlStoreId), eq(customers.email, spec.customerEmail)))
        .limit(1)
    )[0];
    if (!cust) {
      const inserted = await db
        .insert(customers)
        .values({
          storeId: tlStoreId,
          email: spec.customerEmail,
          phone: spec.customerPhone,
          fullName: spec.customerName,
          city: spec.city,
          ordersCount: 1,
          totalSpentKopecks: subtotalKopecks,
          lastOrderAt: createdAt,
        })
        .returning();
      cust = inserted[0];
    }

    const insertedOrder = await db
      .insert(orders)
      .values({
        storeId: tlStoreId,
        customerId: cust?.id ?? null,
        orderNumber: spec.orderNumber,
        status: spec.status,
        paymentStatus: spec.paymentStatus,
        paymentProvider: spec.paymentProvider,
        externalPaymentId: `pay_${spec.orderNumber.toLowerCase()}_42`,
        customerEmail: spec.customerEmail,
        customerPhone: spec.customerPhone,
        customerName: spec.customerName,
        deliveryProvider: spec.deliveryProvider,
        deliveryMode: spec.deliveryMode,
        deliveryCity: spec.city,
        deliveryAddress: spec.address,
        deliveryTariffCode: `${spec.deliveryProvider}_${spec.deliveryMode}`,
        deliveryEtaText: "1–3 дня",
        subtotalKopecks,
        discountKopecks: 0,
        deliveryKopecks: 0,
        totalKopecks: subtotalKopecks,
        platformFeeKopecks: feeAmountKopecks,
        paidAt: createdAt,
        createdAt,
      })
      .returning();

    const orderRow = insertedOrder[0];
    if (!orderRow) continue;
    totalOrdersCreated += 1;

    for (const item of itemsToInsert) {
      await db.insert(orderItems).values({
        storeId: tlStoreId,
        orderId: orderRow.id,
        productId: item.productId,
        variantId: item.defaultVariant.id,
        title: item.title,
        variantTitle: item.defaultVariant.title,
        sku: item.defaultVariant.sku,
        imageUrl: item.imageUrl,
        quantity: 1,
        unitPriceKopecks: item.defaultVariant.priceKopecks,
        totalPriceKopecks: item.defaultVariant.priceKopecks,
        vatCode: 1,
        weightGrams: item.defaultVariant.weightGrams,
      });
    }

    await db.insert(shipments).values({
      storeId: tlStoreId,
      orderId: orderRow.id,
      providerCode: spec.deliveryProvider,
      mode: spec.deliveryMode,
      status: spec.status === "delivered" ? "delivered" : "in_transit",
      trackingNumber: spec.trackingNumber,
      recipientCity: spec.city,
      recipientAddress: spec.address,
      weightGrams: itemsToInsert.reduce((s, i) => s + i.defaultVariant.weightGrams, 0),
      deliveryCostKopecks: 0,
      createdAt,
    });

    if (feeAmountKopecks > 0) {
      await db.insert(platformFeeLedger).values({
        storeId: tlStoreId,
        orderId: orderRow.id,
        paymentProvider: spec.paymentProvider,
        orderAmountKopecks: subtotalKopecks,
        feeRateBps,
        feeAmountKopecks,
        status: "accrued",
        createdAt,
      });
    }
  }

  // Audit log entry
  const existingAudit = await db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.action, "demo.seeded"))
    .limit(1);
  if (!existingAudit[0]) {
    await db.insert(auditLogs).values({
      storeId: sfStoreId,
      actorUserId: superAdmin.id,
      actorEmail: superAdmin.email,
      action: "demo.seeded",
      entityType: "platform",
      metadata: { stores: ["severforma", "technolavka"] },
    });
  }

  return {
    usersCount: 3,
    storesCount: 2,
    productsCount: sfProducts.size + tlProducts.size,
    ordersCount: totalOrdersCreated,
    alreadySeeded: sfBase.existed && tlBase.existed,
  };
}

async function main(): Promise<void> {
  const client = await createDatabase({ autoBootstrap: true });
  try {
    const summary = await seedDemoData(client.db);
    console.log(
      `[vitrina/db] Демо-данные загружены (${client.driver}: ${client.target}):`,
      JSON.stringify(summary),
    );
    console.log("  • Супер-админ:   admin@vitrina.ru / Admin123!");
    console.log("  • Магазин 1:     anna@severforma.ru / Demo123! (Северная Форма — severforma)");
    console.log("  • Магазин 2:     dmitry@technolavka.ru / Demo123! (ТехноЛавка — technolavka)");
  } finally {
    await client.close();
  }
}

const isDirectExecution =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  main().catch((err: unknown) => {
    console.error("[vitrina/db] Ошибка при выполнении seed:", err);
    process.exitCode = 1;
  });
}
