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
  generateRussianPostRpo,
  generateSandboxPickupPoints,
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

const RUSSIAN_POST_BASE = "https://otpravka-api.pochta.ru";
const META = DELIVERY_PROVIDERS_CATALOG.russian_post;

function buildRussianPostHeaders(config: CarrierAdapterConfig): Record<string, string> {
  const accessToken = config.credentials["accessToken"]?.trim() ?? "";
  const authKey = config.credentials["authKey"]?.trim() ?? "";
  const formattedBasic = authKey.toLowerCase().startsWith("basic ")
    ? authKey
    : `Basic ${authKey}`;
  return {
    "Content-Type": "application/json;charset=UTF-8",
    Accept: "application/json;charset=UTF-8",
    Authorization: `AccessToken ${accessToken}`,
    "X-User-Authorization": formattedBasic,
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
  const distKopecks = Math.round(distanceKm * 4.2);

  const parcelEta = estimateTransitDays(distanceKm, "economy");
  const class1Eta = estimateTransitDays(distanceKm, "standard");
  const emsEta = estimateTransitDays(distanceKm, "express");

  const parcelPrice = roundPriceKopecks(22_000 + Math.round(weightKg * 3_500) + distKopecks);
  const class1Price = roundPriceKopecks(
    29_500 + Math.round(weightKg * 5_200) + Math.round(distKopecks * 1.15),
  );
  const emsPrice = roundPriceKopecks(
    52_000 + Math.round(weightKg * 6_400) + Math.round(distKopecks * 1.4),
  );

  const raw: DeliveryTariff[] = [
    {
      providerCode: "russian_post",
      providerName: META.shortName,
      tariffCode: "ONLINE_PARCEL",
      tariffName: "Почта России — Посылка стандарт (отделение)",
      mode: "post_office",
      priceKopecks: parcelPrice,
      basePriceKopecks: parcelPrice,
      freeFromKopecks: null,
      etaMinDays: parcelEta.minDays,
      etaMaxDays: parcelEta.maxDays,
      codSupported: true,
      fittingSupported: false,
      maxWeightGrams: 20_000,
      description: "Доставка в любое почтовое отделение по всей России с треком РПО",
    },
    {
      providerCode: "russian_post",
      providerName: META.shortName,
      tariffCode: "PARCEL_CLASS_1",
      tariffName: "Почта России — Посылка 1 класса (ускоренная)",
      mode: "post_office",
      priceKopecks: class1Price,
      basePriceKopecks: class1Price,
      freeFromKopecks: null,
      etaMinDays: class1Eta.minDays,
      etaMaxDays: class1Eta.maxDays,
      codSupported: true,
      fittingSupported: false,
      maxWeightGrams: 5_000,
      description: "Ускоренная авиапересылка до почтового отделения (до 5 кг)",
    },
    {
      providerCode: "russian_post",
      providerName: META.shortName,
      tariffCode: "EMS",
      tariffName: "Почта России — EMS курьер до двери",
      mode: "courier",
      priceKopecks: emsPrice,
      basePriceKopecks: emsPrice,
      freeFromKopecks: null,
      etaMinDays: emsEta.minDays,
      etaMaxDays: emsEta.maxDays + 1,
      codSupported: true,
      fittingSupported: false,
      maxWeightGrams: 31_500,
      description: "Экспресс-доставка курьером EMS по всей территории РФ",
    },
  ];

  const eligible = raw.filter((t) => req.weightGrams <= t.maxWeightGrams);
  return applyMerchantPricingRules(eligible, config, req.subtotalKopecks, req.mode);
}

function mapRussianPostStatus(operType: string, operAttr?: string): ShipmentStatus {
  const combined = `${operType} ${operAttr ?? ""}`.toLowerCase();
  if (combined.includes("вручен") || combined.includes("delivered")) {
    return "delivered";
  }
  if (combined.includes("прибыло в место вручения") || combined.includes("ожидает адресата") || combined.includes("arrived")) {
    return "arrived_at_pvz";
  }
  if (combined.includes("курьер") || combined.includes("out_for_delivery")) {
    return "out_for_delivery";
  }
  if (combined.includes("возврат") || combined.includes("returned")) {
    return "returned";
  }
  if (combined.includes("отмен") || combined.includes("cancelled")) {
    return "cancelled";
  }
  if (combined.includes("присвоен трек") || combined.includes("created")) {
    return "created";
  }
  if (combined.includes("принято в отделении") || combined.includes("awaiting_pickup")) {
    return "awaiting_pickup";
  }
  return "in_transit";
}

function resolveMailType(mode: DeliveryMode, tariffCode?: string | null): string {
  if (tariffCode === "ONLINE_PARCEL" || tariffCode === "PARCEL_CLASS_1" || tariffCode === "EMS") {
    return tariffCode;
  }
  return mode === "courier" ? "EMS" : "ONLINE_PARCEL";
}

export class RussianPostAdapter implements DeliveryProviderAdapter {
  readonly providerCode = "russian_post" as const;

  async calculateTariffs(
    req: CarrierQuoteRequest,
    config: CarrierAdapterConfig,
  ): Promise<DeliveryTariff[]> {
    if (
      config.isSandbox ||
      !hasNonEmptyCredentials(config.credentials, ["accessToken", "authKey"])
    ) {
      return buildSandboxTariffs(req, config);
    }

    const fromCity = resolveRussianCity(req.fromCity);
    const toCity = resolveRussianCity(req.toCity);
    const headers = buildRussianPostHeaders(config);

    const queries: Array<{
      mailType: "ONLINE_PARCEL" | "PARCEL_CLASS_1" | "EMS";
      name: string;
      mode: DeliveryMode;
      maxWeightGrams: number;
    }> = [
      {
        mailType: "ONLINE_PARCEL",
        name: "Почта России — Посылка онлайн (отделение)",
        mode: "post_office",
        maxWeightGrams: 20_000,
      },
      {
        mailType: "PARCEL_CLASS_1",
        name: "Почта России — Посылка 1 класса",
        mode: "post_office",
        maxWeightGrams: 5_000,
      },
      {
        mailType: "EMS",
        name: "Почта России — EMS курьер",
        mode: "courier",
        maxWeightGrams: 31_500,
      },
    ];

    const tariffs: DeliveryTariff[] = [];

    for (const q of queries) {
      if (req.weightGrams > q.maxWeightGrams) continue;

      const body = {
        "index-from": `${fromCity.postalPrefix}000`,
        "index-to": `${toCity.postalPrefix}000`,
        "mail-category": "ORDINARY",
        "mail-type": q.mailType,
        mass: Math.max(50, Math.round(req.weightGrams)),
        dimension: {
          height: Math.max(1, Math.ceil(req.heightMm / 10)),
          length: Math.max(1, Math.ceil(req.lengthMm / 10)),
          width: Math.max(1, Math.ceil(req.widthMm / 10)),
        },
        "declared-value": req.subtotalKopecks,
      };

      try {
        const data = await fetchCarrierJson(
          META.shortName,
          `${RUSSIAN_POST_BASE}/1.0/tariff`,
          {
            method: "POST",
            headers,
            body: JSON.stringify(body),
          },
        );
        if (isRecord(data)) {
          // Otpravka API returns total-rate and total-vat in kopecks
          const totalRate = readNumber(data, "total-rate");
          const totalVat = readNumber(data, "total-vat") ?? 0;
          const deliveryTime = isRecord(data["delivery-time"])
            ? data["delivery-time"]
            : null;
          const minDays = (deliveryTime ? readNumber(deliveryTime, "min-days") : undefined) ?? 3;
          const maxDays = (deliveryTime ? readNumber(deliveryTime, "max-days") : undefined) ?? minDays + 3;

          if (totalRate !== undefined) {
            const totalKopecks = Math.max(0, Math.round(totalRate + totalVat));
            tariffs.push({
              providerCode: "russian_post",
              providerName: META.shortName,
              tariffCode: q.mailType,
              tariffName: q.name,
              mode: q.mode,
              priceKopecks: totalKopecks,
              basePriceKopecks: totalKopecks,
              freeFromKopecks: null,
              etaMinDays: Math.max(1, Math.round(minDays)),
              etaMaxDays: Math.max(1, Math.round(maxDays)),
              codSupported: true,
              fittingSupported: false,
              maxWeightGrams: q.maxWeightGrams,
            });
          }
        }
      } catch {
        // Continue trying remaining tariffs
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
      !hasNonEmptyCredentials(config.credentials, ["accessToken", "authKey"])
    ) {
      return generateSandboxPickupPoints("russian_post", req.city, {
        search: req.search,
        mode: req.mode,
      });
    }

    const city = resolveRussianCity(req.city);
    const headers = buildRussianPostHeaders(config);
    const url = `${RUSSIAN_POST_BASE}/postoffice/1.0/nearby?latitude=${city.lat}&longitude=${city.lng}&top=25&filter=ALL`;

    const data = await fetchCarrierJson(META.shortName, url, {
      method: "GET",
      headers,
    });

    const list = Array.isArray(data) ? data : [];
    const points: PickupPoint[] = [];

    for (const raw of list) {
      if (!isRecord(raw)) continue;
      const postalCode = readString(raw, "postal-code");
      if (!postalCode) continue;
      const addressSource = readString(raw, "address-source") ?? `г. ${city.name}`;

      points.push({
        id: `rpost_${postalCode}`,
        providerCode: "russian_post",
        code: postalCode,
        name: `Отделение Почты России ${postalCode}`,
        city: readString(raw, "settlement") ?? city.name,
        cityCode: city.code,
        address: `${postalCode}, ${addressSource}`,
        lat: readNumber(raw, "latitude") ?? city.lat,
        lng: readNumber(raw, "longitude") ?? city.lng,
        workHours: "Пн–Пт 09:00–20:00, Сб 09:00–18:00",
        phone: "+7 (800) 100-00-00",
        maxWeightGrams: 20_000,
        hasFittingRoom: false,
        acceptsCard: true,
        acceptsCash: true,
        type: "post_office",
      });
    }

    return filterPickupPoints(points, req.search, req.mode);
  }

  async createShipment(
    req: CarrierCreateShipmentRequest,
    config: CarrierAdapterConfig,
  ): Promise<CarrierShipmentResult> {
    const fromCity = resolveRussianCity(req.fromCity);
    const toCity = resolveRussianCity(req.toCity);
    const mailType = resolveMailType(req.mode, req.tariffCode);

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
      quotes.find((q) => q.tariffCode === mailType) ??
      quotes[0] ?? {
        providerCode: "russian_post" as const,
        providerName: META.shortName,
        tariffCode: mailType,
        tariffName:
          mailType === "EMS"
            ? "Почта России — EMS курьер"
            : "Почта России — Посылка стандарт (отделение)",
        mode: req.mode,
        priceKopecks: 26_000,
        basePriceKopecks: 26_000,
        freeFromKopecks: null,
        etaMinDays: 3,
        etaMaxDays: 6,
        codSupported: true,
        fittingSupported: false,
        maxWeightGrams: 20_000,
      };

    if (
      !config.isSandbox &&
      hasNonEmptyCredentials(config.credentials, ["accessToken", "authKey"])
    ) {
      const headers = buildRussianPostHeaders(config);
      const indexTo =
        req.pvzCode && /^\d{6}$/.test(req.pvzCode)
          ? Number(req.pvzCode)
          : Number(`${toCity.postalPrefix}000`);

      const backlogItem = {
        "order-num": req.orderNumber,
        "mail-type": mailType,
        "mail-category":
          req.codAmountKopecks > 0 ? "WITH_DECLARED_VALUE_AND_CASH_ON_DELIVERY" : "ORDINARY",
        "index-to": indexTo,
        "mail-direct": 643,
        mass: Math.max(50, Math.round(req.weightGrams)),
        "insr-value": req.declaredValueKopecks,
        payment: req.codAmountKopecks,
        "recipient-name": req.recipientName,
        "tel-address": Number(req.recipientPhone.replace(/\D/g, "")) || undefined,
        "place-to": toCity.name,
        "region-to": toCity.region,
        "street-to": req.pvzAddress ?? req.toAddress,
        "postoffice-code": `${fromCity.postalPrefix}000`,
      };

      const data = await fetchCarrierJson(
        META.shortName,
        `${RUSSIAN_POST_BASE}/1.0/user/backlog`,
        {
          method: "PUT",
          headers,
          body: JSON.stringify([backlogItem]),
        },
      );

      if (isRecord(data)) {
        const resultIds = readArray(data, "result-ids");
        const firstId = resultIds[0];
        const externalId =
          firstId !== undefined ? String(firstId) : `rp_${req.orderNumber}`;
        const rpo =
          readString(data, "barcode") ??
          generateRussianPostRpo(fromCity, req.orderNumber);

        return {
          trackingNumber: rpo,
          externalShipmentId: externalId,
          tariffCode: chosenTariff.tariffCode,
          tariffName: chosenTariff.tariffName,
          deliveryCostKopecks: chosenTariff.priceKopecks,
          estimatedDeliveryAt: addDaysFromNow(chosenTariff.etaMaxDays),
          labelUrl:
            firstId !== undefined
              ? `${RUSSIAN_POST_BASE}/1.0/forms/${externalId}/f7pdf`
              : null,
          pvzCode: req.pvzCode ?? String(indexTo),
          pvzAddress: req.pvzAddress ?? req.toAddress,
          initialTrackingEvent: {
            timestamp: new Date().toISOString(),
            status: "created",
            location: fromCity.name,
            description: `Отправлению присвоен трек-номер Почты России (РПО ${rpo})`,
          },
        };
      }
    }

    const rpo = generateRussianPostRpo(fromCity, req.orderNumber);
    return {
      trackingNumber: rpo,
      externalShipmentId: `rpost_sbx_${rpo}`,
      tariffCode: chosenTariff.tariffCode,
      tariffName: chosenTariff.tariffName,
      deliveryCostKopecks: chosenTariff.priceKopecks,
      estimatedDeliveryAt: addDaysFromNow(chosenTariff.etaMaxDays),
      labelUrl: null,
      pvzCode: req.pvzCode ?? `${toCity.postalPrefix}000`,
      pvzAddress: req.pvzAddress ?? null,
      initialTrackingEvent: {
        timestamp: new Date().toISOString(),
        status: "created",
        location: fromCity.name,
        description: `Присвоен трек-номер РПО Почты России ${rpo} (песочница)`,
      },
    };
  }

  async cancelShipment(externalId: string, config: CarrierAdapterConfig): Promise<void> {
    if (
      config.isSandbox ||
      !hasNonEmptyCredentials(config.credentials, ["accessToken", "authKey"])
    ) {
      return;
    }

    const numericId = Number(externalId);
    if (!Number.isInteger(numericId)) {
      return;
    }

    await fetchCarrierJson(META.shortName, `${RUSSIAN_POST_BASE}/1.0/backlog`, {
      method: "DELETE",
      headers: buildRussianPostHeaders(config),
      body: JSON.stringify([numericId]),
    });
  }

  parseWebhook(payload: unknown): ParsedCarrierWebhookEvent | null {
    if (!isRecord(payload)) {
      return null;
    }

    const barcode =
      readString(payload, "barcode") ??
      readString(payload, "rpo") ??
      readString(payload, "tracking_number");
    const externalShipmentId = readString(payload, "id") ?? readString(payload, "external_id");
    const operType =
      readString(payload, "operTypeName") ??
      readString(payload, "oper_type") ??
      readString(payload, "status");
    const operAttr = readString(payload, "operAttrName") ?? readString(payload, "oper_attr");

    if (!operType || (!barcode && !externalShipmentId)) {
      return null;
    }

    const location =
      readString(payload, "addressOper") ??
      readString(payload, "city") ??
      "Сортировочный центр Почты России";
    const description = operAttr
      ? `Почта России: ${operType} — ${operAttr}`
      : `Почта России: ${operType}`;

    return {
      trackingNumber: barcode,
      externalShipmentId,
      status: mapRussianPostStatus(operType, operAttr),
      location,
      description,
    };
  }
}
