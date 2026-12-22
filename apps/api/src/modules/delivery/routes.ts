import { createHash, timingSafeEqual } from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  DELIVERY_MODE_LABELS_RU,
  deliveryModeSchema,
  deliveryProviderCodeSchema,
  kopecksSchema,
  RUSSIAN_CITIES,
  SHIPMENT_STATUS_LABELS_RU,
  shipmentStatusSchema,
  uuidSchema,
  verifyWebhookSignature,
} from "@vitrina/shared";
import { getClientIp, requireStoreAccess } from "../../lib/auth.js";
import { getEnv } from "../../lib/env.js";
import { badRequest, parseBody, unauthorized } from "../../lib/errors.js";
import { hasDeliveryAdapter } from "./registry.js";
import {
  advanceShipmentStatus,
  calculateDeliveryQuotes,
  createShipmentForOrder,
  getShipmentLabelHtml,
  listPickupPoints,
  listStoreDeliveryProviders,
  listStoreShipments,
  processCarrierWebhook,
  upsertStoreDeliveryProvider,
} from "./service.js";

// ============================================================================
// Zod Request Schemas
// ============================================================================

const citiesQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  search: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(28),
});

const updateProviderBodySchema = z.object({
  providerCode: deliveryProviderCodeSchema.optional(),
  displayName: z.string().trim().min(2).max(120).optional(),
  isEnabled: z.boolean(),
  isSandbox: z.boolean().default(true),
  credentials: z.record(z.string(), z.string()).optional(),
  senderCity: z.string().trim().min(2).max(120).default("Москва"),
  senderAddress: z.string().trim().max(500).nullable().optional(),
  freeShippingFromKopecks: kopecksSchema.nullable().optional(),
  handlingFeeKopecks: kopecksSchema.default(0),
  etaOffsetDays: z.number().int().min(0).max(14).default(0),
  settings: z
    .object({
      enabledModes: z.array(deliveryModeSchema).optional(),
      pickupAddress: z.string().trim().max(300).optional(),
      pickupHours: z.string().trim().max(160).optional(),
    })
    .default({}),
});

const quoteBodySchema = z
  .object({
    toCity: z.string().trim().min(2).max(120).optional(),
    city: z.string().trim().min(2).max(120).optional(),
    weightGrams: z.coerce.number().int().min(50).max(200_000).default(700),
    lengthMm: z.coerce.number().int().min(10).max(5_000).optional(),
    widthMm: z.coerce.number().int().min(10).max(5_000).optional(),
    heightMm: z.coerce.number().int().min(10).max(5_000).optional(),
    subtotalKopecks: z.coerce.number().int().min(0).default(0),
    providerCode: deliveryProviderCodeSchema.optional(),
    mode: deliveryModeSchema.optional(),
  })
  .refine((data) => Boolean(data.toCity || data.city), {
    message: "Укажите город доставки (toCity или city)",
    path: ["toCity"],
  });

const pvzQuerySchema = z.object({
  city: z.string().trim().max(120).optional(),
  providerCode: deliveryProviderCodeSchema.optional(),
  search: z.string().trim().max(200).optional(),
  mode: deliveryModeSchema.optional(),
});

const shipmentsQuerySchema = z.object({
  orderId: uuidSchema.optional(),
  status: shipmentStatusSchema.optional(),
  providerCode: deliveryProviderCodeSchema.optional(),
  search: z.string().trim().max(200).optional(),
});

const createOrderShipmentBodySchema = z
  .object({
    providerCode: deliveryProviderCodeSchema.optional(),
    mode: deliveryModeSchema.optional(),
    tariffCode: z.string().trim().min(1).max(64).optional(),
    pvzCode: z.string().trim().min(1).max(128).optional(),
    pvzAddress: z.string().trim().min(1).max(500).optional(),
    weightGrams: z.coerce.number().int().min(50).max(200_000).optional(),
  })
  .default({});

const advanceStatusBodySchema = z
  .object({
    targetStatus: shipmentStatusSchema.optional(),
    location: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().min(2).max(500).optional(),
  })
  .default({});

// ============================================================================
// Route Registration
// ============================================================================

export async function registerDeliveryRoutes(app: FastifyInstance): Promise<void> {
  /**
   * 1. Public Russian cities autocomplete (all 28 major Russian cities with KLADR, FIAS, CDEK codes, GPS).
   */
  app.get("/api/delivery/cities", async (request) => {
    const query = parseBody(citiesQuerySchema, request.query ?? {});
    const searchText = (query.q ?? query.search ?? "").trim().toLowerCase();

    const matched = searchText
      ? RUSSIAN_CITIES.filter(
          (city) =>
            city.name.toLowerCase().includes(searchText) ||
            city.region.toLowerCase().includes(searchText) ||
            city.code.toLowerCase().includes(searchText) ||
            city.postalPrefix.startsWith(searchText),
        ).sort((a, b) => {
          const score = (c: (typeof RUSSIAN_CITIES)[number]): number => {
            const name = c.name.toLowerCase();
            if (name === searchText) return 0;
            if (name.startsWith(searchText)) return 1;
            if (name.includes(searchText)) return 2;
            return 3;
          };
          return score(a) - score(b);
        })
      : [...RUSSIAN_CITIES];

    const cities = matched.slice(0, query.limit);
    return {
      cities,
      total: matched.length,
    };
  });

  /**
   * 2. List all 7 Russian delivery providers merged with store configuration (credentials masked).
   */
  app.get<{ Params: { storeId: string } }>(
    "/api/stores/:storeId/delivery/providers",
    async (request) => {
      const { storeId } = request.params;
      await requireStoreAccess(request, storeId);

      const providers = await listStoreDeliveryProviders(storeId);
      return {
        providers,
        modeLabels: DELIVERY_MODE_LABELS_RU,
      };
    },
  );

  /**
   * 3. Update merchant configuration & encrypted credentials for a specific carrier.
   */
  app.put<{ Params: { storeId: string; providerCode: string } }>(
    "/api/stores/:storeId/delivery/providers/:providerCode",
    async (request) => {
      const { storeId, providerCode } = request.params;
      const { auth } = await requireStoreAccess(request, storeId, [
        "owner",
        "admin",
        "manager",
      ]);

      if (!hasDeliveryAdapter(providerCode)) {
        throw badRequest(
          `Неизвестная служба доставки «${providerCode}».`,
        );
      }

      const body = parseBody(updateProviderBodySchema, request.body ?? {});

      const provider = await upsertStoreDeliveryProvider({
        storeId,
        providerCode,
        displayName: body.displayName,
        isEnabled: body.isEnabled,
        isSandbox: body.isSandbox,
        credentials: body.credentials,
        senderCity: body.senderCity,
        senderAddress: body.senderAddress,
        freeShippingFromKopecks: body.freeShippingFromKopecks,
        handlingFeeKopecks: body.handlingFeeKopecks,
        etaOffsetDays: body.etaOffsetDays,
        settings: body.settings,
        actorUserId: auth.userId,
        actorEmail: auth.email,
        ipAddress: getClientIp(request),
      });

      return { provider };
    },
  );

  /**
   * 4. Interactive merchant tariff calculator across enabled Russian carriers.
   */
  app.post<{ Params: { storeId: string } }>(
    "/api/stores/:storeId/delivery/quote",
    async (request) => {
      const { storeId } = request.params;
      await requireStoreAccess(request, storeId);

      const body = parseBody(quoteBodySchema, request.body ?? {});
      const toCity = body.toCity ?? body.city ?? "Москва";

      return calculateDeliveryQuotes({
        storeId,
        toCity,
        weightGrams: body.weightGrams,
        lengthMm: body.lengthMm,
        widthMm: body.widthMm,
        heightMm: body.heightMm,
        subtotalKopecks: body.subtotalKopecks,
        providerCode: body.providerCode,
        mode: body.mode,
      });
    },
  );

  /**
   * 5. Merchant PVZ & postamat browser with coordinates and search.
   */
  app.get<{ Params: { storeId: string } }>(
    "/api/stores/:storeId/delivery/pvz",
    async (request) => {
      const { storeId } = request.params;
      const { access } = await requireStoreAccess(request, storeId);

      const query = parseBody(pvzQuerySchema, request.query ?? {});
      const city = query.city?.trim() || access.store.city || "Москва";

      const points = await listPickupPoints({
        storeId,
        city,
        providerCode: query.providerCode,
        search: query.search,
        mode: query.mode,
      });

      return {
        city,
        points,
        total: points.length,
      };
    },
  );

  /**
   * 6. List all shipments for the store with order summaries and Russian status labels.
   */
  app.get<{ Params: { storeId: string } }>(
    "/api/stores/:storeId/shipments",
    async (request) => {
      const { storeId } = request.params;
      await requireStoreAccess(request, storeId);

      const query = parseBody(shipmentsQuerySchema, request.query ?? {});
      const list = await listStoreShipments(storeId, {
        orderId: query.orderId,
        status: query.status,
        providerCode: query.providerCode,
        search: query.search,
      });

      return {
        shipments: list,
        total: list.length,
        statusLabels: SHIPMENT_STATUS_LABELS_RU,
      };
    },
  );

  /**
   * 7. Create a carrier shipment & 100×150mm thermal shipping label for an order in 1 click.
   */
  app.post<{ Params: { storeId: string; orderId: string } }>(
    "/api/stores/:storeId/orders/:orderId/shipments",
    async (request, reply) => {
      const { storeId, orderId } = request.params;
      const { auth } = await requireStoreAccess(request, storeId, [
        "owner",
        "admin",
        "manager",
        "fulfillment",
      ]);

      if (!uuidSchema.safeParse(orderId).success) {
        throw badRequest("Некорректный идентификатор заказа.");
      }

      const body = parseBody(createOrderShipmentBodySchema, request.body ?? {});

      const shipment = await createShipmentForOrder({
        storeId,
        orderId,
        providerCode: body.providerCode,
        mode: body.mode,
        tariffCode: body.tariffCode,
        pvzCode: body.pvzCode,
        pvzAddress: body.pvzAddress,
        weightGrams: body.weightGrams,
        actorUserId: auth.userId,
        actorEmail: auth.email,
        ipAddress: getClientIp(request),
      });

      return reply.code(201).send({
        shipment,
        statusLabel: SHIPMENT_STATUS_LABELS_RU[shipment.status],
      });
    },
  );

  /**
   * 8. Printable 100×150mm Russian shipping label HTML with inline Code 128B vector SVG barcode.
   */
  app.get<{ Params: { storeId: string; shipmentId: string } }>(
    "/api/stores/:storeId/shipments/:shipmentId/label",
    async (request, reply) => {
      const { storeId, shipmentId } = request.params;
      await requireStoreAccess(request, storeId);

      if (!uuidSchema.safeParse(shipmentId).success) {
        throw badRequest("Некорректный идентификатор отправления.");
      }

      const { html, trackingNumber } = await getShipmentLabelHtml(
        storeId,
        shipmentId,
      );

      const safeFilename = trackingNumber.replace(/[^a-zA-Z0-9_-]/g, "");
      reply.header("Content-Type", "text/html; charset=utf-8");
      reply.header(
        "Content-Disposition",
        `inline; filename="label-${safeFilename || shipmentId.slice(0, 8)}.html"`,
      );
      return reply.send(html);
    },
  );

  /**
   * 9. Advance shipment tracking status (sandbox/manual progression & order status sync on delivery).
   */
  app.post<{ Params: { storeId: string; shipmentId: string } }>(
    "/api/stores/:storeId/shipments/:shipmentId/advance-status",
    async (request) => {
      const { storeId, shipmentId } = request.params;
      const { auth } = await requireStoreAccess(request, storeId, [
        "owner",
        "admin",
        "manager",
        "fulfillment",
      ]);

      if (!uuidSchema.safeParse(shipmentId).success) {
        throw badRequest("Некорректный идентификатор отправления.");
      }

      const body = parseBody(advanceStatusBodySchema, request.body ?? {});

      const result = await advanceShipmentStatus({
        storeId,
        shipmentId,
        targetStatus: body.targetStatus,
        location: body.location,
        description: body.description,
        actorUserId: auth.userId,
        actorEmail: auth.email,
        ipAddress: getClientIp(request),
      });

      return {
        ...result,
        statusLabel: SHIPMENT_STATUS_LABELS_RU[result.newStatus],
      };
    },
  );

  /**
   * 10. Incoming webhook receiver for Russian delivery carriers (СДЭК, Ozon, Яндекс, Boxberry, 5Post, Почта России).
   * Enforces authenticity verification via HMAC-SHA256 (`x-delivery-webhook-signature`) over exact raw JSON bytes
   * or timing-safe shared secret (`x-delivery-webhook-secret` / `x-webhook-secret`).
   */
  const rawWebhookBodies = new WeakMap<FastifyRequest, Buffer>();

  await app.register(async (webhookScope) => {
    webhookScope.addContentTypeParser(
      "application/json",
      { parseAs: "buffer" },
      (request, body, done) => {
        const buf = Buffer.isBuffer(body)
          ? body
          : Buffer.from(body, "utf8");
        rawWebhookBodies.set(request, buf);
        const text = buf.toString("utf8").trim();
        if (text.length === 0) {
          done(null, {});
          return;
        }
        try {
          const parsed: unknown = JSON.parse(text);
          done(null, parsed);
        } catch {
          done(badRequest("Некорректный JSON в теле уведомления перевозчика."));
        }
      },
    );

    webhookScope.post<{ Params: { providerCode: string } }>(
      "/api/webhooks/delivery/:providerCode",
      async (request) => {
        const { providerCode } = request.params;
        if (!hasDeliveryAdapter(providerCode)) {
          throw badRequest(
            `Неизвестная служба доставки «${providerCode}».`,
          );
        }

        const rawPayload =
          rawWebhookBodies.get(request) ??
          Buffer.from(JSON.stringify(request.body ?? {}), "utf8");
        verifyDeliveryWebhookRequest(request, rawPayload);

        const result = await processCarrierWebhook(providerCode, request.body);
        return {
          ok: true,
          providerCode,
          ...result,
        };
      },
    );
  });
}

function readSingleHeader(
  request: FastifyRequest,
  name: string,
): string | null {
  const raw = request.headers[name];
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (Array.isArray(raw) && typeof raw[0] === "string") {
    const trimmed = raw[0].trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

function timingSafeSecretEqual(provided: string, expected: string): boolean {
  const providedDigest = createHash("sha256").update(provided, "utf8").digest();
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}

/**
 * Verifies authenticity of incoming carrier webhooks:
 * 1. `x-delivery-webhook-signature`: HMAC-SHA256 of raw JSON payload using
 *    `DELIVERY_WEBHOOK_SECRET` or `WEBHOOK_SIGNING_SECRET` (via `verifyWebhookSignature`).
 * 2. `x-delivery-webhook-secret` / `x-webhook-secret`: timing-safe match against
 *    `DELIVERY_WEBHOOK_SECRET` (or `WEBHOOK_SIGNING_SECRET` when not separately configured).
 * Always fails closed with HTTP 401 on missing/invalid auth or unconfigured secrets in production.
 */
function verifyDeliveryWebhookRequest(
  request: FastifyRequest,
  rawPayload: Buffer,
): void {
  const currentEnv = getEnv();
  const deliverySecret = process.env["DELIVERY_WEBHOOK_SECRET"]?.trim() ?? "";
  const explicitSigningSecret =
    process.env["WEBHOOK_SIGNING_SECRET"]?.trim() ?? "";

  const hmacSecrets: string[] = [];
  if (deliverySecret.length > 0) {
    hmacSecrets.push(deliverySecret);
  }
  if (
    explicitSigningSecret.length > 0 &&
    explicitSigningSecret !== deliverySecret
  ) {
    hmacSecrets.push(explicitSigningSecret);
  }

  const directSecrets: string[] = [];
  if (deliverySecret.length > 0) {
    directSecrets.push(deliverySecret);
  } else if (explicitSigningSecret.length > 0) {
    directSecrets.push(explicitSigningSecret);
  }

  // In non-production when neither env var is explicitly set, fall back to dev webhook secret
  // while STILL requiring callers to supply a valid signature or secret header.
  if (
    hmacSecrets.length === 0 &&
    directSecrets.length === 0 &&
    !currentEnv.isProduction
  ) {
    hmacSecrets.push(currentEnv.webhookSigningSecret);
    directSecrets.push(currentEnv.webhookSigningSecret);
  }

  if (hmacSecrets.length === 0 && directSecrets.length === 0) {
    throw unauthorized(
      "Проверка подлинности вебхука доставки не настроена (требуется DELIVERY_WEBHOOK_SECRET или WEBHOOK_SIGNING_SECRET).",
    );
  }

  const signatureHeader = readSingleHeader(
    request,
    "x-delivery-webhook-signature",
  );
  const secretHeader =
    readSingleHeader(request, "x-delivery-webhook-secret") ??
    readSingleHeader(request, "x-webhook-secret");

  if (!signatureHeader && !secretHeader) {
    throw unauthorized(
      "Отсутствует подпись или секрет вебхука доставки (x-delivery-webhook-signature / x-delivery-webhook-secret).",
    );
  }

  const signatureValid =
    signatureHeader !== null &&
    hmacSecrets.some((secret) =>
      verifyWebhookSignature(rawPayload, signatureHeader, secret),
    );

  const secretValid =
    secretHeader !== null &&
    directSecrets.some((secret) => timingSafeSecretEqual(secretHeader, secret));

  if (!signatureValid && !secretValid) {
    throw unauthorized(
      "Недействительная подпись или секретный ключ вебхука доставки.",
    );
  }
}
