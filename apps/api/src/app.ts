import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { ZodError } from "zod";
import {
  and,
  closeDatabase,
  eq,
  getDatabaseClient,
  getDb,
  stores,
} from "@vitrina/db";
import { getEnv } from "./lib/env.js";
import { AppError, formatZodError } from "./lib/errors.js";
import { registerAuthRoutes } from "./modules/auth/routes.js";
import { registerStoreRoutes } from "./modules/stores/routes.js";
import { registerCatalogRoutes } from "./modules/catalog/routes.js";
import { registerPlatformRoutes } from "./modules/platform/routes.js";
import { registerCrmRoutes } from "./modules/crm/routes.js";
import { registerOrderRoutes } from "./modules/orders/routes.js";
import { registerStorefrontRoutes } from "./modules/storefront/routes.js";
import { registerAnalyticsRoutes } from "./modules/analytics/routes.js";
import { registerBillingRoutes } from "./modules/billing/routes.js";
import { registerPaymentRoutes } from "./modules/payments/routes.js";
import { registerImportRoutes } from "./modules/imports/routes.js";
import { registerDeliveryRoutes } from "./modules/delivery/routes.js";

export interface BuildAppOptions {
  databaseUrl?: string;
  logger?: boolean;
}

function extractPgErrorCode(error: unknown): string | null {
  if (!error || typeof error !== "object") {
    return null;
  }
  const direct = (error as { code?: unknown }).code;
  if (typeof direct === "string" && /^\d{2}[A-Z0-9]{3}$/.test(direct)) {
    return direct;
  }
  const cause = (error as { cause?: unknown }).cause;
  if (cause && typeof cause === "object") {
    const causeCode = (cause as { code?: unknown }).code;
    if (typeof causeCode === "string" && /^\d{2}[A-Z0-9]{3}$/.test(causeCode)) {
      return causeCode;
    }
  }
  return null;
}

export async function buildApp(
  options: BuildAppOptions = {},
): Promise<FastifyInstance> {
  const config = getEnv();

  if (options.databaseUrl !== undefined) {
    await closeDatabase();
    process.env["DATABASE_URL"] = options.databaseUrl;
  }

  await getDatabaseClient();

  const app = Fastify({
    logger:
      options.logger ??
      (!config.isTest
        ? {
            level: "info",
            serializers: {
              req(req) {
                return {
                  method: req.method,
                  url: req.url
                    ?.split("?")[0]
                    ?.replace(/(\/invitations\/)[^/]+/, "$1[hidden]"),
                  id: req.id,
                };
              },
            },
          }
        : false),
    trustProxy:
      process.env["TRUST_PROXY"] === "true"
        ? (_address: string, hop: number) => hop === 0
        : false,
    bodyLimit: 25 * 1024 * 1024, // 25 MB for XML/CSV payloads
  });

  if (options.databaseUrl !== undefined) {
    app.addHook("onClose", async () => {
      await closeDatabase();
    });
  }

  // Lightweight 60s TTL cache for verified active merchant custom domains in production CORS
  const CUSTOM_DOMAIN_CACHE_TTL_MS = 60_000;
  const CUSTOM_DOMAIN_CACHE_MAX_SIZE = 2_000;
  const customDomainCorsCache = new Map<
    string,
    { allowed: boolean; expiresAt: number }
  >();

  async function isVerifiedActiveCustomDomain(host: string): Promise<boolean> {
    const now = Date.now();
    const cached = customDomainCorsCache.get(host);
    if (cached && cached.expiresAt > now) {
      return cached.allowed;
    }

    const db = await getDb();
    const [matched] = await db
      .select({ id: stores.id })
      .from(stores)
      .where(
        and(
          eq(stores.customDomain, host),
          eq(stores.customDomainVerified, true),
          eq(stores.status, "active"),
        ),
      )
      .limit(1);

    const allowed = Boolean(matched);

    if (customDomainCorsCache.size >= CUSTOM_DOMAIN_CACHE_MAX_SIZE) {
      // Evict expired entries first; if still full, clear oldest
      for (const [key, entry] of customDomainCorsCache) {
        if (entry.expiresAt <= now) {
          customDomainCorsCache.delete(key);
        }
      }
      if (customDomainCorsCache.size >= CUSTOM_DOMAIN_CACHE_MAX_SIZE) {
        const firstKey = customDomainCorsCache.keys().next().value;
        if (firstKey !== undefined) {
          customDomainCorsCache.delete(firstKey);
        }
      }
    }

    customDomainCorsCache.set(host, {
      allowed,
      expiresAt: now + CUSTOM_DOMAIN_CACHE_TTL_MS,
    });
    return allowed;
  }

  // Merchant origins may access storefront endpoints only. CORS by itself does
  // not reject state changes, so enforce this before preflight handling too.
  app.addHook("onRequest", async (request, reply) => {
    reply
      .header("X-Content-Type-Options", "nosniff")
      .header("Cache-Control", "private, no-store");
    const origin = request.headers.origin;
    const route = request.routeOptions.url ?? "";
    const publicEndpoint = [
      "/api/storefront/",
      "/api/public/",
      "/api/payments/sandbox/",
    ].some((prefix) => route.startsWith(prefix));
    if (
      origin &&
      request.method !== "OPTIONS" &&
      !config.corsOrigins.includes(origin) &&
      !publicEndpoint
    ) {
      return reply
        .code(403)
        .send({
          code: "ORIGIN_DENIED",
          error: "Откройте кабинет на основном домене платформы.",
        });
    }
  });

  await app.register(cors, {
    credentials: true,
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (
        !config.isProduction &&
        /^http:\/\/[a-z0-9-]+\.localhost:3000$/.test(origin)
      ) {
        callback(null, true);
        return;
      }
      if (config.corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      let parsed: URL;
      try {
        parsed = new URL(origin);
      } catch {
        callback(null, false);
        return;
      }

      if (parsed.protocol !== "https:") {
        callback(null, false);
        return;
      }

      const host = parsed.hostname.toLowerCase();
      if (
        host === config.platformDomain ||
        host.endsWith(`.${config.platformDomain}`)
      ) {
        callback(null, true);
        return;
      }

      void isVerifiedActiveCustomDomain(host)
        .then((allowed) => callback(null, allowed))
        .catch(() => callback(null, false));
    },
  });

  await app.register(cookie);

  await app.register(multipart, {
    limits: {
      fileSize: 25 * 1024 * 1024, // 25 MB for XLSX/CSV/YML files
      files: 5,
    },
  });

  await app.register(rateLimit, {
    max: config.isTest ? 10_000 : 300,
    timeWindow: "1 minute",
    errorResponseBuilder(_request, context) {
      return {
        error: `Слишком много запросов. Повторите попытку через ${Math.ceil(context.ttl / 1000)} сек.`,
        code: "RATE_LIMIT_EXCEEDED",
      };
    },
  });

  await app.register(swagger, {
    openapi: {
      openapi: "3.0.3",
      info: {
        title: "Витрина API",
        description:
          "Мультитенантный REST API российской e-commerce SaaS-платформы «Витрина» (каталог, витрины, заказы, доставка по РФ, платежи и 54-ФЗ, импорт Ozon/WB/YML, биллинг подписок).",
        version: "1.0.0",
      },
      servers: [{ url: config.apiUrl }],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
          },
        },
      },
    },
  });

  if (!config.isProduction)
    await app.register(swaggerUi, {
      routePrefix: "/api/docs",
      uiConfig: {
        docExpansion: "list",
        deepLinking: true,
      },
    });

  // Global structured Russian error handler
  app.setErrorHandler((error: FastifyError | Error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: error.message,
        code: error.code,
        ...(error.details !== undefined ? { details: error.details } : {}),
      });
    }

    if (error instanceof ZodError) {
      const formatted = formatZodError(error);
      return reply.status(400).send({
        error: formatted.message,
        code: "VALIDATION_ERROR",
        details: { issues: formatted.issues },
      });
    }

    const pgCode = extractPgErrorCode(error);
    if (pgCode === "23505") {
      return reply.status(409).send({
        error: "Запись с такими уникальными данными уже существует.",
        code: "CONFLICT",
      });
    }
    if (pgCode === "23503") {
      return reply.status(400).send({
        error: "Связанный объект не найден или используется другими записями.",
        code: "FOREIGN_KEY_VIOLATION",
      });
    }
    if (pgCode === "22P02") {
      return reply.status(400).send({
        error: "Некорректный формат идентификатора или параметра запроса.",
        code: "INVALID_INPUT",
      });
    }

    const fastifyCode = (error as FastifyError).code;
    if (fastifyCode === "FST_REQ_FILE_TOO_LARGE") {
      return reply.status(413).send({
        error: "Размер загружаемого файла превышает допустимый лимит 25 МБ.",
        code: "FILE_TOO_LARGE",
      });
    }

    const statusCode =
      typeof (error as FastifyError).statusCode === "number"
        ? (error as FastifyError).statusCode!
        : 500;

    if (statusCode >= 400 && statusCode < 500) {
      return reply.status(statusCode).send({
        error: error.message || "Некорректный запрос.",
        code: fastifyCode || "BAD_REQUEST",
      });
    }

    request.log.error(error, "Unhandled API error");
    return reply.status(500).send({
      error: "Внутренняя ошибка сервера. Попробуйте повторить запрос позже.",
      code: "INTERNAL_SERVER_ERROR",
    });
  });

  app.setNotFoundHandler((request, reply) => {
    return reply.status(404).send({
      error: "Запрашиваемый маршрут API не найден.",
      code: "NOT_FOUND",
      path: request.url,
    });
  });

  // Healthcheck
  app.get("/api/health", async () => {
    const client = await getDatabaseClient();
    return {
      status: "ok",
      service: "vitrina-api",
      driver: client.driver,
      timestamp: new Date().toISOString(),
    };
  });

  // Mount all 12 domain modules
  await registerAuthRoutes(app);
  await registerStoreRoutes(app);
  await registerCatalogRoutes(app);
  await registerPlatformRoutes(app);
  await registerCrmRoutes(app);
  await registerOrderRoutes(app);
  await registerStorefrontRoutes(app);
  await registerAnalyticsRoutes(app);
  await registerBillingRoutes(app);
  await registerPaymentRoutes(app);
  await registerImportRoutes(app);
  await registerDeliveryRoutes(app);

  return app;
}
