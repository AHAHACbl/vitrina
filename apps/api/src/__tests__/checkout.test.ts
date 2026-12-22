import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";
import {
  and,
  carts,
  customers,
  eq,
  getDb,
  orderItems,
  orders,
  productVariants,
  promoCodes,
  sql,
  stores,
} from "@vitrina/db";
import { buildApp } from "../app.js";

process.env["VITRINA_TEST"] = "1";
process.env["VITRINA_PAY_SANDBOX"] = "true";

describe("Storefront checkout integrity regressions (in-memory, zero network)", () => {
  let app: FastifyInstance;
  let originalFetch: typeof globalThis.fetch;
  let fetchHandler: ((input: string | URL | Request, init?: RequestInit) => Promise<Response>) | null =
    null;

  let accessToken = "";
  let storeId = "";
  let storeSlug = "";
  let productId = "";
  let variantId = "";
  let atomicProductId = "";
  let atomicVariantId = "";
  let deliveryTariffCode = "";
  let deliveryPvzCode = "";
  let deliveryPvzName = "";
  let deliveryPvzAddress = "";

  before(async () => {
    originalFetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      if (fetchHandler) {
        return fetchHandler(input, init);
      }
      throw new Error(
        `Unexpected outbound network call during in-memory test: ${String(input)}`,
      );
    };

    app = await buildApp({ databaseUrl: "memory://", logger: false });

    const regRes = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email: "integrity-owner@vitrina.test",
        password: "StrongPassword123!",
        fullName: "Сергей Власов",
        phone: "+7 (999) 100-20-30",
        storeName: "Проверка Витрины",
        storeSlug: "checkout-integrity",
      },
    });
    assert.equal(regRes.statusCode, 201, regRes.body);
    const regBody = regRes.json();
    accessToken = regBody.accessToken;
    storeId = regBody.store.id;
    storeSlug = regBody.store.slug;

    const authHeaders = { authorization: `Bearer ${accessToken}` };

    const prodRes = await app.inject({
      method: "POST",
      url: `/api/stores/${storeId}/products`,
      headers: authHeaders,
      payload: {
        title: "Куртка Север",
        priceKopecks: 250_000,
        status: "active",
        variants: [
          {
            title: "M",
            sku: "JKT-NORTH-M",
            priceKopecks: 250_000,
            inventoryQty: 20,
            trackInventory: true,
            weightGrams: 800,
          },
        ],
      },
    });
    assert.equal(prodRes.statusCode, 201, prodRes.body);
    productId = prodRes.json().product.id;
    variantId = prodRes.json().product.variants[0].id;

    const atomicProdRes = await app.inject({
      method: "POST",
      url: `/api/stores/${storeId}/products`,
      headers: authHeaders,
      payload: {
        title: "Тестовый Атомарный Товар",
        priceKopecks: 150_000,
        status: "active",
        variants: [
          {
            title: "Базовый",
            sku: "ATOMIC-ROLLBACK-SKU",
            priceKopecks: 150_000,
            inventoryQty: 10,
            trackInventory: true,
            weightGrams: 500,
          },
        ],
      },
    });
    assert.equal(atomicProdRes.statusCode, 201, atomicProdRes.body);
    atomicProductId = atomicProdRes.json().product.id;
    atomicVariantId = atomicProdRes.json().product.variants[0].id;

    const pvzRes = await app.inject({
      method: "GET",
      url: `/api/storefront/${storeSlug}/delivery/pvz?city=${encodeURIComponent("Казань")}&providerCode=cdek`,
    });
    assert.equal(pvzRes.statusCode, 200, pvzRes.body);
    const pvz = pvzRes.json().points[0];
    assert.ok(pvz);
    deliveryPvzCode = pvz.code;
    deliveryPvzName = pvz.name;
    deliveryPvzAddress = pvz.address;

    const quoteRes = await app.inject({
      method: "POST",
      url: `/api/storefront/${storeSlug}/delivery/quote`,
      payload: {
        city: "Казань",
        weightGrams: 800,
        subtotalKopecks: 250_000,
        providerCode: "cdek",
        mode: "pvz",
      },
    });
    assert.equal(quoteRes.statusCode, 200, quoteRes.body);
    deliveryTariffCode = quoteRes.json().tariffs[0].tariffCode;
    assert.ok(deliveryTariffCode);
  });

  after(async () => {
    globalThis.fetch = originalFetch;
    if (app) {
      await app.close();
    }
  });

  function baseCheckoutPayload(overrides: Record<string, unknown> = {}) {
    return {
      customerName: "Марина Соколова",
      customerEmail: "marina@vitrina.test",
      customerPhone: "+7 (917) 111-22-33",
      deliveryProvider: "cdek",
      deliveryMode: "pvz",
      deliveryCity: "Казань",
      deliveryAddress: deliveryPvzAddress,
      deliveryPvzCode,
      deliveryPvzName,
      deliveryTariffCode,
      paymentProvider: "vitrina_pay",
      ...overrides,
    };
  }

  it("rejects missing, false, non-boolean, and contradictory consent while accepting supported true aliases", async () => {
    const db = await getDb();
    const [variantBefore] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId));
    const stockBefore = variantBefore!.inventoryQty;

    const cartPut = await app.inject({
      method: "PUT",
      url: `/api/storefront/${storeSlug}/cart`,
      payload: {
        addItem: { productId, variantId, quantity: 1 },
      },
    });
    assert.equal(cartPut.statusCode, 200, cartPut.body);
    const cartToken = cartPut.json().sessionToken as string;

    const invalidConsentPayloads: Array<Record<string, unknown>> = [
      // Missing consent altogether
      {},
      // Explicit false across supported aliases
      { consent152Fz: false },
      { personalDataConsent: false },
      { consentPersonalData: false },
      { agreePersonalData: false },
      // Contradictory consent flags
      { consent152Fz: true, personalDataConsent: false },
      { consentPersonalData: false, agreePersonalData: true },
      { consent152Fz: false, consentPersonalData: true, agreePersonalData: true },
      // Non-boolean values
      { consent152Fz: "true" },
      { personalDataConsent: 1 },
      { agreePersonalData: null },
    ];

    for (const badConsent of invalidConsentPayloads) {
      const res = await app.inject({
        method: "POST",
        url: `/api/storefront/${storeSlug}/checkout`,
        headers: { "x-cart-token": cartToken },
        payload: baseCheckoutPayload({
          customerEmail: "no-consent@vitrina.test",
          ...badConsent,
        }),
      });
      assert.equal(
        res.statusCode,
        400,
        `Expected 400 for consent payload ${JSON.stringify(badConsent)}, got ${res.statusCode}: ${res.body}`,
      );
    }

    // Verify zero side effects after all rejected consent attempts
    const [variantAfterRejects] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId));
    assert.equal(variantAfterRejects?.inventoryQty, stockBefore);

    const leakedOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.customerEmail, "no-consent@vitrina.test"));
    assert.equal(leakedOrders.length, 0);

    const leakedCustomers = await db
      .select()
      .from(customers)
      .where(eq(customers.email, "no-consent@vitrina.test"));
    assert.equal(leakedCustomers.length, 0);

    // Cart via x-cart-token header alone (without query token) remains intact
    const cartGet = await app.inject({
      method: "GET",
      url: `/api/storefront/${storeSlug}/cart`,
      headers: { "x-cart-token": cartToken },
    });
    assert.equal(cartGet.statusCode, 200);
    assert.equal(cartGet.json().itemsCount, 1);

    // Verify each supported consent alias succeeds when explicitly true
    for (const aliasKey of [
      "personalDataConsent",
      "consentPersonalData",
      "agreePersonalData",
      "consent152Fz",
    ] as const) {
      const res = await app.inject({
        method: "POST",
        url: `/api/storefront/${storeSlug}/checkout`,
        payload: baseCheckoutPayload({
          customerEmail: `${aliasKey.toLowerCase()}@vitrina.test`,
          [aliasKey]: true,
          items: [{ productId, variantId, quantity: 1 }],
        }),
      });
      assert.equal(
        res.statusCode,
        201,
        `Expected 201 for supported alias ${aliasKey}: true, got ${res.statusCode}: ${res.body}`,
      );
    }
  });

  it("completes normal purchase from cart, prevents duplicate deduction on repeat requests from converted cart, and preserves stateless items checkout", async () => {
    const db = await getDb();
    const authHeaders = { authorization: `Bearer ${accessToken}` };

    const promoCreate = await app.inject({
      method: "POST",
      url: `/api/stores/${storeId}/promo-codes`,
      headers: authHeaders,
      payload: {
        code: "CART10",
        description: "Скидка 10%",
        discountType: "percent",
        discountValue: 10,
        maxUses: 5,
        isActive: true,
      },
    });
    assert.equal(promoCreate.statusCode, 201, promoCreate.body);

    const [varBefore] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId));
    const stockStart = varBefore!.inventoryQty;

    // Create cart and apply promo using x-cart-token header without query string duplication
    const cartCreate = await app.inject({
      method: "PUT",
      url: `/api/storefront/${storeSlug}/cart`,
      payload: {
        addItem: { productId, variantId, quantity: 2 },
        promoCode: "CART10",
      },
    });
    assert.equal(cartCreate.statusCode, 200, cartCreate.body);
    const cartToken = cartCreate.json().sessionToken as string;
    assert.ok(cartToken);

    const cartRead = await app.inject({
      method: "GET",
      url: `/api/storefront/${storeSlug}/cart`,
      headers: { "x-cart-token": cartToken },
    });
    assert.equal(cartRead.statusCode, 200);
    assert.equal(cartRead.json().itemsCount, 2);

    // 1. Successful checkout from cart (sending both sessionToken/x-cart-token and items, like web checkout)
    const checkoutRes = await app.inject({
      method: "POST",
      url: `/api/storefront/${storeSlug}/checkout`,
      headers: { "x-cart-token": cartToken },
      payload: baseCheckoutPayload({
        customerEmail: "buyer.normal@vitrina.test",
        promoCode: "CART10",
        consent152Fz: true,
        sessionToken: cartToken,
        items: [{ productId, variantId, quantity: 2 }],
      }),
    });
    assert.equal(checkoutRes.statusCode, 201, checkoutRes.body);
    const checkoutBody = checkoutRes.json();
    assert.ok(checkoutBody.order.orderNumber);
    assert.equal(checkoutBody.orderNumber, checkoutBody.order.orderNumber);
    assert.equal(checkoutBody.order.status, "new");
    assert.equal(checkoutBody.order.paymentStatus, "pending");
    assert.equal(checkoutBody.paymentAvailable, true);
    assert.ok(checkoutBody.paymentUrl);

    const [varAfter1] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId));
    assert.equal(varAfter1?.inventoryQty, stockStart - 2);

    const [promoAfter1] = await db
      .select()
      .from(promoCodes)
      .where(and(eq(promoCodes.storeId, storeId), eq(promoCodes.code, "CART10")));
    assert.equal(promoAfter1?.usedCount, 1);

    // 2. Repeat request with the ALREADY CONVERTED cart token (even when stale items are included in body!) MUST fail with 400 and NOT deduct stock again
    for (const duplicatePayload of [
      baseCheckoutPayload({
        customerEmail: "buyer.normal@vitrina.test",
        promoCode: "CART10",
        consent152Fz: true,
      }),
      baseCheckoutPayload({
        customerEmail: "buyer.normal@vitrina.test",
        promoCode: "CART10",
        consent152Fz: true,
        sessionToken: cartToken,
        items: [{ productId, variantId, quantity: 2 }],
      }),
    ]) {
      const dupRes = await app.inject({
        method: "POST",
        url: `/api/storefront/${storeSlug}/checkout`,
        headers: { "x-cart-token": cartToken },
        payload: duplicatePayload,
      });
      assert.equal(dupRes.statusCode, 400, dupRes.body);
    }

    const [varAfterDup] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId));
    assert.equal(varAfterDup?.inventoryQty, stockStart - 2);

    const [promoAfterDup] = await db
      .select()
      .from(promoCodes)
      .where(and(eq(promoCodes.storeId, storeId), eq(promoCodes.code, "CART10")));
    assert.equal(promoAfterDup?.usedCount, 1);

    const buyerOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.customerEmail, "buyer.normal@vitrina.test"));
    assert.equal(buyerOrders.length, 1);

    // 3. Concurrent duplicate checkout race on a fresh cart deducts stock and creates order ONLY ONCE
    const raceCartCreate = await app.inject({
      method: "PUT",
      url: `/api/storefront/${storeSlug}/cart`,
      payload: {
        addItem: { productId, variantId, quantity: 1 },
      },
    });
    assert.equal(raceCartCreate.statusCode, 200, raceCartCreate.body);
    const raceCartToken = raceCartCreate.json().sessionToken as string;

    const [varBeforeRace] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId));
    const stockBeforeRace = varBeforeRace!.inventoryQty;

    const [raceResA, raceResB] = await Promise.all([
      app.inject({
        method: "POST",
        url: `/api/storefront/${storeSlug}/checkout`,
        headers: { "x-cart-token": raceCartToken },
        payload: baseCheckoutPayload({
          customerEmail: "race.cart@vitrina.test",
          paymentProvider: "vitrina_pay",
          consent152Fz: true,
          sessionToken: raceCartToken,
          items: [{ productId, variantId, quantity: 1 }],
        }),
      }),
      app.inject({
        method: "POST",
        url: `/api/storefront/${storeSlug}/checkout`,
        headers: { "x-cart-token": raceCartToken },
        payload: baseCheckoutPayload({
          customerEmail: "race.cart@vitrina.test",
          paymentProvider: "vitrina_pay",
          consent152Fz: true,
          sessionToken: raceCartToken,
          items: [{ productId, variantId, quantity: 1 }],
        }),
      }),
    ]);

    const raceStatuses = [raceResA.statusCode, raceResB.statusCode].sort();
    assert.deepEqual(raceStatuses, [201, 400]);

    const [varAfterRace] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId));
    assert.equal(varAfterRace?.inventoryQty, stockBeforeRace - 1);

    // 4. Direct checkout by items WITHOUT cart continues to work cleanly
    const directItemsRes = await app.inject({
      method: "POST",
      url: `/api/storefront/${storeSlug}/checkout`,
      payload: baseCheckoutPayload({
        customerEmail: "direct.items@vitrina.test",
        paymentProvider: "cod",
        consent152Fz: true,
        items: [{ productId, variantId, quantity: 1 }],
      }),
    });
    assert.equal(directItemsRes.statusCode, 201, directItemsRes.body);
    assert.equal(directItemsRes.json().order.status, "confirmed");
    assert.equal(directItemsRes.json().order.paymentStatus, "pending");

    const [varAfterDirect] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId));
    assert.equal(varAfterDirect?.inventoryQty, stockBeforeRace - 2);
  });

  it("rolls back stock, promo usage, customer, order, sequence, and cart conversion atomically on mid-transaction failure", async () => {
    const db = await getDb();
    const authHeaders = { authorization: `Bearer ${accessToken}` };

    const promoCreate = await app.inject({
      method: "POST",
      url: `/api/stores/${storeId}/promo-codes`,
      headers: authHeaders,
      payload: {
        code: "ATOMIC20",
        description: "Атомарная скидка 20%",
        discountType: "percent",
        discountValue: 20,
        maxUses: 2,
        isActive: true,
      },
    });
    assert.equal(promoCreate.statusCode, 201, promoCreate.body);

    const cartPut = await app.inject({
      method: "PUT",
      url: `/api/storefront/${storeSlug}/cart`,
      payload: {
        addItem: {
          productId: atomicProductId,
          variantId: atomicVariantId,
          quantity: 3,
        },
        promoCode: "ATOMIC20",
      },
    });
    assert.equal(cartPut.statusCode, 200, cartPut.body);
    const atomicCartToken = cartPut.json().sessionToken as string;

    const [storeBefore] = await db
      .select()
      .from(stores)
      .where(eq(stores.id, storeId));
    const [variantBefore] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, atomicVariantId));

    // Force failure at the very end of the local transaction (order_items insert),
    // AFTER cart conversion, stock decrement, promo usedCount increment, customer insert, and orders insert have executed
    await db.execute(
      sql`ALTER TABLE "order_items" ADD CONSTRAINT "chk_test_atomic_order_items" CHECK ("sku" <> 'ATOMIC-ROLLBACK-SKU')`,
    );

    try {
      const failedRes = await app.inject({
        method: "POST",
        url: `/api/storefront/${storeSlug}/checkout`,
        headers: { "x-cart-token": atomicCartToken },
        payload: baseCheckoutPayload({
          customerEmail: "atomic.rollback@vitrina.test",
          promoCode: "ATOMIC20",
          consent152Fz: true,
        }),
      });
      assert.ok(
        failedRes.statusCode >= 400,
        `Expected checkout failure, got ${failedRes.statusCode}`,
      );

      // 1. Stock was NOT decremented
      const [variantAfter] = await db
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, atomicVariantId));
      assert.equal(variantAfter?.inventoryQty, variantBefore!.inventoryQty);

      // 2. Promo code usedCount was NOT incremented
      const [promoAfter] = await db
        .select()
        .from(promoCodes)
        .where(
          and(eq(promoCodes.storeId, storeId), eq(promoCodes.code, "ATOMIC20")),
        );
      assert.equal(promoAfter?.usedCount, 0);

      // 3. Customer record was NOT left behind
      const customerRows = await db
        .select()
        .from(customers)
        .where(eq(customers.email, "atomic.rollback@vitrina.test"));
      assert.equal(customerRows.length, 0);

      // 4. Order & order_items were NOT left behind, and nextOrderSeq rolled back
      const orderRows = await db
        .select()
        .from(orders)
        .where(eq(orders.customerEmail, "atomic.rollback@vitrina.test"));
      assert.equal(orderRows.length, 0);

      const [storeAfter] = await db
        .select()
        .from(stores)
        .where(eq(stores.id, storeId));
      assert.equal(storeAfter?.nextOrderSeq, storeBefore!.nextOrderSeq);

      // 5. Cart still contains all items and promo code
      const [cartAfter] = await db
        .select()
        .from(carts)
        .where(
          and(
            eq(carts.storeId, storeId),
            eq(carts.sessionToken, atomicCartToken),
          ),
        );
      assert.equal(cartAfter?.items.length, 1);
      assert.equal(cartAfter?.items[0]?.quantity, 3);
      assert.equal(cartAfter?.promoCode, "ATOMIC20");
    } finally {
      await db.execute(
        sql`ALTER TABLE "order_items" DROP CONSTRAINT IF EXISTS "chk_test_atomic_order_items"`,
      );
    }

    // Once transient DB failure is cleared, the preserved cart checks out cleanly
    const retryRes = await app.inject({
      method: "POST",
      url: `/api/storefront/${storeSlug}/checkout`,
      headers: { "x-cart-token": atomicCartToken },
      payload: baseCheckoutPayload({
        customerEmail: "atomic.rollback@vitrina.test",
        promoCode: "ATOMIC20",
        consent152Fz: true,
      }),
    });
    assert.equal(retryRes.statusCode, 201, retryRes.body);
    const createdOrderId = retryRes.json().order.id as string;

    const persistedItems = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, createdOrderId));
    assert.equal(persistedItems.length, 1);
    assert.equal(persistedItems[0]?.quantity, 3);
  });

  it("keeps committed order & deducted stock when external payment initialization fails, without paid status and with orderNumber + neutral buyer message", async () => {
    const db = await getDb();
    const authHeaders = { authorization: `Bearer ${accessToken}` };

    // Configure yookassa in non-sandbox mode with in-memory test credentials so initiateOrderPayment invokes fetch
    const ykConfigRes = await app.inject({
      method: "PUT",
      url: `/api/stores/${storeId}/payments/providers/yookassa`,
      headers: authHeaders,
      payload: {
        isEnabled: true,
        isSandbox: false,
        credentials: {
          shopId: "999001",
          secretKey: "test_in_memory_secret_key_no_network",
        },
        fiscalProvider: "yookassa_54fz",
        taxSystem: "usn_income",
        defaultVatCode: 1,
        sortOrder: 1,
      },
    });
    assert.equal(ykConfigRes.statusCode, 200, ykConfigRes.body);

    const cartPut = await app.inject({
      method: "PUT",
      url: `/api/storefront/${storeSlug}/cart`,
      payload: {
        addItem: { productId, variantId, quantity: 2 },
      },
    });
    assert.equal(cartPut.statusCode, 200, cartPut.body);
    const cartToken = cartPut.json().sessionToken as string;

    const [variantBefore] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId));
    const stockBefore = variantBefore!.inventoryQty;

    let interceptedGatewayCalls = 0;
    fetchHandler = async () => {
      interceptedGatewayCalls += 1;
      return new Response(
        JSON.stringify({
          type: "error",
          code: "internal_server_error",
          description: "INTERNAL_GATEWAY_STACK_TRACE_SECRET_999",
        }),
        {
          status: 503,
          headers: { "content-type": "application/json" },
        },
      );
    };

    try {
      const res = await app.inject({
        method: "POST",
        url: `/api/storefront/${storeSlug}/checkout`,
        headers: { "x-cart-token": cartToken },
        payload: baseCheckoutPayload({
          customerEmail: "payfail.buyer@vitrina.test",
          paymentProvider: "yookassa",
          consent152Fz: true,
        }),
      });

      assert.equal(interceptedGatewayCalls, 1);
      assert.equal(res.statusCode, 201, res.body);
      const body = res.json();

      // Returns created orderNumber and neutral message advising not to duplicate order
      assert.ok(body.order?.orderNumber);
      assert.equal(body.orderNumber, body.order.orderNumber);
      assert.equal(body.paymentAvailable, false);
      assert.equal(body.paymentUrl, null);
      assert.equal(body.payment.paymentUrl, null);
      assert.ok(
        typeof body.message === "string" &&
          body.message.includes(body.order.orderNumber),
      );
      assert.match(body.message, /не оформляйте заказ повторно/i);
      assert.ok(
        !res.body.includes("INTERNAL_GATEWAY_STACK_TRACE_SECRET_999"),
        "Internal gateway error details must not leak to buyer",
      );

      // Must NEVER have successful payment status
      assert.equal(body.order.paymentStatus, "pending");
      assert.notEqual(body.order.paymentStatus, "paid");
      assert.equal(body.payment.status, "failed");
      assert.notEqual(body.payment.status, "paid");
      assert.notEqual(body.payment.status, "succeeded");

      // Stock remains deducted for the committed order (NO stock rollback after commit!)
      const [variantAfter] = await db
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, variantId));
      assert.equal(variantAfter?.inventoryQty, stockBefore - 2);

      // Order persists in DB as unpaid
      const [persistedOrder] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, body.order.id));
      assert.ok(persistedOrder);
      assert.equal(persistedOrder.orderNumber, body.order.orderNumber);
      assert.equal(persistedOrder.paymentStatus, "pending");
      assert.equal(persistedOrder.paidAt, null);

      // Cart was converted inside the transaction, so repeating the checkout cannot duplicate stock deduction
      const repeatRes = await app.inject({
        method: "POST",
        url: `/api/storefront/${storeSlug}/checkout`,
        headers: { "x-cart-token": cartToken },
        payload: baseCheckoutPayload({
          customerEmail: "payfail.buyer@vitrina.test",
          paymentProvider: "yookassa",
          consent152Fz: true,
          items: [{ productId, variantId, quantity: 2 }],
        }),
      });
      assert.equal(repeatRes.statusCode, 400, repeatRes.body);

      const [variantAfterRepeat] = await db
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, variantId));
      assert.equal(variantAfterRepeat?.inventoryQty, stockBefore - 2);
    } finally {
      fetchHandler = null;
    }
  });
});
