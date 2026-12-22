import "@fastify/cookie";
import type { FastifyRequest } from "fastify";
import {
  and,
  auditLogs,
  count,
  eq,
  getDb,
  gt,
  inArray,
  sessions,
  isNull,
  products,
  storeInvitations,
  storeMembers,
  stores,
  subscriptions,
  users,
  type PlatformRole,
  type StoreRow,
  type SubscriptionRow,
} from "@vitrina/db";
import {
  PLANS,
  uuidSchema,
  type PlanDefinition,
  type StoreMemberRole,
} from "@vitrina/shared";
import { ACCESS_COOKIE_NAME } from "./env.js";
import {
  badRequest,
  forbidden,
  notFound,
  paymentRequired,
  unauthorized,
} from "./errors.js";
import { verifyAccessToken } from "./jwt.js";

export interface AuthContext {
  userId: string;
  email: string;
  fullName: string;
  platformRole: PlatformRole;
}

export interface StoreAccessContext {
  store: StoreRow;
  membershipRole: StoreMemberRole | "super_admin";
  subscription: SubscriptionRow | null;
}

function extractAccessToken(request: FastifyRequest): string | null {
  const authHeader = request.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) {
      return token;
    }
  }

  const cookieToken = request.cookies?.[ACCESS_COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }

  return null;
}

export async function optionalAuth(
  request: FastifyRequest,
): Promise<AuthContext | null> {
  const token = extractAccessToken(request);
  if (!token) {
    return null;
  }

  const payload = await verifyAccessToken(token);
  if (!payload) {
    return null;
  }

  const db = await getDb();
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      platformRole: users.platformRole,
      isActive: users.isActive,
    })
    .from(users)
    .innerJoin(
      sessions,
      and(
        eq(sessions.userId, users.id),
        eq(sessions.id, payload.sid),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, new Date()),
      ),
    )
    .where(eq(users.id, payload.sub))
    .limit(1);

  if (!user || !user.isActive) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    platformRole: user.platformRole,
  };
}

export async function requireAuth(
  request: FastifyRequest,
): Promise<AuthContext> {
  const auth = await optionalAuth(request);
  if (!auth) {
    throw unauthorized("Требуется авторизация. Войдите в аккаунт.");
  }
  return auth;
}

export async function requirePlatformAdmin(
  request: FastifyRequest,
): Promise<AuthContext> {
  const auth = await requireAuth(request);
  if (auth.platformRole !== "super_admin") {
    throw forbidden("Доступ разрешён только администраторам платформы.");
  }
  return auth;
}

export async function requireStoreAccess(
  request: FastifyRequest,
  storeId: string,
  allowedRoles?: readonly StoreMemberRole[],
): Promise<{ auth: AuthContext; access: StoreAccessContext }> {
  const auth = await requireAuth(request);

  if (!uuidSchema.safeParse(storeId).success) {
    throw badRequest("Некорректный идентификатор магазина.");
  }

  const db = await getDb();
  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }

  const [subscription] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.storeId, store.id))
    .limit(1);

  if (auth.platformRole === "super_admin") {
    return {
      auth,
      access: {
        store,
        membershipRole: "super_admin",
        subscription: subscription ?? null,
      },
    };
  }

  const [membership] = await db
    .select()
    .from(storeMembers)
    .where(
      and(
        eq(storeMembers.storeId, store.id),
        eq(storeMembers.userId, auth.userId),
      ),
    )
    .limit(1);

  if (!membership) {
    throw forbidden("У вас нет доступа к этому магазину.");
  }

  if (
    allowedRoles &&
    allowedRoles.length > 0 &&
    !allowedRoles.includes(membership.role)
  ) {
    throw forbidden(
      "Ваша роль в магазине не позволяет выполнить это действие.",
    );
  }

  return {
    auth,
    access: {
      store,
      membershipRole: membership.role,
      subscription: subscription ?? null,
    },
  };
}

export async function enforcePlanQuota(
  storeId: string,
  quota: "products" | "staff" | "stores" | "webhooks" | "api",
  increment = 1,
): Promise<{ plan: PlanDefinition; subscription: SubscriptionRow | null }> {
  if (!uuidSchema.safeParse(storeId).success) {
    throw badRequest("Некорректный идентификатор магазина.");
  }

  const db = await getDb();
  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }

  const [subscription] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.storeId, store.id))
    .limit(1);

  if (
    subscription &&
    subscription.status !== "active" &&
    subscription.status !== "trialing"
  ) {
    throw paymentRequired(
      subscription.status === "past_due"
        ? "Подписка магазина просрочена. Оплатите счёт в разделе «Биллинг», чтобы продолжить работу."
        : "Подписка магазина отменена. Активируйте тариф в разделе «Биллинг».",
      {
        quota,
        subscriptionStatus: subscription.status,
        planCode: subscription.planCode,
      },
    );
  }

  const plan = PLANS[subscription?.planCode ?? "starter"];

  switch (quota) {
    case "products": {
      const [row] = await db
        .select({ total: count() })
        .from(products)
        .where(eq(products.storeId, store.id));
      const current = Number(row?.total ?? 0);
      if (current + increment > plan.quotas.maxProducts) {
        throw paymentRequired(
          `Достигнут лимит товаров тарифа «${plan.name}» (${plan.quotas.maxProducts} шт.). Перейдите на более высокий тариф в разделе «Биллинг».`,
          {
            quota,
            current,
            limit: plan.quotas.maxProducts,
            planCode: plan.code,
          },
        );
      }
      break;
    }

    case "staff": {
      const [membersRow] = await db
        .select({ total: count() })
        .from(storeMembers)
        .where(eq(storeMembers.storeId, store.id));
      const [invitesRow] = await db
        .select({ total: count() })
        .from(storeInvitations)
        .where(
          and(
            eq(storeInvitations.storeId, store.id),
            eq(storeInvitations.status, "pending"),
            gt(storeInvitations.expiresAt, new Date()),
          ),
        );
      const current =
        Number(membersRow?.total ?? 0) + Number(invitesRow?.total ?? 0);
      if (current + increment > plan.quotas.maxStaff) {
        throw paymentRequired(
          `Достигнут лимит сотрудников тарифа «${plan.name}» (до ${plan.quotas.maxStaff} чел., включая активные приглашения). Улучшите тариф в разделе «Биллинг».`,
          {
            quota,
            current,
            limit: plan.quotas.maxStaff,
            planCode: plan.code,
          },
        );
      }
      break;
    }

    case "stores": {
      const ownedStores = await db
        .select({ id: stores.id })
        .from(stores)
        .where(eq(stores.ownerId, store.ownerId));
      const ownedIds = ownedStores.map((item) => item.id);

      let maxStoresLimit = plan.quotas.maxStores;
      if (ownedIds.length > 0) {
        const ownerSubs = await db
          .select({
            planCode: subscriptions.planCode,
            status: subscriptions.status,
          })
          .from(subscriptions)
          .where(inArray(subscriptions.storeId, ownedIds));
        for (const sub of ownerSubs) {
          if (sub.status === "active" || sub.status === "trialing") {
            const subLimit = PLANS[sub.planCode].quotas.maxStores;
            if (subLimit > maxStoresLimit) {
              maxStoresLimit = subLimit;
            }
          }
        }
      }

      if (ownedStores.length + increment > maxStoresLimit) {
        throw paymentRequired(
          `Достигнут лимит магазинов на аккаунте по тарифу «${plan.name}» (максимум ${maxStoresLimit}). Перейдите на тариф «Рост» (до 3) или «Бизнес» (до 10).`,
          {
            quota,
            current: ownedStores.length,
            limit: maxStoresLimit,
            planCode: plan.code,
          },
        );
      }
      break;
    }

    case "webhooks": {
      if (!plan.quotas.webhooksAllowed) {
        throw paymentRequired(
          `Вебхуки недоступны на тарифе «${plan.name}». Перейдите на тариф «Базовый» или выше.`,
          {
            quota,
            planCode: plan.code,
          },
        );
      }
      break;
    }

    case "api": {
      if (!plan.quotas.apiAccessAllowed) {
        throw paymentRequired(
          `Доступ к открытому API недоступен на тарифе «${plan.name}». Перейдите на тариф «Рост» или «Бизнес».`,
          {
            quota,
            planCode: plan.code,
          },
        );
      }
      break;
    }
  }

  return {
    plan,
    subscription: subscription ?? null,
  };
}

export async function recordAuditLog(params: {
  storeId?: string | null;
  actorUserId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}): Promise<void> {
  try {
    const db = await getDb();
    await db.insert(auditLogs).values({
      storeId: params.storeId ?? null,
      actorUserId: params.actorUserId ?? null,
      actorEmail: params.actorEmail ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      metadata: params.metadata ?? {},
      ipAddress: params.ipAddress ?? null,
    });
  } catch (err) {
    // Audit logging should never interrupt primary business operations
    console.error("[audit_log] failed to write entry:", err);
  }
}

export function getClientIp(request: FastifyRequest): string | null {
  return request.ip || null;
}
