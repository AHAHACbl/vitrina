import {
  and,
  deliveryProviderConfigs,
  desc,
  eq,
  getDb,
  orderItems,
  orders,
  shipments,
  stores,
  type DeliveryConfigSettingsJson,
  type DeliveryProviderConfigRow,
  type OrderRow,
  type ShipmentRow,
  type ShipmentTrackingEventJson,
  type StoreRow,
} from "@vitrina/db";
import {
  decryptJson,
  DELIVERY_PROVIDER_CODES,
  DELIVERY_PROVIDER_LIST,
  DELIVERY_PROVIDERS_CATALOG,
  encryptJson,
  maskSecret,
  SHIPMENT_STATUS_LABELS_RU,
  shipmentStatusSchema,
  type DeliveryMode,
  type DeliveryProviderCode,
  type DeliveryProviderMeta,
  type DeliveryTariff,
  type PickupPoint,
  type ShipmentStatus,
} from "@vitrina/shared";
import { recordAuditLog } from "../../lib/auth.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { dispatchStoreWebhooks } from "../../lib/webhooks.js";
import { renderShipmentLabelHtml } from "./label-generator.js";
import { getDeliveryAdapter } from "./registry.js";
import { resolveRussianCity } from "./sandbox-data.js";
import {
  isRecord,
  readString,
  type CarrierAdapterConfig,
  type CarrierCredentials,
} from "./types.js";

export { renderShipmentLabelHtml };

// ============================================================================
// Public Service Interfaces (Frozen Signatures)
// ============================================================================

export interface CalculateQuotesInput {
  storeId: string;
  toCity: string;
  weightGrams: number;
  lengthMm?: number;
  widthMm?: number;
  heightMm?: number;
  subtotalKopecks: number;
  providerCode?: DeliveryProviderCode;
  mode?: DeliveryMode;
}

export interface CalculateQuotesOutput {
  fromCity: string;
  toCity: string;
  weightGrams: number;
  tariffs: DeliveryTariff[];
}

export interface ListPickupPointsInput {
  storeId: string;
  city: string;
  providerCode?: DeliveryProviderCode;
  search?: string;
  mode?: DeliveryMode;
}

export interface CreateShipmentForOrderInput {
  storeId: string;
  orderId: string;
  providerCode?: DeliveryProviderCode;
  mode?: DeliveryMode;
  tariffCode?: string;
  pvzCode?: string;
  pvzAddress?: string;
  weightGrams?: number;
  actorUserId?: string | null;
  actorEmail?: string | null;
  ipAddress?: string | null;
}

export interface MergedDeliveryProviderView {
  providerCode: DeliveryProviderCode;
  displayName: string;
  isEnabled: boolean;
  isSandbox: boolean;
  hasCredentials: boolean;
  credentialsMask: string | null;
  maskedCredentials: Record<string, string>;
  senderCity: string;
  senderAddress: string | null;
  freeShippingFromKopecks: number | null;
  handlingFeeKopecks: number;
  etaOffsetDays: number;
  settings: DeliveryConfigSettingsJson;
  meta: DeliveryProviderMeta;
  updatedAt: Date | null;
}

export interface UpsertDeliveryProviderParams {
  storeId: string;
  providerCode: DeliveryProviderCode;
  displayName?: string;
  isEnabled: boolean;
  isSandbox: boolean;
  credentials?: Record<string, string>;
  senderCity: string;
  senderAddress?: string | null;
  freeShippingFromKopecks?: number | null;
  handlingFeeKopecks: number;
  etaOffsetDays: number;
  settings: DeliveryConfigSettingsJson;
  actorUserId?: string | null;
  actorEmail?: string | null;
  ipAddress?: string | null;
}

export interface StoreShipmentListItem extends ShipmentRow {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  orderTotalKopecks: number;
  paymentProvider: OrderRow["paymentProvider"];
  paymentStatus: OrderRow["paymentStatus"];
  statusLabel: string;
  providerName: string;
}

export interface AdvanceShipmentStatusInput {
  storeId: string;
  shipmentId: string;
  targetStatus?: ShipmentStatus;
  location?: string;
  description?: string;
  actorUserId?: string | null;
  actorEmail?: string | null;
  ipAddress?: string | null;
}

export interface AdvanceShipmentStatusResult {
  shipment: ShipmentRow;
  previousStatus: ShipmentStatus;
  newStatus: ShipmentStatus;
}

export interface ProcessWebhookResult {
  processed: boolean;
  shipmentId?: string;
  trackingNumber?: string;
  status?: ShipmentStatus;
  reason?: string;
}

// ============================================================================
// Internal Helpers
// ============================================================================

function safeDecryptCredentials(encrypted: string | null | undefined): CarrierCredentials {
  if (!encrypted || encrypted.trim().length === 0) {
    return {};
  }
  try {
    const parsed = decryptJson<unknown>(encrypted);
    if (!isRecord(parsed)) {
      return {};
    }
    const clean: CarrierCredentials = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string" && value.trim().length > 0) {
        clean[key] = value.trim();
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function buildMaskedCredentials(
  credentials: CarrierCredentials,
): { maskedMap: Record<string, string>; summaryMask: string | null } {
  const maskedMap: Record<string, string> = {};
  const summaryParts: string[] = [];

  for (const [key, value] of Object.entries(credentials)) {
    const trimmed = value.trim();
    if (!trimmed) continue;
    const masked = maskSecret(trimmed);
    maskedMap[key] = masked;
    summaryParts.push(`${key}: ${masked}`);
  }

  return {
    maskedMap,
    summaryMask: summaryParts.length > 0 ? summaryParts.join(", ").slice(0, 120) : null,
  };
}

function buildAdapterConfig(
  store: StoreRow,
  providerCode: DeliveryProviderCode,
  row?: DeliveryProviderConfigRow,
): CarrierAdapterConfig {
  const credentials = safeDecryptCredentials(row?.encryptedCredentials);
  const storeFreeThreshold =
    typeof store.settings?.freeShippingThresholdKopecks === "number"
      ? store.settings.freeShippingThresholdKopecks
      : null;

  const freeShippingFromKopecks =
    row?.freeShippingFromKopecks !== undefined && row.freeShippingFromKopecks !== null
      ? row.freeShippingFromKopecks
      : storeFreeThreshold;

  return {
    storeId: store.id,
    providerCode,
    isSandbox: row ? row.isSandbox : providerCode !== "custom_pickup",
    credentials,
    senderCity: row?.senderCity || store.city || "Москва",
    senderAddress: row?.senderAddress ?? store.legalAddress ?? null,
    freeShippingFromKopecks,
    handlingFeeKopecks: row?.handlingFeeKopecks ?? 0,
    etaOffsetDays: row?.etaOffsetDays ?? 0,
    settings: row?.settings ?? {},
    storeName: store.name,
    storePhone: store.contactPhone,
    storeCity: store.city,
  };
}

function buildMergedProviderView(
  store: StoreRow,
  meta: DeliveryProviderMeta,
  row?: DeliveryProviderConfigRow,
): MergedDeliveryProviderView {
  const credentials = safeDecryptCredentials(row?.encryptedCredentials);
  const { maskedMap, summaryMask } = buildMaskedCredentials(credentials);

  return {
    providerCode: meta.code,
    displayName: row?.displayName || meta.shortName,
    isEnabled: row?.isEnabled ?? false,
    isSandbox: row ? row.isSandbox : meta.supportsSandbox,
    hasCredentials: Object.keys(credentials).length > 0,
    credentialsMask: row?.credentialsMask ?? summaryMask,
    maskedCredentials: maskedMap,
    senderCity: row?.senderCity || store.city || "Москва",
    senderAddress: row?.senderAddress ?? null,
    freeShippingFromKopecks: row?.freeShippingFromKopecks ?? null,
    handlingFeeKopecks: row?.handlingFeeKopecks ?? 0,
    etaOffsetDays: row?.etaOffsetDays ?? 0,
    settings: row?.settings ?? { enabledModes: [...meta.supportedModes] },
    meta,
    updatedAt: row?.updatedAt ?? null,
  };
}

async function loadStoreOrThrow(storeId: string): Promise<StoreRow> {
  const db = await getDb();
  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }
  return store;
}

function estimateParcelDimensions(weightGrams: number): {
  lengthMm: number;
  widthMm: number;
  heightMm: number;
} {
  if (weightGrams <= 500) {
    return { lengthMm: 220, widthMm: 160, heightMm: 60 };
  }
  if (weightGrams <= 2_000) {
    return { lengthMm: 300, widthMm: 220, heightMm: 120 };
  }
  if (weightGrams <= 5_000) {
    return { lengthMm: 400, widthMm: 300, heightMm: 200 };
  }
  return { lengthMm: 500, widthMm: 400, heightMm: 300 };
}

// ============================================================================
// Core Exported Service Functions
// ============================================================================

export async function calculateDeliveryQuotes(
  input: CalculateQuotesInput,
): Promise<CalculateQuotesOutput> {
  const store = await loadStoreOrThrow(input.storeId);
  const db = await getDb();

  const configRows = await db
    .select()
    .from(deliveryProviderConfigs)
    .where(eq(deliveryProviderConfigs.storeId, store.id));

  const configByCode = new Map<DeliveryProviderCode, DeliveryProviderConfigRow>();
  for (const row of configRows) {
    configByCode.set(row.providerCode, row);
  }

  let targetProviders: DeliveryProviderCode[];
  if (input.providerCode) {
    targetProviders = [input.providerCode];
  } else {
    const enabled = configRows
      .filter((r) => r.isEnabled)
      .map((r) => r.providerCode);
    targetProviders =
      enabled.length > 0 ? enabled : [...DELIVERY_PROVIDER_CODES];
  }

  const resolvedToCity = resolveRussianCity(input.toCity);
  const safeWeight = Math.max(50, Math.round(input.weightGrams || 500));
  const dims = estimateParcelDimensions(safeWeight);
  const lengthMm = input.lengthMm ?? dims.lengthMm;
  const widthMm = input.widthMm ?? dims.widthMm;
  const heightMm = input.heightMm ?? dims.heightMm;

  const primaryFromCity =
    (input.providerCode ? configByCode.get(input.providerCode)?.senderCity : undefined) ??
    configRows.find((r) => r.isEnabled)?.senderCity ??
    store.city ??
    "Москва";

  const results = await Promise.allSettled(
    targetProviders.map(async (providerCode) => {
      const adapter = getDeliveryAdapter(providerCode);
      const adapterConfig = buildAdapterConfig(
        store,
        providerCode,
        configByCode.get(providerCode),
      );
      return adapter.calculateTariffs(
        {
          fromCity: adapterConfig.senderCity,
          toCity: resolvedToCity.name,
          weightGrams: safeWeight,
          lengthMm,
          widthMm,
          heightMm,
          subtotalKopecks: Math.max(0, Math.round(input.subtotalKopecks)),
          mode: input.mode,
          explicitProvider: Boolean(input.providerCode),
        },
        adapterConfig,
      );
    }),
  );

  const tariffs: DeliveryTariff[] = [];
  for (const settled of results) {
    if (settled.status === "fulfilled") {
      tariffs.push(...settled.value);
    }
  }

  tariffs.sort((a, b) => {
    if (a.priceKopecks !== b.priceKopecks) {
      return a.priceKopecks - b.priceKopecks;
    }
    if (a.etaMinDays !== b.etaMinDays) {
      return a.etaMinDays - b.etaMinDays;
    }
    return a.providerCode.localeCompare(b.providerCode);
  });

  return {
    fromCity: primaryFromCity,
    toCity: resolvedToCity.name,
    weightGrams: safeWeight,
    tariffs,
  };
}

export async function listPickupPoints(
  params: ListPickupPointsInput,
): Promise<PickupPoint[]> {
  const store = await loadStoreOrThrow(params.storeId);
  const db = await getDb();

  const configRows = await db
    .select()
    .from(deliveryProviderConfigs)
    .where(eq(deliveryProviderConfigs.storeId, store.id));

  const configByCode = new Map<DeliveryProviderCode, DeliveryProviderConfigRow>();
  for (const row of configRows) {
    configByCode.set(row.providerCode, row);
  }

  let targetProviders: DeliveryProviderCode[];
  if (params.providerCode) {
    targetProviders = [params.providerCode];
  } else {
    const enabled = configRows
      .filter((r) => r.isEnabled)
      .map((r) => r.providerCode);
    targetProviders =
      enabled.length > 0 ? enabled : [...DELIVERY_PROVIDER_CODES];
  }

  const resolvedCity = resolveRussianCity(params.city || store.city || "Москва");

  const results = await Promise.allSettled(
    targetProviders.map(async (providerCode) => {
      const adapter = getDeliveryAdapter(providerCode);
      const adapterConfig = buildAdapterConfig(
        store,
        providerCode,
        configByCode.get(providerCode),
      );
      return adapter.listPickupPoints(
        {
          city: resolvedCity.name,
          search: params.search,
          mode: params.mode,
          explicitProvider: Boolean(params.providerCode),
        },
        adapterConfig,
      );
    }),
  );

  const points: PickupPoint[] = [];
  for (const settled of results) {
    if (settled.status === "fulfilled") {
      points.push(...settled.value);
    }
  }

  return points;
}

export async function listStoreDeliveryProviders(
  storeId: string,
): Promise<MergedDeliveryProviderView[]> {
  const store = await loadStoreOrThrow(storeId);
  const db = await getDb();

  const configRows = await db
    .select()
    .from(deliveryProviderConfigs)
    .where(eq(deliveryProviderConfigs.storeId, store.id));

  const byCode = new Map<DeliveryProviderCode, DeliveryProviderConfigRow>();
  for (const row of configRows) {
    byCode.set(row.providerCode, row);
  }

  return DELIVERY_PROVIDER_LIST.map((meta) =>
    buildMergedProviderView(store, meta, byCode.get(meta.code)),
  );
}

export async function upsertStoreDeliveryProvider(
  params: UpsertDeliveryProviderParams,
): Promise<MergedDeliveryProviderView> {
  const store = await loadStoreOrThrow(params.storeId);
  const db = await getDb();
  const meta = DELIVERY_PROVIDERS_CATALOG[params.providerCode];

  const [existing] = await db
    .select()
    .from(deliveryProviderConfigs)
    .where(
      and(
        eq(deliveryProviderConfigs.storeId, store.id),
        eq(deliveryProviderConfigs.providerCode, params.providerCode),
      ),
    )
    .limit(1);

  let encryptedCredentials = existing?.encryptedCredentials ?? null;
  let credentialsMask = existing?.credentialsMask ?? null;

  if (params.credentials !== undefined) {
    const existingDecrypted = safeDecryptCredentials(existing?.encryptedCredentials);
    const merged: CarrierCredentials = { ...existingDecrypted };

    for (const [key, rawValue] of Object.entries(params.credentials)) {
      const trimmed = rawValue.trim();
      // Preserve existing secret if client echoed back a masked placeholder
      if (trimmed.includes("••••")) {
        continue;
      }
      if (trimmed.length === 0) {
        delete merged[key];
      } else {
        merged[key] = trimmed;
      }
    }

    if (Object.keys(merged).length > 0) {
      encryptedCredentials = encryptJson(merged);
      credentialsMask = buildMaskedCredentials(merged).summaryMask;
    } else {
      encryptedCredentials = null;
      credentialsMask = null;
    }
  }

  const normalizedSettings: DeliveryConfigSettingsJson = {
    enabledModes:
      params.settings.enabledModes && params.settings.enabledModes.length > 0
        ? params.settings.enabledModes
        : [...meta.supportedModes],
    ...(params.settings.pickupAddress !== undefined
      ? { pickupAddress: params.settings.pickupAddress }
      : {}),
    ...(params.settings.pickupHours !== undefined
      ? { pickupHours: params.settings.pickupHours }
      : {}),
  };

  const displayName = params.displayName?.trim() || existing?.displayName || meta.shortName;
  const now = new Date();

  let savedRow: DeliveryProviderConfigRow;
  if (existing) {
    const [updated] = await db
      .update(deliveryProviderConfigs)
      .set({
        displayName,
        isEnabled: params.isEnabled,
        isSandbox: meta.supportsSandbox ? params.isSandbox : false,
        encryptedCredentials,
        credentialsMask,
        senderCity: params.senderCity.trim() || store.city || "Москва",
        senderAddress: params.senderAddress ?? null,
        freeShippingFromKopecks: params.freeShippingFromKopecks ?? null,
        handlingFeeKopecks: Math.max(0, Math.round(params.handlingFeeKopecks)),
        etaOffsetDays: Math.max(0, Math.round(params.etaOffsetDays)),
        settings: normalizedSettings,
        updatedAt: now,
      })
      .where(
        and(
          eq(deliveryProviderConfigs.id, existing.id),
          eq(deliveryProviderConfigs.storeId, store.id),
        ),
      )
      .returning();

    if (!updated) {
      throw new Error("Не удалось обновить настройки службы доставки.");
    }
    savedRow = updated;
  } else {
    const [inserted] = await db
      .insert(deliveryProviderConfigs)
      .values({
        storeId: store.id,
        providerCode: params.providerCode,
        displayName,
        isEnabled: params.isEnabled,
        isSandbox: meta.supportsSandbox ? params.isSandbox : false,
        encryptedCredentials,
        credentialsMask,
        senderCity: params.senderCity.trim() || store.city || "Москва",
        senderAddress: params.senderAddress ?? null,
        freeShippingFromKopecks: params.freeShippingFromKopecks ?? null,
        handlingFeeKopecks: Math.max(0, Math.round(params.handlingFeeKopecks)),
        etaOffsetDays: Math.max(0, Math.round(params.etaOffsetDays)),
        settings: normalizedSettings,
      })
      .returning();

    if (!inserted) {
      throw new Error("Не удалось сохранить настройки службы доставки.");
    }
    savedRow = inserted;
  }

  await recordAuditLog({
    storeId: store.id,
    actorUserId: params.actorUserId ?? null,
    actorEmail: params.actorEmail ?? null,
    action: "delivery_provider.updated",
    entityType: "delivery_provider_config",
    entityId: savedRow.id,
    metadata: {
      providerCode: params.providerCode,
      isEnabled: savedRow.isEnabled,
      isSandbox: savedRow.isSandbox,
      senderCity: savedRow.senderCity,
      credentialsUpdated: params.credentials !== undefined,
    },
    ipAddress: params.ipAddress ?? null,
  });

  return buildMergedProviderView(store, meta, savedRow);
}

export async function createShipmentForOrder(
  params: CreateShipmentForOrderInput,
): Promise<ShipmentRow> {
  const store = await loadStoreOrThrow(params.storeId);
  const db = await getDb();

  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, params.orderId), eq(orders.storeId, store.id)))
    .limit(1);

  if (!order) {
    throw notFound("Заказ не найден в этом магазине.");
  }

  if (order.status === "cancelled" || order.status === "refunded") {
    throw badRequest(
      "Нельзя создать отправление для отменённого или возвращённого заказа.",
    );
  }

  const items = await db
    .select()
    .from(orderItems)
    .where(and(eq(orderItems.orderId, order.id), eq(orderItems.storeId, store.id)));

  const computedItemsWeight = items.reduce(
    (sum, item) => sum + Math.max(50, item.weightGrams) * Math.max(1, item.quantity),
    0,
  );
  const weightGrams = Math.max(
    50,
    Math.round(params.weightGrams ?? (computedItemsWeight > 0 ? computedItemsWeight : 500)),
  );
  const dims = estimateParcelDimensions(weightGrams);

  const providerCode: DeliveryProviderCode = params.providerCode ?? order.deliveryProvider;
  const mode: DeliveryMode = params.mode ?? order.deliveryMode;
  const tariffCode = params.tariffCode ?? order.deliveryTariffCode ?? null;
  const pvzCode = params.pvzCode ?? order.deliveryPvzCode ?? null;
  const pvzAddress =
    params.pvzAddress ?? (pvzCode ? order.deliveryAddress : null);

  const [configRow] = await db
    .select()
    .from(deliveryProviderConfigs)
    .where(
      and(
        eq(deliveryProviderConfigs.storeId, store.id),
        eq(deliveryProviderConfigs.providerCode, providerCode),
      ),
    )
    .limit(1);

  const adapterConfig = buildAdapterConfig(store, providerCode, configRow);
  const adapter = getDeliveryAdapter(providerCode);

  const codAmountKopecks =
    order.paymentProvider === "cod" && order.paymentStatus !== "paid"
      ? order.totalKopecks
      : 0;

  const carrierResult = await adapter.createShipment(
    {
      orderId: order.id,
      orderNumber: order.orderNumber,
      fromCity: adapterConfig.senderCity,
      fromAddress: adapterConfig.senderAddress,
      toCity: order.deliveryCity,
      toAddress: order.deliveryAddress,
      mode,
      tariffCode,
      pvzCode,
      pvzAddress,
      weightGrams,
      lengthMm: dims.lengthMm,
      widthMm: dims.widthMm,
      heightMm: dims.heightMm,
      declaredValueKopecks: order.subtotalKopecks,
      codAmountKopecks,
      recipientName: order.customerName,
      recipientPhone: order.customerPhone,
      recipientEmail: order.customerEmail,
      senderName: store.legalName || store.name,
      senderPhone: store.contactPhone,
      items: items.map((item) => ({
        title: item.title,
        sku: item.sku,
        quantity: item.quantity,
        unitPriceKopecks: item.unitPriceKopecks,
        weightGrams: item.weightGrams,
      })),
    },
    adapterConfig,
  );

  const [inserted] = await db
    .insert(shipments)
    .values({
      storeId: store.id,
      orderId: order.id,
      providerCode,
      mode,
      status: "created",
      trackingNumber: carrierResult.trackingNumber,
      externalShipmentId: carrierResult.externalShipmentId,
      tariffCode: carrierResult.tariffCode,
      tariffName: carrierResult.tariffName,
      labelUrl: carrierResult.labelUrl ?? null,
      pvzCode: carrierResult.pvzCode ?? pvzCode,
      pvzAddress: carrierResult.pvzAddress ?? pvzAddress,
      recipientCity: order.deliveryCity,
      recipientAddress: order.deliveryAddress,
      weightGrams,
      deliveryCostKopecks: carrierResult.deliveryCostKopecks,
      estimatedDeliveryAt: carrierResult.estimatedDeliveryAt,
      trackingHistory: [carrierResult.initialTrackingEvent],
    })
    .returning();

  if (!inserted) {
    throw new Error("Не удалось сохранить отправление в базе данных.");
  }

  const labelHtml = renderShipmentLabelHtml({
    shipment: inserted,
    order,
    store,
  });
  const labelUrl =
    inserted.labelUrl || `/api/stores/${store.id}/shipments/${inserted.id}/label`;

  const [finalShipment] = await db
    .update(shipments)
    .set({
      labelHtml,
      labelUrl,
      updatedAt: new Date(),
    })
    .where(and(eq(shipments.id, inserted.id), eq(shipments.storeId, store.id)))
    .returning();

  const savedShipment = finalShipment ?? { ...inserted, labelHtml, labelUrl };

  if (order.status !== "delivered") {
    await db
      .update(orders)
      .set({
        status: "shipped",
        updatedAt: new Date(),
      })
      .where(and(eq(orders.id, order.id), eq(orders.storeId, store.id)));
  }

  await dispatchStoreWebhooks(store.id, "shipment.created", {
    shipmentId: savedShipment.id,
    orderId: order.id,
    orderNumber: order.orderNumber,
    providerCode: savedShipment.providerCode,
    mode: savedShipment.mode,
    trackingNumber: savedShipment.trackingNumber,
    status: savedShipment.status,
    labelUrl: savedShipment.labelUrl,
  });

  await recordAuditLog({
    storeId: store.id,
    actorUserId: params.actorUserId ?? null,
    actorEmail: params.actorEmail ?? null,
    action: "shipment.created",
    entityType: "shipment",
    entityId: savedShipment.id,
    metadata: {
      orderId: order.id,
      orderNumber: order.orderNumber,
      providerCode: savedShipment.providerCode,
      trackingNumber: savedShipment.trackingNumber,
      tariffCode: savedShipment.tariffCode,
    },
    ipAddress: params.ipAddress ?? null,
  });

  return savedShipment;
}

export async function listStoreShipments(
  storeId: string,
  filters: {
    orderId?: string;
    status?: ShipmentStatus;
    providerCode?: DeliveryProviderCode;
    search?: string;
  } = {},
): Promise<StoreShipmentListItem[]> {
  await loadStoreOrThrow(storeId);
  const db = await getDb();

  const conditions = [eq(shipments.storeId, storeId)];
  if (filters.orderId) {
    conditions.push(eq(shipments.orderId, filters.orderId));
  }
  if (filters.status) {
    conditions.push(eq(shipments.status, filters.status));
  }
  if (filters.providerCode) {
    conditions.push(eq(shipments.providerCode, filters.providerCode));
  }

  const rows = await db
    .select({
      shipment: shipments,
      orderNumber: orders.orderNumber,
      customerName: orders.customerName,
      customerPhone: orders.customerPhone,
      orderTotalKopecks: orders.totalKopecks,
      paymentProvider: orders.paymentProvider,
      paymentStatus: orders.paymentStatus,
    })
    .from(shipments)
    .innerJoin(
      orders,
      and(eq(shipments.orderId, orders.id), eq(orders.storeId, storeId)),
    )
    .where(and(...conditions))
    .orderBy(desc(shipments.createdAt));

  const query = filters.search?.trim().toLowerCase() ?? "";

  const mapped: StoreShipmentListItem[] = [];
  for (const row of rows) {
    const providerMeta = DELIVERY_PROVIDERS_CATALOG[row.shipment.providerCode];
    const item: StoreShipmentListItem = {
      ...row.shipment,
      orderNumber: row.orderNumber,
      customerName: row.customerName,
      customerPhone: row.customerPhone,
      orderTotalKopecks: row.orderTotalKopecks,
      paymentProvider: row.paymentProvider,
      paymentStatus: row.paymentStatus,
      statusLabel: SHIPMENT_STATUS_LABELS_RU[row.shipment.status],
      providerName: providerMeta.shortName,
    };

    if (query) {
      const hay = [
        item.trackingNumber,
        item.orderNumber,
        item.customerName,
        item.recipientCity,
        item.pvzCode ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(query)) {
        continue;
      }
    }

    mapped.push(item);
  }

  return mapped;
}

export async function getShipmentLabelHtml(
  storeId: string,
  shipmentId: string,
): Promise<{ html: string; trackingNumber: string }> {
  const store = await loadStoreOrThrow(storeId);
  const db = await getDb();

  const [shipment] = await db
    .select()
    .from(shipments)
    .where(and(eq(shipments.id, shipmentId), eq(shipments.storeId, store.id)))
    .limit(1);

  if (!shipment) {
    throw notFound("Отправление не найдено.");
  }

  if (shipment.labelHtml && shipment.labelHtml.trim().length > 0) {
    return {
      html: shipment.labelHtml,
      trackingNumber: shipment.trackingNumber,
    };
  }

  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, shipment.orderId), eq(orders.storeId, store.id)))
    .limit(1);

  if (!order) {
    throw notFound("Связанный заказ не найден.");
  }

  const html = renderShipmentLabelHtml({ shipment, order, store });
  await db
    .update(shipments)
    .set({ labelHtml: html, updatedAt: new Date() })
    .where(and(eq(shipments.id, shipment.id), eq(shipments.storeId, store.id)));

  return { html, trackingNumber: shipment.trackingNumber };
}

const STATUS_PROGRESSION: Readonly<Partial<Record<ShipmentStatus, ShipmentStatus>>> = {
  draft: "created",
  created: "awaiting_pickup",
  awaiting_pickup: "in_transit",
  in_transit: "arrived_at_pvz",
  arrived_at_pvz: "delivered",
  out_for_delivery: "delivered",
};

function buildTrackingEventCopy(
  status: ShipmentStatus,
  shipment: ShipmentRow,
  senderCity: string,
): { location: string; description: string } {
  const carrierName = DELIVERY_PROVIDERS_CATALOG[shipment.providerCode].shortName;
  switch (status) {
    case "created":
      return {
        location: senderCity,
        description: `Накладная ${shipment.trackingNumber} сформирована (${carrierName})`,
      };
    case "awaiting_pickup":
      return {
        location: senderCity,
        description: `Заказ собран и ожидает передачи перевозчику ${carrierName}`,
      };
    case "in_transit":
      return {
        location: `Магистральная сортировка → ${shipment.recipientCity}`,
        description: `Отправление передано в доставку ${carrierName} и следует в г. ${shipment.recipientCity}`,
      };
    case "arrived_at_pvz":
      return {
        location: shipment.recipientCity,
        description: shipment.pvzCode
          ? `Заказ прибыл в пункт выдачи ${shipment.pvzCode} и готов к получению`
          : `Отправление прибыло в терминал г. ${shipment.recipientCity}`,
      };
    case "out_for_delivery":
      return {
        location: shipment.recipientCity,
        description: `Заказ передан курьеру ${carrierName} для вручения`,
      };
    case "delivered":
      return {
        location: shipment.recipientCity,
        description: `Заказ успешно вручён получателю`,
      };
    case "returned":
      return {
        location: senderCity,
        description: `Отправление возвращено отправителю`,
      };
    case "cancelled":
      return {
        location: senderCity,
        description: `Отправление отменено`,
      };
    case "failed":
      return {
        location: shipment.recipientCity,
        description: `Возникла проблема при доставке отправления`,
      };
    default:
      return {
        location: shipment.recipientCity,
        description: `Статус обновлён: ${SHIPMENT_STATUS_LABELS_RU[status]}`,
      };
  }
}

async function applyShipmentStatusUpdate(params: {
  shipment: ShipmentRow;
  newStatus: ShipmentStatus;
  location: string;
  description: string;
  actorUserId?: string | null;
  actorEmail?: string | null;
  ipAddress?: string | null;
  source: "manual" | "webhook";
}): Promise<ShipmentRow> {
  const db = await getDb();
  const { shipment, newStatus, location, description } = params;
  const now = new Date();

  const newEvent: ShipmentTrackingEventJson = {
    timestamp: now.toISOString(),
    status: newStatus,
    location,
    description,
  };

  const nextHistory: ShipmentTrackingEventJson[] = [
    ...(Array.isArray(shipment.trackingHistory) ? shipment.trackingHistory : []),
    newEvent,
  ];

  const [updated] = await db
    .update(shipments)
    .set({
      status: newStatus,
      deliveredAt: newStatus === "delivered" ? now : shipment.deliveredAt,
      trackingHistory: nextHistory,
      updatedAt: now,
    })
    .where(
      and(eq(shipments.id, shipment.id), eq(shipments.storeId, shipment.storeId)),
    )
    .returning();

  const saved = updated ?? {
    ...shipment,
    status: newStatus,
    deliveredAt: newStatus === "delivered" ? now : shipment.deliveredAt,
    trackingHistory: nextHistory,
    updatedAt: now,
  };

  if (newStatus === "delivered") {
    await db
      .update(orders)
      .set({ status: "delivered", updatedAt: now })
      .where(
        and(eq(orders.id, shipment.orderId), eq(orders.storeId, shipment.storeId)),
      );

    await dispatchStoreWebhooks(shipment.storeId, "shipment.delivered", {
      shipmentId: saved.id,
      orderId: saved.orderId,
      providerCode: saved.providerCode,
      trackingNumber: saved.trackingNumber,
      deliveredAt: now.toISOString(),
    });

    await dispatchStoreWebhooks(shipment.storeId, "order.status_changed", {
      orderId: saved.orderId,
      status: "delivered",
      shipmentId: saved.id,
      trackingNumber: saved.trackingNumber,
    });
  }

  await recordAuditLog({
    storeId: shipment.storeId,
    actorUserId: params.actorUserId ?? null,
    actorEmail: params.actorEmail ?? null,
    action:
      params.source === "webhook"
        ? "shipment.webhook_updated"
        : "shipment.status_advanced",
    entityType: "shipment",
    entityId: saved.id,
    metadata: {
      previousStatus: shipment.status,
      newStatus,
      trackingNumber: saved.trackingNumber,
      location,
      source: params.source,
    },
    ipAddress: params.ipAddress ?? null,
  });

  return saved;
}

export async function advanceShipmentStatus(
  params: AdvanceShipmentStatusInput,
): Promise<AdvanceShipmentStatusResult> {
  const store = await loadStoreOrThrow(params.storeId);
  const db = await getDb();

  const [shipment] = await db
    .select()
    .from(shipments)
    .where(
      and(eq(shipments.id, params.shipmentId), eq(shipments.storeId, store.id)),
    )
    .limit(1);

  if (!shipment) {
    throw notFound("Отправление не найдено.");
  }

  const previousStatus = shipment.status;
  const nextStatus = params.targetStatus ?? STATUS_PROGRESSION[previousStatus];

  if (!nextStatus) {
    throw badRequest(
      `Отправление в статусе «${SHIPMENT_STATUS_LABELS_RU[previousStatus]}» уже завершено и не может быть продвинуто автоматически.`,
    );
  }

  if (nextStatus === "cancelled" && shipment.externalShipmentId) {
    const [configRow] = await db
      .select()
      .from(deliveryProviderConfigs)
      .where(
        and(
          eq(deliveryProviderConfigs.storeId, store.id),
          eq(deliveryProviderConfigs.providerCode, shipment.providerCode),
        ),
      )
      .limit(1);

    const adapter = getDeliveryAdapter(shipment.providerCode);
    if (adapter.cancelShipment) {
      const adapterConfig = buildAdapterConfig(
        store,
        shipment.providerCode,
        configRow,
      );
      try {
        await adapter.cancelShipment(shipment.externalShipmentId, adapterConfig);
      } catch {
        // Proceed with local cancellation even if remote carrier rejects
      }
    }
  }

  const defaults = buildTrackingEventCopy(nextStatus, shipment, store.city);
  const updated = await applyShipmentStatusUpdate({
    shipment,
    newStatus: nextStatus,
    location: params.location?.trim() || defaults.location,
    description: params.description?.trim() || defaults.description,
    actorUserId: params.actorUserId,
    actorEmail: params.actorEmail,
    ipAddress: params.ipAddress,
    source: "manual",
  });

  return {
    shipment: updated,
    previousStatus,
    newStatus: nextStatus,
  };
}

export async function processCarrierWebhook(
  providerCode: DeliveryProviderCode,
  payload: unknown,
): Promise<ProcessWebhookResult> {
  const adapter = getDeliveryAdapter(providerCode);
  let parsed = adapter.parseWebhook ? adapter.parseWebhook(payload) : null;

  // Generic fallback for unified webhook testing payloads
  if (!parsed && isRecord(payload)) {
    const rawStatus = readString(payload, "status");
    const trackingNumber =
      readString(payload, "trackingNumber") ?? readString(payload, "tracking_number");
    const externalShipmentId =
      readString(payload, "externalShipmentId") ?? readString(payload, "external_id");

    const parsedStatus = rawStatus ? shipmentStatusSchema.safeParse(rawStatus) : null;
    if (parsedStatus?.success && (trackingNumber || externalShipmentId)) {
      parsed = {
        trackingNumber,
        externalShipmentId,
        status: parsedStatus.data,
        location:
          readString(payload, "location") ??
          readString(payload, "city") ??
          DELIVERY_PROVIDERS_CATALOG[providerCode].shortName,
        description:
          readString(payload, "description") ??
          `Статус обновлён перевозчиком: ${SHIPMENT_STATUS_LABELS_RU[parsedStatus.data]}`,
      };
    }
  }

  if (!parsed) {
    return {
      processed: false,
      reason: "Не удалось распознать формат уведомления перевозчика.",
    };
  }

  const db = await getDb();
  let matched: ShipmentRow | undefined;

  if (parsed.trackingNumber) {
    const [byTracking] = await db
      .select()
      .from(shipments)
      .where(
        and(
          eq(shipments.providerCode, providerCode),
          eq(shipments.trackingNumber, parsed.trackingNumber),
        ),
      )
      .limit(1);
    matched = byTracking;
  }

  if (!matched && parsed.externalShipmentId) {
    const [byExternal] = await db
      .select()
      .from(shipments)
      .where(
        and(
          eq(shipments.providerCode, providerCode),
          eq(shipments.externalShipmentId, parsed.externalShipmentId),
        ),
      )
      .limit(1);
    matched = byExternal;
  }

  if (!matched) {
    return {
      processed: false,
      reason: "Отправление с указанным трек-номером не найдено.",
    };
  }

  const updated = await applyShipmentStatusUpdate({
    shipment: matched,
    newStatus: parsed.status,
    location: parsed.location,
    description: parsed.description,
    source: "webhook",
  });

  return {
    processed: true,
    shipmentId: updated.id,
    trackingNumber: updated.trackingNumber,
    status: updated.status,
  };
}
