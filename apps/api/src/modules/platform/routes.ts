import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  and,
  auditLogs,
  billingInvoices,
  count,
  desc,
  eq,
  getDb,
  ilike,
  inArray,
  ne,
  notInArray,
  or,
  orders,
  platformFeeLedger,
  products,
  sql,
  storeMembers,
  stores,
  subscriptions,
  users,
  type VitrinaDb,
} from "@vitrina/db";
import {
  paginationQuerySchema,
  PLAN_CODES,
  planCodeSchema,
  PLANS,
  uuidSchema,
} from "@vitrina/shared";
import {
  getClientIp,
  recordAuditLog,
  requirePlatformAdmin,
} from "../../lib/auth.js";
import { badRequest, notFound, parseBody } from "../../lib/errors.js";
import {
  DEMO_STORE_SLUG_LIST,
  DEMO_SYSTEM_USER_EMAIL,
} from "../storefront/demo-stores.js";

async function getDemoStoreIds(db: VitrinaDb): Promise<string[]> {
  const rows = await db
    .select({ id: stores.id })
    .from(stores)
    .innerJoin(users, eq(stores.ownerId, users.id))
    .where(
      or(
        eq(users.email, DEMO_SYSTEM_USER_EMAIL),
        inArray(stores.slug, [...DEMO_STORE_SLUG_LIST]),
      ),
    );
  return rows.map((r) => r.id);
}

const platformStoresQuerySchema = paginationQuerySchema.extend({
  status: z.enum(["active", "paused", "suspended"]).optional(),
  planCode: planCodeSchema.optional(),
});

const updateStoreStatusSchema = z.object({
  status: z.enum(["active", "paused", "suspended"]),
  reason: z.string().trim().max(500).optional(),
});

const platformSubscriptionsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(["trialing", "active", "past_due", "cancelled"]).optional(),
  planCode: planCodeSchema.optional(),
});

const platformFeesQuerySchema = paginationQuerySchema.extend({
  status: z.enum(["accrued", "invoiced", "settled", "waived"]).optional(),
  storeId: uuidSchema.optional(),
});

const platformAuditQuerySchema = paginationQuerySchema.extend({
  storeId: uuidSchema.optional(),
  action: z.string().trim().max(120).optional(),
  entityType: z.string().trim().max(64).optional(),
});

const platformUsersQuerySchema = paginationQuerySchema.extend({
  platformRole: z.enum(["super_admin", "merchant", "customer"]).optional(),
});

export async function registerPlatformRoutes(
  app: FastifyInstance,
): Promise<void> {
  // --------------------------------------------------------------------------
  // Platform Overview KPIs
  // --------------------------------------------------------------------------
  app.get("/api/platform/overview", async (request) => {
    await requirePlatformAdmin(request);
    const db = await getDb();

    const demoStoreIds = await getDemoStoreIds(db);
    const hasDemoStores = demoStoreIds.length > 0;

    const [
      allStores,
      allSubs,
      userRoleRows,
      [orderStats],
      [feeStats],
      [invoiceStats],
    ] = await Promise.all([
      db
        .select({ id: stores.id, status: stores.status })
        .from(stores)
        .where(
          hasDemoStores ? notInArray(stores.id, demoStoreIds) : undefined,
        ),
      db
        .select({
          planCode: subscriptions.planCode,
          billingCycle: subscriptions.billingCycle,
          status: subscriptions.status,
          priceKopecks: subscriptions.priceKopecks,
        })
        .from(subscriptions)
        .where(
          hasDemoStores
            ? notInArray(subscriptions.storeId, demoStoreIds)
            : undefined,
        ),
      db
        .select({
          platformRole: users.platformRole,
          total: count(),
        })
        .from(users)
        .where(ne(users.email, DEMO_SYSTEM_USER_EMAIL))
        .groupBy(users.platformRole),
      db
        .select({
          totalOrders: count(),
          paidOrders: sql<string>`COUNT(*) FILTER (WHERE ${orders.paymentStatus} = 'paid')`,
          totalGmvKopecks: sql<string>`COALESCE(SUM(${orders.totalKopecks}) FILTER (WHERE ${orders.status} NOT IN ('cancelled', 'refunded')), 0)`,
          paidGmvKopecks: sql<string>`COALESCE(SUM(${orders.totalKopecks}) FILTER (WHERE ${orders.paymentStatus} = 'paid'), 0)`,
        })
        .from(orders)
        .where(
          hasDemoStores ? notInArray(orders.storeId, demoStoreIds) : undefined,
        ),
      db
        .select({
          totalFeeKopecks: sql<string>`COALESCE(SUM(${platformFeeLedger.feeAmountKopecks}) FILTER (WHERE ${platformFeeLedger.status} != 'waived'), 0)`,
          settledFeeKopecks: sql<string>`COALESCE(SUM(${platformFeeLedger.feeAmountKopecks}) FILTER (WHERE ${platformFeeLedger.status} = 'settled'), 0)`,
          accruedFeeKopecks: sql<string>`COALESCE(SUM(${platformFeeLedger.feeAmountKopecks}) FILTER (WHERE ${platformFeeLedger.status} = 'accrued'), 0)`,
        })
        .from(platformFeeLedger)
        .where(
          hasDemoStores
            ? notInArray(platformFeeLedger.storeId, demoStoreIds)
            : undefined,
        ),
      db
        .select({
          paidSubscriptionRevenueKopecks: sql<string>`COALESCE(SUM(${billingInvoices.amountKopecks}) FILTER (WHERE ${billingInvoices.status} = 'paid'), 0)`,
        })
        .from(billingInvoices)
        .where(
          hasDemoStores
            ? notInArray(billingInvoices.storeId, demoStoreIds)
            : undefined,
        ),
    ]);

    let activeStores = 0;
    let pausedStores = 0;
    let suspendedStores = 0;
    for (const s of allStores) {
      if (s.status === "active") activeStores += 1;
      else if (s.status === "paused") pausedStores += 1;
      else if (s.status === "suspended") suspendedStores += 1;
    }

    let activeSubscriptions = 0;
    let trialingSubscriptions = 0;
    let pastDueSubscriptions = 0;
    let cancelledSubscriptions = 0;
    let mrrKopecks = 0;
    let potentialTrialMrrKopecks = 0;

    const planMap = new Map(
      PLAN_CODES.map((code) => [
        code,
        {
          planCode: code,
          planName: PLANS[code].name,
          count: 0,
          activeCount: 0,
          trialingCount: 0,
          pastDueCount: 0,
          mrrKopecks: 0,
        },
      ]),
    );

    for (const sub of allSubs) {
      const normalizedMonthly =
        sub.billingCycle === "annual"
          ? Math.round(sub.priceKopecks / 12)
          : sub.priceKopecks;

      const bucket = planMap.get(sub.planCode);
      if (bucket) {
        bucket.count += 1;
      }

      if (sub.status === "active") {
        activeSubscriptions += 1;
        mrrKopecks += normalizedMonthly;
        if (bucket) {
          bucket.activeCount += 1;
          bucket.mrrKopecks += normalizedMonthly;
        }
      } else if (sub.status === "trialing") {
        trialingSubscriptions += 1;
        potentialTrialMrrKopecks += normalizedMonthly;
        if (bucket) {
          bucket.trialingCount += 1;
        }
      } else if (sub.status === "past_due") {
        pastDueSubscriptions += 1;
        if (bucket) {
          bucket.pastDueCount += 1;
        }
      } else if (sub.status === "cancelled") {
        cancelledSubscriptions += 1;
      }
    }

    let totalUsers = 0;
    let merchantUsers = 0;
    let superAdminUsers = 0;
    for (const row of userRoleRows) {
      const qty = Number(row.total);
      totalUsers += qty;
      if (row.platformRole === "merchant") merchantUsers += qty;
      if (row.platformRole === "super_admin") superAdminUsers += qty;
    }

    const arrKopecks = mrrKopecks * 12;

    return {
      overview: {
        totalStores: allStores.length,
        activeStores,
        pausedStores,
        suspendedStores,
        activeSubscriptions,
        trialingSubscriptions,
        pastDueSubscriptions,
        cancelledSubscriptions,
        mrrKopecks,
        arrKopecks,
        potentialTrialMrrKopecks,
        totalGmvKopecks: Number(orderStats?.totalGmvKopecks ?? 0),
        paidGmvKopecks: Number(orderStats?.paidGmvKopecks ?? 0),
        platformFeeRevenueKopecks: Number(feeStats?.totalFeeKopecks ?? 0),
        settledPlatformFeeKopecks: Number(feeStats?.settledFeeKopecks ?? 0),
        accruedPlatformFeeKopecks: Number(feeStats?.accruedFeeKopecks ?? 0),
        paidSubscriptionRevenueKopecks: Number(
          invoiceStats?.paidSubscriptionRevenueKopecks ?? 0,
        ),
        totalOrders: Number(orderStats?.totalOrders ?? 0),
        paidOrders: Number(orderStats?.paidOrders ?? 0),
        totalUsers,
        merchantUsers,
        superAdminUsers,
        planDistribution: Array.from(planMap.values()),
      },
    };
  });

  // --------------------------------------------------------------------------
  // Platform Stores List
  // --------------------------------------------------------------------------
  app.get("/api/platform/stores", async (request) => {
    await requirePlatformAdmin(request);
    const query = parseBody(platformStoresQuerySchema, request.query);
    const db = await getDb();

    const conditions = [
      ne(users.email, DEMO_SYSTEM_USER_EMAIL),
      notInArray(stores.slug, [...DEMO_STORE_SLUG_LIST]),
    ];
    if (query.status) {
      conditions.push(eq(stores.status, query.status));
    }
    if (query.planCode) {
      conditions.push(eq(subscriptions.planCode, query.planCode));
    }
    if (query.search && query.search.trim().length > 0) {
      const pattern = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(stores.name, pattern),
          ilike(stores.slug, pattern),
          ilike(stores.customDomain, pattern),
          ilike(users.email, pattern),
          ilike(users.fullName, pattern),
        )!,
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.limit;

    const [rows, [totalRow]] = await Promise.all([
      db
        .select({
          store: stores,
          owner: {
            id: users.id,
            email: users.email,
            fullName: users.fullName,
            phone: users.phone,
          },
          subscription: {
            id: subscriptions.id,
            planCode: subscriptions.planCode,
            billingCycle: subscriptions.billingCycle,
            status: subscriptions.status,
            priceKopecks: subscriptions.priceKopecks,
            trialEndsAt: subscriptions.trialEndsAt,
            currentPeriodEnd: subscriptions.currentPeriodEnd,
          },
        })
        .from(stores)
        .innerJoin(users, eq(stores.ownerId, users.id))
        .leftJoin(subscriptions, eq(subscriptions.storeId, stores.id))
        .where(whereClause)
        .orderBy(desc(stores.createdAt))
        .limit(query.limit)
        .offset(offset),
      db
        .select({ total: count() })
        .from(stores)
        .innerJoin(users, eq(stores.ownerId, users.id))
        .leftJoin(subscriptions, eq(subscriptions.storeId, stores.id))
        .where(whereClause),
    ]);

    const storeIds = rows.map((r) => r.store.id);
    const [productCounts, orderAggs] =
      storeIds.length > 0
        ? await Promise.all([
            db
              .select({
                storeId: products.storeId,
                total: count(),
              })
              .from(products)
              .where(inArray(products.storeId, storeIds))
              .groupBy(products.storeId),
            db
              .select({
                storeId: orders.storeId,
                ordersCount: count(),
                gmvKopecks: sql<string>`COALESCE(SUM(${orders.totalKopecks}) FILTER (WHERE ${orders.status} NOT IN ('cancelled', 'refunded')), 0)`,
              })
              .from(orders)
              .where(inArray(orders.storeId, storeIds))
              .groupBy(orders.storeId),
          ])
        : [[], []];

    const productsByStore = new Map(
      productCounts.map((r) => [r.storeId, Number(r.total)]),
    );
    const ordersByStore = new Map(
      orderAggs.map((r) => [
        r.storeId,
        {
          ordersCount: Number(r.ordersCount),
          gmvKopecks: Number(r.gmvKopecks),
        },
      ]),
    );

    const total = Number(totalRow?.total ?? 0);

    return {
      items: rows.map((row) => {
        const orderStats = ordersByStore.get(row.store.id);
        return {
          ...row.store,
          owner: row.owner,
          subscription: row.subscription?.id
            ? {
                ...row.subscription,
                planName: PLANS[row.subscription.planCode].name,
              }
            : null,
          productsCount: productsByStore.get(row.store.id) ?? 0,
          ordersCount: orderStats?.ordersCount ?? 0,
          gmvKopecks: orderStats?.gmvKopecks ?? 0,
        };
      }),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  });

  // --------------------------------------------------------------------------
  // Change Store Status (active / paused / suspended)
  // --------------------------------------------------------------------------
  app.patch("/api/platform/stores/:storeId/status", async (request) => {
    const admin = await requirePlatformAdmin(request);
    const { storeId } = request.params as { storeId: string };
    if (!uuidSchema.safeParse(storeId).success) {
      throw badRequest("Некорректный идентификатор магазина.");
    }

    const input = parseBody(updateStoreStatusSchema, request.body);
    const db = await getDb();

    const [existing] = await db
      .select()
      .from(stores)
      .where(eq(stores.id, storeId))
      .limit(1);

    if (!existing) {
      throw notFound("Магазин не найден.");
    }

    const [updated] = await db
      .update(stores)
      .set({
        status: input.status,
        updatedAt: new Date(),
      })
      .where(eq(stores.id, storeId))
      .returning();

    await recordAuditLog({
      storeId,
      actorUserId: admin.userId,
      actorEmail: admin.email,
      action: "platform.store_status_changed",
      entityType: "store",
      entityId: storeId,
      metadata: {
        previousStatus: existing.status,
        nextStatus: input.status,
        reason: input.reason ?? null,
      },
      ipAddress: getClientIp(request),
    });

    return { store: updated };
  });

  // --------------------------------------------------------------------------
  // Platform Subscriptions
  // --------------------------------------------------------------------------
  app.get("/api/platform/subscriptions", async (request) => {
    await requirePlatformAdmin(request);
    const query = parseBody(platformSubscriptionsQuerySchema, request.query);
    const db = await getDb();

    const conditions = [
      ne(users.email, DEMO_SYSTEM_USER_EMAIL),
      notInArray(stores.slug, [...DEMO_STORE_SLUG_LIST]),
    ];
    if (query.status) {
      conditions.push(eq(subscriptions.status, query.status));
    }
    if (query.planCode) {
      conditions.push(eq(subscriptions.planCode, query.planCode));
    }
    if (query.search && query.search.trim().length > 0) {
      const pattern = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(stores.name, pattern),
          ilike(stores.slug, pattern),
          ilike(users.email, pattern),
        )!,
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.limit;

    const [rows, [totalRow]] = await Promise.all([
      db
        .select({
          subscription: {
            id: subscriptions.id,
            storeId: subscriptions.storeId,
            planCode: subscriptions.planCode,
            billingCycle: subscriptions.billingCycle,
            status: subscriptions.status,
            priceKopecks: subscriptions.priceKopecks,
            trialEndsAt: subscriptions.trialEndsAt,
            currentPeriodStart: subscriptions.currentPeriodStart,
            currentPeriodEnd: subscriptions.currentPeriodEnd,
            cancelAtPeriodEnd: subscriptions.cancelAtPeriodEnd,
            autoRenew: subscriptions.autoRenew,
            paymentProvider: subscriptions.paymentProvider,
            paymentMethodLabel: subscriptions.paymentMethodLabel,
            dunningAttempts: subscriptions.dunningAttempts,
            nextRetryAt: subscriptions.nextRetryAt,
            lastPaymentError: subscriptions.lastPaymentError,
            createdAt: subscriptions.createdAt,
            updatedAt: subscriptions.updatedAt,
          },
          store: {
            id: stores.id,
            name: stores.name,
            slug: stores.slug,
            status: stores.status,
          },
          owner: {
            id: users.id,
            email: users.email,
            fullName: users.fullName,
          },
        })
        .from(subscriptions)
        .innerJoin(stores, eq(subscriptions.storeId, stores.id))
        .innerJoin(users, eq(stores.ownerId, users.id))
        .where(whereClause)
        .orderBy(desc(subscriptions.createdAt))
        .limit(query.limit)
        .offset(offset),
      db
        .select({ total: count() })
        .from(subscriptions)
        .innerJoin(stores, eq(subscriptions.storeId, stores.id))
        .innerJoin(users, eq(stores.ownerId, users.id))
        .where(whereClause),
    ]);

    const total = Number(totalRow?.total ?? 0);

    return {
      items: rows.map((row) => ({
        ...row.subscription,
        planName: PLANS[row.subscription.planCode].name,
        store: row.store,
        owner: row.owner,
      })),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  });

  // --------------------------------------------------------------------------
  // Platform Fee Ledger
  // --------------------------------------------------------------------------
  app.get("/api/platform/fees", async (request) => {
    await requirePlatformAdmin(request);
    const query = parseBody(platformFeesQuerySchema, request.query);
    const db = await getDb();

    const demoStoreIds = await getDemoStoreIds(db);
    const conditions = [];
    if (demoStoreIds.length > 0) {
      conditions.push(notInArray(platformFeeLedger.storeId, demoStoreIds));
    }
    if (query.status) {
      conditions.push(eq(platformFeeLedger.status, query.status));
    }
    if (query.storeId) {
      conditions.push(eq(platformFeeLedger.storeId, query.storeId));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.limit;

    const [rows, [totalRow], [summaryRow]] = await Promise.all([
      db
        .select({
          fee: platformFeeLedger,
          storeName: stores.name,
          storeSlug: stores.slug,
          orderNumber: orders.orderNumber,
        })
        .from(platformFeeLedger)
        .innerJoin(stores, eq(platformFeeLedger.storeId, stores.id))
        .leftJoin(orders, eq(platformFeeLedger.orderId, orders.id))
        .where(whereClause)
        .orderBy(desc(platformFeeLedger.createdAt))
        .limit(query.limit)
        .offset(offset),
      db.select({ total: count() }).from(platformFeeLedger).where(whereClause),
      db
        .select({
          totalAccruedKopecks: sql<string>`COALESCE(SUM(${platformFeeLedger.feeAmountKopecks}) FILTER (WHERE ${platformFeeLedger.status} = 'accrued'), 0)`,
          totalInvoicedKopecks: sql<string>`COALESCE(SUM(${platformFeeLedger.feeAmountKopecks}) FILTER (WHERE ${platformFeeLedger.status} = 'invoiced'), 0)`,
          totalSettledKopecks: sql<string>`COALESCE(SUM(${platformFeeLedger.feeAmountKopecks}) FILTER (WHERE ${platformFeeLedger.status} = 'settled'), 0)`,
          totalVolumeKopecks: sql<string>`COALESCE(SUM(${platformFeeLedger.orderAmountKopecks}) FILTER (WHERE ${platformFeeLedger.status} != 'waived'), 0)`,
        })
        .from(platformFeeLedger)
        .where(whereClause),
    ]);

    const total = Number(totalRow?.total ?? 0);

    return {
      items: rows.map((row) => ({
        ...row.fee,
        storeName: row.storeName,
        storeSlug: row.storeSlug,
        orderNumber: row.orderNumber,
      })),
      summary: {
        totalAccruedKopecks: Number(summaryRow?.totalAccruedKopecks ?? 0),
        totalInvoicedKopecks: Number(summaryRow?.totalInvoicedKopecks ?? 0),
        totalSettledKopecks: Number(summaryRow?.totalSettledKopecks ?? 0),
        totalVolumeKopecks: Number(summaryRow?.totalVolumeKopecks ?? 0),
      },
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  });

  // --------------------------------------------------------------------------
  // Platform Audit Logs
  // --------------------------------------------------------------------------
  app.get("/api/platform/audit-logs", async (request) => {
    await requirePlatformAdmin(request);
    const query = parseBody(platformAuditQuerySchema, request.query);
    const db = await getDb();

    const conditions = [];
    if (query.storeId) {
      conditions.push(eq(auditLogs.storeId, query.storeId));
    }
    if (query.action) {
      conditions.push(eq(auditLogs.action, query.action));
    }
    if (query.entityType) {
      conditions.push(eq(auditLogs.entityType, query.entityType));
    }
    if (query.search && query.search.trim().length > 0) {
      const pattern = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(auditLogs.action, pattern),
          ilike(auditLogs.actorEmail, pattern),
          ilike(auditLogs.entityType, pattern),
        )!,
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.limit;

    const [rows, [totalRow]] = await Promise.all([
      db
        .select({
          log: auditLogs,
          storeName: stores.name,
          storeSlug: stores.slug,
        })
        .from(auditLogs)
        .leftJoin(stores, eq(auditLogs.storeId, stores.id))
        .where(whereClause)
        .orderBy(desc(auditLogs.createdAt))
        .limit(query.limit)
        .offset(offset),
      db.select({ total: count() }).from(auditLogs).where(whereClause),
    ]);

    const total = Number(totalRow?.total ?? 0);

    return {
      items: rows.map((row) => ({
        ...row.log,
        storeName: row.storeName,
        storeSlug: row.storeSlug,
      })),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  });

  // --------------------------------------------------------------------------
  // Platform Users
  // --------------------------------------------------------------------------
  app.get("/api/platform/users", async (request) => {
    await requirePlatformAdmin(request);
    const query = parseBody(platformUsersQuerySchema, request.query);
    const db = await getDb();

    const conditions = [ne(users.email, DEMO_SYSTEM_USER_EMAIL)];
    if (query.platformRole) {
      conditions.push(eq(users.platformRole, query.platformRole));
    }
    if (query.search && query.search.trim().length > 0) {
      const pattern = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(users.email, pattern),
          ilike(users.fullName, pattern),
          ilike(users.phone, pattern),
        )!,
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.limit;

    const [rows, [totalRow]] = await Promise.all([
      db
        .select({
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          phone: users.phone,
          platformRole: users.platformRole,
          isActive: users.isActive,
          emailVerifiedAt: users.emailVerifiedAt,
          lastLoginAt: users.lastLoginAt,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(whereClause)
        .orderBy(desc(users.createdAt))
        .limit(query.limit)
        .offset(offset),
      db.select({ total: count() }).from(users).where(whereClause),
    ]);

    const userIds = rows.map((u) => u.id);
    const memberCounts =
      userIds.length > 0
        ? await db
            .select({
              userId: storeMembers.userId,
              total: count(),
            })
            .from(storeMembers)
            .where(inArray(storeMembers.userId, userIds))
            .groupBy(storeMembers.userId)
        : [];
    const storesCountMap = new Map(
      memberCounts.map((row) => [row.userId, Number(row.total)]),
    );

    const total = Number(totalRow?.total ?? 0);

    return {
      items: rows.map((user) => ({
        ...user,
        storesCount: storesCountMap.get(user.id) ?? 0,
      })),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  });
}
