import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { count, sql } from "drizzle-orm";
import { hashPassword } from "@vitrina/shared";
import {
  ALL_TABLE_NAMES,
  billingInvoices,
  createDatabase,
  fiscalReceipts,
  orders,
  products,
  shipments,
  stores,
  storeThemes,
  subscriptions,
  users,
} from "./index.js";
import { seedDemoData } from "./seed.js";

describe("@vitrina/db", () => {
  it("bootstraps all 29 tables cleanly on an empty in-memory PGlite DB with zero pre-seeded rows", async () => {
    const client = await createDatabase({ databaseUrl: "memory://", autoBootstrap: true });
    try {
      assert.equal(client.driver, "pglite");
      assert.equal(ALL_TABLE_NAMES.length, 29);

      const res = await client.db.execute<{ tablename: string }>(
        sql`SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`,
      );
      const tableNames = res.rows.map((r) => r.tablename);
      for (const expected of ALL_TABLE_NAMES) {
        assert.ok(tableNames.includes(expected), `Таблица ${expected} должна существовать`);
      }

      const [userCount] = await client.db.select({ value: count() }).from(users);
      const [storeCount] = await client.db.select({ value: count() }).from(stores);
      assert.equal(userCount?.value, 0);
      assert.equal(storeCount?.value, 0);

      // Verify clean first-user registration on empty DB
      const passwordHash = await hashPassword("MyFirstPass123!");
      const [firstUser] = await client.db
        .insert(users)
        .values({
          email: "founder@myshop.ru",
          passwordHash,
          fullName: "Екатерина Новикова",
          platformRole: "merchant",
        })
        .returning();
      assert.ok(firstUser?.id);

      const [firstStore] = await client.db
        .insert(stores)
        .values({
          ownerId: firstUser.id,
          name: "Первый Магазин",
          slug: "pervyy-magazin",
        })
        .returning();
      assert.equal(firstStore?.slug, "pervyy-magazin");
    } finally {
      await client.close();
    }
  });

  it("runs optional seedDemoData idempotently on a fresh PGlite instance", async () => {
    const client = await createDatabase({ databaseUrl: "memory://", autoBootstrap: true });
    try {
      const firstRun = await seedDemoData(client.db);
      assert.equal(firstRun.alreadySeeded, false);
      assert.equal(firstRun.storesCount, 2);
      assert.equal(firstRun.productsCount, 16);
      assert.equal(firstRun.ordersCount, 9);

      const secondRun = await seedDemoData(client.db);
      assert.equal(secondRun.alreadySeeded, true);
      assert.equal(secondRun.ordersCount, 0);

      const [prodCount] = await client.db.select({ value: count() }).from(products);
      const [ordCount] = await client.db.select({ value: count() }).from(orders);
      assert.equal(prodCount?.value, 16);
      assert.equal(ordCount?.value, 9);

      // Verify new columns on subscriptions, store_themes, shipments, and subscription 54-ФЗ fiscal_receipts
      const [sub] = await client.db.select().from(subscriptions).limit(1);
      assert.ok(sub);
      assert.equal(sub.dunningAttempts, 0);
      assert.equal(sub.paymentProvider, null);
      assert.equal(sub.encryptedPaymentToken, null);

      const [theme] = await client.db.select().from(storeThemes).limit(1);
      assert.ok(theme);
      assert.equal(theme.customCss, null);

      const [shipment] = await client.db.select().from(shipments).limit(1);
      assert.ok(shipment);
      assert.equal(shipment.labelHtml, null);

      const [inv] = await client.db.select().from(billingInvoices).limit(1);
      assert.ok(inv);
      const [subReceipt] = await client.db
        .insert(fiscalReceipts)
        .values({
          storeId: inv.storeId,
          orderId: null,
          billingInvoiceId: inv.id,
          provider: "yookassa_54fz",
          receiptType: "subscription",
          status: "issued",
          amountKopecks: inv.amountKopecks,
          taxSystem: "usn_income",
          payload: {
            inn: "772816897110",
            legalName: "ООО «Витрина Платформа»",
            customerEmail: "anna@severforma.ru",
            taxSystem: "usn_income",
            items: [
              {
                name: inv.description,
                sku: "PLAN-GROW-M",
                quantity: 1,
                priceKopecks: inv.amountKopecks,
                sumKopecks: inv.amountKopecks,
                vatCode: 1,
                paymentMethod: "full_payment",
                paymentSubject: "service",
              },
            ],
            totalKopecks: inv.amountKopecks,
          },
          issuedAt: new Date(),
        })
        .returning();
      assert.equal(subReceipt?.orderId, null);
      assert.equal(subReceipt?.billingInvoiceId, inv.id);
      assert.equal(subReceipt?.receiptType, "subscription");
    } finally {
      await client.close();
    }
  });
});
