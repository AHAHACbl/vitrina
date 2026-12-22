import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  and,
  count,
  desc,
  eq,
  getDb,
  gt,
  inArray,
  isNull,
  ne,
  sessions,
  storeMembers,
  stores,
  subscriptions,
  users,
  type PlatformRole,
  type UserRow,
} from "@vitrina/db";
import {
  hashPassword,
  loginSchema,
  PLANS,
  registerSchema,
  sha256Hex,
  verifyPassword,
} from "@vitrina/shared";
import {
  getClientIp,
  optionalAuth,
  recordAuditLog,
  requireAuth,
} from "../../lib/auth.js";
import { getEnv, REFRESH_COOKIE_NAME } from "../../lib/env.js";
import { conflict, parseBody, unauthorized } from "../../lib/errors.js";
import {
  clearAuthCookies,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../../lib/jwt.js";
import { provisionStore } from "../stores/routes.js";
import { DEMO_SYSTEM_USER_EMAIL } from "../storefront/demo-stores.js";

function sanitizeUser(user: UserRow) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    platformRole: user.platformRole,
    isActive: user.isActive,
    emailVerifiedAt: user.emailVerifiedAt,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

async function loadUserStoresSummary(userId: string) {
  const db = await getDb();
  const memberships = await db
    .select({
      role: storeMembers.role,
      store: stores,
    })
    .from(storeMembers)
    .innerJoin(stores, eq(storeMembers.storeId, stores.id))
    .where(eq(storeMembers.userId, userId))
    .orderBy(desc(stores.createdAt));

  const storeIds = memberships.map((item) => item.store.id);
  const subs =
    storeIds.length > 0
      ? await db
          .select()
          .from(subscriptions)
          .where(inArray(subscriptions.storeId, storeIds))
      : [];
  const subByStore = new Map(subs.map((s) => [s.storeId, s]));

  return memberships.map((item) => {
    const sub = subByStore.get(item.store.id) ?? null;
    return {
      id: item.store.id,
      name: item.store.name,
      slug: item.store.slug,
      privateStore: item.store.settings.privateStore ?? false,
      catalogSource: item.store.settings.catalogSource ?? "manual",
      customDomain: item.store.customDomain,
      customDomainVerified: item.store.customDomainVerified,
      city: item.store.city,
      status: item.store.status,
      logoUrl: item.store.logoUrl,
      membershipRole: item.role,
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
  });
}

async function issueSessionTokens(
  user: UserRow,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<{ accessToken: string; refreshToken: string; sessionId: string }> {
  const db = await getDb();
  const config = getEnv();
  const sessionId = randomUUID();

  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken({
      sessionId,
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      platformRole: user.platformRole,
    }),
    signRefreshToken({
      userId: user.id,
      sessionId,
    }),
  ]);

  const expiresAt = new Date(Date.now() + config.refreshTokenTtlSeconds * 1000);

  await db.insert(sessions).values({
    id: sessionId,
    userId: user.id,
    tokenHash: sha256Hex(refreshToken),
    userAgent:
      typeof request.headers["user-agent"] === "string"
        ? request.headers["user-agent"].slice(0, 500)
        : null,
    ipAddress: getClientIp(request),
    expiresAt,
  });

  setAuthCookies(reply, { accessToken, refreshToken });
  return { accessToken, refreshToken, sessionId };
}

const refreshBodySchema = z
  .object({
    refreshToken: z.string().min(10).optional(),
  })
  .optional();

export async function registerAuthRoutes(app: FastifyInstance): Promise<void> {
  const limit = {
    config: {
      rateLimit: { max: getEnv().isTest ? 1000 : 12, timeWindow: "1 minute" },
    },
  };
  app.post("/api/auth/register", limit, async (request, reply) => {
    const input = parseBody(registerSchema, request.body);
    const db = await getDb();

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, input.email))
      .limit(1);

    if (
      existing ||
      input.email.trim().toLowerCase() === DEMO_SYSTEM_USER_EMAIL
    ) {
      throw conflict("Пользователь с таким e-mail уже зарегистрирован.");
    }

    const passwordHash = await hashPassword(input.password);
    const now = new Date();

    const { user, provisionedStore } = await db.transaction(async (tx) => {
      const [usersCountRow] = await tx
        .select({ total: count() })
        .from(users)
        .where(ne(users.email, DEMO_SYSTEM_USER_EMAIL));
      const isFirstUser = Number(usersCountRow?.total ?? 0) === 0;
      const platformRole: PlatformRole =
        isFirstUser && getEnv().firstUserSuperAdmin
          ? "super_admin"
          : "merchant";

      const [createdUser] = await tx
        .insert(users)
        .values({
          email: input.email,
          passwordHash,
          fullName: input.fullName,
          phone: input.phone ?? null,
          platformRole,
          isActive: true,
          lastLoginAt: now,
        })
        .returning();

      if (!createdUser) {
        throw new Error("Не удалось создать пользователя.");
      }

      let provisioned = null;
      if (input.storeName) {
        provisioned = await provisionStore(tx, {
          ownerId: createdUser.id,
          name: input.storeName,
          slug: input.storeSlug,
          contactEmail: createdUser.email,
          contactPhone: createdUser.phone ?? undefined,
          themeCode: input.themeCode ?? "sever",
          planCode: input.planCode ?? "starter",
          city: "Москва",
        });
      }

      return { user: createdUser, provisionedStore: provisioned };
    });

    const { accessToken, refreshToken } = await issueSessionTokens(
      user,
      request,
      reply,
    );

    await recordAuditLog({
      storeId: provisionedStore?.store.id ?? null,
      actorUserId: user.id,
      actorEmail: user.email,
      action: "auth.register",
      entityType: "user",
      entityId: user.id,
      metadata: {
        platformRole: user.platformRole,
        provisionedStoreId: provisionedStore?.store.id ?? null,
      },
      ipAddress: getClientIp(request),
    });

    const userStores = await loadUserStoresSummary(user.id);

    return reply.status(201).send({
      user: sanitizeUser(user),
      store: provisionedStore?.store ?? null,
      subscription: provisionedStore?.subscription ?? null,
      stores: userStores,
      ...(request.headers.origin ? {} : { accessToken, refreshToken }),
    });
  });

  app.post("/api/auth/login", limit, async (request, reply) => {
    const input = parseBody(loginSchema, request.body);
    const db = await getDb();

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, input.email))
      .limit(1);

    if (!user || !user.isActive) {
      throw unauthorized("Неверный e-mail или пароль.");
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw unauthorized("Неверный e-mail или пароль.");
    }

    await db
      .update(users)
      .set({ lastLoginAt: new Date(), updatedAt: new Date() })
      .where(eq(users.id, user.id));

    const { accessToken, refreshToken } = await issueSessionTokens(
      user,
      request,
      reply,
    );

    await recordAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "auth.login",
      entityType: "user",
      entityId: user.id,
      ipAddress: getClientIp(request),
    });

    const userStores = await loadUserStoresSummary(user.id);

    return reply.status(200).send({
      user: sanitizeUser(user),
      stores: userStores,
      ...(request.headers.origin ? {} : { accessToken, refreshToken }),
    });
  });

  app.post("/api/auth/refresh", async (request, reply) => {
    const body = parseBody(refreshBodySchema, request.body);
    const rawToken =
      body?.refreshToken ?? request.cookies?.[REFRESH_COOKIE_NAME];

    if (!rawToken) {
      throw unauthorized("Токен обновления сессии не предоставлен.");
    }

    const payload = await verifyRefreshToken(rawToken);
    if (!payload) {
      clearAuthCookies(reply);
      throw unauthorized("Недействительный или истёкший токен обновления.");
    }

    const db = await getDb();
    const tokenHash = sha256Hex(rawToken);

    const [session] = await db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.id, payload.sid),
          eq(sessions.userId, payload.sub),
          eq(sessions.tokenHash, tokenHash),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, new Date()),
        ),
      )
      .limit(1);

    if (!session) {
      clearAuthCookies(reply);
      throw unauthorized("Сессия истекла или была отозвана. Войдите снова.");
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, payload.sub))
      .limit(1);

    if (!user || !user.isActive) {
      clearAuthCookies(reply);
      throw unauthorized("Учётная запись заблокирована или не найдена.");
    }

    // Claim the session atomically before issuing the new pair.
    const [claimed] = await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.id, session.id), isNull(sessions.revokedAt)))
      .returning({ id: sessions.id });
    if (!claimed) throw unauthorized("Сессия уже обновлена.");

    const { accessToken, refreshToken } = await issueSessionTokens(
      user,
      request,
      reply,
    );

    return reply.status(200).send({
      user: sanitizeUser(user),
      ...(request.headers.origin ? {} : { accessToken, refreshToken }),
    });
  });

  app.post("/api/auth/logout", async (request, reply) => {
    const body = parseBody(refreshBodySchema, request.body);
    const rawToken =
      body?.refreshToken ?? request.cookies?.[REFRESH_COOKIE_NAME];

    const db = await getDb();
    if (rawToken) {
      await db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(eq(sessions.tokenHash, sha256Hex(rawToken)));
    }

    const auth = await optionalAuth(request);
    if (auth) {
      await recordAuditLog({
        actorUserId: auth.userId,
        actorEmail: auth.email,
        action: "auth.logout",
        entityType: "user",
        entityId: auth.userId,
        ipAddress: getClientIp(request),
      });
    }

    clearAuthCookies(reply);
    return reply.status(200).send({
      ok: true,
      message: "Вы успешно вышли из аккаунта.",
    });
  });

  app.get("/api/auth/me", async (request) => {
    const auth = await requireAuth(request);
    const db = await getDb();

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, auth.userId))
      .limit(1);

    if (!user || !user.isActive) {
      throw unauthorized("Пользователь не найден.");
    }

    const userStores = await loadUserStoresSummary(user.id);

    return {
      user: sanitizeUser(user),
      stores: userStores,
    };
  });
}
