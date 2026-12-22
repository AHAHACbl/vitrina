import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";
import { count, eq, getDb, stores, users } from "@vitrina/db";
import { DEMO_STORE_SLUGS, THEME_CODES } from "@vitrina/shared";
import { buildApp } from "../app.js";
import {
  DEMO_STORE_SLUG_LIST,
  DEMO_SYSTEM_USER_EMAIL,
} from "../modules/storefront/demo-stores.js";

process.env["VITRINA_TEST"] = "1";
process.env["FIRST_USER_SUPER_ADMIN"] = "true";
process.env["VITRINA_PAY_SANDBOX"] = "true";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const webPublicDir = path.resolve(currentDir, "../../../web/public");

describe("Live Demo Storefronts & Flagship Catalogs E2E Suite", () => {
  let app: FastifyInstance;

  before(async () => {
    app = await buildApp({ databaseUrl: "memory://", logger: false });
  });

  after(async () => {
    if (app) {
      await app.close();
    }
  });

  it("1. boots on empty DB with 0 users and 0 stores (no eager startup seeding)", async () => {
    const db = await getDb();
    const [usersCount] = await db.select({ total: count() }).from(users);
    const [storesCount] = await db.select({ total: count() }).from(stores);

    assert.equal(Number(usersCount?.total ?? 0), 0);
    assert.equal(Number(storesCount?.total ?? 0), 0);

    // Non-demo unknown slug returns 404 and does NOT create any user or store
    const unknownRes = await app.inject({
      method: "GET",
      url: "/api/storefront/unknown-random-store",
    });
    assert.equal(unknownRes.statusCode, 404);

    const [usersAfter404] = await db.select({ total: count() }).from(users);
    const [storesAfter404] = await db.select({ total: count() }).from(stores);
    assert.equal(Number(usersAfter404?.total ?? 0), 0);
    assert.equal(Number(storesAfter404?.total ?? 0), 0);
  });

  it("2. lazily provisions all 5 canonical demo slugs (creative-demo, camellia-demo, bass-demo, nuxio-demo, blaze-demo) and legacy alias warehouse-demo concurrently", async () => {
    // Race concurrent requests on bass-demo before it exists in DB
    const [bassHomeRes, bassCartRes, bassProductsRes] = await Promise.all([
      app.inject({ method: "GET", url: "/api/storefront/bass-demo" }),
      app.inject({ method: "GET", url: "/api/storefront/bass-demo/cart" }),
      app.inject({
        method: "GET",
        url: "/api/storefront/bass-demo/products?limit=24",
      }),
    ]);

    assert.equal(bassHomeRes.statusCode, 200, bassHomeRes.body);
    assert.equal(bassCartRes.statusCode, 200, bassCartRes.body);
    assert.equal(bassProductsRes.statusCode, 200, bassProductsRes.body);

    const bassHome = bassHomeRes.json();
    assert.equal(bassHome.store.name, "BASS");
    assert.equal(bassHome.store.slug, "bass-demo");
    assert.equal(bassHome.store.city, "Москва");
    assert.equal(
      bassHome.store.settings.freeShippingThresholdKopecks,
      15_000_00,
    );
    assert.equal(bassHome.theme.themeCode, "techno");
    assert.equal(bassHome.collections.length, 4);
    assert.ok(bassHome.reviews.length >= 3);
    assert.equal(bassHome.deliveryProviders.length, 7);

    const paymentCodes = bassHome.paymentProviders.map(
      (p: { providerCode: string }) => p.providerCode,
    );
    for (const expectedProvider of ["vitrina_pay", "sbp", "yookassa", "cod"]) {
      assert.ok(
        paymentCodes.includes(expectedProvider),
        `Expected payment provider ${expectedProvider} on bass-demo`,
      );
    }

    const bassProducts = bassProductsRes.json().products as Array<{
      handle: string;
      title: string;
      vendor: string;
      priceKopecks: number;
      compareAtPriceKopecks: number | null;
      images: Array<{ url: string }>;
      variants: Array<{ id: string; title: string; inventoryQty: number }>;
    }>;
    assert.ok(bassProducts.length >= 10);

    const bassTitles = bassProducts.map((p) => p.title);
    assert.ok(bassTitles.includes("Bass One Wireless ANC · Bone Edition"));
    assert.ok(bassTitles.includes("Apple iPhone 16 Pro"));
    assert.ok(bassTitles.includes("Apple AirPods Max (USB-C)"));
    assert.ok(bassTitles.includes("Sony WH-1000XM5 Wireless ANC"));
    assert.ok(bassTitles.includes("Bass Studio Active Monitors (Пара)"));
    assert.ok(bassTitles.includes("Apple iPhone 16 Ultramarine"));
    assert.ok(bassTitles.includes("Apple MacBook Air 13\" M3"));
    assert.ok(bassTitles.includes("Apple Watch Ultra 2 49 мм Titanium"));

    // Concurrent Promise.all across ALL 15 canonical demo slugs + legacy warehouse-demo & dawn-demo
    const canonicalSlugs = THEME_CODES.map((code) => DEMO_STORE_SLUGS[code]);
    assert.deepEqual(canonicalSlugs, [
      "creative-demo",
      "bass-demo",
      "camellia-demo",
      "blaze-demo",
      "nuxio-demo",
      "ignite-demo",
      "impact-demo",
      "prestige-demo",
      "broadcast-demo",
      "symmetry-demo",
      "borders-demo",
      "copenhagen-demo",
      "beyours-demo",
      "local-demo",
      "pipeline-demo",
    ]);

    const slugsToVerify = [...canonicalSlugs, "warehouse-demo", "dawn-demo"];
    const concurrentResponses = await Promise.all(
      slugsToVerify.flatMap((slug) => [
        app.inject({ method: "GET", url: `/api/storefront/${slug}` }),
        app.inject({
          method: "GET",
          url: `/api/storefront/${slug}/products?limit=20`,
        }),
        app.inject({
          method: "GET",
          url: `/api/storefront/${slug}/pages/o-nas`,
        }),
        app.inject({
          method: "GET",
          url: `/api/storefront/${slug}/pages/dostavka-i-oplata`,
        }),
      ]),
    );

    for (const res of concurrentResponses) {
      assert.equal(res.statusCode, 200, `Failed ${res.body}`);
    }

    // Verify legacy warehouse-demo alias works cleanly with cart & products
    const legacyWhRes = await app.inject({
      method: "GET",
      url: "/api/storefront/warehouse-demo",
    });
    assert.equal(legacyWhRes.statusCode, 200);
    assert.equal(legacyWhRes.json().store.slug, "warehouse-demo");
    assert.equal(legacyWhRes.json().theme.themeCode, "techno");
    assert.ok(legacyWhRes.json().featuredProducts.length >= 10);

    const legacyWhCartRes = await app.inject({
      method: "POST",
      url: "/api/storefront/warehouse-demo/cart",
      payload: {
        addItem: {
          variantId: legacyWhRes.json().featuredProducts[0].variants[0].id,
          quantity: 1,
        },
        promoCode: "DEMO10",
      },
    });
    assert.equal(legacyWhCartRes.statusCode, 200, legacyWhCartRes.body);
    assert.equal(legacyWhCartRes.json().promoValidation?.valid, true);

    // Verify each of the 15 canonical flagship stores & on-disk images
    const expectedStoreNames: Record<string, string> = {
      "creative-demo": "CHALK",
      "camellia-demo": "Nuvia",
      "bass-demo": "BASS",
      "nuxio-demo": "Nuxio",
      "blaze-demo": "blaze",
      "ignite-demo": "IGNITE",
      "impact-demo": "IMPACT",
      "prestige-demo": "ALLURE",
      "broadcast-demo": "BROADCAST",
      "symmetry-demo": "SYMMETRY",
      "borders-demo": "BORDERS",
      "copenhagen-demo": "COPENHAGEN",
      "beyours-demo": "BE YOURS",
      "local-demo": "LOCAL",
      "pipeline-demo": "PIPELINE",
    };

    for (const code of THEME_CODES) {
      const slug = DEMO_STORE_SLUGS[code];
      const storeRes = await app.inject({
        method: "GET",
        url: `/api/storefront/${slug}`,
      });
      assert.equal(storeRes.statusCode, 200);
      const data = storeRes.json();
      assert.equal(data.theme.themeCode, code);
      assert.equal(data.store.name, expectedStoreNames[slug]);
      assert.ok(
        data.collections.length >= 3,
        `Expected >= 3 collections for ${slug}`,
      );
      assert.ok(
        data.featuredProducts.length >= 8,
        `Expected >= 8 featured products for ${slug}`,
      );
      assert.ok(data.reviews.length >= 3, `Expected >= 3 reviews for ${slug}`);

      // Verify collection endpoint works
      const firstColHandle = data.collections[0].handle as string;
      const colRes = await app.inject({
        method: "GET",
        url: `/api/storefront/${slug}/collections/${encodeURIComponent(firstColHandle)}`,
      });
      assert.equal(colRes.statusCode, 200, colRes.body);
      assert.ok(colRes.json().products.length >= 1);

      // Verify every collection & product image physically exists in apps/web/public and uses isolated bespoke assets
      for (const col of data.collections as Array<{ imageUrl: string }>) {
        assert.match(
          col.imageUrl,
          /^\/images\/(bespoke\/[a-z0-9_-]+|products|heroes)\/.+\.(jpg|png)$/,
        );
        const absImg = path.join(webPublicDir, col.imageUrl);
        assert.ok(
          fs.existsSync(absImg),
          `Missing collection image on disk: ${absImg}`,
        );
      }

      const prodsRes = await app.inject({
        method: "GET",
        url: `/api/storefront/${slug}/products?limit=100`,
      });
      assert.equal(prodsRes.statusCode, 200);
      const prods = prodsRes.json().products as Array<{
        vendor: string;
        priceKopecks: number;
        compareAtPriceKopecks: number | null;
        attributes: Record<string, string>;
        images: Array<{ url: string }>;
      }>;

      for (const prod of prods) {
        assert.ok(
          prod.images.length >= 2,
          `Expected >= 2 images for hover swap on ${slug}`,
        );
        for (const img of prod.images) {
          assert.match(
            img.url,
            /^\/images\/(bespoke\/[a-z0-9_-]+|products|heroes)\/.+\.(jpg|png)$/,
          );
          const absImg = path.join(webPublicDir, img.url);
          assert.ok(
            fs.existsSync(absImg),
            `Missing product image on disk: ${absImg}`,
          );
        }
      }

      // Theme-specific flagship assertions
      if (slug === "camellia-demo") {
        assert.ok(prods.length >= 8);
        assert.ok(prods.every((p) => p.vendor === "Nuvia"));
        assert.ok(
          prods.every(
            (p) =>
              typeof p.compareAtPriceKopecks === "number" &&
              p.compareAtPriceKopecks > p.priceKopecks,
          ),
          "Expected all Camellia/Nuvia products to have compareAtPriceKopecks for % Off pills",
        );
      }
      if (slug === "nuxio-demo") {
        assert.ok(prods.length >= 8);
        assert.ok(prods.every((p) => p.vendor === "Sep Home"));
      }
      if (slug === "blaze-demo") {
        assert.ok(prods.length >= 8);
        for (const p of prods) {
          assert.equal(p.attributes["Калорийность"], "125 ккал / пинта");
          assert.equal(p.attributes["Белок"], "18 г растительного белка");
        }
      }
    }

    // System user exists as inactive internal merchant
    const db = await getDb();
    const [demoUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, DEMO_SYSTEM_USER_EMAIL));
    assert.ok(demoUser);
    assert.equal(demoUser.isActive, false);
    assert.equal(demoUser.platformRole, "merchant");
  });

  it("3. completes full buyer checkout on bass-demo: iPhone 16 Pro -> DEMO10 -> СДЭК PVZ -> SBP sandbox payment -> 54-ФЗ receipt & order tracking", async () => {
    // 1. Load Apple iPhone 16 Pro PDP on bass-demo
    const pdpRes = await app.inject({
      method: "GET",
      url: "/api/storefront/bass-demo/products/iphone-16-pro",
    });
    assert.equal(pdpRes.statusCode, 200, pdpRes.body);
    const iphone = pdpRes.json().product;
    assert.equal(iphone.title, "Apple iPhone 16 Pro");
    assert.equal(iphone.vendor, "Apple");
    assert.equal(iphone.variants.length, 3);

    const variant256 = iphone.variants[0];
    assert.equal(variant256.title, "256 ГБ · Натуральный титан");
    assert.equal(variant256.priceKopecks, 124_990_00);

    // 2. Add to cart via POST /api/storefront/bass-demo/cart and apply promo DEMO10
    const cartAddRes = await app.inject({
      method: "POST",
      url: "/api/storefront/bass-demo/cart",
      payload: {
        addItem: {
          productId: iphone.id,
          variantId: variant256.id,
          quantity: 1,
        },
        promoCode: "DEMO10",
      },
    });
    assert.equal(cartAddRes.statusCode, 200, cartAddRes.body);
    const cartBody = cartAddRes.json();
    const cartToken = cartBody.sessionToken as string;
    assert.ok(cartToken);
    assert.equal(cartBody.itemsCount, 1);
    assert.equal(cartBody.subtotalKopecks, 124_990_00);
    assert.equal(cartBody.discountKopecks, 12_499_00);
    assert.equal(cartBody.promoValidation?.valid, true);
    assert.equal(cartBody.freeShipping, true);

    // Validate promo explicitly via /promo/validate
    const promoRes = await app.inject({
      method: "POST",
      url: "/api/storefront/bass-demo/promo/validate",
      payload: {
        code: "DEMO10",
        subtotalKopecks: 124_990_00,
      },
    });
    assert.equal(promoRes.statusCode, 200, promoRes.body);
    assert.equal(promoRes.json().valid, true);
    assert.equal(promoRes.json().discountKopecks, 12_499_00);

    // 3. Fetch СДЭК delivery quotes & PVZs
    const quotesRes = await app.inject({
      method: "POST",
      url: "/api/storefront/bass-demo/delivery/quotes",
      payload: {
        city: "Казань",
        weightGrams: variant256.weightGrams,
        subtotalKopecks: 124_990_00,
        providerCode: "cdek",
        mode: "pvz",
      },
    });
    assert.equal(quotesRes.statusCode, 200, quotesRes.body);
    const cdekTariff = quotesRes.json().tariffs[0];
    assert.ok(cdekTariff);
    assert.equal(cdekTariff.providerCode, "cdek");
    assert.equal(cdekTariff.priceKopecks, 0);

    const pvzRes = await app.inject({
      method: "GET",
      url: `/api/storefront/bass-demo/delivery/pickup-points?city=${encodeURIComponent("Казань")}&providerCode=cdek`,
    });
    assert.equal(pvzRes.statusCode, 200, pvzRes.body);
    const selectedPvz = pvzRes.json().pickupPoints[0];
    assert.ok(selectedPvz);
    assert.equal(selectedPvz.providerCode, "cdek");

    // 4. Checkout with SBP
    const buyerPhone = "+7 (917) 555-44-33";
    const checkoutRes = await app.inject({
      method: "POST",
      url: "/api/storefront/bass-demo/checkout",
      headers: { "x-cart-token": cartToken },
      payload: {
        customerName: "Тимур Хасанов",
        customerEmail: "timur.buyer@example.ru",
        customerPhone: buyerPhone,
        deliveryProvider: "cdek",
        deliveryMode: "pvz",
        deliveryCity: "Казань",
        deliveryAddress: selectedPvz.address,
        deliveryPvzCode: selectedPvz.code,
        deliveryPvzName: selectedPvz.name,
        deliveryTariffCode: cdekTariff.tariffCode,
        paymentProvider: "sbp",
        promoCode: "DEMO10",
        consent152Fz: true,
        sessionToken: cartToken,
      },
    });
    assert.equal(checkoutRes.statusCode, 201, checkoutRes.body);
    const checkoutBody = checkoutRes.json();
    assert.equal(checkoutBody.paymentAvailable, true);
    assert.equal(checkoutBody.isSandbox, true);
    assert.ok(checkoutBody.externalPaymentId);
    assert.ok(checkoutBody.qrPayload);
    assert.equal(checkoutBody.order.totalKopecks, 112_491_00);

    const paymentId = checkoutBody.externalPaymentId as string;
    const orderNumber = checkoutBody.orderNumber as string;

    // 5. Inspect & complete simulated sandbox payment
    const sandboxInfoRes = await app.inject({
      method: "GET",
      url: `/api/payments/sandbox/${encodeURIComponent(paymentId)}`,
    });
    assert.equal(sandboxInfoRes.statusCode, 200, sandboxInfoRes.body);
    assert.equal(sandboxInfoRes.json().amountKopecks, 112_491_00);

    const completePayRes = await app.inject({
      method: "POST",
      url: `/api/payments/sandbox/${encodeURIComponent(paymentId)}/complete`,
      payload: { method: "sbp" },
    });
    assert.equal(completePayRes.statusCode, 200, completePayRes.body);
    const completed = completePayRes.json();
    assert.equal(completed.status, "succeeded");
    assert.equal(completed.order.status, "confirmed");
    assert.equal(completed.order.paymentStatus, "paid");
    assert.ok(completed.fiscalReceipt?.id);
    assert.equal(completed.fiscalReceipt.status, "issued");
    assert.equal(completed.fiscalReceipt.receiptType, "sell");
    assert.equal(completed.fiscalReceipt.amountKopecks, 112_491_00);

    // Public 54-ФЗ receipt HTML renders cleanly
    const receiptHtmlRes = await app.inject({
      method: "GET",
      url: completed.receiptUrl,
    });
    assert.equal(receiptHtmlRes.statusCode, 200);
    assert.match(receiptHtmlRes.body, /Apple iPhone 16 Pro/);

    // 6. Verify order tracking via BOTH /orders/:orderNumber and /track/:orderNumber
    for (const routeSegment of ["orders", "track"] as const) {
      const orderGetRes = await app.inject({
        method: "GET",
        url: `/api/storefront/bass-demo/${routeSegment}/${encodeURIComponent(orderNumber)}?phone=${encodeURIComponent(buyerPhone)}`,
      });
      assert.equal(orderGetRes.statusCode, 200, orderGetRes.body);
      const tracked = orderGetRes.json();
      assert.equal(tracked.isVerifiedContact, true);
      assert.equal(tracked.order.orderNumber, orderNumber);
      assert.equal(tracked.order.status, "confirmed");
      assert.equal(tracked.order.paymentStatus, "paid");
      assert.equal(tracked.items.length, 1);
      assert.equal(tracked.fiscalReceipts.length, 1);
      assert.equal(tracked.fiscalReceipts[0].id, completed.fiscalReceipt.id);
    }

    // 7. Submit verified purchase review & read reviews endpoint
    const postReviewRes = await app.inject({
      method: "POST",
      url: "/api/storefront/bass-demo/products/iphone-16-pro/reviews",
      payload: {
        authorName: "Тимур Хасанов",
        authorCity: "Казань",
        rating: 5,
        title: "Мгновенная оплата СБП и чек 54-ФЗ",
        body: "Протестировал покупку на демо-витрине BASS — всё работает как часы!",
        orderNumber,
      },
    });
    assert.equal(postReviewRes.statusCode, 201, postReviewRes.body);
    assert.equal(postReviewRes.json().review.isVerifiedPurchase, true);

    const getReviewsRes = await app.inject({
      method: "GET",
      url: "/api/storefront/bass-demo/products/iphone-16-pro/reviews",
    });
    assert.equal(getReviewsRes.statusCode, 200, getReviewsRes.body);
    assert.ok(getReviewsRes.json().reviews.length >= 2);
  });

  it("4. grants super_admin to FIRST real human user registered AFTER all canonical & legacy demo stores & orders exist, and isolates platform metrics", async () => {
    const hijackRes = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email: DEMO_SYSTEM_USER_EMAIL,
        password: "StrongPassword123!",
        fullName: "Attempted System Hijack",
      },
    });
    assert.equal(hijackRes.statusCode, 409);

    // First real human user registers AFTER demo stores exist -> MUST become super_admin!
    const firstHumanRes = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email: "founder@realbrand.ru",
        password: "StrongPassword123!",
        fullName: "Екатерина Соколова",
        phone: "+7 (999) 222-33-44",
        storeName: "Реальный Бренд",
        storeSlug: "real-brand",
      },
    });
    assert.equal(firstHumanRes.statusCode, 201, firstHumanRes.body);
    const firstHuman = firstHumanRes.json();
    assert.equal(firstHuman.user.platformRole, "super_admin");
    assert.equal(firstHuman.store.slug, "real-brand");

    // Second real human user -> MUST become merchant
    const secondHumanRes = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email: "second@realbrand.ru",
        password: "StrongPassword123!",
        fullName: "Павел Орлов",
        storeName: "Второй Магазин",
        storeSlug: "second-real-shop",
      },
    });
    assert.equal(secondHumanRes.statusCode, 201, secondHumanRes.body);
    assert.equal(secondHumanRes.json().user.platformRole, "merchant");

    // Platform super-admin KPIs exclude DEMO_SYSTEM_USER_EMAIL and all canonical & legacy demo stores
    const adminHeaders = {
      authorization: `Bearer ${firstHuman.accessToken as string}`,
    };

    const overviewRes = await app.inject({
      method: "GET",
      url: "/api/platform/overview",
      headers: adminHeaders,
    });
    assert.equal(overviewRes.statusCode, 200, overviewRes.body);
    const ov = overviewRes.json().overview;
    assert.equal(ov.totalStores, 2);
    assert.equal(ov.activeStores, 2);
    assert.equal(ov.activeSubscriptions, 0);
    assert.equal(ov.trialingSubscriptions, 2);
    assert.equal(ov.mrrKopecks, 0);
    assert.equal(ov.totalGmvKopecks, 0);
    assert.equal(ov.paidGmvKopecks, 0);
    assert.equal(ov.platformFeeRevenueKopecks, 0);
    assert.equal(ov.totalOrders, 0);
    assert.equal(ov.superAdminUsers, 1);
    assert.equal(ov.merchantUsers, 1);
    assert.equal(ov.totalUsers, 2);

    const platformStoresRes = await app.inject({
      method: "GET",
      url: "/api/platform/stores",
      headers: adminHeaders,
    });
    assert.equal(platformStoresRes.statusCode, 200);
    assert.equal(platformStoresRes.json().total, 2);
    for (const item of platformStoresRes.json().items as Array<{
      slug: string;
    }>) {
      assert.ok(!DEMO_STORE_SLUG_LIST.includes(item.slug));
    }

    const platformUsersRes = await app.inject({
      method: "GET",
      url: "/api/platform/users",
      headers: adminHeaders,
    });
    assert.equal(platformUsersRes.statusCode, 200);
    assert.equal(platformUsersRes.json().total, 2);
    for (const u of platformUsersRes.json().items as Array<{ email: string }>) {
      assert.notEqual(u.email, DEMO_SYSTEM_USER_EMAIL);
    }
  });
});
