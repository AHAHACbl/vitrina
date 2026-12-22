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
  isSameCity,
  resolveRussianCity,
  roundPriceKopecks,
} from "../sandbox-data.js";
import {
  fetchCarrierJson,
  hasNonEmptyCredentials,
  isRecord,
  readArray,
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

const YANDEX_DELIVERY_BASE = "https://b2b-authproxy.taxi.yandex.net";
const META = DELIVERY_PROVIDERS_CATALOG.yandex_delivery;

function buildYandexHeaders(config: CarrierAdapterConfig): Record<string, string> {
  const token = config.credentials["oauthToken"]?.trim() ?? "";
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
    "Accept-Language": "ru",
  };
}

function buildSandboxTariffs(
  req: CarrierQuoteRequest,
  config: CarrierAdapterConfig,
): DeliveryTariff[] {
  const fromCity = resolveRussianCity(req.fromCity);
  const toCity = resolveRussianCity(req.toCity);
  const distanceKm = calculateDistanceKm(fromCity, toCity);
  const sameCity = isSameCity(fromCity.name, toCity.name);
  const billableGrams = calculateBillableWeightGrams(
    req.weightGrams,
    req.lengthMm,
    req.widthMm,
    req.heightMm,
  );
  const weightKg = Math.max(0.5, billableGrams / 1000);
  const distKopecks = Math.round(distanceKm * 5.8);

  const pvzEta = sameCity
    ? { minDays: 1, maxDays: 1 }
    : estimateTransitDays(distanceKm, "standard");
  const courierNddEta = sameCity
    ? { minDays: 1, maxDays: 1 }
    : estimateTransitDays(distanceKm, "express");

  const pvzPrice = roundPriceKopecks(19_900 + Math.round(weightKg * 3_500) + distKopecks);
  const courierNddPrice = roundPriceKopecks(
    32_900 + Math.round(weightKg * 4_600) + Math.round(distKopecks * 1.15),
  );

  const raw: DeliveryTariff[] = [
    {
      providerCode: "yandex_delivery",
      providerName: META.shortName,
      tariffCode: "yandex_pvz_ndd",
      tariffName: "Яндекс Доставка — ПВЗ Яндекс Маркета",
      mode: "pvz",
      priceKopecks: pvzPrice,
      basePriceKopecks: pvzPrice,
      freeFromKopecks: null,
      etaMinDays: pvzEta.minDays,
      etaMaxDays: pvzEta.maxDays,
      codSupported: true,
      fittingSupported: false,
      maxWeightGrams: 30_000,
      description: "Доставка в брендированные ПВЗ Яндекс Маркета на следующий день",
    },
    {
      providerCode: "yandex_delivery",
      providerName: META.shortName,
      tariffCode: "yandex_courier_ndd",
      tariffName: "Яндекс Доставка — Курьер на следующий день",
      mode: "courier",
      priceKopecks: courierNddPrice,
      basePriceKopecks: courierNddPrice,
      freeFromKopecks: null,
      etaMinDays: courierNddEta.minDays,
      etaMaxDays: courierNddEta.maxDays,
      codSupported: true,
      fittingSupported: false,
      maxWeightGrams: 30_000,
      description: "Курьерская доставка Яндекс с отслеживанием курьера на карте",
    },
  ];

  // Express same-day courier is available within the same city
  if (sameCity) {
    const expressPrice = roundPriceKopecks(46_900 + Math.round(weightKg * 5_500));
    raw.push({
      providerCode: "yandex_delivery",
      providerName: META.shortName,
      tariffCode: "yandex_courier_express",
      tariffName: "Яндекс Доставка — Экспресс-курьер (сегодня)",
      mode: "courier",
      priceKopecks: expressPrice,
      basePriceKopecks: expressPrice,
      freeFromKopecks: null,
      etaMinDays: 0,
      etaMaxDays: 0,
      codSupported: false,
      fittingSupported: false,
      maxWeightGrams: 20_000,
      description: "Срочная доставка курьером по городу в течение 2–4 часов",
    });
  }

  const eligible = raw.filter((t) => req.weightGrams <= t.maxWeightGrams);
  return applyMerchantPricingRules(eligible, config, req.subtotalKopecks, req.mode);
}

function mapYandexStatus(rawStatus: string): ShipmentStatus {
  const upper = rawStatus.trim().toUpperCase();
  if (upper.includes("DELIVERED_FINISH") || upper === "DELIVERY_DELIVERED" || upper === "DELIVERED") {
    return "delivered";
  }
  if (upper.includes("ARRIVED_PICKUP_POINT") || upper.includes("READY_FOR_PICKUP")) {
    return "arrived_at_pvz";
  }
  if (upper.includes("COURIER") || upper.includes("ON_THE_WAY_TO_RECIPIENT")) {
    return "out_for_delivery";
  }
  if (upper.includes("TRANSIT") || upper.includes("SORTING_CENTER") || upper.includes("TRANSPORTATION")) {
    return "in_transit";
  }
  if (upper.includes("RETURN")) {
    return "returned";
  }
  if (upper.includes("CANCEL")) {
    return "cancelled";
  }
  if (upper.includes("ERROR") || upper.includes("FAIL")) {
    return "failed";
  }
  if (upper.includes("CREATED") || upper.includes("DRAFT") || upper.includes("VALIDATING")) {
    return "created";
  }
  return "awaiting_pickup";
}

export class YandexDeliveryAdapter implements DeliveryProviderAdapter {
  readonly providerCode = "yandex_delivery" as const;

  async calculateTariffs(
    req: CarrierQuoteRequest,
    config: CarrierAdapterConfig,
  ): Promise<DeliveryTariff[]> {
    if (
      config.isSandbox ||
      !hasNonEmptyCredentials(config.credentials, ["oauthToken"])
    ) {
      return buildSandboxTariffs(req, config);
    }

    const fromCity = resolveRussianCity(req.fromCity);
    const toCity = resolveRussianCity(req.toCity);
    const headers = buildYandexHeaders(config);
    const stationId = config.credentials["platformStationId"]?.trim();
    const tariffs: DeliveryTariff[] = [];

    const modesToQuery: Array<{
      tariff: "self_pickup" | "time_interval";
      mode: "pvz" | "courier";
      code: string;
      name: string;
    }> = [
      {
        tariff: "self_pickup",
        mode: "pvz",
        code: "yandex_pvz_ndd",
        name: "Яндекс Доставка — ПВЗ Яндекс Маркета",
      },
      {
        tariff: "time_interval",
        mode: "courier",
        code: "yandex_courier_ndd",
        name: "Яндекс Доставка — Курьер до двери",
      },
    ];

    for (const item of modesToQuery) {
      const payload: Record<string, unknown> = {
        source: stationId
          ? { platform_station_id: stationId }
          : { address: `Россия, г. ${fromCity.name}` },
        destination: { address: `Россия, г. ${toCity.name}` },
        tariff: item.tariff,
        total_weight: Math.max(100, Math.round(req.weightGrams)),
        total_assessed_price: req.subtotalKopecks,
        places: [
          {
            physical_dims: {
              dx: Math.max(1, Math.ceil(req.lengthMm / 10)),
              dy: Math.max(1, Math.ceil(req.widthMm / 10)),
              dz: Math.max(1, Math.ceil(req.heightMm / 10)),
              weight_gross: Math.max(100, Math.round(req.weightGrams)),
            },
          },
        ],
      };

      try {
        const data = await fetchCarrierJson(
          META.shortName,
          `${YANDEX_DELIVERY_BASE}/api/b2b/platform/pricing-calculator`,
          {
            method: "POST",
            headers,
            body: JSON.stringify(payload),
          },
        );
        if (isRecord(data)) {
          const pricingTotal = readString(data, "pricing_total");
          const numericPrice = pricingTotal
            ? Number(pricingTotal.replace(/[^\d.,]/g, "").replace(",", "."))
            : readNumber(data, "pricing");
          const deliveryDays = readNumber(data, "delivery_days") ?? 2;

          if (numericPrice !== undefined && Number.isFinite(numericPrice)) {
            const priceKopecks = Math.max(0, Math.round(numericPrice * 100));
            tariffs.push({
              providerCode: "yandex_delivery",
              providerName: META.shortName,
              tariffCode: item.code,
              tariffName: item.name,
              mode: item.mode,
              priceKopecks,
              basePriceKopecks: priceKopecks,
              freeFromKopecks: null,
              etaMinDays: Math.max(1, Math.round(deliveryDays)),
              etaMaxDays: Math.max(1, Math.round(deliveryDays) + 1),
              codSupported: true,
              fittingSupported: false,
              maxWeightGrams: 30_000,
            });
          }
        }
      } catch {
        // Continue trying the other Yandex tariff mode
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
      !hasNonEmptyCredentials(config.credentials, ["oauthToken"])
    ) {
      return generateSandboxPickupPoints("yandex_delivery", req.city, {
        search: req.search,
        mode: req.mode,
      });
    }

    const city = resolveRussianCity(req.city);
    const headers = buildYandexHeaders(config);

    const data = await fetchCarrierJson(
      META.shortName,
      `${YANDEX_DELIVERY_BASE}/api/b2b/platform/pickup-points/list`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          type: "pickup_point",
          latitude: { from: city.lat - 0.25, to: city.lat + 0.25 },
          longitude: { from: city.lng - 0.35, to: city.lng + 0.35 },
          available_for_dropoff: false,
        }),
      },
    );

    const points: PickupPoint[] = [];
    if (isRecord(data)) {
      const list = readArray(data, "points");
      for (const raw of list) {
        if (!isRecord(raw)) continue;
        const id = readString(raw, "id");
        const addressObj = isRecord(raw["address"]) ? raw["address"] : null;
        const pos = isRecord(raw["position"]) ? raw["position"] : null;
        if (!id || !addressObj) continue;

        const fullAddress =
          readString(addressObj, "full_address") ??
          `${readString(addressObj, "street") ?? ""}, ${readString(addressObj, "house") ?? ""}`.trim();
        const paymentMethods = readArray(raw, "payment_methods").filter(
          (m): m is string => typeof m === "string",
        );

        points.push({
          id: `yandex_${id}`,
          providerCode: "yandex_delivery",
          code: id,
          name: readString(raw, "name") ?? `ПВЗ Яндекс Маркета`,
          city: readString(addressObj, "locality") ?? city.name,
          cityCode: city.code,
          address: fullAddress || `г. ${city.name}`,
          lat: (pos ? readNumber(pos, "latitude") : undefined) ?? city.lat,
          lng: (pos ? readNumber(pos, "longitude") : undefined) ?? city.lng,
          workHours: "Ежедневно 09:00–21:00",
          phone: readString(raw, "contact_phone"),
          maxWeightGrams: 30_000,
          hasFittingRoom: false,
          acceptsCard: paymentMethods.length === 0 || paymentMethods.includes("card_on_receipt"),
          acceptsCash: paymentMethods.includes("cash_on_receipt"),
          type: "pvz",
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
        providerCode: "yandex_delivery" as const,
        providerName: META.shortName,
        tariffCode: req.mode === "courier" ? "yandex_courier_ndd" : "yandex_pvz_ndd",
        tariffName:
          req.mode === "courier"
            ? "Яндекс Доставка — Курьер"
            : "Яндекс Доставка — ПВЗ Яндекс Маркета",
        mode: req.mode,
        priceKopecks: 24_900,
        basePriceKopecks: 24_900,
        freeFromKopecks: null,
        etaMinDays: 1,
        etaMaxDays: 2,
        codSupported: true,
        fittingSupported: false,
        maxWeightGrams: 30_000,
      };

    if (
      !config.isSandbox &&
      hasNonEmptyCredentials(config.credentials, ["oauthToken"])
    ) {
      const headers = buildYandexHeaders(config);
      const stationId = config.credentials["platformStationId"]?.trim() ?? "station-default";

      const payload = {
        info: {
          operator_request_id: req.orderNumber,
          comment: `Заказ Витрины ${req.orderNumber}`,
        },
        source: {
          platform_station: { platform_id: stationId },
        },
        destination:
          req.mode === "pvz" && req.pvzCode
            ? {
                type: "platform_station",
                platform_station: { platform_id: req.pvzCode },
              }
            : {
                type: "custom_location",
                custom_location: {
                  details: { full_address: `г. ${req.toCity}, ${req.toAddress}` },
                },
              },
        recipient_info: {
          first_name: req.recipientName,
          phone: req.recipientPhone,
          email: req.recipientEmail,
        },
        billing_info: {
          payment_method: req.codAmountKopecks > 0 ? "card_on_receipt" : "already_paid",
          delivery_cost: chosenTariff.priceKopecks,
        },
        items: req.items.map((item) => ({
          count: item.quantity,
          name: item.title,
          article: item.sku,
          billing_details: {
            unit_price: item.unitPriceKopecks,
            assessed_unit_price: item.unitPriceKopecks,
          },
          physical_dims: {
            weight_gross: Math.max(50, item.weightGrams),
          },
          place_barcode: `${req.orderNumber}-BOX-1`,
        })),
        places: [
          {
            barcode: `${req.orderNumber}-BOX-1`,
            physical_dims: {
              dx: Math.max(1, Math.ceil(req.lengthMm / 10)),
              dy: Math.max(1, Math.ceil(req.widthMm / 10)),
              dz: Math.max(1, Math.ceil(req.heightMm / 10)),
              weight_gross: Math.max(100, req.weightGrams),
            },
          },
        ],
      };

      const data = await fetchCarrierJson(
        META.shortName,
        `${YANDEX_DELIVERY_BASE}/api/b2b/platform/offers/create`,
        {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        },
      );

      if (isRecord(data)) {
        const offers = readArray(data, "offers");
        const firstOffer = offers[0];
        const offerId = isRecord(firstOffer)
          ? readString(firstOffer, "offer_id")
          : readString(data, "request_id");
        const externalId = offerId ?? `yd_${req.orderNumber}`;
        const trackingNumber = readString(data, "request_id") ?? generateTrackingCode("YD-", req.orderNumber);

        return {
          trackingNumber,
          externalShipmentId: externalId,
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
            description: `Заявка создана в Яндекс Доставке (${trackingNumber})`,
          },
        };
      }
    }

    const trackingNumber = generateTrackingCode("YD-", req.orderNumber);
    return {
      trackingNumber,
      externalShipmentId: `yd_sbx_${trackingNumber}`,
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
        description: `Заявка создана в Яндекс Доставке (песочница), номер ${trackingNumber}`,
      },
    };
  }

  async cancelShipment(externalId: string, config: CarrierAdapterConfig): Promise<void> {
    if (
      config.isSandbox ||
      !hasNonEmptyCredentials(config.credentials, ["oauthToken"])
    ) {
      return;
    }

    await fetchCarrierJson(
      META.shortName,
      `${YANDEX_DELIVERY_BASE}/api/b2b/platform/request/cancel`,
      {
        method: "POST",
        headers: buildYandexHeaders(config),
        body: JSON.stringify({ request_id: externalId }),
      },
    );
  }

  parseWebhook(payload: unknown): ParsedCarrierWebhookEvent | null {
    if (!isRecord(payload)) {
      return null;
    }

    const requestId = readString(payload, "request_id") ?? readString(payload, "external_id");
    const trackingNumber = readString(payload, "tracking_number") ?? requestId;
    const rawStatus = readString(payload, "status") ?? readString(payload, "state");

    if (!rawStatus || (!requestId && !trackingNumber)) {
      return null;
    }

    return {
      trackingNumber,
      externalShipmentId: requestId,
      status: mapYandexStatus(rawStatus),
      location: readString(payload, "city") ?? readString(payload, "station_name") ?? "Сортировочный центр Яндекс",
      description: readString(payload, "description") ?? `Яндекс Доставка: ${rawStatus}`,
    };
  }
}
