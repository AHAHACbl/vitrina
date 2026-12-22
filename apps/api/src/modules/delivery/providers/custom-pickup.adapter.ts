import {
  DELIVERY_PROVIDERS_CATALOG,
  type DeliveryTariff,
  type PickupPoint,
} from "@vitrina/shared";
import {
  addDaysFromNow,
  applyMerchantPricingRules,
  filterPickupPoints,
  generateTrackingCode,
  isSameCity,
  resolveRussianCity,
} from "../sandbox-data.js";
import type {
  CarrierAdapterConfig,
  CarrierCreateShipmentRequest,
  CarrierPvzRequest,
  CarrierQuoteRequest,
  CarrierShipmentResult,
  DeliveryProviderAdapter,
} from "../types.js";

const META = DELIVERY_PROVIDERS_CATALOG.custom_pickup;

function resolvePickupMeta(config: CarrierAdapterConfig): {
  cityName: string;
  address: string;
  hours: string;
  storeName: string;
  phone: string | undefined;
} {
  const cityName = config.senderCity || config.storeCity || "Москва";
  const storeName = config.storeName ?? "Магазин";
  const address =
    config.settings.pickupAddress?.trim() ||
    config.senderAddress?.trim() ||
    `г. ${cityName}, шоурум «${storeName}» (центральный пункт самовывоза)`;
  const hours =
    config.settings.pickupHours?.trim() || "Ежедневно 10:00–21:00";
  const phone = config.storePhone ?? undefined;

  return { cityName, address, hours, storeName, phone };
}

export class CustomPickupAdapter implements DeliveryProviderAdapter {
  readonly providerCode = "custom_pickup" as const;

  async calculateTariffs(
    req: CarrierQuoteRequest,
    config: CarrierAdapterConfig,
  ): Promise<DeliveryTariff[]> {
    const pickup = resolvePickupMeta(config);
    const matchesCity = isSameCity(pickup.cityName, req.toCity);

    // Show pickup automatically for the store's city, or when merchant explicitly selects custom_pickup
    if (!matchesCity && !req.explicitProvider) {
      return [];
    }

    const tariff: DeliveryTariff = {
      providerCode: "custom_pickup",
      providerName: META.shortName,
      tariffCode: "store_pickup",
      tariffName: `Самовывоз — ${pickup.storeName}`,
      mode: "pickup",
      priceKopecks: 0,
      basePriceKopecks: 0,
      freeFromKopecks: 0,
      etaMinDays: 0,
      etaMaxDays: 0,
      codSupported: true,
      fittingSupported: true,
      maxWeightGrams: 100_000,
      description: `${pickup.address} • ${pickup.hours}. Примерка и оплата при получении.`,
    };

    return applyMerchantPricingRules([tariff], config, req.subtotalKopecks, req.mode);
  }

  async listPickupPoints(
    req: CarrierPvzRequest,
    config: CarrierAdapterConfig,
  ): Promise<PickupPoint[]> {
    const pickup = resolvePickupMeta(config);
    const matchesCity = isSameCity(pickup.cityName, req.city);

    if (!matchesCity && !req.explicitProvider) {
      return [];
    }

    const city = resolveRussianCity(pickup.cityName);
    const point: PickupPoint = {
      id: `pickup_${config.storeId.slice(0, 8)}`,
      providerCode: "custom_pickup",
      code: "SHOWROOM-1",
      name: `Шоурум «${pickup.storeName}» — Самовывоз`,
      city: city.name,
      cityCode: city.code,
      address: pickup.address,
      lat: city.lat,
      lng: city.lng,
      workHours: pickup.hours,
      phone: pickup.phone,
      maxWeightGrams: 100_000,
      hasFittingRoom: true,
      acceptsCard: true,
      acceptsCash: true,
      type: "store",
    };

    return filterPickupPoints([point], req.search, req.mode);
  }

  async createShipment(
    req: CarrierCreateShipmentRequest,
    config: CarrierAdapterConfig,
  ): Promise<CarrierShipmentResult> {
    const pickup = resolvePickupMeta(config);
    const trackingNumber = generateTrackingCode("PKP-", req.orderNumber);

    return {
      trackingNumber,
      externalShipmentId: `pickup_${trackingNumber}`,
      tariffCode: "store_pickup",
      tariffName: `Самовывоз — ${pickup.storeName}`,
      deliveryCostKopecks: 0,
      estimatedDeliveryAt: addDaysFromNow(config.etaOffsetDays),
      labelUrl: null,
      pvzCode: req.pvzCode ?? "SHOWROOM-1",
      pvzAddress: req.pvzAddress ?? pickup.address,
      initialTrackingEvent: {
        timestamp: new Date().toISOString(),
        status: "created",
        location: pickup.cityName,
        description: `Заказ готов к выдаче в шоуруме по адресу: ${pickup.address} (${pickup.hours})`,
      },
    };
  }
}
