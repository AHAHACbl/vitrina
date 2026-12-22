import {
  DELIVERY_PROVIDER_CODES,
  type DeliveryProviderCode,
} from "@vitrina/shared";
import { BoxberryAdapter } from "./providers/boxberry.adapter.js";
import { CdekAdapter } from "./providers/cdek.adapter.js";
import { CustomPickupAdapter } from "./providers/custom-pickup.adapter.js";
import { FivePostAdapter } from "./providers/fivepost.adapter.js";
import { OzonDeliveryAdapter } from "./providers/ozon-delivery.adapter.js";
import { RussianPostAdapter } from "./providers/russian-post.adapter.js";
import { YandexDeliveryAdapter } from "./providers/yandex-delivery.adapter.js";
import type { DeliveryProviderAdapter } from "./types.js";

const ADAPTER_MAP: Readonly<Record<DeliveryProviderCode, DeliveryProviderAdapter>> = {
  ozon_delivery: new OzonDeliveryAdapter(),
  cdek: new CdekAdapter(),
  yandex_delivery: new YandexDeliveryAdapter(),
  boxberry: new BoxberryAdapter(),
  fivepost: new FivePostAdapter(),
  russian_post: new RussianPostAdapter(),
  custom_pickup: new CustomPickupAdapter(),
};

export function hasDeliveryAdapter(code: string): code is DeliveryProviderCode {
  return (DELIVERY_PROVIDER_CODES as readonly string[]).includes(code);
}

export function getDeliveryAdapter(
  providerCode: DeliveryProviderCode,
): DeliveryProviderAdapter {
  return ADAPTER_MAP[providerCode];
}

export function getAllDeliveryAdapters(): readonly DeliveryProviderAdapter[] {
  return DELIVERY_PROVIDER_CODES.map((code) => ADAPTER_MAP[code]);
}
