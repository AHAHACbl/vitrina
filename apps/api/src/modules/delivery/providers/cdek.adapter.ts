import {
  DELIVERY_PROVIDERS_CATALOG,
  type DeliveryMode,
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

const CDEK_API_BASE = "https://api.cdek.ru/v2";
const META = DELIVERY_PROVIDERS_CATALOG.cdek;

interface CdekTariffDefinition {
  code: number;
  name: string;
  mode: DeliveryMode;
  description: string;
  fittingSupported: boolean;
  maxWeightGrams: number;
}

const CDEK_STANDARD_TARIFFS: Readonly<Record<number, CdekTariffDefinition>> = {
  136: {
    code: 136,
    name: "СДЭК Посылка склад-склад (ПВЗ)",
    mode: "pvz",
    description: "Стандартная доставка в пункт выдачи СДЭК с примеркой и наложенным платежом",
    fittingSupported: true,
    maxWeightGrams: 30_000,
  },
  137: {
    code: 137,
    name: "СДЭК Посылка склад-дверь (Курьер)",
    mode: "courier",
    description: "Доставка курьером СДЭК до двери с предварительным звонком",
    fittingSupported: true,
    maxWeightGrams: 30_000,
  },
  234: {
    code: 234,
    name: "СДЭК Экономичная посылка склад-склад",
    mode: "pvz",
    description: "Оптимальный тариф по цене для несрочной доставки по России",
    fittingSupported: true,
    maxWeightGrams: 50_000,
  },
  368: {
    code: 368,
    name: "СДЭК Посылка склад-постамат",
    mode: "postamat",
    description: "Бесконтактное получение в постаматах СДЭК Omni",
    fittingSupported: false,
    maxWeightGrams: 15_000,
  },
};

interface CachedCdekToken {
  accessToken: string;
  expiresAtMs: number;
}

const cdekTokenCache = new Map<string, CachedCdekToken>();

async function getCdekBearerToken(config: CarrierAdapterConfig): Promise<string> {
  const clientId = config.credentials["clientId"]?.trim() ?? "";
  const clientSecret = config.credentials["clientSecret"]?.trim() ?? "";
  const cacheKey = `${clientId}:${clientSecret.slice(-6)}`;
  const cached = cdekTokenCache.get(cacheKey);

  if (cached && cached.expiresAtMs > Date.now() + 60_000) {
    return cached.accessToken;
  }

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret,
  }).toString();

  const response = await fetchCarrierJson(
    "СДЭК OAuth2",
    `${CDEK_API_BASE}/oauth/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    },
  );

  if (!isRecord(response)) {
    throw new Error("Некорректный ответ OAuth2 СДЭК");
  }
  const token = readString(response, "access_token");
  if (!token) {
    throw new Error("СДЭК не вернул access_token — проверьте Account и Secure password");
  }
  const expiresIn = readNumber(response, "expires_in") ?? 3600;
  cdekTokenCache.set(cacheKey, {
    accessToken: token,
    expiresAtMs: Date.now() + expiresIn * 1000,
  });
  return token;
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
  const distKopecks = Math.round(distanceKm * 6.5);

  const stdEta = estimateTransitDays(distanceKm, "standard");
  const ecoEta = estimateTransitDays(distanceKm, "economy");
  const courierEta = estimateTransitDays(distanceKm, "express");

  const p136 = roundPriceKopecks(24_000 + Math.round(weightKg * 4_200) + distKopecks);
  const p137 = roundPriceKopecks(38_000 + Math.round(weightKg * 5_100) + Math.round(distKopecks * 1.12));
  const p234 = roundPriceKopecks(19_500 + Math.round(weightKg * 3_400) + Math.round(distKopecks * 0.78));
  const p368 = roundPriceKopecks(21_500 + Math.round(weightKg * 3_800) + Math.round(distKopecks * 0.94));

  const t136 = CDEK_STANDARD_TARIFFS[136]!;
  const t137 = CDEK_STANDARD_TARIFFS[137]!;
  const t234 = CDEK_STANDARD_TARIFFS[234]!;
  const t368 = CDEK_STANDARD_TARIFFS[368]!;

  const raw: DeliveryTariff[] = [
    {
      providerCode: "cdek",
      providerName: META.shortName,
      tariffCode: "136",
      tariffName: t136.name,
      mode: t136.mode,
      priceKopecks: p136,
      basePriceKopecks: p136,
      freeFromKopecks: null,
      etaMinDays: stdEta.minDays,
      etaMaxDays: stdEta.maxDays,
      codSupported: true,
      fittingSupported: true,
      maxWeightGrams: t136.maxWeightGrams,
      description: t136.description,
    },
    {
      providerCode: "cdek",
      providerName: META.shortName,
      tariffCode: "137",
      tariffName: t137.name,
      mode: t137.mode,
      priceKopecks: p137,
      basePriceKopecks: p137,
      freeFromKopecks: null,
      etaMinDays: courierEta.minDays,
      etaMaxDays: courierEta.maxDays,
      codSupported: true,
      fittingSupported: true,
      maxWeightGrams: t137.maxWeightGrams,
      description: t137.description,
    },
    {
      providerCode: "cdek",
      providerName: META.shortName,
      tariffCode: "234",
      tariffName: t234.name,
      mode: t234.mode,
      priceKopecks: p234,
      basePriceKopecks: p234,
      freeFromKopecks: null,
      etaMinDays: ecoEta.minDays,
      etaMaxDays: ecoEta.maxDays,
      codSupported: true,
      fittingSupported: true,
      maxWeightGrams: t234.maxWeightGrams,
      description: t234.description,
    },
    {
      providerCode: "cdek",
      providerName: META.shortName,
      tariffCode: "368",
      tariffName: t368.name,
      mode: t368.mode,
      priceKopecks: p368,
      basePriceKopecks: p368,
      freeFromKopecks: null,
      etaMinDays: stdEta.minDays,
      etaMaxDays: stdEta.maxDays,
      codSupported: true,
      fittingSupported: false,
      maxWeightGrams: t368.maxWeightGrams,
      description: t368.description,
    },
  ];

  const eligible = raw.filter((t) => req.weightGrams <= t.maxWeightGrams);
  return applyMerchantPricingRules(eligible, config, req.subtotalKopecks, req.mode);
}

function mapCdekStatusCode(code: string): ShipmentStatus {
  const upper = code.trim().toUpperCase();
  switch (upper) {
    case "CREATED":
    case "ACCEPTED":
      return "created";
    case "RECEIVED_AT_SHIPMENT_WAREHOUSE":
    case "READY_FOR_SHIPMENT_IN_SENDER_CITY":
    case "RETURNED_TO_SENDER_CITY_WAREHOUSE":
      return "awaiting_pickup";
    case "SENT_TO_TRANSIT_CITY":
    case "ACCEPTED_IN_TRANSIT_CITY":
    case "SENT_TO_RECIPIENT_CITY":
    case "ACCEPTED_AT_WAREHOUSE_ON_DEMAND":
    case "IN_TRANSIT":
      return "in_transit";
    case "ACCEPTED_AT_PICK_UP_POINT":
    case "POSTOMAT_POSTED":
      return "arrived_at_pvz";
    case "TAKEN_BY_COURIER":
    case "GIVEN_TO_COURIER":
      return "out_for_delivery";
    case "DELIVERED":
    case "POSTOMAT_RECEIVED":
      return "delivered";
    case "NOT_DELIVERED":
    case "RETURNED":
    case "POSTOMAT_SEIZED":
      return "returned";
    case "REMOVED":
    case "INVALID":
    case "CANCELLED":
      return "cancelled";
    default:
      return "in_transit";
  }
}

function selectCdekTariffCode(mode: DeliveryMode, requested?: string | null): number {
  if (requested) {
    const num = Number(requested);
    if (Number.isInteger(num) && CDEK_STANDARD_TARIFFS[num]) {
      return num;
    }
  }
  switch (mode) {
    case "courier":
      return 137;
    case "postamat":
      return 368;
    default:
      return 136;
  }
}

export class CdekAdapter implements DeliveryProviderAdapter {
  readonly providerCode = "cdek" as const;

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
    const token = await getCdekBearerToken(config);

    const payload = {
      type: 1,
      currency: 1,
      lang: "rus",
      from_location: { code: fromCity.cdekCityCode },
      to_location: { code: toCity.cdekCityCode },
      packages: [
        {
          weight: Math.max(100, Math.round(req.weightGrams)),
          length: Math.max(1, Math.ceil(req.lengthMm / 10)),
          width: Math.max(1, Math.ceil(req.widthMm / 10)),
          height: Math.max(1, Math.ceil(req.heightMm / 10)),
        },
      ],
    };

    const data = await fetchCarrierJson(
      META.shortName,
      `${CDEK_API_BASE}/calculator/tarifflist`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      },
    );

    const tariffs: DeliveryTariff[] = [];
    if (isRecord(data)) {
      const codes = readArray(data, "tariff_codes");
      for (const entry of codes) {
        if (!isRecord(entry)) continue;
        const code = readNumber(entry, "tariff_code");
        if (code === undefined) continue;
        const def = CDEK_STANDARD_TARIFFS[code];
        if (!def) continue;

        const deliverySumRub = readNumber(entry, "delivery_sum");
        if (deliverySumRub === undefined) continue;

        const priceKopecks = Math.max(0, Math.round(deliverySumRub * 100));
        const minDays = Math.max(0, Math.round(readNumber(entry, "calendar_min") ?? readNumber(entry, "period_min") ?? 2));
        const maxDays = Math.max(minDays, Math.round(readNumber(entry, "calendar_max") ?? readNumber(entry, "period_max") ?? minDays + 2));

        tariffs.push({
          providerCode: "cdek",
          providerName: META.shortName,
          tariffCode: String(code),
          tariffName: readString(entry, "tariff_name") ?? def.name,
          mode: def.mode,
          priceKopecks,
          basePriceKopecks: priceKopecks,
          freeFromKopecks: null,
          etaMinDays: minDays,
          etaMaxDays: maxDays,
          codSupported: true,
          fittingSupported: def.fittingSupported,
          maxWeightGrams: def.maxWeightGrams,
          description: readString(entry, "tariff_description") ?? def.description,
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
      return generateSandboxPickupPoints("cdek", req.city, {
        search: req.search,
        mode: req.mode,
      });
    }

    const city = resolveRussianCity(req.city);
    const token = await getCdekBearerToken(config);
    const url = `${CDEK_API_BASE}/deliverypoints?city_code=${city.cdekCityCode}&country_code=RU&is_handout=true`;

    const data = await fetchCarrierJson(META.shortName, url, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });

    const list = Array.isArray(data) ? data : [];
    const points: PickupPoint[] = [];

    for (const raw of list) {
      if (!isRecord(raw)) continue;
      const code = readString(raw, "code");
      const location = isRecord(raw["location"]) ? raw["location"] : null;
      if (!code || !location) continue;

      const rawType = (readString(raw, "type") ?? "PVZ").toUpperCase();
      const isPostamat = rawType === "POSTAMAT";
      const address =
        readString(location, "address_full") ??
        readString(location, "address") ??
        `г. ${city.name}`;
      const phones = readArray(raw, "phones");
      const firstPhone = phones[0];
      const phoneNumber = isRecord(firstPhone) ? readString(firstPhone, "number") : undefined;
      const weightMaxKg = readNumber(raw, "weight_max");

      points.push({
        id: `cdek_${code}`,
        providerCode: "cdek",
        code,
        name: readString(raw, "name") ?? `ПВЗ СДЭК ${code}`,
        city: readString(location, "city") ?? city.name,
        cityCode: city.code,
        address,
        lat: readNumber(location, "latitude") ?? city.lat,
        lng: readNumber(location, "longitude") ?? city.lng,
        workHours: readString(raw, "work_time") ?? "Пн–Пт 09:00–20:00, Сб–Вс 10:00–18:00",
        phone: phoneNumber,
        maxWeightGrams: weightMaxKg ? Math.round(weightMaxKg * 1000) : isPostamat ? 15_000 : 35_000,
        hasFittingRoom: readBoolean(raw, "is_dressing_room") ?? !isPostamat,
        acceptsCard: readBoolean(raw, "have_cashless") ?? true,
        acceptsCash: readBoolean(raw, "have_cash") ?? !isPostamat,
        type: isPostamat ? "postamat" : "pvz",
      });
    }

    return filterPickupPoints(points, req.search, req.mode);
  }

  async createShipment(
    req: CarrierCreateShipmentRequest,
    config: CarrierAdapterConfig,
  ): Promise<CarrierShipmentResult> {
    const tariffCodeNum = selectCdekTariffCode(req.mode, req.tariffCode);
    const quotes = buildSandboxTariffs(
      {
        fromCity: req.fromCity,
        toCity: req.toCity,
        weightGrams: req.weightGrams,
        lengthMm: req.lengthMm,
        widthMm: req.widthMm,
        heightMm: req.heightMm,
        subtotalKopecks: req.declaredValueKopecks,
      },
      config,
    );
    const chosenTariff =
      quotes.find((q) => q.tariffCode === String(tariffCodeNum)) ??
      quotes[0] ?? {
        providerCode: "cdek" as const,
        providerName: META.shortName,
        tariffCode: String(tariffCodeNum),
        tariffName: CDEK_STANDARD_TARIFFS[tariffCodeNum]?.name ?? "СДЭК Посылка",
        mode: req.mode,
        priceKopecks: 29_000,
        basePriceKopecks: 29_000,
        freeFromKopecks: null,
        etaMinDays: 2,
        etaMaxDays: 4,
        codSupported: true,
        fittingSupported: true,
        maxWeightGrams: 30_000,
      };

    if (
      !config.isSandbox &&
      hasNonEmptyCredentials(config.credentials, ["clientId", "clientSecret"])
    ) {
      const fromCity = resolveRussianCity(req.fromCity);
      const toCity = resolveRussianCity(req.toCity);
      const token = await getCdekBearerToken(config);

      const isPvzDelivery = req.mode === "pvz" || req.mode === "postamat";
      const orderPayload: Record<string, unknown> = {
        type: 1,
        number: req.orderNumber,
        tariff_code: tariffCodeNum,
        from_location: {
          code: fromCity.cdekCityCode,
          address: req.fromAddress ?? `г. ${fromCity.name}`,
        },
        recipient: {
          name: req.recipientName,
          email: req.recipientEmail,
          phones: [{ number: req.recipientPhone }],
        },
        sender: {
          company: req.senderName,
          name: req.senderName,
          phones: req.senderPhone ? [{ number: req.senderPhone }] : [],
        },
        packages: [
          {
            number: `${req.orderNumber}-1`,
            weight: Math.max(100, Math.round(req.weightGrams)),
            length: Math.max(1, Math.ceil(req.lengthMm / 10)),
            width: Math.max(1, Math.ceil(req.widthMm / 10)),
            height: Math.max(1, Math.ceil(req.heightMm / 10)),
            items: req.items.map((item) => ({
              name: item.title,
              ware_key: item.sku,
              cost: Number((item.unitPriceKopecks / 100).toFixed(2)),
              weight: Math.max(50, Math.round(item.weightGrams)),
              amount: item.quantity,
              payment: {
                value:
                  req.codAmountKopecks > 0
                    ? Number((item.unitPriceKopecks / 100).toFixed(2))
                    : 0,
              },
            })),
          },
        ],
      };

      if (isPvzDelivery && req.pvzCode) {
        orderPayload["delivery_point"] = req.pvzCode;
      } else {
        orderPayload["to_location"] = {
          code: toCity.cdekCityCode,
          address: req.toAddress,
        };
      }

      const created = await fetchCarrierJson(
        META.shortName,
        `${CDEK_API_BASE}/orders`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(orderPayload),
        },
      );

      let externalUuid = `cdek_${req.orderNumber}`;
      let trackingNumber = generateTrackingCode("CDEK-", req.orderNumber);
      let labelUrl: string | null = null;

      if (isRecord(created)) {
        const entity = isRecord(created["entity"]) ? created["entity"] : created;
        externalUuid = readString(entity, "uuid") ?? externalUuid;
        trackingNumber = readString(entity, "cdek_number") ?? trackingNumber;

        // Trigger official СДЭК v2 barcode print generation
        if (externalUuid && !externalUuid.startsWith("cdek_")) {
          try {
            const printResp = await fetchCarrierJson(
              "СДЭК Печать ШК",
              `${CDEK_API_BASE}/print/barcodes`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  orders: [{ order_uuid: externalUuid }],
                  copy_count: 1,
                  format: "A6",
                  lang: "RUS",
                }),
                timeoutMs: 8_000,
              },
            );
            if (isRecord(printResp)) {
              const printEntity = isRecord(printResp["entity"])
                ? printResp["entity"]
                : printResp;
              const printUuid = readString(printEntity, "uuid");
              if (printUuid) {
                labelUrl = `${CDEK_API_BASE}/print/barcodes/${printUuid}.pdf`;
              }
            }
          } catch {
            // Printable HTML label is still generated locally by Vitrina
          }
        }
      }

      return {
        trackingNumber,
        externalShipmentId: externalUuid,
        tariffCode: chosenTariff.tariffCode,
        tariffName: chosenTariff.tariffName,
        deliveryCostKopecks: chosenTariff.priceKopecks,
        estimatedDeliveryAt: addDaysFromNow(chosenTariff.etaMaxDays),
        labelUrl,
        pvzCode: req.pvzCode ?? null,
        pvzAddress: req.pvzAddress ?? null,
        initialTrackingEvent: {
          timestamp: new Date().toISOString(),
          status: "created",
          location: req.fromCity,
          description: `Накладная СДЭК создана (тариф ${chosenTariff.tariffCode}, трек ${trackingNumber})`,
        },
      };
    }

    const trackingNumber = generateTrackingCode("CDEK-", req.orderNumber);
    return {
      trackingNumber,
      externalShipmentId: `cdek_sbx_${trackingNumber}`,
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
        description: `Заказ зарегистрирован в СДЭК v2 (песочница), накладная ${trackingNumber}`,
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

    const token = await getCdekBearerToken(config);
    await fetchCarrierJson(
      META.shortName,
      `${CDEK_API_BASE}/orders/${encodeURIComponent(externalId)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      },
    );
  }

  parseWebhook(payload: unknown): ParsedCarrierWebhookEvent | null {
    if (!isRecord(payload)) {
      return null;
    }

    const type = readString(payload, "type");
    if (type && type.toUpperCase() !== "ORDER_STATUS") {
      return null;
    }

    const attrs = isRecord(payload["attributes"]) ? payload["attributes"] : payload;
    const rawCode = readString(attrs, "code") ?? readString(payload, "status");
    const trackingNumber =
      readString(attrs, "cdek_number") ??
      readString(attrs, "tracking_number") ??
      readString(payload, "tracking_number");
    const externalShipmentId = readString(payload, "uuid") ?? readString(attrs, "uuid");

    if (!rawCode || (!trackingNumber && !externalShipmentId)) {
      return null;
    }

    const status = mapCdekStatusCode(rawCode);
    const location = readString(attrs, "city") ?? "Сортировочный центр СДЭК";
    const statusName = readString(attrs, "status_name") ?? rawCode;

    return {
      trackingNumber,
      externalShipmentId,
      status,
      location,
      description: `СДЭК: ${statusName}`,
    };
  }
}
