import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  and,
  sql,
  count,
  customers,
  deliveryProviderConfigs,
  eq,
  getDb,
  gte,
  inArray,
  isNotNull,
  lte,
  marketplaceConnections,
  or,
  orderItems,
  orders,
  paymentProviderConfigs,
  platformFeeLedger,
  products,
  productVariants,
  storeThemes,
  auditLogs,
} from "@vitrina/db";
import {
  DELIVERY_PROVIDERS_CATALOG,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS_RU,
  PAYMENT_PROVIDERS_CATALOG,
  uuidSchema,
  type DeliveryProviderCode,
  type OrderStatus,
  type PaymentProviderCode,
} from "@vitrina/shared";
import { requireStoreAccess } from "../../lib/auth.js";
import { parseBody } from "../../lib/errors.js";

const storeIdParamsSchema = z.object({
  storeId: uuidSchema,
});

const analyticsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
});

const LOW_STOCK_THRESHOLD = 5;

function toDateKeyInTimezone(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const y = parts.find((p) => p.type === "year")?.value ?? "1970";
    const m = parts.find((p) => p.type === "month")?.value ?? "01";
    const d = parts.find((p) => p.type === "day")?.value ?? "01";
    return `${y}-${m}-${d}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function buildDateKeys(days: number, timeZone: string): string[] {
  const keys: string[] = [];
  const now = Date.now();
  const seen = new Set<string>();
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const key = toDateKeyInTimezone(
      new Date(now - offset * 86_400_000),
      timeZone,
    );
    if (!seen.has(key)) {
      seen.add(key);
      keys.push(key);
    }
  }
  return keys;
}

function isRevenueOrder(status: OrderStatus, paymentStatus: string): boolean {
  if (status === "cancelled" || status === "refunded") {
    return false;
  }
  if (
    paymentStatus === "failed" ||
    paymentStatus === "cancelled" ||
    paymentStatus === "refunded"
  ) {
    return false;
  }
  return true;
}

function csvCell(value: string | number): string {
  const str = String(value);
  if (
    str.includes(";") ||
    str.includes('"') ||
    str.includes("\n") ||
    str.includes("\r")
  ) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatKopecksDecimalRu(kopecks: number): string {
  return (kopecks / 100).toFixed(2).replace(".", ",");
}

export async function registerAnalyticsRoutes(
  app: FastifyInstance,
): Promise<void> {
  // ==========================================================================
  // GET /api/stores/:storeId/analytics?days=30
  // ==========================================================================
  app.get("/api/stores/:storeId/analytics", async (request) => {
    const { storeId } = parseBody(storeIdParamsSchema, request.params);
    const { access } = await requireStoreAccess(request, storeId);
    const { days } = parseBody(analyticsQuerySchema, request.query);

    const db = await getDb();
    const timeZone = access.store.timezone || "Europe/Moscow";
    // Include small buffer (24h) before window so timezone boundaries never miss a day's start
    const windowStart = new Date(Date.now() - days * 86_400_000);
    const dateKeys = buildDateKeys(days, timeZone);
    const validDateKeySet = new Set(dateKeys);

    const [
      periodOrders,
      periodFees,
      allTimeOrdersCountRows,
      customersCountRows,
      productsCountRows,
      activeProductsCountRows,
      ozonSyncedCountRows,
      wbSyncedCountRows,
      lowStockCountRows,
      enabledDeliveryCountRows,
      enabledPaymentCountRows,
      connectedMpCountRows,
      storeThemeRows,
      realDelivery,
      realPayment,
    ] = await Promise.all([
      db
        .select()
        .from(orders)
        .where(
          and(eq(orders.storeId, storeId), gte(orders.createdAt, windowStart)),
        ),
      db
        .select()
        .from(platformFeeLedger)
        .where(
          and(
            eq(platformFeeLedger.storeId, storeId),
            gte(platformFeeLedger.createdAt, windowStart),
          ),
        ),
      db
        .select({ total: count() })
        .from(orders)
        .where(eq(orders.storeId, storeId)),
      db
        .select({ total: count() })
        .from(customers)
        .where(eq(customers.storeId, storeId)),
      db
        .select({ total: count() })
        .from(products)
        .where(eq(products.storeId, storeId)),
      db
        .select({ total: count() })
        .from(products)
        .where(
          and(eq(products.storeId, storeId), eq(products.status, "active")),
        ),
      db
        .select({ total: count() })
        .from(products)
        .where(
          and(
            eq(products.storeId, storeId),
            or(
              isNotNull(products.ozonProductId),
              isNotNull(products.ozonOfferId),
            ),
          ),
        ),
      db
        .select({ total: count() })
        .from(products)
        .where(
          and(
            eq(products.storeId, storeId),
            or(isNotNull(products.wbNmId), isNotNull(products.wbVendorCode)),
          ),
        ),
      db
        .select({ total: count() })
        .from(productVariants)
        .where(
          and(
            eq(productVariants.storeId, storeId),
            eq(productVariants.trackInventory, true),
            lte(productVariants.inventoryQty, LOW_STOCK_THRESHOLD),
          ),
        ),
      db
        .select({ total: count() })
        .from(deliveryProviderConfigs)
        .where(
          and(
            eq(deliveryProviderConfigs.storeId, storeId),
            eq(deliveryProviderConfigs.isEnabled, true),
          ),
        ),
      db
        .select({ total: count() })
        .from(paymentProviderConfigs)
        .where(
          and(
            eq(paymentProviderConfigs.storeId, storeId),
            eq(paymentProviderConfigs.isEnabled, true),
          ),
        ),
      db
        .select({ total: count() })
        .from(marketplaceConnections)
        .where(
          and(
            eq(marketplaceConnections.storeId, storeId),
            eq(marketplaceConnections.status, "connected"),
          ),
        ),
      db
        .select({ id: storeThemes.id })
        .from(storeThemes)
        .innerJoin(
          auditLogs,
          and(
            eq(auditLogs.storeId, storeId),
            sql`${auditLogs.entityId} = ${storeThemes.id}::text`,
            or(
              inArray(auditLogs.action, [
                "theme.saved_and_published",
                "theme.published",
              ]),
              and(
                eq(auditLogs.action, "theme.installed"),
                sql`${auditLogs.metadata}->>'publish' = 'true'`,
              ),
            ),
          ),
        )
        .where(
          and(
            eq(storeThemes.storeId, storeId),
            eq(storeThemes.isPublished, true),
            isNotNull(storeThemes.publishedConfig),
          ),
        )
        .limit(1),
      db
        .select({ id: deliveryProviderConfigs.id })
        .from(deliveryProviderConfigs)
        .where(
          and(
            eq(deliveryProviderConfigs.storeId, storeId),
            eq(deliveryProviderConfigs.isEnabled, true),
            eq(deliveryProviderConfigs.isSandbox, false),
            sql`${deliveryProviderConfigs.updatedAt} > ${deliveryProviderConfigs.createdAt}`,
          ),
        )
        .limit(1),
      db
        .select({ id: paymentProviderConfigs.id })
        .from(paymentProviderConfigs)
        .where(
          and(
            eq(paymentProviderConfigs.storeId, storeId),
            eq(paymentProviderConfigs.isEnabled, true),
            eq(paymentProviderConfigs.isSandbox, false),
            sql`${paymentProviderConfigs.updatedAt} > ${paymentProviderConfigs.createdAt}`,
          ),
        )
        .limit(1),
    ]);

    // Filter strictly to the target local date window
    const ordersInWindow = periodOrders.filter((o) =>
      validDateKeySet.has(toDateKeyInTimezone(o.createdAt, timeZone)),
    );

    const dayBuckets = new Map<
      string,
      { date: string; revenueKopecks: number; ordersCount: number }
    >();
    for (const key of dateKeys) {
      dayBuckets.set(key, { date: key, revenueKopecks: 0, ordersCount: 0 });
    }

    const deliveryBuckets = new Map<
      DeliveryProviderCode,
      {
        providerCode: DeliveryProviderCode;
        providerName: string;
        ordersCount: number;
        revenueKopecks: number;
      }
    >();

    const paymentBuckets = new Map<
      PaymentProviderCode,
      {
        providerCode: PaymentProviderCode;
        providerName: string;
        ordersCount: number;
        paidOrdersCount: number;
        revenueKopecks: number;
      }
    >();

    const statusBuckets = new Map<
      OrderStatus,
      {
        status: OrderStatus;
        label: string;
        count: number;
        revenueKopecks: number;
      }
    >();
    for (const status of ORDER_STATUSES) {
      statusBuckets.set(status, {
        status,
        label: ORDER_STATUS_LABELS_RU[status],
        count: 0,
        revenueKopecks: 0,
      });
    }

    let revenueKopecks = 0;
    let paidOrdersCount = 0;
    let activeOrdersForAov = 0;
    const revenueOrderIds: string[] = [];

    for (const order of ordersInWindow) {
      const dateKey = toDateKeyInTimezone(order.createdAt, timeZone);
      const dayBucket = dayBuckets.get(dateKey);
      const countsAsRevenue = isRevenueOrder(order.status, order.paymentStatus);

      if (order.paymentStatus === "paid") {
        paidOrdersCount += 1;
      }

      if (countsAsRevenue) {
        revenueKopecks += order.totalKopecks;
        activeOrdersForAov += 1;
        revenueOrderIds.push(order.id);
      }

      if (dayBucket) {
        dayBucket.ordersCount += 1;
        if (countsAsRevenue) {
          dayBucket.revenueKopecks += order.totalKopecks;
        }
      }

      const statusEntry = statusBuckets.get(order.status);
      if (statusEntry) {
        statusEntry.count += 1;
        statusEntry.revenueKopecks += order.totalKopecks;
      }

      const existingDelivery = deliveryBuckets.get(order.deliveryProvider);
      if (existingDelivery) {
        existingDelivery.ordersCount += 1;
        if (countsAsRevenue) {
          existingDelivery.revenueKopecks += order.totalKopecks;
        }
      } else {
        deliveryBuckets.set(order.deliveryProvider, {
          providerCode: order.deliveryProvider,
          providerName:
            DELIVERY_PROVIDERS_CATALOG[order.deliveryProvider]?.shortName ??
            order.deliveryProvider,
          ordersCount: 1,
          revenueKopecks: countsAsRevenue ? order.totalKopecks : 0,
        });
      }

      const existingPayment = paymentBuckets.get(order.paymentProvider);
      if (existingPayment) {
        existingPayment.ordersCount += 1;
        if (order.paymentStatus === "paid") {
          existingPayment.paidOrdersCount += 1;
        }
        if (countsAsRevenue) {
          existingPayment.revenueKopecks += order.totalKopecks;
        }
      } else {
        paymentBuckets.set(order.paymentProvider, {
          providerCode: order.paymentProvider,
          providerName:
            PAYMENT_PROVIDERS_CATALOG[order.paymentProvider]?.shortName ??
            order.paymentProvider,
          ordersCount: 1,
          paidOrdersCount: order.paymentStatus === "paid" ? 1 : 0,
          revenueKopecks: countsAsRevenue ? order.totalKopecks : 0,
        });
      }
    }

    // Platform fees in period (from ledger, excluding waived)
    const platformFeesKopecks = periodFees
      .filter(
        (entry) =>
          entry.status !== "waived" &&
          validDateKeySet.has(toDateKeyInTimezone(entry.createdAt, timeZone)),
      )
      .reduce((sum, entry) => sum + entry.feeAmountKopecks, 0);

    // Top 8 products by revenue/units sold in period
    const topProductsMap = new Map<
      string,
      {
        productId: string | null;
        title: string;
        sku: string;
        imageUrl: string | null;
        unitsSold: number;
        revenueKopecks: number;
        orderIds: Set<string>;
      }
    >();

    if (revenueOrderIds.length > 0) {
      const itemsRows = await db
        .select()
        .from(orderItems)
        .where(
          and(
            eq(orderItems.storeId, storeId),
            inArray(orderItems.orderId, revenueOrderIds),
          ),
        );

      for (const item of itemsRows) {
        const key = item.productId ?? `sku:${item.sku}`;
        const existing = topProductsMap.get(key);
        if (existing) {
          existing.unitsSold += item.quantity;
          existing.revenueKopecks += item.totalPriceKopecks;
          existing.orderIds.add(item.orderId);
        } else {
          topProductsMap.set(key, {
            productId: item.productId,
            title: item.title,
            sku: item.sku,
            imageUrl: item.imageUrl ?? null,
            unitsSold: item.quantity,
            revenueKopecks: item.totalPriceKopecks,
            orderIds: new Set([item.orderId]),
          });
        }
      }
    }

    const topProducts = Array.from(topProductsMap.values())
      .sort((a, b) =>
        b.revenueKopecks !== a.revenueKopecks
          ? b.revenueKopecks - a.revenueKopecks
          : b.unitsSold - a.unitsSold,
      )
      .slice(0, 8)
      .map((entry) => ({
        productId: entry.productId,
        title: entry.title,
        sku: entry.sku,
        imageUrl: entry.imageUrl,
        unitsSold: entry.unitsSold,
        revenueKopecks: entry.revenueKopecks,
        ordersCount: entry.orderIds.size,
      }));

    const ordersCount = ordersInWindow.length;
    const averageOrderValueKopecks =
      activeOrdersForAov > 0
        ? Math.round(revenueKopecks / activeOrdersForAov)
        : 0;

    const customersCount = Number(customersCountRows[0]?.total ?? 0);
    const productsCount = Number(productsCountRows[0]?.total ?? 0);
    const activeProductsCount = Number(activeProductsCountRows[0]?.total ?? 0);
    const ozonSyncedCount = Number(ozonSyncedCountRows[0]?.total ?? 0);
    const wbSyncedCount = Number(wbSyncedCountRows[0]?.total ?? 0);
    const lowStockCount = Number(lowStockCountRows[0]?.total ?? 0);
    const enabledDeliveryCount = Number(
      enabledDeliveryCountRows[0]?.total ?? 0,
    );
    const enabledPaymentCount = Number(enabledPaymentCountRows[0]?.total ?? 0);
    const connectedMpCount = Number(connectedMpCountRows[0]?.total ?? 0);
    const allTimeOrdersCount = Number(allTimeOrdersCountRows[0]?.total ?? 0);

    const hasCustomizedTheme = storeThemeRows.length > 0;
    const onboardingChecklist = {
      hasProducts: productsCount > 0,
      hasMarketplaceSync:
        ozonSyncedCount > 0 || wbSyncedCount > 0 || connectedMpCount > 0,
      hasCustomizedTheme,
      hasDeliveryEnabled: enabledDeliveryCount > 0,
      hasPaymentEnabled: enabledPaymentCount > 0,
      hasLegalDetails: Boolean(
        access.store.legalName?.trim() && access.store.inn?.trim(),
      ),
      hasFirstOrder: allTimeOrdersCount > 0,
    };

    const completedSteps =
      Object.values(onboardingChecklist).filter(Boolean).length;

    return {
      setup: { delivery: !!realDelivery.length, payment: !!realPayment.length },
      periodDays: days,
      kpis: {
        revenueKopecks,
        ordersCount,
        paidOrdersCount,
        averageOrderValueKopecks,
        customersCount,
        productsCount,
        activeProductsCount,
        ozonSyncedCount,
        wbSyncedCount,
        platformFeesKopecks,
        lowStockCount,
      },
      revenueByDay: dateKeys.map((key) => {
        const bucket = dayBuckets.get(key);
        return (
          bucket ?? {
            date: key,
            revenueKopecks: 0,
            ordersCount: 0,
          }
        );
      }),
      topProducts,
      byDeliveryProvider: Array.from(deliveryBuckets.values()).sort(
        (a, b) => b.ordersCount - a.ordersCount,
      ),
      byPaymentProvider: Array.from(paymentBuckets.values()).sort(
        (a, b) => b.ordersCount - a.ordersCount,
      ),
      byStatus: Array.from(statusBuckets.values()),
      onboardingChecklist: {
        ...onboardingChecklist,
        completedCount: completedSteps,
        totalCount: 7,
      },
    };
  });

  // ==========================================================================
  // GET /api/stores/:storeId/analytics/export/csv?days=30
  // ==========================================================================
  app.get(
    "/api/stores/:storeId/analytics/export/csv",
    async (request, reply) => {
      const { storeId } = parseBody(storeIdParamsSchema, request.params);
      const { access } = await requireStoreAccess(request, storeId);
      const { days } = parseBody(analyticsQuerySchema, request.query);

      const db = await getDb();
      const timeZone = access.store.timezone || "Europe/Moscow";
      const windowStart = new Date(Date.now() - days * 86_400_000);
      const dateKeys = buildDateKeys(days, timeZone);

      const [periodOrders, periodFees] = await Promise.all([
        db
          .select()
          .from(orders)
          .where(
            and(
              eq(orders.storeId, storeId),
              gte(orders.createdAt, windowStart),
            ),
          ),
        db
          .select()
          .from(platformFeeLedger)
          .where(
            and(
              eq(platformFeeLedger.storeId, storeId),
              gte(platformFeeLedger.createdAt, windowStart),
            ),
          ),
      ]);

      const dailyMap = new Map<
        string,
        {
          ordersCount: number;
          paidOrdersCount: number;
          activeOrdersCount: number;
          revenueKopecks: number;
          platformFeesKopecks: number;
        }
      >();

      for (const key of dateKeys) {
        dailyMap.set(key, {
          ordersCount: 0,
          paidOrdersCount: 0,
          activeOrdersCount: 0,
          revenueKopecks: 0,
          platformFeesKopecks: 0,
        });
      }

      for (const order of periodOrders) {
        const key = toDateKeyInTimezone(order.createdAt, timeZone);
        const bucket = dailyMap.get(key);
        if (!bucket) continue;
        bucket.ordersCount += 1;
        if (order.paymentStatus === "paid") {
          bucket.paidOrdersCount += 1;
        }
        if (isRevenueOrder(order.status, order.paymentStatus)) {
          bucket.activeOrdersCount += 1;
          bucket.revenueKopecks += order.totalKopecks;
        }
      }

      for (const fee of periodFees) {
        if (fee.status === "waived") continue;
        const key = toDateKeyInTimezone(fee.createdAt, timeZone);
        const bucket = dailyMap.get(key);
        if (bucket) {
          bucket.platformFeesKopecks += fee.feeAmountKopecks;
        }
      }

      const rows: string[] = [
        [
          "Дата",
          "Всего заказов",
          "Оплаченных заказов",
          "Выручка (₽)",
          "Средний чек (₽)",
          "Комиссия платформы (₽)",
        ]
          .map(csvCell)
          .join(";"),
      ];

      for (const key of dateKeys) {
        const b = dailyMap.get(key);
        if (!b) continue;
        const aov =
          b.activeOrdersCount > 0
            ? Math.round(b.revenueKopecks / b.activeOrdersCount)
            : 0;
        rows.push(
          [
            key,
            b.ordersCount,
            b.paidOrdersCount,
            formatKopecksDecimalRu(b.revenueKopecks),
            formatKopecksDecimalRu(aov),
            formatKopecksDecimalRu(b.platformFeesKopecks),
          ]
            .map(csvCell)
            .join(";"),
        );
      }

      const csvBody = `\uFEFF${rows.join("\r\n")}\r\n`;
      const safeSlug = access.store.slug.replace(/[^a-z0-9_-]/gi, "_");

      reply
        .header("Content-Type", "text/csv; charset=utf-8")
        .header(
          "Content-Disposition",
          `attachment; filename="vitrina-analytics-${safeSlug}-${days}d.csv"`,
        )
        .send(csvBody);
    },
  );
}
