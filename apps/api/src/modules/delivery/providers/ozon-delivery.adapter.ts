import {
  DELIVERY_PROVIDERS_CATALOG,
  type DeliveryTariff,
  type PickupPoint,
  type ShipmentStatus,
} from "@vitrina/shared";
import {
  addDaysFromNow,
  applyMerchantPricingRules,
  calculateBillableWeightGrams,
  calculateDistanceKm,
  estimateTransitDays,
  filterPickupPoints,
  generateSandboxPickupPoints,
  generateTrackingCode,
  resolveRussianCity,
  roundPriceKopecks,
} from "../sandbox-data.js";
import {
  fetchCarrierJson,
  hasNonEmptyCredentials,
  isRecord,
  readArray,
  readBoolean,
  readNumber,
  readString,
  type CarrierAdapterConfig,
  type CarrierCreateShipmentRequest,
  type CarrierPvzRequest,
  type CarrierQuoteRequest,
  type CarrierShipmentResult,
  type DeliveryProviderAdapter,
  type ParsedCarrierWebhookEvent,
} from "../types.js";

const OZON_API_BASE = "https://api-seller.ozon.ru";
const OZON_OAUTH_URL = "https://xapi.ozon.ru/principal-auth-api/connect/token";
const META = DELIVERY_PROVIDERS_CATALOG.ozon_delivery;

interface CachedOzonToken {
  accessToken: string;
  expiresAtMs: number;
}

const tokenCache = new Map<string, CachedOzonToken>();

async function getOzonHeaders(config: CarrierAdapterConfig): Promise<Record<string, string>> {
  const clientId = config.credentials["clientId"]?.trim() ?? "";
  const clientSecret = config.credentials["clientSecret"]?.trim() ?? "";
  const cacheKey = `${clientId}:${clientSecret.slice(-6)}`;
  const cached = tokenCache.get(cacheKey);

  if (cached && cached.expiresAtMs > Date.now() + 30_000) {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cached.accessToken}`,
      "Client-Id": clientId,
      "Api-Key": clientSecret,
    };
  }

  // Ozon Delivery supports OAuth2 client_credentials; Seller API also uses Client-Id + Api-Key
  try {
    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
    }).toString();

    const tokenData = await fetchCarrierJson("Ozon Доставка OAuth", OZON_OAUTH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      timeoutMs: 8_000,
    });

    if (isRecord(tokenData)) {
      const accessToken = readString(tokenData, "access_token");
      const expiresIn = readNumber(tokenData, "expires_in") ?? 1800;
      if (accessToken) {
        tokenCache.set(cacheKey, {
          accessToken,
          expiresAtMs: Date.now() + expiresIn * 1000,
        });
        return {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          "Client-Id": clientId,
          "Api-Key": clientSecret,
        };
      }
    }
  } catch {
    // Fallback to direct Seller API Client-Id / Api-Key headers
  }

  return {
    "Content-Type": "application/json",
    "Client-Id": clientId,
    "Api-Key": clientSecret,
  };
}

function buildSandboxTariffs(
  req: CarrierQuoteRequest,
  config: CarrierAdapterConfig,
): DeliveryTariff[] {
  const fromCity = resolveRussianCity(req.fromCity);
  const toCity = resolveRussianCity(req.toCity);
  const distanceKm = calculateDistanceKm(fromCity, toCity);
  const billableGrams = calculateBillableWeightGrams(
    req.weightGrams,
    req.lengthMm,
    req.widthMm,
    req.heightMm,
  );
  const weightKg = Math.max(0.5, billableGrams / 1000);
  const distanceSurcharge = Math.round(distanceKm * 5.2); // kopecks per km

  const pvzEta = estimateTransitDays(distanceKm, "standard");
  const courierEta = estimateTransitDays(distanceKm, "express");

  const pvzPrice = roundPriceKopecks(18_900 + Math.round(weightKg * 3_200) + distanceSurcharge);
  const postamatPrice = roundPriceKopecks(
    16_900 + Math.round(weightKg * 2_900) + Math.round(distanceSurcharge * 0.92),
  );
  const courierPrice = roundPriceKopecks(
    33_900 + Math.round(weightKg * 4_500) + Math.round(distanceSurcharge * 1.15),
  );

  const raw: DeliveryTariff[] = [
    {
      providerCode: "ozon_delivery",
      providerName: META.shortName,
      tariffCode: "ozon_pvz",
      tariffName: "ПВЗ Ozon (с примеркой)",
      mode: "pvz",
      priceKopecks: pvzPrice,
      basePriceKopecks: pvzPrice,
      freeFromKopecks: null,
      etaMinDays: pvzEta.minDays,
      etaMaxDays: pvzEta.maxDays,
      codSupported: false,
      fittingSupported: true,
      maxWeightGrams: 25_000,
      description: "Более 55 000 брендированных пунктов выдачи Ozon с примерочными",
    },
    {
      providerCode: "ozon_delivery",
      providerName: META.shortName,
      tariffCode: "ozon_postamat",
      tariffName: "Постамат Ozon Box",
      mode: "postamat",
      priceKopecks: postamatPrice,
      basePriceKopecks: postamatPrice,
      freeFromKopecks: null,
      etaMinDays: pvzEta.minDays,
      etaMaxDays: pvzEta.maxDays,
      codSupported: false,
      fittingSupported: false,
      maxWeightGrams: 15_000,
      description: "Быстрое получение по штрихкоду или ПИН-коду без очередей",
    },
    {
      providerCode: "ozon_delivery",
      providerName: META.shortName,
      tariffCode: "ozon_courier",
      tariffName: "Курьер Ozon до двери",
      mode: "courier",
      priceKopecks: courierPrice,
      basePriceKopecks: courierPrice,
      freeFromKopecks: null,
      etaMinDays: courierEta.minDays,
      etaMaxDays: courierEta.maxDays,
      codSupported: false,
      fittingSupported: true,
      maxWeightGrams: 30_000,
      description: "Доставка курьером Ozon в удобный 2-часовой интервал",
    },
  ];

  const eligible = raw.filter((t) => req.weightGrams <= t.maxWeightGrams);
  return applyMerchantPricingRules(eligible, config, req.subtotalKopecks, req.mode);
}

function mapOzonStatus(rawState: string): ShipmentStatus {
  const normalized = rawState.trim().toLowerCase();
  switch (normalized) {
    case "awaiting_packaging":
    case "awaiting_registration":
    case "created":
      return "created";
    case "awaiting_deliver":
    case "awaiting_approve":
    case "ready_for_pickup":
      return "awaiting_pickup";
    case "delivering":
    case "in_transit":
    case "sent_by_seller":
      return "in_transit";
    case "arrived_at_pickup_point":
    case "ready_for_issue":
      return "arrived_at_pvz";
    case "courier_delivering":
    case "driver_pickup":
      return "out_for_delivery";
    case "delivered":
      return "delivered";
    case "returned":
    case "client_arbitration":
      return "returned";
    case "cancelled":
    case "canceled":
      return "cancelled";
    default:
      return "in_transit";
  }
}

export class OzonDeliveryAdapter implements DeliveryProviderAdapter {
  readonly providerCode = "ozon_delivery" as const;

  async calculateTariffs(
    req: CarrierQuoteRequest,
    config: CarrierAdapterConfig,
  ): Promise<DeliveryTariff[]> {
    if (
      config.isSandbox ||
      !hasNonEmptyCredentials(config.credentials, ["clientId", "clientSecret"])
    ) {
      return buildSandboxTariffs(req, config);
    }

    const fromCity = resolveRussianCity(req.fromCity);
    const toCity = resolveRussianCity(req.toCity);
    const headers = await getOzonHeaders(config);

    const payload = {
      from_city: fromCity.name,
      to_city: toCity.name,
      weight_grams: req.weightGrams,
      dimensions: {
        length_mm: req.lengthMm,
        width_mm: req.widthMm,
        height_mm: req.heightMm,
      },
      declared_value: Math.round(req.subtotalKopecks / 100),
    };

    const data = await fetchCarrierJson(
      META.shortName,
      `${OZON_API_BASE}/v1/delivery/check`,
      {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      },
    );

    const tariffs: DeliveryTariff[] = [];
    if (isRecord(data)) {
      const items = readArray(data, "delivery_methods").length > 0
        ? readArray(data, "delivery_methods")
        : readArray(data, "result");

      for (const entry of items) {
        if (!isRecord(entry)) continue;
        const rawType = (readString(entry, "delivery_type") ?? readString(entry, "type") ?? "pvz").toLowerCase();
        const mode =
          rawType.includes("courier")
            ? "courier"
            : rawType.includes("postamat") || rawType.includes("box")
              ? "postamat"
              : "pvz";
        const priceRub = readNumber(entry, "price") ?? readNumber(entry, "delivery_price") ?? 249;
        const priceKopecks = Math.max(0, Math.round(priceRub * 100));
        const minDays = Math.max(0, Math.round(readNumber(entry, "min_days") ?? 2));
        const maxDays = Math.max(minDays, Math.round(readNumber(entry, "max_days") ?? minDays + 2));

        tariffs.push({
          providerCode: "ozon_delivery",
          providerName: META.shortName,
          tariffCode: readString(entry, "tariff_code") ?? `ozon_${mode}`,
          tariffName: readString(entry, "name") ?? `Ozon Доставка (${mode})`,
          mode,
          priceKopecks,
          basePriceKopecks: priceKopecks,
          freeFromKopecks: null,
          etaMinDays: minDays,
          etaMaxDays: maxDays,
          codSupported: false,
          fittingSupported: mode !== "postamat",
          maxWeightGrams: mode === "postamat" ? 15_000 : 25_000,
        });
      }
    }

    if (tariffs.length === 0) {
      return buildSandboxTariffs(req, config);
    }

    return applyMerchantPricingRules(tariffs, config, req.subtotalKopecks, req.mode);
  }

  async listPickupPoints(
    req: CarrierPvzRequest,
    config: CarrierAdapterConfig,
  ): Promise<PickupPoint[]> {
    if (
      config.isSandbox ||
      !hasNonEmptyCredentials(config.credentials, ["clientId", "clientSecret"])
    ) {
      return generateSandboxPickupPoints("ozon_delivery", req.city, {
        search: req.search,
        mode: req.mode,
      });
    }

    const city = resolveRussianCity(req.city);
    const headers = await getOzonHeaders(config);

    const data = await fetchCarrierJson(
      META.shortName,
      `${OZON_API_BASE}/v1/delivery/point/list`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          filter: {
            city: city.name,
            fias_id: city.fiasId,
          },
          limit: 100,
        }),
      },
    );

    const points: PickupPoint[] = [];
    if (isRecord(data)) {
      const list = readArray(data, "points").length > 0
        ? readArray(data, "points")
        : readArray(data, "result");

      for (const raw of list) {
        if (!isRecord(raw)) continue;
        const id = readString(raw, "id") ?? readString(raw, "point_id");
        const address = readString(raw, "address");
        if (!id || !address) continue;
        const pointTypeRaw = (readString(raw, "object_type") ?? readString(raw, "type") ?? "pvz").toLowerCase();
        const isPostamat = pointTypeRaw.includes("postamat") || pointTypeRaw.includes("locker");
        const location = isRecord(raw["location"]) ? raw["location"] : raw;

        points.push({
          id: `ozon_${id}`,
          providerCode: "ozon_delivery",
          code: readString(raw, "code") ?? id,
          name: readString(raw, "name") ?? `ПВЗ Ozon ${id}`,
          city: readString(raw, "city") ?? city.name,
          cityCode: city.code,
          address,
          lat: readNumber(location, "lat") ?? readNumber(location, "latitude") ?? city.lat,
          lng: readNumber(location, "long") ?? readNumber(location, "longitude") ?? city.lng,
          workHours: readString(raw, "working_hours") ?? "Ежедневно 09:00–21:00",
          phone: readString(raw, "phone"),
          maxWeightGrams: readNumber(raw, "max_weight_grams") ?? (isPostamat ? 15_000 : 25_000),
          hasFittingRoom: readBoolean(raw, "fitting_clothes_available") ?? !isPostamat,
          acceptsCard: true,
          acceptsCash: false,
          type: isPostamat ? "postamat" : "pvz",
        });
      }
    }

    return filterPickupPoints(points, req.search, req.mode);
  }

  async createShipment(
    req: CarrierCreateShipmentRequest,
    config: CarrierAdapterConfig,
  ): Promise<CarrierShipmentResult> {
    const quotes = buildSandboxTariffs(
      {
        fromCity: req.fromCity,
        toCity: req.toCity,
        weightGrams: req.weightGrams,
        lengthMm: req.lengthMm,
        widthMm: req.widthMm,
        heightMm: req.heightMm,
        subtotalKopecks: req.declaredValueKopecks,
        mode: req.mode,
      },
      config,
    );
    const chosenTariff =
      quotes.find((q) => q.tariffCode === req.tariffCode) ??
      quotes[0] ?? {
        providerCode: "ozon_delivery" as const,
        providerName: META.shortName,
        tariffCode: "ozon_pvz",
        tariffName: "ПВЗ Ozon",
        mode: req.mode,
        priceKopecks: 22_000,
        basePriceKopecks: 22_000,
        freeFromKopecks: null,
        etaMinDays: 2,
        etaMaxDays: 4,
        codSupported: false,
        fittingSupported: true,
        maxWeightGrams: 25_000,
      };

    if (
      !config.isSandbox &&
      hasNonEmptyCredentials(config.credentials, ["clientId", "clientSecret"])
    ) {
      const headers = await getOzonHeaders(config);
      const body = {
        order_number: req.orderNumber,
        delivery_variant_id: req.pvzCode ?? undefined,
        delivery_type: req.mode,
        recipient: {
          name: req.recipientName,
          phone: req.recipientPhone,
          email: req.recipientEmail,
          city: req.toCity,
          address: req.pvzAddress ?? req.toAddress,
        },
        packages: [
          {
            weight_grams: req.weightGrams,
            length_mm: req.lengthMm,
            width_mm: req.widthMm,
            height_mm: req.heightMm,
          },
        ],
        items: req.items.map((item) => ({
          name: item.title,
          sku: item.sku,
          quantity: item.quantity,
          price_rub: Number((item.unitPriceKopecks / 100).toFixed(2)),
          weight_grams: item.weightGrams,
        })),
      };

      const data = await fetchCarrierJson(
        META.shortName,
        `${OZON_API_BASE}/v1/delivery/posting/create`,
        {
          method: "POST",
          headers,
          body: JSON.stringify(body),
        },
      );

      if (isRecord(data)) {
        const result = isRecord(data["result"]) ? data["result"] : data;
        const externalId =
          readString(result, "posting_number") ??
          readString(result, "id") ??
          generateTrackingCode("OZ-", req.orderNumber);
        const trackingNumber =
          readString(result, "tracking_number") ??
          readString(result, "barcode") ??
          externalId;

        return {
          trackingNumber,
          externalShipmentId: externalId,
          tariffCode: chosenTariff.tariffCode,
          tariffName: chosenTariff.tariffName,
          deliveryCostKopecks: chosenTariff.priceKopecks,
          estimatedDeliveryAt: addDaysFromNow(chosenTariff.etaMaxDays),
          labelUrl: readString(result, "label_url") ?? null,
          pvzCode: req.pvzCode ?? null,
          pvzAddress: req.pvzAddress ?? null,
          initialTrackingEvent: {
            timestamp: new Date().toISOString(),
            status: "created",
            location: req.fromCity,
            description: `Отправление зарегистрировано в Ozon Доставка (${trackingNumber})`,
          },
        };
      }
    }

    const trackingNumber = generateTrackingCode("OZ-", req.orderNumber);
    return {
      trackingNumber,
      externalShipmentId: `ozon_post_${trackingNumber}`,
      tariffCode: chosenTariff.tariffCode,
      tariffName: chosenTariff.tariffName,
      deliveryCostKopecks: chosenTariff.priceKopecks,
      estimatedDeliveryAt: addDaysFromNow(chosenTariff.etaMaxDays),
      labelUrl: null,
      pvzCode: req.pvzCode ?? null,
      pvzAddress: req.pvzAddress ?? null,
      initialTrackingEvent: {
        timestamp: new Date().toISOString(),
        status: "created",
        location: req.fromCity,
        description: `Заказ оформлен в Ozon Доставка (песочница), трек-номер ${trackingNumber}`,
      },
    };
  }

  async cancelShipment(externalId: string, config: CarrierAdapterConfig): Promise<void> {
    if (
      config.isSandbox ||
      !hasNonEmptyCredentials(config.credentials, ["clientId", "clientSecret"])
    ) {
      return;
    }

    const headers = await getOzonHeaders(config);
    await fetchCarrierJson(META.shortName, `${OZON_API_BASE}/v1/posting/cancel`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        posting_number: externalId,
        cancel_reason_id: 352,
        cancel_reason_message: "Отмена отправления продавцом из Витрины",
      }),
    });
  }

  parseWebhook(payload: unknown): ParsedCarrierWebhookEvent | null {
    if (!isRecord(payload)) {
      return null;
    }
    const postingNumber =
      readString(payload, "posting_number") ??
      readString(payload, "external_id");
    const trackingNumber =
      readString(payload, "tracking_number") ??
      postingNumber;
    const rawState =
      readString(payload, "new_state") ??
      readString(payload, "state") ??
      readString(payload, "status");

    if (!rawState || (!trackingNumber && !postingNumber)) {
      return null;
    }

    const status = mapOzonStatus(rawState);
    const location = readString(payload, "city") ?? readString(payload, "location") ?? "Сортировочный центр Ozon";
    const description =
      readString(payload, "description") ??
      `Обновление статуса Ozon Доставка: ${rawState}`;

    return {
      trackingNumber,
      externalShipmentId: postingNumber,
      status,
      location,
      description,
    };
  }
}
