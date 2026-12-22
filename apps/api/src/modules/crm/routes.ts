import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  and,
  count,
  customers,
  carts,
  desc,
  eq,
  getDb,
  ilike,
  inArray,
  ne,
  or,
  orderItems,
  orders,
  promoCodes,
  sql,
  type CustomerRow,
  type OrderItemRow,
  type OrderRow,
} from "@vitrina/db";
import {
  kopecksSchema,
  promoDiscountTypeSchema,
  uuidSchema,
} from "@vitrina/shared";
import {
  getClientIp,
  recordAuditLog,
  requireStoreAccess,
} from "../../lib/auth.js";
import {
  badRequest,
  conflict,
  notFound,
  parseBody,
} from "../../lib/errors.js";

const storeIdParamsSchema = z.object({
  storeId: uuidSchema,
});

const customerParamsSchema = z.object({
  storeId: uuidSchema,
  customerId: uuidSchema,
});

const promoParamsSchema = z.object({
  storeId: uuidSchema,
  promoId: uuidSchema,
});

const optionalBoolQuery = z
  .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
  .transform((val) => {
    if (typeof val === "boolean") return val;
    return val === "true" || val === "1";
  })
  .optional();

const listCustomersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  search: z.string().trim().max(200).optional(),
  sort: z
    .enum([
      "totalSpentKopecks",
      "lastOrderAt",
      "ordersCount",
      "createdAt",
      "spent_desc",
      "last_order_desc",
      "orders_desc",
      "newest",
    ])
    .default("totalSpentKopecks"),
  acceptsMarketing: optionalBoolQuery,
  tag: z.string().trim().max(64).optional(),
});

const updateCustomerBodySchema = z.object({
  fullName: z.string().trim().min(2, "Укажите имя клиента").max(255).optional(),
  phone: z.string().trim().max(32).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(64)).max(30).optional(),
  note: z.string().max(4000).nullable().optional(),
  acceptsMarketing: z.boolean().optional(),
});

const abandonedCartsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  minAgeMinutes: z.coerce.number().int().min(0).max(43_200).default(0),
});

const listPromoCodesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  activeOnly: optionalBoolQuery,
});

const promoCodeBaseSchema = z.object({
  code: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .pipe(
      z
        .string()
        .min(3, "Промокод должен содержать от 3 символов")
        .max(64, "Промокод не должен превышать 64 символа")
        .regex(
          /^[A-Z0-9_-]+$/,
          "Используйте только латинские буквы, цифры, _ или -",
        ),
    ),
  description: z.string().trim().max(255).nullable().optional(),
  discountType: promoDiscountTypeSchema,
  discountValue: z.number().int().min(0, "Размер скидки не может быть отрицательным"),
  minOrderKopecks: kopecksSchema.default(0),
  maxDiscountKopecks: kopecksSchema.nullable().optional(),
  maxUses: z.number().int().positive("Лимит использований должен быть больше 0").nullable().optional(),
  startsAt: z.string().datetime({ offset: true }).nullable().optional(),
  endsAt: z.string().datetime({ offset: true }).nullable().optional(),
  isActive: z.boolean().default(true),
});

const createPromoBodySchema = promoCodeBaseSchema.superRefine((data, ctx) => {
  if (data.discountType === "percent") {
    if (data.discountValue < 1 || data.discountValue > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Процент скидки должен быть от 1% до 100%",
      });
    }
  } else if (data.discountType === "fixed_kopecks") {
    if (data.discountValue < 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Фиксированная скидка должна быть не менее 1 ₽ (100 копеек)",
      });
    }
  }
  if (data.startsAt && data.endsAt) {
    if (new Date(data.endsAt).getTime() <= new Date(data.startsAt).getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endsAt"],
        message: "Дата окончания действия должна быть позже даты начала",
      });
    }
  }
});

const updatePromoBodySchema = promoCodeBaseSchema.partial();

function validatePromoInvariants(
  discountType: "percent" | "fixed_kopecks" | "free_shipping",
  discountValue: number,
  startsAt: Date | null,
  endsAt: Date | null,
): void {
  if (discountType === "percent" && (discountValue < 1 || discountValue > 100)) {
    throw badRequest("Процент скидки должен быть от 1% до 100%");
  }
  if (discountType === "fixed_kopecks" && discountValue < 100) {
    throw badRequest("Фиксированная скидка должна быть не менее 1 ₽ (100 копеек)");
  }
  if (startsAt && endsAt && endsAt.getTime() <= startsAt.getTime()) {
    throw badRequest("Дата окончания действия промокода должна быть позже даты начала");
  }
}

export async function registerCrmRoutes(app: FastifyInstance): Promise<void> {
  // ==========================================================================
  // GET /api/stores/:storeId/customers
  // ==========================================================================
  app.get("/api/stores/:storeId/customers", async (request) => {
    const { storeId } = parseBody(storeIdParamsSchema, request.params);
    await requireStoreAccess(request, storeId);
    const query = parseBody(listCustomersQuerySchema, request.query);

    const db = await getDb();
    const conditions = [eq(customers.storeId, storeId)];

    if (query.search && query.search.length > 0) {
      const pattern = `%${query.search}%`;
      const searchCond = or(
        ilike(customers.fullName, pattern),
        ilike(customers.email, pattern),
        ilike(customers.phone, pattern),
        ilike(customers.city, pattern),
      );
      if (searchCond) {
        conditions.push(searchCond);
      }
    }

    if (query.acceptsMarketing !== undefined) {
      conditions.push(eq(customers.acceptsMarketing, query.acceptsMarketing));
    }

    if (query.tag && query.tag.length > 0) {
      conditions.push(
        sql`${customers.tags} @> ${JSON.stringify([query.tag])}::jsonb`,
      );
    }

    const whereClause = and(...conditions);

    const orderByClause = (() => {
      switch (query.sort) {
        case "lastOrderAt":
        case "last_order_desc":
          return [
            sql`${customers.lastOrderAt} DESC NULLS LAST`,
            desc(customers.createdAt),
          ];
        case "ordersCount":
        case "orders_desc":
          return [desc(customers.ordersCount), desc(customers.totalSpentKopecks)];
        case "createdAt":
        case "newest":
          return [desc(customers.createdAt)];
        case "totalSpentKopecks":
        case "spent_desc":
        default:
          return [
            desc(customers.totalSpentKopecks),
            sql`${customers.lastOrderAt} DESC NULLS LAST`,
          ];
      }
    })();

    const offset = (query.page - 1) * query.limit;

    const [totalRow] = await db
      .select({ total: count() })
      .from(customers)
      .where(whereClause);

    const rows = await db
      .select()
      .from(customers)
      .where(whereClause)
      .orderBy(...orderByClause)
      .limit(query.limit)
      .offset(offset);

    const [summaryRow] = await db
      .select({
        totalCustomers: count(),
        marketingSubscribedCount: sql<number>`coalesce(sum(case when ${customers.acceptsMarketing} then 1 else 0 end), 0)::int`,
        repeatCustomersCount: sql<number>`coalesce(sum(case when ${customers.ordersCount} > 1 then 1 else 0 end), 0)::int`,
        totalLifetimeValueKopecks: sql<number>`coalesce(sum(${customers.totalSpentKopecks}), 0)::bigint`,
      })
      .from(customers)
      .where(eq(customers.storeId, storeId));

    const total = Number(totalRow?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / query.limit));

    return {
      customers: rows,
      total,
      page: query.page,
      limit: query.limit,
      totalPages,
      summary: {
        totalCustomers: Number(summaryRow?.totalCustomers ?? 0),
        marketingSubscribedCount: Number(summaryRow?.marketingSubscribedCount ?? 0),
        repeatCustomersCount: Number(summaryRow?.repeatCustomersCount ?? 0),
        totalLifetimeValueKopecks: Number(summaryRow?.totalLifetimeValueKopecks ?? 0),
      },
    };
  });

  // ==========================================================================
  // GET /api/stores/:storeId/customers/:customerId
  // ==========================================================================
  app.get("/api/stores/:storeId/customers/:customerId", async (request) => {
    const { storeId, customerId } = parseBody(customerParamsSchema, request.params);
    await requireStoreAccess(request, storeId);

    const db = await getDb();
    const [customer] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.id, customerId), eq(customers.storeId, storeId)))
      .limit(1);

    if (!customer) {
      throw notFound("Клиент не найден.");
    }

    const customerOrders = await db
      .select()
      .from(orders)
      .where(
        and(
          eq(orders.storeId, storeId),
          or(
            eq(orders.customerId, customer.id),
            eq(orders.customerEmail, customer.email),
          ),
        ),
      )
      .orderBy(desc(orders.createdAt));

    const orderIds = customerOrders.map((o) => o.id);
    const itemsByOrder = new Map<string, OrderItemRow[]>();

    if (orderIds.length > 0) {
      const allItems = await db
        .select()
        .from(orderItems)
        .where(and(eq(orderItems.storeId, storeId), inArray(orderItems.orderId, orderIds)));

      for (const item of allItems) {
        const list = itemsByOrder.get(item.orderId);
        if (list) {
          list.push(item);
        } else {
          itemsByOrder.set(item.orderId, [item]);
        }
      }
    }

    const orderHistory: Array<OrderRow & { items: OrderItemRow[] }> = customerOrders.map(
      (order) => ({
        ...order,
        items: itemsByOrder.get(order.id) ?? [],
      }),
    );

    return {
      customer,
      orders: orderHistory,
    };
  });

  // ==========================================================================
  // PATCH /api/stores/:storeId/customers/:customerId
  // ==========================================================================
  app.patch("/api/stores/:storeId/customers/:customerId", async (request) => {
    const { storeId, customerId } = parseBody(customerParamsSchema, request.params);
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    const body = parseBody(updateCustomerBodySchema, request.body);

    const db = await getDb();
    const [existing] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.id, customerId), eq(customers.storeId, storeId)))
      .limit(1);

    if (!existing) {
      throw notFound("Клиент не найден.");
    }

    const updateValues: Partial<typeof customers.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (body.fullName !== undefined) {
      updateValues.fullName = body.fullName;
    }
    if (body.phone !== undefined) {
      updateValues.phone = body.phone;
    }
    if (body.city !== undefined) {
      updateValues.city = body.city;
    }
    if (body.tags !== undefined) {
      updateValues.tags = Array.from(new Set(body.tags));
    }
    if (body.note !== undefined) {
      updateValues.note = body.note;
    }
    if (body.acceptsMarketing !== undefined) {
      updateValues.acceptsMarketing = body.acceptsMarketing;
    }

    const [updated] = await db
      .update(customers)
      .set(updateValues)
      .where(and(eq(customers.id, customerId), eq(customers.storeId, storeId)))
      .returning();

    if (!updated) {
      throw notFound("Клиент не найден.");
    }

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "customer.updated",
      entityType: "customer",
      entityId: updated.id,
      metadata: {
        updatedFields: Object.keys(body),
      },
      ipAddress: getClientIp(request),
    });

    return { customer: updated };
  });

  // ==========================================================================
  // GET /api/stores/:storeId/carts/abandoned
  // ==========================================================================
  app.get("/api/stores/:storeId/carts/abandoned", async (request) => {
    const { storeId } = parseBody(storeIdParamsSchema, request.params);
    await requireStoreAccess(request, storeId);
    const query = parseBody(abandonedCartsQuerySchema, request.query);

    const db = await getDb();
    const conditions = [
      eq(carts.storeId, storeId),
      sql`jsonb_array_length(${carts.items}) > 0`,
    ];

    if (query.minAgeMinutes > 0) {
      const cutoff = new Date(Date.now() - query.minAgeMinutes * 60_000);
      conditions.push(sql`${carts.updatedAt} <= ${cutoff}`);
    }

    const whereClause = and(...conditions);

    const allAbandoned = await db
      .select()
      .from(carts)
      .where(whereClause)
      .orderBy(desc(carts.updatedAt));

    const total = allAbandoned.length;
    const totalPages = Math.max(1, Math.ceil(total / query.limit));
    const offset = (query.page - 1) * query.limit;
    const pageRows = allAbandoned.slice(offset, offset + query.limit);

    // Load linked customers in one batch
    const customerIds = Array.from(
      new Set(
        pageRows
          .map((c) => c.customerId)
          .filter((id): id is string => typeof id === "string" && id.length > 0),
      ),
    );
    const customersById = new Map<string, CustomerRow>();
    if (customerIds.length > 0) {
      const custRows = await db
        .select()
        .from(customers)
        .where(and(eq(customers.storeId, storeId), inArray(customers.id, customerIds)));
      for (const c of custRows) {
        customersById.set(c.id, c);
      }
    }

    let totalAbandonedValueKopecks = 0;
    for (const c of allAbandoned) {
      for (const item of c.items) {
        totalAbandonedValueKopecks += item.unitPriceKopecks * item.quantity;
      }
    }

    const nowMs = Date.now();
    const enriched = pageRows.map((cart) => {
      const subtotalKopecks = cart.items.reduce(
        (sum, item) => sum + item.unitPriceKopecks * item.quantity,
        0,
      );
      const itemsCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);
      const totalWeightGrams = cart.items.reduce(
        (sum, item) => sum + item.weightGrams * item.quantity,
        0,
      );
      const customer = cart.customerId
        ? customersById.get(cart.customerId) ?? null
        : null;

      return {
        id: cart.id,
        storeId: cart.storeId,
        sessionTokenMasked:
          cart.sessionToken.length > 8
            ? `${cart.sessionToken.slice(0, 4)}…${cart.sessionToken.slice(-4)}`
            : "••••",
        customer: customer
          ? {
              id: customer.id,
              fullName: customer.fullName,
              email: customer.email,
              phone: customer.phone,
              city: customer.city,
            }
          : null,
        items: cart.items,
        itemsCount,
        subtotalKopecks,
        totalWeightGrams,
        promoCode: cart.promoCode,
        deliveryCity: cart.deliveryCity,
        selectedDeliveryProvider: cart.selectedDeliveryProvider,
        currency: cart.currency,
        isExpired: cart.expiresAt.getTime() < nowMs,
        expiresAt: cart.expiresAt,
        createdAt: cart.createdAt,
        updatedAt: cart.updatedAt,
      };
    });

    return {
      carts: enriched,
      total,
      page: query.page,
      limit: query.limit,
      totalPages,
      totalAbandonedValueKopecks,
    };
  });

  // ==========================================================================
  // GET /api/stores/:storeId/promo-codes
  // ==========================================================================
  app.get("/api/stores/:storeId/promo-codes", async (request) => {
    const { storeId } = parseBody(storeIdParamsSchema, request.params);
    await requireStoreAccess(request, storeId);
    const query = parseBody(listPromoCodesQuerySchema, request.query);

    const db = await getDb();
    const conditions = [eq(promoCodes.storeId, storeId)];

    if (query.activeOnly) {
      conditions.push(eq(promoCodes.isActive, true));
    }

    if (query.search && query.search.length > 0) {
      const pattern = `%${query.search}%`;
      const cond = or(
        ilike(promoCodes.code, pattern),
        ilike(promoCodes.description, pattern),
      );
      if (cond) {
        conditions.push(cond);
      }
    }

    const rows = await db
      .select()
      .from(promoCodes)
      .where(and(...conditions))
      .orderBy(desc(promoCodes.createdAt));

    return { promoCodes: rows };
  });

  // ==========================================================================
  // POST /api/stores/:storeId/promo-codes
  // ==========================================================================
  app.post("/api/stores/:storeId/promo-codes", async (request, reply) => {
    const { storeId } = parseBody(storeIdParamsSchema, request.params);
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    const body = parseBody(createPromoBodySchema, request.body);

    const normalizedCode = body.code.toUpperCase();
    const db = await getDb();

    const [existing] = await db
      .select({ id: promoCodes.id })
      .from(promoCodes)
      .where(and(eq(promoCodes.storeId, storeId), eq(promoCodes.code, normalizedCode)))
      .limit(1);

    if (existing) {
      throw conflict(`Промокод «${normalizedCode}» уже существует в этом магазине.`);
    }

    const discountValue =
      body.discountType === "free_shipping" ? 0 : body.discountValue;

    const [created] = await db
      .insert(promoCodes)
      .values({
        storeId,
        code: normalizedCode,
        description: body.description ?? null,
        discountType: body.discountType,
        discountValue,
        minOrderKopecks: body.minOrderKopecks,
        maxDiscountKopecks: body.maxDiscountKopecks ?? null,
        maxUses: body.maxUses ?? null,
        startsAt: body.startsAt ? new Date(body.startsAt) : null,
        endsAt: body.endsAt ? new Date(body.endsAt) : null,
        isActive: body.isActive,
      })
      .returning();

    if (!created) {
      throw badRequest("Не удалось создать промокод.");
    }

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "promo_code.created",
      entityType: "promo_code",
      entityId: created.id,
      metadata: {
        code: created.code,
        discountType: created.discountType,
        discountValue: created.discountValue,
      },
      ipAddress: getClientIp(request),
    });

    reply.code(201);
    return { promoCode: created };
  });

  // ==========================================================================
  // PATCH /api/stores/:storeId/promo-codes/:promoId
  // ==========================================================================
  app.patch("/api/stores/:storeId/promo-codes/:promoId", async (request) => {
    const { storeId, promoId } = parseBody(promoParamsSchema, request.params);
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);
    const body = parseBody(updatePromoBodySchema, request.body);

    const db = await getDb();
    const [existing] = await db
      .select()
      .from(promoCodes)
      .where(and(eq(promoCodes.id, promoId), eq(promoCodes.storeId, storeId)))
      .limit(1);

    if (!existing) {
      throw notFound("Промокод не найден.");
    }

    const nextCode = body.code ? body.code.toUpperCase() : existing.code;
    if (nextCode !== existing.code) {
      const [duplicate] = await db
        .select({ id: promoCodes.id })
        .from(promoCodes)
        .where(
          and(
            eq(promoCodes.storeId, storeId),
            eq(promoCodes.code, nextCode),
            ne(promoCodes.id, promoId),
          ),
        )
        .limit(1);
      if (duplicate) {
        throw conflict(`Промокод «${nextCode}» уже существует в этом магазине.`);
      }
    }

    const nextType = body.discountType ?? existing.discountType;
    const nextValue =
      nextType === "free_shipping"
        ? 0
        : (body.discountValue ?? existing.discountValue);
    const nextStartsAt =
      body.startsAt !== undefined
        ? body.startsAt
          ? new Date(body.startsAt)
          : null
        : existing.startsAt;
    const nextEndsAt =
      body.endsAt !== undefined
        ? body.endsAt
          ? new Date(body.endsAt)
          : null
        : existing.endsAt;

    validatePromoInvariants(nextType, nextValue, nextStartsAt, nextEndsAt);

    const [updated] = await db
      .update(promoCodes)
      .set({
        code: nextCode,
        description:
          body.description !== undefined ? body.description : existing.description,
        discountType: nextType,
        discountValue: nextValue,
        minOrderKopecks:
          body.minOrderKopecks !== undefined
            ? body.minOrderKopecks
            : existing.minOrderKopecks,
        maxDiscountKopecks:
          body.maxDiscountKopecks !== undefined
            ? body.maxDiscountKopecks
            : existing.maxDiscountKopecks,
        maxUses: body.maxUses !== undefined ? body.maxUses : existing.maxUses,
        startsAt: nextStartsAt,
        endsAt: nextEndsAt,
        isActive: body.isActive !== undefined ? body.isActive : existing.isActive,
        updatedAt: new Date(),
      })
      .where(and(eq(promoCodes.id, promoId), eq(promoCodes.storeId, storeId)))
      .returning();

    if (!updated) {
      throw notFound("Промокод не найден.");
    }

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "promo_code.updated",
      entityType: "promo_code",
      entityId: updated.id,
      metadata: { code: updated.code, updatedFields: Object.keys(body) },
      ipAddress: getClientIp(request),
    });

    return { promoCode: updated };
  });

  // ==========================================================================
  // DELETE /api/stores/:storeId/promo-codes/:promoId
  // ==========================================================================
  app.delete("/api/stores/:storeId/promo-codes/:promoId", async (request) => {
    const { storeId, promoId } = parseBody(promoParamsSchema, request.params);
    const { auth } = await requireStoreAccess(request, storeId, [
      "owner",
      "admin",
      "manager",
    ]);

    const db = await getDb();
    const [deleted] = await db
      .delete(promoCodes)
      .where(and(eq(promoCodes.id, promoId), eq(promoCodes.storeId, storeId)))
      .returning();

    if (!deleted) {
      throw notFound("Промокод не найден.");
    }

    await recordAuditLog({
      storeId,
      actorUserId: auth.userId,
      actorEmail: auth.email,
      action: "promo_code.deleted",
      entityType: "promo_code",
      entityId: deleted.id,
      metadata: { code: deleted.code },
      ipAddress: getClientIp(request),
    });

    return { deleted: true, id: deleted.id };
  });
}
