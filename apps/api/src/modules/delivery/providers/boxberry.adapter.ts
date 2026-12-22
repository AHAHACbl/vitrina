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

const BOXBERRY_API_URL = "https://api.boxberry.ru/json.php";
const META = DELIVERY_PROVIDERS_CATALOG.boxberry;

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
  const distKopecks = Math.round(distanceKm * 5.6);

  const pvzEta = estimateTransitDays(distanceKm, "standard");
  const courierEta = estimateTransitDays(distanceKm, "standard");

  const pvzPrice = roundPriceKopecks(21_000 + Math.round(weightKg * 3_600) + distKopecks);
  const courierPrice = roundPriceKopecks(
    34_000 + Math.round(weightKg * 4_400) + Math.round(distKopecks * 1.08),
  );

  const raw: DeliveryTariff[] = [
    {
      providerCode: "boxberry",
      providerName: META.shortName,
      tariffCode: "boxberry_pvz",
      tariffName: "Boxberry — Отделение (ПВЗ)",
      mode: "pvz",
      priceKopecks: pvzPrice,
      basePriceKopecks: pvzPrice,
      freeFromKopecks: null,
      etaMinDays: pvzEta.minDays,
      etaMaxDays: pvzEta.maxDays,
      codSupported: true,
      fittingSupported: false,
      maxWeightGrams: 15_000,
      description: "Выгодная доставка в отделения Boxberry для посылок до 15 кг",
    },
    {
      providerCode: "boxberry",
      providerName: META.shortName,
      tariffCode: "boxberry_courier",
      tariffName: "Boxberry — Курьерская доставка",
      mode: "courier",
      priceKopecks: courierPrice,
      basePriceKopecks: courierPrice,
      freeFromKopecks: null,
      etaMinDays: courierEta.minDays,
      etaMaxDays: courierEta.maxDays + 1,
      codSupported: true,
      fittingSupported: false,
      maxWeightGrams: 15_000,
      description: "Курьерская доставка Boxberry до двери получателя",
    },
  ];

  const eligible = raw.filter((t) => req.weightGrams <= t.maxWeightGrams);
  return applyMerchantPricingRules(eligible, config, req.subtotalKopecks, req.mode);
}

function mapBoxberryStatus(rawStatus: string): ShipmentStatus {
  const lower = rawStatus.trim().toLowerCase();
  if (lower.includes("выдан") || lower === "delivered" || lower === "issued") {
    return "delivered";
  }
  if (lower.includes("поступил в пункт") || lower.includes("доступен к получению") || lower === "arrived") {
    return "arrived_at_pvz";
  }
  if (lower.includes("курьер") || lower === "out_for_delivery") {
    return "out_for_delivery";
  }
  if (lower.includes("в пути") || lower.includes("отправлен") || lower.includes("сортировк") || lower === "in_transit") {
    return "in_transit";
  }
  if (lower.includes("возврат") || lower === "returned") {
    return "returned";
  }
  if (lower.includes("отмен") || lower === "cancelled") {
    return "cancelled";
  }
  if (lower.includes("принят к доставке") || lower === "awaiting_pickup") {
    return "awaiting_pickup";
  }
  return "created";
}

export class BoxberryAdapter implements DeliveryProviderAdapter {
  readonly providerCode = "boxberry" as const;

  async calculateTariffs(
    req: CarrierQuoteRequest,
    config: CarrierAdapterConfig,
  ): Promise<DeliveryTariff[]> {
    if (
      config.isSandbox ||
      !hasNonEmptyCredentials(config.credentials, ["apiToken"])
    ) {
      return buildSandboxTariffs(req, config);
    }

    const token = config.credentials["apiToken"]?.trim() ?? "";
    const toCity = resolveRussianCity(req.toCity);
    const points = await this.listPickupPoints({ city: toCity.name }, config);
    const targetPoint = points[0];

    if (!targetPoint) {
      return buildSandboxTariffs(req, config);
    }

    const params = new URLSearchParams({
      token,
      method: "DeliveryCosts",
      weight: String(Math.max(100, Math.round(req.weightGrams))),
      target: targetPoint.code,
      ordersum: String(Math.round(req.subtotalKopecks / 100)),
      paysum: "0",
      height: String(Math.max(1, Math.ceil(req.heightMm / 10))),
      width: String(Math.max(1, Math.ceil(req.widthMm / 10))),
      depth: String(Math.max(1, Math.ceil(req.lengthMm / 10))),
      zip: `${toCity.postalPrefix}000`,
    });

    const data = await fetchCarrierJson(
      META.shortName,
      `${BOXBERRY_API_URL}?${params.toString()}`,
      { method: "GET" },
    );

    const tariffs: DeliveryTariff[] = [];
    if (isRecord(data) && !readString(data, "err")) {
      const priceRub = readNumber(data, "price");
      const deliveryPeriod = Math.max(1, Math.round(readNumber(data, "delivery_period") ?? 3));

      if (priceRub !== undefined) {
        const pvzKopecks = Math.max(0, Math.round(priceRub * 100));
        tariffs.push({
          providerCode: "boxberry",
          providerName: META.shortName,
          tariffCode: "boxberry_pvz",
          tariffName: "Boxberry — Отделение (ПВЗ)",
          mode: "pvz",
          priceKopecks: pvzKopecks,
          basePriceKopecks: pvzKopecks,
          freeFromKopecks: null,
          etaMinDays: deliveryPeriod,
          etaMaxDays: deliveryPeriod + 1,
          codSupported: true,
          fittingSupported: false,
          maxWeightGrams: 15_000,
        });

        const courierKopecks = pvzKopecks + 13_000;
        tariffs.push({
          providerCode: "boxberry",
          providerName: META.shortName,
          tariffCode: "boxberry_courier",
          tariffName: "Boxberry — Курьерская доставка",
          mode: "courier",
          priceKopecks: courierKopecks,
          basePriceKopecks: courierKopecks,
          freeFromKopecks: null,
          etaMinDays: deliveryPeriod,
          etaMaxDays: deliveryPeriod + 2,
          codSupported: true,
          fittingSupported: false,
          maxWeightGrams: 15_000,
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
      !hasNonEmptyCredentials(config.credentials, ["apiToken"])
    ) {
      return generateSandboxPickupPoints("boxberry", req.city, {
        search: req.search,
        mode: req.mode,
      });
    }

    const token = config.credentials["apiToken"]?.trim() ?? "";
    const city = resolveRussianCity(req.city);
    const params = new URLSearchParams({
      token,
      method: "ListPoints",
      prepaid: "1",
      CountryCode: "643",
    });

    const data = await fetchCarrierJson(
      META.shortName,
      `${BOXBERRY_API_URL}?${params.toString()}`,
      { method: "GET" },
    );

    const list = Array.isArray(data) ? data : [];
    const points: PickupPoint[] = [];
    const targetCityLower = city.name.toLowerCase();

    for (const raw of list) {
      if (!isRecord(raw)) continue;
      const cityName = readString(raw, "CityName") ?? "";
      if (cityName.toLowerCase() !== targetCityLower) {
        continue;
      }

      const code = readString(raw, "Code");
      const address = readString(raw, "Address");
      if (!code || !address) continue;

      const gps = readString(raw, "GPS") ?? "";
      const gpsParts = gps.split(",");
      const lat = gpsParts[0] ? Number(gpsParts[0].trim()) : city.lat;
      const lng = gpsParts[1] ? Number(gpsParts[1].trim()) : city.lng;
      const loadLimitKg = readNumber(raw, "LoadLimit") ?? 15;

      points.push({
        id: `boxberry_${code}`,
        providerCode: "boxberry",
        code,
        name: readString(raw, "Name") ?? `Отделение Boxberry ${code}`,
        city: cityName,
        cityCode: city.code,
        address,
        lat: Number.isFinite(lat) ? lat : city.lat,
        lng: Number.isFinite(lng) ? lng : city.lng,
        workHours: readString(raw, "WorkShedule") ?? "Пн–Вс 10:00–20:00",
        phone: readString(raw, "Phone"),
        maxWeightGrams: Math.round(loadLimitKg * 1000),
        hasFittingRoom: false,
        acceptsCard: readBoolean(raw, "Acquiring") ?? true,
        acceptsCash: !(readBoolean(raw, "OnlyPrepaidOrders") ?? false),
        type: "pvz",
      });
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
        providerCode: "boxberry" as const,
        providerName: META.shortName,
        tariffCode: req.mode === "courier" ? "boxberry_courier" : "boxberry_pvz",
        tariffName:
          req.mode === "courier"
            ? "Boxberry — Курьерская доставка"
            : "Boxberry — Отделение (ПВЗ)",
        mode: req.mode,
        priceKopecks: 24_000,
        basePriceKopecks: 24_000,
        freeFromKopecks: null,
        etaMinDays: 2,
        etaMaxDays: 4,
        codSupported: true,
        fittingSupported: false,
        maxWeightGrams: 15_000,
      };

    if (
      !config.isSandbox &&
      hasNonEmptyCredentials(config.credentials, ["apiToken"])
    ) {
      const token = config.credentials["apiToken"]?.trim() ?? "";
      const toCity = resolveRussianCity(req.toCity);
      const sdata = {
        order_id: req.orderNumber,
        price: Number((req.declaredValueKopecks / 100).toFixed(2)),
        payment_sum: Number((req.codAmountKopecks / 100).toFixed(2)),
        delivery_sum: Number((chosenTariff.priceKopecks / 100).toFixed(2)),
        vid: req.mode === "courier" ? 2 : 1,
        shop: {
          name: req.pvzCode ?? "",
          name1: config.senderCity,
        },
        customer: {
          fio: req.recipientName,
          phone: req.recipientPhone,
          email: req.recipientEmail,
        },
        kurdost:
          req.mode === "courier"
            ? {
                index: `${toCity.postalPrefix}000`,
                citi: toCity.name,
                addressp: req.toAddress,
              }
            : undefined,
        items: req.items.map((item) => ({
          id: item.sku,
          name: item.title,
          UnitName: "шт.",
          price: Number((item.unitPriceKopecks / 100).toFixed(2)),
          quantity: item.quantity,
        })),
        weights: {
          weight: Math.max(100, Math.round(req.weightGrams)),
          x: Math.max(1, Math.ceil(req.lengthMm / 10)),
          y: Math.max(1, Math.ceil(req.widthMm / 10)),
          z: Math.max(1, Math.ceil(req.heightMm / 10)),
        },
      };

      const form = new URLSearchParams({
        token,
        method: "ParselCreate",
        sdata: JSON.stringify(sdata),
      });

      const data = await fetchCarrierJson(META.shortName, BOXBERRY_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
      });

      if (isRecord(data) && !readString(data, "err")) {
        const track = readString(data, "track") ?? generateTrackingCode("BB-", req.orderNumber);
        return {
          trackingNumber: track,
          externalShipmentId: track,
          tariffCode: chosenTariff.tariffCode,
          tariffName: chosenTariff.tariffName,
          deliveryCostKopecks: chosenTariff.priceKopecks,
          estimatedDeliveryAt: addDaysFromNow(chosenTariff.etaMaxDays),
          labelUrl: readString(data, "label") ?? null,
          pvzCode: req.pvzCode ?? null,
          pvzAddress: req.pvzAddress ?? null,
          initialTrackingEvent: {
            timestamp: new Date().toISOString(),
            status: "created",
            location: req.fromCity,
            description: `Посылка зарегистрирована в Boxberry (трек ${track})`,
          },
        };
      }
    }

    const trackingNumber = generateTrackingCode("BB-", req.orderNumber);
    return {
      trackingNumber,
      externalShipmentId: `bb_sbx_${trackingNumber}`,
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
        description: `Заказ оформлен в Boxberry (песочница), трек-номер ${trackingNumber}`,
      },
    };
  }

  async cancelShipment(externalId: string, config: CarrierAdapterConfig): Promise<void> {
    if (
      config.isSandbox ||
      !hasNonEmptyCredentials(config.credentials, ["apiToken"])
    ) {
      return;
    }

    const token = config.credentials["apiToken"]?.trim() ?? "";
    const params = new URLSearchParams({
      token,
      method: "ParselDel",
      ImId: externalId,
    });
    await fetchCarrierJson(META.shortName, `${BOXBERRY_API_URL}?${params.toString()}`, {
      method: "GET",
    });
  }

  parseWebhook(payload: unknown): ParsedCarrierWebhookEvent | null {
    if (!isRecord(payload)) {
      return null;
    }
    const trackingNumber =
      readString(payload, "track") ??
      readString(payload, "tracking_number") ??
      readString(payload, "im_id");
    const externalShipmentId = readString(payload, "im_id") ?? trackingNumber;
    const rawStatus =
      readString(payload, "status_name") ??
      readString(payload, "status") ??
      readString(payload, "Name");

    if (!rawStatus || (!trackingNumber && !externalShipmentId)) {
      return null;
    }

    return {
      trackingNumber,
      externalShipmentId,
      status: mapBoxberryStatus(rawStatus),
      location: readString(payload, "city") ?? "Терминал Boxberry",
      description: `Boxberry: ${rawStatus}`,
    };
  }
}
