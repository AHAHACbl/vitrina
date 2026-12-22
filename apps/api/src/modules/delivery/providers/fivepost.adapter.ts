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

const FIVEPOST_API_BASE = "https://api-omni.x5.ru";
const META = DELIVERY_PROVIDERS_CATALOG.fivepost;

interface CachedFivePostJwt {
  jwt: string;
  expiresAtMs: number;
}

const jwtCache = new Map<string, CachedFivePostJwt>();

async function getFivePostJwt(config: CarrierAdapterConfig): Promise<string> {
  const apiKey = config.credentials["apiKey"]?.trim() ?? "";
  const cached = jwtCache.get(apiKey);
  if (cached && cached.expiresAtMs > Date.now() + 60_000) {
    return cached.jwt;
  }

  const body = new URLSearchParams({
    subject: "OpenAPI",
    audience: "A122019!",
  }).toString();

  const data = await fetchCarrierJson(
    "5Post JWT Auth",
    `${FIVEPOST_API_BASE}/jwt-generate-claims/rs256/1?apikey=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    },
  );

  if (!isRecord(data)) {
    throw new Error("Некорректный ответ авторизации 5Post");
  }
  const jwt = readString(data, "jwt");
  if (!jwt) {
    throw new Error("5Post не вернул JWT-токен — проверьте API-ключ партнёра");
  }

  jwtCache.set(apiKey, {
    jwt,
    expiresAtMs: Date.now() + 55 * 60 * 1000,
  });
  return jwt;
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
  const distKopecks = Math.round(distanceKm * 4.5);

  const eta = estimateTransitDays(distanceKm, "standard");

  const postamatPrice = roundPriceKopecks(16_900 + Math.round(weightKg * 2_800) + distKopecks);
  const cashdeskPrice = roundPriceKopecks(17_900 + Math.round(weightKg * 2_900) + distKopecks);

  const raw: DeliveryTariff[] = [
    {
      providerCode: "fivepost",
      providerName: META.shortName,
      tariffCode: "fivepost_postamat",
      tariffName: "5Post — Постамат «Пятёрочка» / «Перекрёсток»",
      mode: "postamat",
      priceKopecks: postamatPrice,
      basePriceKopecks: postamatPrice,
      freeFromKopecks: null,
      etaMinDays: eta.minDays,
      etaMaxDays: eta.maxDays + 1,
      codSupported: true,
      fittingSupported: false,
      maxWeightGrams: 15_000,
      description: "Удобные постаматы в магазинах «Пятёрочка» и «Перекрёсток» рядом с домом",
    },
    {
      providerCode: "fivepost",
      providerName: META.shortName,
      tariffCode: "fivepost_cashdesk",
      tariffName: "5Post — Касса магазина «Пятёрочка»",
      mode: "pvz",
      priceKopecks: cashdeskPrice,
      basePriceKopecks: cashdeskPrice,
      freeFromKopecks: null,
      etaMinDays: eta.minDays,
      etaMaxDays: eta.maxDays + 1,
      codSupported: true,
      fittingSupported: false,
      maxWeightGrams: 15_000,
      description: "Выдача заказа на кассе магазина с оплатой картой или наличными",
    },
  ];

  const eligible = raw.filter((t) => req.weightGrams <= t.maxWeightGrams);
  return applyMerchantPricingRules(eligible, config, req.subtotalKopecks, req.mode);
}

function mapFivePostStatus(rawStatus: string): ShipmentStatus {
  const upper = rawStatus.trim().toUpperCase();
  if (upper === "DONE" || upper === "DELIVERED" || upper === "ISSUED") {
    return "delivered";
  }
  if (upper === "PLACED_IN_POSTAMAT" || upper === "READY_FOR_WITHDRAW_FROM_PICKUP_POINT") {
    return "arrived_at_pvz";
  }
  if (upper.includes("TRANSIT") || upper.includes("SORTING") || upper === "IN_PROCESS") {
    return "in_transit";
  }
  if (upper.includes("RETURN") || upper === "UNCLAIMED") {
    return "returned";
  }
  if (upper.includes("CANCEL")) {
    return "cancelled";
  }
  if (upper === "NEW" || upper === "APPROVED" || upper === "CREATED") {
    return "created";
  }
  if (upper === "WAITING_FOR_RECEIPT" || upper === "AWAITING_PICKUP") {
    return "awaiting_pickup";
  }
  return "in_transit";
}

export class FivePostAdapter implements DeliveryProviderAdapter {
  readonly providerCode = "fivepost" as const;

  async calculateTariffs(
    req: CarrierQuoteRequest,
    config: CarrierAdapterConfig,
  ): Promise<DeliveryTariff[]> {
    // 5Post exposes tariff rates embedded inside pickuppoints/query `rate` objects.
    // In production we query real points and extract min rate; otherwise deterministic sandbox.
    if (
      config.isSandbox ||
      !hasNonEmptyCredentials(config.credentials, ["apiKey"])
    ) {
      return buildSandboxTariffs(req, config);
    }

    try {
      const jwt = await getFivePostJwt(config);
      const toCity = resolveRussianCity(req.toCity);
      const data = await fetchCarrierJson(
        META.shortName,
        `${FIVEPOST_API_BASE}/api/v1/pickuppoints/query`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${jwt}`,
          },
          body: JSON.stringify({
            pageSize: 20,
            pageNumber: 0,
            city: toCity.name,
          }),
        },
      );

      let postamatMinKopecks: number | null = null;
      let cashdeskMinKopecks: number | null = null;

      if (isRecord(data)) {
        const content = readArray(data, "content");
        for (const point of content) {
          if (!isRecord(point)) continue;
          const rates = readArray(point, "rate");
          const firstRate = rates[0];
          if (!isRecord(firstRate)) continue;
          const rateValueRub = readNumber(firstRate, "rateValueWithVat");
          if (rateValueRub === undefined) continue;

          const extraWeightKg = Math.max(0, Math.ceil((req.weightGrams - 3000) / 1000));
          const extraRub = (readNumber(firstRate, "rateExtraValueWithVat") ?? 25) * extraWeightKg;
          const totalKopecks = Math.round((rateValueRub + extraRub) * 100);
          const pointType = (readString(point, "type") ?? "POSTAMAT").toUpperCase();

          if (pointType === "POSTAMAT") {
            postamatMinKopecks =
              postamatMinKopecks === null
                ? totalKopecks
                : Math.min(postamatMinKopecks, totalKopecks);
          } else {
            cashdeskMinKopecks =
              cashdeskMinKopecks === null
                ? totalKopecks
                : Math.min(cashdeskMinKopecks, totalKopecks);
          }
        }
      }

      const fromCity = resolveRussianCity(req.fromCity);
      const eta = estimateTransitDays(calculateDistanceKm(fromCity, toCity), "standard");
      const liveTariffs: DeliveryTariff[] = [];

      if (postamatMinKopecks !== null) {
        liveTariffs.push({
          providerCode: "fivepost",
          providerName: META.shortName,
          tariffCode: "fivepost_postamat",
          tariffName: "5Post — Постамат «Пятёрочка» / «Перекрёсток»",
          mode: "postamat",
          priceKopecks: postamatMinKopecks,
          basePriceKopecks: postamatMinKopecks,
          freeFromKopecks: null,
          etaMinDays: eta.minDays,
          etaMaxDays: eta.maxDays + 1,
          codSupported: true,
          fittingSupported: false,
          maxWeightGrams: 15_000,
        });
      }

      if (cashdeskMinKopecks !== null) {
        liveTariffs.push({
          providerCode: "fivepost",
          providerName: META.shortName,
          tariffCode: "fivepost_cashdesk",
          tariffName: "5Post — Касса магазина «Пятёрочка»",
          mode: "pvz",
          priceKopecks: cashdeskMinKopecks,
          basePriceKopecks: cashdeskMinKopecks,
          freeFromKopecks: null,
          etaMinDays: eta.minDays,
          etaMaxDays: eta.maxDays + 1,
          codSupported: true,
          fittingSupported: false,
          maxWeightGrams: 15_000,
        });
      }

      if (liveTariffs.length > 0) {
        return applyMerchantPricingRules(liveTariffs, config, req.subtotalKopecks, req.mode);
      }
    } catch {
      // Fallback below
    }

    return buildSandboxTariffs(req, config);
  }

  async listPickupPoints(
    req: CarrierPvzRequest,
    config: CarrierAdapterConfig,
  ): Promise<PickupPoint[]> {
    if (
      config.isSandbox ||
      !hasNonEmptyCredentials(config.credentials, ["apiKey"])
    ) {
      return generateSandboxPickupPoints("fivepost", req.city, {
        search: req.search,
        mode: req.mode,
      });
    }

    const jwt = await getFivePostJwt(config);
    const city = resolveRussianCity(req.city);

    const data = await fetchCarrierJson(
      META.shortName,
      `${FIVEPOST_API_BASE}/api/v1/pickuppoints/query`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwt}`,
        },
        body: JSON.stringify({
          pageSize: 100,
          pageNumber: 0,
          city: city.name,
        }),
      },
    );

    const points: PickupPoint[] = [];
    if (isRecord(data)) {
      const content = readArray(data, "content");
      for (const raw of content) {
        if (!isRecord(raw)) continue;
        const id = readString(raw, "id");
        const mdmCode = readString(raw, "mdmCode") ?? id;
        const addressObj = isRecord(raw["address"]) ? raw["address"] : null;
        if (!id || !mdmCode) continue;

        const pointType = (readString(raw, "type") ?? "POSTAMAT").toUpperCase();
        const isPostamat = pointType === "POSTAMAT";
        const fullAddress =
          readString(raw, "fullAddress") ??
          (addressObj
            ? `г. ${readString(addressObj, "city") ?? city.name}, ${readString(addressObj, "street") ?? ""} ${readString(addressObj, "house") ?? ""}`.trim()
            : `г. ${city.name}`);

        points.push({
          id: `fivepost_${id}`,
          providerCode: "fivepost",
          code: mdmCode,
          name: readString(raw, "name") ?? `5Post ${isPostamat ? "Постамат" : "Касса"} ${mdmCode}`,
          city: (addressObj ? readString(addressObj, "city") : undefined) ?? city.name,
          cityCode: city.code,
          address: fullAddress,
          lat: (addressObj ? readNumber(addressObj, "lat") : undefined) ?? city.lat,
          lng: (addressObj ? readNumber(addressObj, "lng") : undefined) ?? city.lng,
          workHours: "Ежедневно 08:00–22:00",
          phone: readString(raw, "phone"),
          maxWeightGrams: readNumber(raw, "cellLimitsWeight") ?? 15_000,
          hasFittingRoom: false,
          acceptsCard: readBoolean(raw, "cardAllowed") ?? true,
          acceptsCash: readBoolean(raw, "cashAllowed") ?? !isPostamat,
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
        providerCode: "fivepost" as const,
        providerName: META.shortName,
        tariffCode: "fivepost_postamat",
        tariffName: "5Post — Постамат «Пятёрочка» / «Перекрёсток»",
        mode: req.mode,
        priceKopecks: 19_900,
        basePriceKopecks: 19_900,
        freeFromKopecks: null,
        etaMinDays: 2,
        etaMaxDays: 4,
        codSupported: true,
        fittingSupported: false,
        maxWeightGrams: 15_000,
      };

    if (
      !config.isSandbox &&
      hasNonEmptyCredentials(config.credentials, ["apiKey"])
    ) {
      const jwt = await getFivePostJwt(config);
      const payload = {
        partnerOrders: [
          {
            senderOrderId: req.orderNumber,
            clientOrderId: req.orderNumber,
            clientName: req.recipientName,
            clientPhone: req.recipientPhone,
            clientEmail: req.recipientEmail,
            receiverLocation: req.pvzCode ?? "",
            senderLocation: config.senderCity,
            cost: {
              deliveryCost: Number((chosenTariff.priceKopecks / 100).toFixed(2)),
              deliveryCostCurrency: "RUB",
              paymentValue: Number((req.codAmountKopecks / 100).toFixed(2)),
              paymentCurrency: "RUB",
              price: Number((req.declaredValueKopecks / 100).toFixed(2)),
              priceCurrency: "RUB",
              paymentType: req.codAmountKopecks > 0 ? "CARD" : "PREPAYMENT",
            },
            cargoes: [
              {
                senderCargoId: `${req.orderNumber}-1`,
                height: req.heightMm,
                length: req.lengthMm,
                width: req.widthMm,
                weight: req.weightGrams,
                price: Number((req.declaredValueKopecks / 100).toFixed(2)),
                currency: "RUB",
                productValues: req.items.map((item) => ({
                  name: item.title,
                  value: item.quantity,
                  price: Number((item.unitPriceKopecks / 100).toFixed(2)),
                  currency: "RUB",
                  vendorCode: item.sku,
                })),
              },
            ],
          },
        ],
      };

      const data = await fetchCarrierJson(
        META.shortName,
        `${FIVEPOST_API_BASE}/api/v3/orders`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${jwt}`,
          },
          body: JSON.stringify(payload),
        },
      );

      const first = Array.isArray(data) ? data[0] : data;
      if (isRecord(first)) {
        const orderId = readString(first, "orderId") ?? `5p_${req.orderNumber}`;
        const cargoes = readArray(first, "cargoes");
        const firstCargo = cargoes[0];
        const barcode = isRecord(firstCargo)
          ? readString(firstCargo, "barcode")
          : undefined;
        const trackingNumber = barcode ?? generateTrackingCode("5P-", req.orderNumber);

        return {
          trackingNumber,
          externalShipmentId: orderId,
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
            description: `Заказ зарегистрирован в 5Post (штрихкод ${trackingNumber})`,
          },
        };
      }
    }

    const trackingNumber = generateTrackingCode("5P-", req.orderNumber);
    return {
      trackingNumber,
      externalShipmentId: `5p_sbx_${trackingNumber}`,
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
        description: `Заказ создан в 5Post (песочница), штрихкод ${trackingNumber}`,
      },
    };
  }

  async cancelShipment(externalId: string, config: CarrierAdapterConfig): Promise<void> {
    if (
      config.isSandbox ||
      !hasNonEmptyCredentials(config.credentials, ["apiKey"])
    ) {
      return;
    }

    const jwt = await getFivePostJwt(config);
    await fetchCarrierJson(
      META.shortName,
      `${FIVEPOST_API_BASE}/api/v1/orders/${encodeURIComponent(externalId)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${jwt}` },
      },
    );
  }

  parseWebhook(payload: unknown): ParsedCarrierWebhookEvent | null {
    if (!isRecord(payload)) {
      return null;
    }

    const orderId = readString(payload, "orderId") ?? readString(payload, "external_id");
    const trackingNumber =
      readString(payload, "barcode") ??
      readString(payload, "tracking_number") ??
      orderId;
    const rawStatus =
      readString(payload, "executionStatus") ??
      readString(payload, "status");

    if (!rawStatus || (!orderId && !trackingNumber)) {
      return null;
    }

    return {
      trackingNumber,
      externalShipmentId: orderId,
      status: mapFivePostStatus(rawStatus),
      location: readString(payload, "city") ?? "Распределительный центр 5Post",
      description: readString(payload, "description") ?? `5Post: ${rawStatus}`,
    };
  }
}
