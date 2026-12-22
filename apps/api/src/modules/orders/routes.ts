import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  and,
  asc,
  count,
  customers,
  desc,
  eq,
  fiscalReceipts,
  getDb,
  ilike,
  inArray,
  or,
  orderItems,
  orders,
  platformFeeLedger,
  productVariants,
  shipments,
  sql,
  type FiscalReceiptRow,
  type OrderItemRow,
  type ShipmentRow,
} from "@vitrina/db";
import {
  DELIVERY_MODE_LABELS_RU,
  DELIVERY_PROVIDERS_CATALOG,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS_RU,
  PAYMENT_PROVIDERS_CATALOG,
  PAYMENT_STATUS_LABELS_RU,
  deliveryProviderCodeSchema,
  kopecksSchema,
  orderStatusSchema,
  paymentStatusSchema,
  updateOrderStatusSchema,
  uuidSchema,
  type OrderStatus,
} from "@vitrina/shared";
import {
  getClientIp,
  recordAuditLog,
  requireStoreAccess,
} from "../../lib/auth.js";
import { badRequest, notFound, parseBody } from "../../lib/errors.js";
import { dispatchStoreWebhooks } from "../../lib/webhooks.js";
import {
  confirmOrderPayment,
  refundOrderPayment,
} from "../payments/service.js";

const storeIdParamsSchema = z.object({
  storeId: uuidSchema,
});

const orderParamsSchema = z.object({
  storeId: uuidSchema,
  orderId: uuidSchema,
});

const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  status: orderStatusSchema.optional(),
  paymentStatus: paymentStatusSchema.optional(),
  deliveryProvider: deliveryProviderCodeSchema.optional(),
  search: z.string().trim().max(200).optional(),
});

const exportOrdersQuerySchema = z.object({
  status: orderStatusSchema.optional(),
  paymentStatus: paymentStatusSchema.optional(),
  deliveryProvider: deliveryProviderCodeSchema.optional(),
  search: z.string().trim().max(200).optional(),
});

const markPaidBodySchema = z
  .object({
    paidAt: z.string().datetime({ offset: true }).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .optional()
  .default({});

const refundBodySchema = z
  .object({
    amountKopecks: kopecksSchema.positive("Сумма возврата должна быть больше 0").optional(),
    reason: z.string().trim().min(2).max(500).default("Возврат по запросу покупателя"),
  })
  .optional()
  .default({ reason: "Возврат по запросу покупателя" });

const ALLOWED_ORDER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  new: ["new", "confirmed", "processing", "shipped", "delivered", "cancelled"],
  confirmed: ["confirmed", "processing", "shipped", "delivered", "cancelled", "refunded"],
  processing: ["processing", "confirmed", "shipped", "delivered", "cancelled", "refunded"],
  shipped: ["shipped", "delivered", "cancelled", "refunded"],
  delivered: ["delivered", "refunded"],
  cancelled: ["cancelled"],
  refunded: ["refunded"],
};

function csvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (str.includes(";") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatKopecksDecimalRu(kopecks: number): string {
  return (kopecks / 100).toFixed(2).replace(".", ",");
}

function formatDateTimeRu(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

export async function registerOrderRoutes(app: FastifyInstance): Promise<void> {
  // ==========================================================================
  // GET /api/stores/:storeId/orders
  // ==========================================================================
  app.get("/api/stores/:storeId/orders", async (request) => {
    const { storeId } = parseBody(storeIdParamsSchema, request.params);
    await requireStoreAccess(request, storeId);
    const query = parseBody(listOrdersQuerySchema, request.query);

    const db = await getDb();
    const conditions = [eq(orders.storeId, storeId)];

    if (query.status) {
      conditions.push(eq(orders.status, query.status));
    }
    if (query.paymentStatus) {
      conditions.push(eq(orders.paymentStatus, query.paymentStatus));
    }
    if (query.deliveryProvider) {
      conditions.push(eq(orders.deliveryProvider, query.deliveryProvider));
    }
    if (query.search && query.search.length > 0) {
      const pattern = `%${query.search}%`;
      const searchCond = or(
        ilike(orders.orderNumber, pattern),
        ilike(orders.customerName, pattern),
        ilike(orders.customerPhone, pattern),
        ilike(orders.customerEmail, pattern),
        ilike(orders.deliveryCity, pattern),
      );
      if (searchCond) {
        conditions.push(searchCond);
      }
    }

    const whereClause = and(...conditions);
    const offset = (query.page - 1) * query.limit;

    const [totalRows, orderRows, statusCountRows] = await Promise.all([
      db.select({ total: count() }).from(orders).where(whereClause),
      db
        .select()
        .from(orders)
        .where(whereClause)
        .orderBy(desc(orders.createdAt))
        .limit(query.limit)
        .offset(offset),
      db
        .select({ status: orders.status, total: count() })
        .from(orders)
        .where(eq(orders.storeId, storeId))
        .groupBy(orders.status),
    ]);

    const orderIds = orderRows.map((o) => o.id);
    const itemsByOrder = new Map<string, OrderItemRow[]>();
    const shipmentsByOrder = new Map<string, ShipmentRow[]>();
    const receiptsByOrder = new Map<string, FiscalReceiptRow[]>();

    if (orderIds.length > 0) {
      const [allItems, allShipments, allReceipts] = await Promise.all([
        db
          .select()
          .from(orderItems)
          .where(and(eq(orderItems.storeId, storeId), inArray(orderItems.orderId, orderIds)))
          .orderBy(asc(orderItems.createdAt)),
        db
          .select()
          .from(shipments)
          .where(and(eq(shipments.storeId, storeId), inArray(shipments.orderId, orderIds)))
          .orderBy(desc(shipments.createdAt)),
        db
          .select()
          .from(fiscalReceipts)
          .where(
            and(
              eq(fiscalReceipts.storeId, storeId),
              inArray(fiscalReceipts.orderId, orderIds),
            ),
          )
          .orderBy(desc(fiscalReceipts.createdAt)),
      ]);

      for (const item of allItems) {
        const list = itemsByOrder.get(item.orderId);
        if (list) list.push(item);
        else itemsByOrder.set(item.orderId, [item]);
      }

      for (const shipment of allShipments) {
        const list = shipmentsByOrder.get(shipment.orderId);
        if (list) list.push(shipment);
        else shipmentsByOrder.set(shipment.orderId, [shipment]);
      }

      for (const receipt of allReceipts) {
        if (!receipt.orderId) continue;
        const list = receiptsByOrder.get(receipt.orderId);
        if (list) list.push(receipt);
        else receiptsByOrder.set(receipt.orderId, [receipt]);
      }
    }

    const enrichedOrders = orderRows.map((order) => {
      const items = itemsByOrder.get(order.id) ?? [];
      const orderShipments = shipmentsByOrder.get(order.id) ?? [];
      const orderReceipts = receiptsByOrder.get(order.id) ?? [];
      const latestShipment = orderShipments[0] ?? null;
      const latestReceipt = orderReceipts[0] ?? null;

      return {
        ...order,
        items,
        latestShipment,
        shipmentsCount: orderShipments.length,
        receiptsSummary: {
          totalCount: orderReceipts.length,
          hasSellReceipt: orderReceipts.some((r) => r.receiptType === "sell"),
          hasRefundReceipt: orderReceipts.some((r) => r.receiptType === "sell_refund"),
          latestReceiptId: latestReceipt?.id ?? null,
          latestReceiptUrl: latestReceipt
            ? `/api/public/receipts/${latestReceipt.id}`
            : null,
        },
      };
    });

    const statusCounts: Record<OrderStatus, number> = {
      new: 0,
      confirmed: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
      refunded: 0,
    };
    for (const row of statusCountRows) {
      if (ORDER_STATUSES.includes(row.status)) {
        statusCounts[row.status] = Number(row.total);
      }
    }

    const total = Number(totalRows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / query.limit));

    return {
      orders: enrichedOrders,
      total,
      page: query.page,
      limit: query.limit,
      totalPages,
      statusCounts,
    };
  });

  // ==========================================================================
  // GET /api/stores/:storeId/orders/export/csv
  // ==========================================================================
  app.get("/api/stores/:storeId/orders/export/csv", async (request, reply) => {
    const { storeId } = parseBody(storeIdParamsSchema, request.params);
    const { access } = await requireStoreAccess(request, storeId);
    const query = parseBody(exportOrdersQuerySchema, request.query);

    const db = await getDb();
    const conditions = [eq(orders.storeId, storeId)];
    if (query.status) {
      conditions.push(eq(orders.status, query.status));
    }
    if (query.paymentStatus) {
      conditions.push(eq(orders.paymentStatus, query.paymentStatus));
    }
    if (query.deliveryProvider) {
      conditions.push(eq(orders.deliveryProvider, query.deliveryProvider));
    }
    if (query.search && query.search.length > 0) {
      const pattern = `%${query.search}%`;
      const searchCond = or(
        ilike(orders.orderNumber, pattern),
        ilike(orders.customerName, pattern),
        ilike(orders.customerPhone, pattern),
        ilike(orders.customerEmail, pattern),
      );
      if (searchCond) {
        conditions.push(searchCond);
      }
    }

    const orderRows = await db
      .select()
      .from(orders)
      .where(and(...conditions))
      .orderBy(desc(orders.createdAt))
      .limit(5_000);

    const orderIds = orderRows.map((o) => o.id);
    const itemsByOrder = new Map<string, OrderItemRow[]>();
    const trackingByOrder = new Map<string, string>();

    if (orderIds.length > 0) {
      const [allItems, allShipments] = await Promise.all([
        db
          .select()
          .from(orderItems)
          .where(and(eq(orderItems.storeId, storeId), inArray(orderItems.orderId, orderIds))),
        db
          .select()
          .from(shipments)
          .where(and(eq(shipments.storeId, storeId), inArray(shipments.orderId, orderIds)))
          .orderBy(desc(shipments.createdAt)),
      ]);

      for (const item of allItems) {
        const list = itemsByOrder.get(item.orderId);
        if (list) list.push(item);
        else itemsByOrder.set(item.orderId, [item]);
      }

      for (const s of allShipments) {
        if (!trackingByOrder.has(s.orderId)) {
          trackingByOrder.set(s.orderId, s.trackingNumber);
        }
      }
    }

    const timeZone = access.store.timezone || "Europe/Moscow";
    const lines: string[] = [
      [
        "Номер заказа",
        "Дата создания",
        "Статус",
        "Статус оплаты",
        "Способ оплаты",
        "Клиент",
        "Телефон",
        "E-mail",
        "Служба доставки",
        "Способ доставки",
        "Город",
        "Адрес / ПВЗ",
        "Трек-номер",
        "Товары",
        "Сумма товаров (₽)",
        "Скидка (₽)",
        "Доставка (₽)",
        "Итого (₽)",
        "Комиссия платформы (₽)",
        "Промокод",
        "Комментарий клиента",
      ]
        .map(csvCell)
        .join(";"),
    ];

    for (const order of orderRows) {
      const items = itemsByOrder.get(order.id) ?? [];
      const itemsSummary = items
        .map((i) => `${i.title}${i.variantTitle ? ` (${i.variantTitle})` : ""} × ${i.quantity} [${i.sku}]`)
        .join(", ");
      const deliveryMeta = DELIVERY_PROVIDERS_CATALOG[order.deliveryProvider];
      const paymentMeta = PAYMENT_PROVIDERS_CATALOG[order.paymentProvider];

      lines.push(
        [
          order.orderNumber,
          formatDateTimeRu(order.createdAt, timeZone),
          ORDER_STATUS_LABELS_RU[order.status] ?? order.status,
          PAYMENT_STATUS_LABELS_RU[order.paymentStatus] ?? order.paymentStatus,
          paymentMeta?.shortName ?? order.paymentProvider,
          order.customerName,
          order.customerPhone,
          order.customerEmail,
          deliveryMeta?.shortName ?? order.deliveryProvider,
          DELIVERY_MODE_LABELS_RU[order.deliveryMode] ?? order.deliveryMode,
          order.deliveryCity,
          order.deliveryPvzName
            ? `${order.deliveryPvzName} — ${order.deliveryAddress}`
            : order.deliveryAddress,
          trackingByOrder.get(order.id) ?? "",
          itemsSummary,
          formatKopecksDecimalRu(order.subtotalKopecks),
          formatKopecksDecimalRu(order.discountKopecks),
          formatKopecksDecimalRu(order.deliveryKopecks),
          formatKopecksDecimalRu(order.totalKopecks),
          formatKopecksDecimalRu(order.platformFeeKopecks),
          order.promoCode ?? "",
          order.customerNote ?? "",
        ]
          .map(csvCell)
          .join(";"),
      );
    }

    const csvBody = `\uFEFF${lines.join("\r\n")}\r\n`;
    const safeSlug = access.store.slug.replace(/[^a-z0-9_-]/gi, "_");

    reply
      .header("Content-Type", "text/csv; charset=utf-8")
      .header(
        "Content-Disposition",
        `attachment; filename="vitrina-orders-${safeSlug}.csv"`,
      )
      .send(csvBody);
  });

  // ==========================================================================
  // GET /api/stores/:storeId/orders/:orderId
  // ==========================================================================
  app.get("/api/stores/:storeId/orders/:orderId", async (request) => {
    const { storeId, orderId } = parseBody(orderParamsSchema, request.params);
    await requireStoreAccess(request, storeId);

    const db = await getDb();
    const [order] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId)))
      .limit(1);

    if (!order) {
      throw notFound("Заказ не найден.");
    }

    const [items, customerRows, orderShipments, orderReceipts, feeEntries] =
      await Promise.all([
        db
          .select()
          .from(orderItems)
          .where(and(eq(orderItems.storeId, storeId), eq(orderItems.orderId, order.id)))
          .orderBy(asc(orderItems.createdAt)),
        order.customerId
          ? db
              .select()
              .from(customers)
              .where(
                and(
                  eq(customers.storeId, storeId),
                  eq(customers.id, order.customerId),
                ),
              )
              .limit(1)
          : Promise.resolve([]),
        db
          .select()
          .from(shipments)
          .where(and(eq(shipments.storeId, storeId), eq(shipments.orderId, order.id)))
          .orderBy(desc(shipments.createdAt)),
        db
          .select()
          .from(fiscalReceipts)
          .where(
            and(
              eq(fiscalReceipts.storeId, storeId),
              eq(fiscalReceipts.orderId, order.id),
            ),
          )
          .orderBy(desc(fiscalReceipts.createdAt)),
        db
          .select()
          .from(platformFeeLedger)
          .where(
            and(
              eq(platformFeeLedger.storeId, storeId),
              eq(platformFeeLedger.orderId, order.id),
            ),
          )
          .orderBy(desc(platformFeeLedger.createdAt)),
      ]);

    return {
      order,
      items,
      customer: customerRows[0] ?? null,
      shipments: orderShipments,
      fiscalReceipts: orderReceipts.map((r) => ({
        ...r,
        receiptUrl: `/api/public/receipts/${r.id}`,
      })),
      platformFeeLedger: feeEntries,
    };
  });

  // ==========================================================================
  // PATCH /api/stores/:storeId/orders/:orderId
  // ==========================================================================
  app.patch("/api/stores/:storeId/orders/:orderId", async (request) => {
    const { storeId, orderId } = parseBody(orderParamsSchema, request.params);
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
      "fulfillment",
    ]);
    const body = parseBody(updateOrderStatusSchema, request.body);

    const db = await getDb();
    const [existing] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId)))
      .limit(1);

    if (!existing) {
      throw notFound("Заказ не найден.");
    }

    const nextStatus = body.status ?? existing.status;
    if (body.status && body.status !== existing.status) {
      const allowed = ALLOWED_ORDER_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(body.status)) {
        throw badRequest(
          `Недопустимый переход статуса заказа: из «${ORDER_STATUS_LABELS_RU[existing.status]}» нельзя перевести в «${ORDER_STATUS_LABELS_RU[body.status]}».`,
        );
      }
    }

    const isCancellingNow =
      nextStatus === "cancelled" && existing.status !== "cancelled";

    const nextPaymentStatus =
      body.paymentStatus ??
      (isCancellingNow && existing.paymentStatus === "pending"
        ? "cancelled"
        : existing.paymentStatus);

    const now = new Date();
    const updateValues: Partial<typeof orders.$inferInsert> = {
      status: nextStatus,
      paymentStatus: nextPaymentStatus,
      updatedAt: now,
    };

    if (body.internalNote !== undefined) {
      updateValues.internalNote = body.internalNote;
    }
    if (isCancellingNow) {
      updateValues.cancelledAt = now;
    }

    const [updated] = await db
      .update(orders)
      .set(updateValues)
      .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId)))
      .returning();

    if (!updated) {
      throw notFound("Заказ не найден.");
    }

    let inventoryRestored = false;
    let restoredUnits = 0;

    if (isCancellingNow) {
      const items = await db
        .select()
        .from(orderItems)
        .where(and(eq(orderItems.storeId, storeId), eq(orderItems.orderId, orderId)));

      for (const item of items) {
        if (!item.variantId || item.quantity <= 0) {
          continue;
        }
        const [restoredVariant] = await db
          .update(productVariants)
          .set({
            inventoryQty: sql`${productVariants.inventoryQty} + ${item.quantity}`,
            updatedAt: now,
          })
          .where(
            and(
              eq(productVariants.id, item.variantId),
              eq(productVariants.storeId, storeId),
              eq(productVariants.trackInventory, true),
            ),
          )
          .returning({ id: productVariants.id });

        if (restoredVariant) {
          inventoryRestored = true;
          restoredUnits += item.quantity;
        }
      }
    }

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: isCancellingNow ? "order.cancelled" : "order.updated",
      entityType: "order",
      entityId: updated.id,
      metadata: {
        orderNumber: updated.orderNumber,
        previousStatus: existing.status,
        newStatus: updated.status,
        previousPaymentStatus: existing.paymentStatus,
        newPaymentStatus: updated.paymentStatus,
        inventoryRestored,
        restoredUnits,
      },
      ipAddress: getClientIp(request),
    });

    const webhookPayload: Record<string, unknown> = {
      orderId: updated.id,
      orderNumber: updated.orderNumber,
      previousStatus: existing.status,
      status: updated.status,
      paymentStatus: updated.paymentStatus,
      totalKopecks: updated.totalKopecks,
      inventoryRestored,
      restoredUnits,
      updatedAt: now.toISOString(),
    };

    await dispatchStoreWebhooks(storeId, "order.updated", webhookPayload);
    if (updated.status !== existing.status) {
      await dispatchStoreWebhooks(storeId, "order.status_changed", webhookPayload);
    }
    if (isCancellingNow) {
      await dispatchStoreWebhooks(storeId, "order.cancelled", webhookPayload);
    }

    return {
      order: updated,
      inventoryRestored,
      restoredUnits,
    };
  });

  // ==========================================================================
  // POST /api/stores/:storeId/orders/:orderId/mark-paid
  // ==========================================================================
  app.post("/api/stores/:storeId/orders/:orderId/mark-paid", async (request) => {
    const { storeId, orderId } = parseBody(orderParamsSchema, request.params);
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    const body = parseBody(markPaidBodySchema, request.body ?? {});

    const db = await getDb();
    const [existing] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId)))
      .limit(1);

    if (!existing) {
      throw notFound("Заказ не найден.");
    }

    if (existing.status === "cancelled" || existing.status === "refunded") {
      throw badRequest(
        "Нельзя отметить оплаченным отменённый или возвращённый заказ.",
      );
    }

    const result = await confirmOrderPayment({
      orderId: existing.id,
      paidAt: body.paidAt ? new Date(body.paidAt) : new Date(),
    });

    let finalOrder = result.order;
    if (body.note && body.note.length > 0) {
      const nextNote = finalOrder.internalNote
        ? `${finalOrder.internalNote}\nОплата подтверждена вручную: ${body.note}`
        : `Оплата подтверждена вручную: ${body.note}`;
      const [noted] = await db
        .update(orders)
        .set({ internalNote: nextNote, updatedAt: new Date() })
        .where(and(eq(orders.id, existing.id), eq(orders.storeId, storeId)))
        .returning();
      if (noted) {
        finalOrder = noted;
      }
    }

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "order.marked_paid",
      entityType: "order",
      entityId: finalOrder.id,
      metadata: {
        orderNumber: finalOrder.orderNumber,
        paymentProvider: finalOrder.paymentProvider,
        totalKopecks: finalOrder.totalKopecks,
        alreadyPaid: result.alreadyPaid,
        fiscalReceiptId: result.fiscalReceipt?.id ?? null,
      },
      ipAddress: getClientIp(request),
    });

    return {
      order: finalOrder,
      fiscalReceipt: result.fiscalReceipt,
      platformFee: result.platformFee,
      alreadyPaid: result.alreadyPaid,
    };
  });

  // ==========================================================================
  // POST /api/stores/:storeId/orders/:orderId/refund
  // ==========================================================================
  app.post("/api/stores/:storeId/orders/:orderId/refund", async (request) => {
    const { storeId, orderId } = parseBody(orderParamsSchema, request.params);
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    const body = parseBody(refundBodySchema, request.body ?? {});

    const db = await getDb();
    const [existing] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId)))
      .limit(1);

    if (!existing) {
      throw notFound("Заказ не найден.");
    }

    let amountKopecks = body.amountKopecks;
    if (amountKopecks === undefined) {
      const priorRefunds = await db
        .select({ amountKopecks: fiscalReceipts.amountKopecks })
        .from(fiscalReceipts)
        .where(
          and(
            eq(fiscalReceipts.storeId, storeId),
            eq(fiscalReceipts.orderId, orderId),
            eq(fiscalReceipts.receiptType, "sell_refund"),
          ),
        );
      const refundedSoFar = priorRefunds.reduce((s, r) => s + r.amountKopecks, 0);
      amountKopecks = Math.max(0, existing.totalKopecks - refundedSoFar);
      if (amountKopecks <= 0) {
        throw badRequest("По этому заказу уже оформлен полный возврат.");
      }
    }

    const result = await refundOrderPayment({
      storeId,
      orderId,
      amountKopecks,
      reason: body.reason,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      ipAddress: getClientIp(request),
    });

    return {
      order: result.order,
      externalRefundId: result.externalRefundId,
      amountKopecks: result.amountKopecks,
      isFullRefund: result.isFullRefund,
      fiscalReceipt: result.fiscalReceipt,
    };
  });
}
