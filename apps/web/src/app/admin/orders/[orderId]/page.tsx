"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FastForward,
  FileCheck2,
  Mail,
  MapPin,
  Package,
  Phone,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Truck,
  User,
  XCircle,
} from "lucide-react";
import {
  DELIVERY_MODE_LABELS_RU,
  DELIVERY_PROVIDERS_CATALOG,
  DELIVERY_PROVIDER_LIST,
  ORDER_STATUS_LABELS_RU,
  PAYMENT_PROVIDERS_CATALOG,
  PAYMENT_STATUS_LABELS_RU,
  SHIPMENT_STATUS_LABELS_RU,
  VAT_CODE_LABELS_RU,
  formatCountRu,
  formatDateRu,
  formatPhoneRu,
  formatRub,
  type DeliveryMode,
  type DeliveryProviderCode,
  type OrderStatus,
  type PaymentProviderCode,
  type PaymentStatus,
  type ShipmentStatus,
  type VatCode,
} from "@vitrina/shared";
import { apiGet, apiPatch, apiPost, ApiError, getApiBaseUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Modal,
  PageLoader,
  Select,
  Textarea,
  useToast,
  type BadgeVariant,
} from "@/components/ui";

interface OrderDetailData {
  order: {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    paymentProvider: PaymentProviderCode;
    externalPaymentId: string | null;
    customerEmail: string;
    customerPhone: string;
    customerName: string;
    deliveryProvider: DeliveryProviderCode;
    deliveryMode: DeliveryMode;
    deliveryCity: string;
    deliveryAddress: string;
    deliveryPvzCode: string | null;
    deliveryPvzName: string | null;
    deliveryTariffCode: string | null;
    deliveryEtaText: string | null;
    promoCode: string | null;
    subtotalKopecks: number;
    discountKopecks: number;
    deliveryKopecks: number;
    totalKopecks: number;
    platformFeeKopecks: number;
    customerNote: string | null;
    internalNote: string | null;
    paidAt: string | null;
    cancelledAt: string | null;
    createdAt: string;
  };
  items: Array<{
    id: string;
    productId: string | null;
    variantId: string | null;
    title: string;
    variantTitle: string | null;
    sku: string;
    imageUrl: string | null;
    quantity: number;
    unitPriceKopecks: number;
    totalPriceKopecks: number;
    vatCode: VatCode;
    weightGrams: number;
  }>;
  customer: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    city: string | null;
    ordersCount: number;
    totalSpentKopecks: number;
  } | null;
  shipments: Array<{
    id: string;
    providerCode: DeliveryProviderCode;
    mode: DeliveryMode;
    status: ShipmentStatus;
    trackingNumber: string;
    tariffName: string | null;
    pvzCode: string | null;
    pvzAddress: string | null;
    recipientCity: string;
    recipientAddress: string;
    weightGrams: number;
    deliveryCostKopecks: number;
    estimatedDeliveryAt: string | null;
    deliveredAt: string | null;
    trackingHistory: Array<{
      timestamp: string;
      status: ShipmentStatus;
      location: string;
      description: string;
    }>;
    createdAt: string;
  }>;
  fiscalReceipts: Array<{
    id: string;
    provider: string;
    receiptType: "sell" | "sell_refund" | "subscription";
    status: "pending" | "issued" | "failed";
    amountKopecks: number;
    taxSystem: string;
    fiscalDocumentNumber: string | null;
    fiscalStorageNumber: string | null;
    fiscalSign: string | null;
    ofdName: string | null;
    issuedAt: string | null;
    createdAt: string;
    receiptUrl: string;
  }>;
}

const ALLOWED_ORDER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  new: ["new", "confirmed", "processing", "shipped", "delivered", "cancelled"],
  confirmed: ["confirmed", "processing", "shipped", "delivered", "cancelled", "refunded"],
  processing: ["processing", "confirmed", "shipped", "delivered", "cancelled", "refunded"],
  shipped: ["shipped", "delivered", "cancelled", "refunded"],
  delivered: ["delivered", "refunded"],
  cancelled: ["cancelled"],
  refunded: ["refunded"],
};

const LIFECYCLE_STEPS: readonly OrderStatus[] = [
  "new",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
];

const ORDER_STATUS_VARIANT: Record<OrderStatus, BadgeVariant> = {
  new: "info",
  confirmed: "brand",
  processing: "warning",
  shipped: "brand",
  delivered: "success",
  cancelled: "danger",
  refunded: "default",
};

const PAYMENT_STATUS_VARIANT: Record<PaymentStatus, BadgeVariant> = {
  pending: "warning",
  waiting_for_capture: "info",
  paid: "success",
  partially_refunded: "warning",
  refunded: "default",
  failed: "danger",
  cancelled: "danger",
};

const SHIPMENT_STATUS_VARIANT: Record<ShipmentStatus, BadgeVariant> = {
  draft: "default",
  created: "info",
  awaiting_pickup: "warning",
  in_transit: "brand",
  arrived_at_pvz: "info",
  out_for_delivery: "brand",
  delivered: "success",
  returned: "danger",
  cancelled: "danger",
  failed: "danger",
};

const TERMINAL_SHIPMENT_STATUSES: ReadonlySet<ShipmentStatus> = new Set([
  "delivered",
  "returned",
  "cancelled",
  "failed",
]);

export default function AdminOrderDetailPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = params?.orderId;
  const { activeStore } = useAuth();
  const { toast } = useToast();
  const storeId = activeStore?.id;

  const role = activeStore?.membershipRole;
  const canManageFinance =
    role === "owner" ||
    role === "admin" ||
    role === "manager" ||
    role === "super_admin";
  const canFulfillOrder = canManageFinance || role === "fulfillment";

  const [detail, setDetail] = useState<OrderDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Order Status, Cancel Modal & Notes
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [internalNote, setInternalNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Mark Paid Modal (with optional date/time calendar input)
  const [markPaidOpen, setMarkPaidOpen] = useState(false);
  const [markPaidAt, setMarkPaidAt] = useState("");
  const [markPaidNote, setMarkPaidNote] = useState("");
  const [markingPaid, setMarkingPaid] = useState(false);

  // Refund 54-ФЗ Modal
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmountRub, setRefundAmountRub] = useState("");
  const [refundReason, setRefundReason] = useState("Возврат по запросу покупателя");
  const [refunding, setRefunding] = useState(false);

  // Create Shipment Modal
  const [shipmentOpen, setShipmentOpen] = useState(false);
  const [shipProvider, setShipProvider] = useState<DeliveryProviderCode>("cdek");
  const [shipMode, setShipMode] = useState<DeliveryMode>("pvz");
  const [shipWeightGrams, setShipWeightGrams] = useState("500");
  const [shipPvzCode, setShipPvzCode] = useState("");
  const [shipPvzAddress, setShipPvzAddress] = useState("");
  const [creatingShipment, setCreatingShipment] = useState(false);

  // Shipment Row Busy States & Copy Feedback
  const [printingShipmentId, setPrintingShipmentId] = useState<string | null>(null);
  const [advancingShipmentId, setAdvancingShipmentId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    if (!storeId || !orderId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<OrderDetailData>(
        `/api/stores/${storeId}/orders/${orderId}`,
      );
      setDetail(res);
      setInternalNote(res.order.internalNote ?? "");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Не удалось загрузить заказ.",
      );
    } finally {
      setLoading(false);
    }
  }, [storeId, orderId]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const totalItemsWeightGrams = useMemo(() => {
    if (!detail) return 500;
    const sum = detail.items.reduce(
      (acc, i) => acc + (i.weightGrams || 300) * i.quantity,
      0,
    );
    return Math.max(50, sum);
  }, [detail]);

  const remainingRefundableKopecks = useMemo(() => {
    if (!detail) return 0;
    const alreadyRefunded = detail.fiscalReceipts
      .filter((r) => r.receiptType === "sell_refund")
      .reduce((sum, r) => sum + r.amountKopecks, 0);
    return Math.max(0, detail.order.totalKopecks - alreadyRefunded);
  }, [detail]);

  const openRefundModal = useCallback(() => {
    if (!canManageFinance) return;
    const rub = remainingRefundableKopecks / 100;
    setRefundAmountRub(Number.isInteger(rub) ? String(rub) : rub.toFixed(2));
    setRefundReason("Возврат по запросу покупателя");
    setRefundOpen(true);
  }, [canManageFinance, remainingRefundableKopecks]);

  const executeStatusPatch = async (nextStatus: OrderStatus) => {
    if (!storeId || !detail || !canFulfillOrder || nextStatus === detail.order.status) {
      return;
    }
    setUpdatingStatus(true);
    try {
      const res = await apiPatch<{
        order: OrderDetailData["order"];
        inventoryRestored: boolean;
        restoredUnits: number;
      }>(`/api/stores/${storeId}/orders/${detail.order.id}`, {
        status: nextStatus,
      });
      toast.success(
        `Статус заказа изменён на «${ORDER_STATUS_LABELS_RU[nextStatus]}»`,
        res.inventoryRestored
          ? `На склад возвращено ${formatCountRu(res.restoredUnits, ["единица", "единицы", "единиц"])}`
          : undefined,
      );
      setCancelModalOpen(false);
      await loadOrder();
    } catch (err) {
      toast.error(
        "Не удалось изменить статус",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const requestStatusChange = (nextStatus: OrderStatus) => {
    if (!detail || !canFulfillOrder || nextStatus === detail.order.status) return;
    if (nextStatus === "cancelled") {
      setCancelModalOpen(true);
      return;
    }
    // Safeguard: if order has paid refundable funds and manager selects "refunded",
    // open 54-ФЗ Refund Modal so fiscal refund receipt & payment status are properly processed.
    const orderIsPaid =
      detail.order.paymentStatus === "paid" ||
      detail.order.paymentStatus === "partially_refunded";
    if (
      nextStatus === "refunded" &&
      orderIsPaid &&
      remainingRefundableKopecks > 0 &&
      canManageFinance
    ) {
      openRefundModal();
      return;
    }
    void executeStatusPatch(nextStatus);
  };

  const handleSaveNote = async () => {
    if (!storeId || !detail || !canFulfillOrder) return;
    setSavingNote(true);
    try {
      await apiPatch(`/api/stores/${storeId}/orders/${detail.order.id}`, {
        internalNote: internalNote.trim() || null,
      });
      toast.success("Внутренняя заметка сохранена");
      await loadOrder();
    } catch (err) {
      toast.error(
        "Не удалось сохранить заметку",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setSavingNote(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!storeId || !detail || !canManageFinance) return;
    let parsedPaidAtIso: string | undefined;
    if (markPaidAt.trim()) {
      const d = new Date(markPaidAt);
      if (Number.isNaN(d.getTime())) {
        toast.error("Укажите корректную дату и время оплаты");
        return;
      }
      parsedPaidAtIso = d.toISOString();
    }

    setMarkingPaid(true);
    try {
      const res = await apiPost<{
        fiscalReceipt: { id: string } | null;
        alreadyPaid: boolean;
      }>(`/api/stores/${storeId}/orders/${detail.order.id}/mark-paid`, {
        ...(parsedPaidAtIso ? { paidAt: parsedPaidAtIso } : {}),
        ...(markPaidNote.trim() ? { note: markPaidNote.trim() } : {}),
      });
      toast.success(
        "Заказ отмечен как оплаченный",
        res.fiscalReceipt
          ? "Фискальный чек прихода (54-ФЗ) сформирован автоматически."
          : undefined,
      );
      setMarkPaidOpen(false);
      setMarkPaidAt("");
      setMarkPaidNote("");
      await loadOrder();
    } catch (err) {
      toast.error(
        "Не удалось отметить заказ оплаченным",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setMarkingPaid(false);
    }
  };

  const handleRefund = async () => {
    if (!storeId || !detail || !canManageFinance) return;
    const normalized = refundAmountRub.replace(/\s+/g, "").replace(",", ".");
    const numRub = Number(normalized);
    const amountKopecks = Math.round(numRub * 100);
    if (!Number.isFinite(amountKopecks) || amountKopecks <= 0) {
      toast.error("Укажите корректную сумму возврата больше 0 ₽");
      return;
    }
    if (amountKopecks > remainingRefundableKopecks) {
      toast.error(
        `Сумма возврата превышает доступный остаток (${formatRub(remainingRefundableKopecks)})`,
      );
      return;
    }
    setRefunding(true);
    try {
      await apiPost(`/api/stores/${storeId}/orders/${detail.order.id}/refund`, {
        amountKopecks,
        reason: refundReason.trim() || "Возврат по запросу покупателя",
      });
      toast.success(
        `Возврат ${formatRub(amountKopecks)} оформлен`,
        "Чек возврата прихода по 54-ФЗ сформирован.",
      );
      setRefundOpen(false);
      await loadOrder();
    } catch (err) {
      toast.error(
        "Ошибка оформления возврата",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setRefunding(false);
    }
  };

  const openCreateShipmentModal = () => {
    if (!detail || !canFulfillOrder) return;
    if (detail.order.status === "cancelled" || detail.order.status === "refunded") {
      return;
    }
    const initialProvider = detail.order.deliveryProvider;
    const supported =
      DELIVERY_PROVIDERS_CATALOG[initialProvider]?.supportedModes ?? ["pvz"];
    const initialMode = supported.includes(detail.order.deliveryMode)
      ? detail.order.deliveryMode
      : supported[0] ?? "pvz";

    setShipProvider(initialProvider);
    setShipMode(initialMode);
    setShipWeightGrams(String(totalItemsWeightGrams));
    setShipPvzCode(detail.order.deliveryPvzCode ?? "");
    setShipPvzAddress(
      detail.order.deliveryPvzName
        ? `${detail.order.deliveryPvzName} — ${detail.order.deliveryAddress}`
        : detail.order.deliveryAddress,
    );
    setShipmentOpen(true);
  };

  const handleCarrierChange = (nextProvider: DeliveryProviderCode) => {
    setShipProvider(nextProvider);
    const supported =
      DELIVERY_PROVIDERS_CATALOG[nextProvider]?.supportedModes ?? ["pvz"];
    if (!supported.includes(shipMode)) {
      setShipMode(supported[0] ?? "pvz");
    }
  };

  const handleCreateShipment = async () => {
    if (!storeId || !detail || !canFulfillOrder) return;
    const weight = Math.max(50, Math.trunc(Number(shipWeightGrams) || 500));
    setCreatingShipment(true);
    try {
      const res = await apiPost<{
        shipment: { trackingNumber: string };
      }>(`/api/stores/${storeId}/orders/${detail.order.id}/shipments`, {
        providerCode: shipProvider,
        mode: shipMode,
        weightGrams: weight,
        ...(shipPvzCode.trim() ? { pvzCode: shipPvzCode.trim() } : {}),
        ...(shipPvzAddress.trim() ? { pvzAddress: shipPvzAddress.trim() } : {}),
      });
      toast.success(
        "Отправление создано в службе доставки",
        `Трек-номер: ${res.shipment.trackingNumber}`,
      );
      setShipmentOpen(false);
      await loadOrder();
    } catch (err) {
      toast.error(
        "Не удалось создать отправление",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setCreatingShipment(false);
    }
  };

  const handlePrintLabel = async (shipmentId: string) => {
    if (!storeId) return;
    setPrintingShipmentId(shipmentId);
    try {
      const html = await apiGet<string>(
        `/api/stores/${storeId}/shipments/${shipmentId}/label`,
      );
      const printWin = window.open("", "_blank", "width=520,height=760");
      if (printWin) {
        printWin.document.open();
        printWin.document.write(html);
        printWin.document.close();
      } else {
        const blob = new Blob([html], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank", "noopener,noreferrer");
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    } catch (err) {
      toast.error(
        "Не удалось открыть этикетку 100×150",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setPrintingShipmentId(null);
    }
  };

  const handleAdvanceTracking = async (shipmentId: string) => {
    if (!storeId || !canFulfillOrder) return;
    setAdvancingShipmentId(shipmentId);
    try {
      const res = await apiPost<{ statusLabel: string }>(
        `/api/stores/${storeId}/shipments/${shipmentId}/advance-status`,
        {},
      );
      toast.success(`Статус доставки обновлён: «${res.statusLabel}»`);
      await loadOrder();
    } catch (err) {
      toast.error(
        "Не удалось продвинуть статус трекинга",
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setAdvancingShipmentId(null);
    }
  };

  const copyToClipboard = async (text: string, label: string, key?: string) => {
    try {
      await navigator.clipboard.writeText(text);
      if (key) {
        setCopiedKey(key);
        window.setTimeout(() => {
          setCopiedKey((prev) => (prev === key ? null : prev));
        }, 2000);
      }
      toast.success(`${label} скопирован`);
    } catch {
      toast.error("Не удалось скопировать в буфер обмена");
    }
  };

  if (!activeStore) return null;

  if (loading && !detail) {
    return <PageLoader label="Загружаем карточку заказа..." />;
  }

  if (error || !detail) {
    return (
      <EmptyState
        title="Заказ не найден"
        description={error ?? "Возможно, заказ принадлежит другому магазину."}
        action={
          <Link href="/admin/orders">
            <Button variant="outline">Вернуться к заказам</Button>
          </Link>
        }
      />
    );
  }

  const { order, items, customer, shipments, fiscalReceipts } = detail;
  const allowedNextStatuses = ALLOWED_ORDER_TRANSITIONS[order.status] ?? [
    order.status,
  ];
  const carrierMeta = DELIVERY_PROVIDERS_CATALOG[order.deliveryProvider];
  const paymentMeta = PAYMENT_PROVIDERS_CATALOG[order.paymentProvider];

  const isClosedOrder =
    order.status === "cancelled" || order.status === "refunded";
  const canCreateShipment = canFulfillOrder && !isClosedOrder;

  const canMarkPaid =
    canManageFinance &&
    (order.paymentStatus === "pending" ||
      order.paymentStatus === "waiting_for_capture") &&
    !isClosedOrder;

  const canRefund =
    canManageFinance &&
    (order.paymentStatus === "paid" ||
      order.paymentStatus === "partially_refunded") &&
    remainingRefundableKopecks > 0;

  const canCancelOrder =
    canFulfillOrder && allowedNextStatuses.includes("cancelled") && order.status !== "cancelled";

  const noteDirty =
    internalNote.trim() !== (order.internalNote ?? "").trim();

  const apiBase = getApiBaseUrl();
  const supportedModesForModal =
    DELIVERY_PROVIDERS_CATALOG[shipProvider]?.supportedModes ?? ["pvz"];

  const currentLifecycleIndex = LIFECYCLE_STEPS.indexOf(order.status);
  const isPickupOrder =
    order.deliveryProvider === "custom_pickup" ||
    order.deliveryMode === "pickup";

  // Compute recommended next operational step for the seller
  const renderWorkflowBanner = () => {
    if (!canFulfillOrder || isClosedOrder || order.status === "delivered") {
      return null;
    }

    if (order.status === "new") {
      if (canMarkPaid && order.paymentProvider !== "cod") {
        return (
          <div className="ops-workflow-bar">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">
                Шаг 1: Проверьте оплату и подтвердите заказ
              </p>
              <p className="text-xs text-slate-600">
                После подтверждения оплаты заказ автоматически станет «Подтверждён» и выпустится чек 54-ФЗ.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                loading={updatingStatus}
                onClick={() => requestStatusChange("confirmed")}
              >
                Подтвердить без оплаты
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setMarkPaidOpen(true)}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Отметить оплаченным
              </Button>
            </div>
          </div>
        );
      }

      return (
        <div className="ops-workflow-bar">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900">
              Шаг 1: Подтвердите новый заказ
            </p>
            <p className="text-xs text-slate-600">
              Проверьте состав заказа и адрес покупателя перед передачей на сборку.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            loading={updatingStatus}
            onClick={() => requestStatusChange("confirmed")}
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Подтвердить заказ
          </Button>
        </div>
      );
    }

    if (order.status === "confirmed") {
      return (
        <div className="ops-workflow-bar">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900">
              Шаг 2: Соберите заказ на складе
            </p>
            <p className="text-xs text-slate-600">
              Переведите заказ в сборку или сразу создайте накладную в службе доставки.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {shipments.length === 0 && !isPickupOrder ? (
              <Button
                variant="outline"
                size="sm"
                onClick={openCreateShipmentModal}
                leftIcon={<Truck className="h-4 w-4" />}
              >
                Создать отправку
              </Button>
            ) : null}
            <Button
              variant="primary"
              size="sm"
              loading={updatingStatus}
              onClick={() => requestStatusChange("processing")}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Передать в сборку
            </Button>
          </div>
        </div>
      );
    }

    if (order.status === "processing") {
      if (shipments.length === 0 && !isPickupOrder) {
        return (
          <div className="ops-workflow-bar">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">
                Шаг 3: Оформите отправление и этикетку 100×150
              </p>
              <p className="text-xs text-slate-600">
                При создании накладной в {carrierMeta?.shortName ?? "службе доставки"} заказ автоматически получит статус «Отправлен».
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                loading={updatingStatus}
                onClick={() => requestStatusChange("shipped")}
              >
                Отметить отправленным
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={openCreateShipmentModal}
                leftIcon={<Truck className="h-4 w-4" />}
              >
                Создать отправку
              </Button>
            </div>
          </div>
        );
      }

      return (
        <div className="ops-workflow-bar">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900">
              Шаг 3: Передайте заказ {isPickupOrder ? "к выдаче" : "перевозчику"}
            </p>
            <p className="text-xs text-slate-600">
              Отметьте заказ отправленным после передачи курьеру или в пункт приёма.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            loading={updatingStatus}
            onClick={() => requestStatusChange("shipped")}
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Отметить отправленным
          </Button>
        </div>
      );
    }

    if (order.status === "shipped") {
      return (
        <div className="ops-workflow-bar">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900">
              Шаг 4: Завершение доставки
            </p>
            <p className="text-xs text-slate-600">
              {canMarkPaid
                ? "Заказ в пути (наложенный платёж / при получении). Подтвердите оплату и вручение покупателю."
                : "Заказ передан в доставку — отметьте доставленным после получения покупателем."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canMarkPaid ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setMarkPaidOpen(true)}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Отметить оплаченным
              </Button>
            ) : null}
            <Button
              variant="primary"
              size="sm"
              loading={updatingStatus}
              onClick={() => requestStatusChange("delivered")}
              leftIcon={<Check className="h-4 w-4" />}
            >
              Отметить доставленным
            </Button>
          </div>
        </div>
      );
    }

    return null;
  };

  const fullAddressString = `г. ${order.deliveryCity}${order.deliveryPvzName ? `, ${order.deliveryPvzName}` : ""}, ${order.deliveryAddress}`;

  return (
    <div className="ops-page animate-fade-in">
      {/* Top Navigation & Order Header */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Все заказы
          </Link>

          <button
            type="button"
            onClick={() => void loadOrder()}
            disabled={loading}
            className="desk-btn"
            aria-label="Обновить карточку заказа"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            <span className="hidden sm:inline">Обновить</span>
          </button>
        </div>

        <div className="ops-header">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="desk-heading">
                Заказ{" "}
                <span className="font-mono">{order.orderNumber}</span>
              </h1>
              <button
                type="button"
                onClick={() =>
                  void copyToClipboard(
                    order.orderNumber,
                    "Номер заказа",
                    "order-num",
                  )
                }
                title="Скопировать номер заказа"
                aria-label="Скопировать номер заказа"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-800"
              >
                {copiedKey === "order-num" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
              <Badge variant={ORDER_STATUS_VARIANT[order.status]} size="md">
                {ORDER_STATUS_LABELS_RU[order.status]}
              </Badge>
              <Badge
                variant={PAYMENT_STATUS_VARIANT[order.paymentStatus]}
                size="md"
                dot
              >
                {PAYMENT_STATUS_LABELS_RU[order.paymentStatus]}
              </Badge>
              {!canFulfillOrder ? (
                <Badge variant="default" size="sm">
                  Только просмотр
                </Badge>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Оформлен {formatDateRu(order.createdAt, { withTime: true })}
              {order.paidAt
                ? ` · Оплачен ${formatDateRu(order.paidAt, { short: true, withTime: true })}`
                : ""}
              {order.cancelledAt
                ? ` · Отменён ${formatDateRu(order.cancelledAt, { short: true, withTime: true })}`
                : ""}
            </p>
          </div>

          <div className="ops-header-actions">
            {canFulfillOrder && allowedNextStatuses.length > 1 ? (
              <div className="w-44">
                <Select
                  aria-label="Статус заказа"
                  value={order.status}
                  disabled={updatingStatus}
                  onChange={(e) =>
                    requestStatusChange(e.target.value as OrderStatus)
                  }
                  options={allowedNextStatuses.map((st) => ({
                    value: st,
                    label: ORDER_STATUS_LABELS_RU[st],
                  }))}
                />
              </div>
            ) : null}

            {canMarkPaid ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setMarkPaidOpen(true)}
                leftIcon={<CheckCircle2 className="h-4 w-4 text-emerald-700" />}
              >
                Подтвердить оплату
              </Button>
            ) : null}

            {canRefund ? (
              <Button
                variant="outline"
                size="sm"
                onClick={openRefundModal}
                leftIcon={<RotateCcw className="h-4 w-4 text-rose-600" />}
              >
                Возврат (54-ФЗ)
              </Button>
            ) : null}

            {canCancelOrder ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCancelModalOpen(true)}
                leftIcon={<XCircle className="h-4 w-4 text-rose-600" />}
                className="text-rose-700 hover:bg-rose-50"
              >
                Отменить
              </Button>
            ) : null}
          </div>
        </div>

        {/* Visual Order Status Progress */}
        {isClosedOrder ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
            <AlertTriangle className="h-4 w-4 shrink-0 text-slate-400" />
            <span>
              {order.status === "cancelled"
                ? "Заказ отменён. Складские остатки отслеживаемых товаров возвращены на склад."
                : "По заказу оформлен возврат средств."}
            </span>
          </div>
        ) : (
          <div className="ops-steps" aria-label="Этапы выполнения заказа">
            {LIFECYCLE_STEPS.map((st, idx) => {
              const state =
                idx < currentLifecycleIndex
                  ? "done"
                  : idx === currentLifecycleIndex
                    ? "current"
                    : "upcoming";
              return (
                <span key={st} className="ops-step" data-state={state}>
                  {state === "done" ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <span className="font-mono text-[11px] opacity-75">
                      {idx + 1}
                    </span>
                  )}
                  {ORDER_STATUS_LABELS_RU[st]}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Contextual Next-Step Workflow Banner */}
      {renderWorkflowBanner()}

      {/* Main 12-Col Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN (8 cols) */}
        <div className="min-w-0 space-y-5 lg:col-span-8">
          {/* 1. Line Items Card */}
          <Card className="min-w-0 overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 gap-3">
              <div className="min-w-0">
                <CardTitle>Состав заказа</CardTitle>
                <CardDescription>
                  {formatCountRu(
                    items.reduce((s, i) => s + i.quantity, 0),
                    ["товарная единица", "товарные единицы", "товарных единиц"],
                  )}{" "}
                  · Общий вес {(totalItemsWeightGrams / 1000).toFixed(2)} кг
                </CardDescription>
              </div>
              <Package className="h-5 w-5 shrink-0 text-slate-400" />
            </CardHeader>

            {/* Desktop Table (>= 640px) */}
            <div className="ops-order-items-desktop w-full overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-semibold text-slate-500">
                    <th className="px-5 py-2.5">Товар</th>
                    <th className="px-4 py-2.5">НДС</th>
                    <th className="px-4 py-2.5 text-right">Цена</th>
                    <th className="px-4 py-2.5 text-center">Кол-во</th>
                    <th className="px-5 py-2.5 text-right">Сумма</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center">
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Package className="h-4 w-4 text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900">
                              {item.title}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              {item.variantTitle ? (
                                <span>{item.variantTitle}</span>
                              ) : null}
                              <span className="font-mono text-[11px] text-slate-400">
                                SKU: {item.sku}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                        {VAT_CODE_LABELS_RU[item.vatCode] ?? "Без НДС"}
                      </td>
                      <td className="px-4 py-3.5 text-right text-slate-700 tabular-nums whitespace-nowrap">
                        {formatRub(item.unitPriceKopecks)}
                      </td>
                      <td className="px-4 py-3.5 text-center font-semibold text-slate-800 tabular-nums">
                        × {item.quantity}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRub(item.totalPriceKopecks)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Items (< 640px) */}
            <div className="ops-order-items-mobile divide-y divide-slate-100">
              {items.map((item) => (
                <div key={item.id} className="flex items-start gap-3 px-4 py-3.5">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Package className="h-4 w-4 text-slate-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 leading-snug">
                        {item.title}
                      </p>
                      <span className="shrink-0 text-sm font-bold text-slate-900 tabular-nums">
                        {formatRub(item.totalPriceKopecks)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.variantTitle ? `${item.variantTitle} · ` : ""}
                      <span className="font-mono text-[11px]">SKU: {item.sku}</span>
                    </p>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                      <span className="tabular-nums">
                        {item.quantity} × {formatRub(item.unitPriceKopecks)}
                      </span>
                      <span>{VAT_CODE_LABELS_RU[item.vatCode] ?? "Без НДС"}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Totals Breakdown */}
            <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-4 space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Товары</span>
                <span className="tabular-nums font-medium">
                  {formatRub(order.subtotalKopecks)}
                </span>
              </div>
              {order.discountKopecks > 0 ? (
                <div className="flex justify-between text-emerald-700">
                  <span className="flex items-center gap-2">
                    Скидка
                    {order.promoCode ? (
                      <Badge variant="success" size="sm" className="font-mono">
                        {order.promoCode}
                      </Badge>
                    ) : null}
                  </span>
                  <span className="tabular-nums font-semibold">
                    −{formatRub(order.discountKopecks)}
                  </span>
                </div>
              ) : null}
              <div className="flex justify-between text-slate-600">
                <span>
                  Доставка ({carrierMeta?.shortName ?? order.deliveryProvider})
                </span>
                <span className="tabular-nums font-medium">
                  {order.deliveryKopecks === 0
                    ? "Бесплатно"
                    : formatRub(order.deliveryKopecks)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
                <span>Итого к оплате</span>
                <span className="tabular-nums">{formatRub(order.totalKopecks)}</span>
              </div>
              <div className="flex items-center justify-between pt-1 text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  Комиссия платформы Витрина
                  {order.paymentProvider === "vitrina_pay" &&
                  order.platformFeeKopecks === 0 ? (
                    <Badge variant="success" size="sm">
                      0% Витрина Pay
                    </Badge>
                  ) : null}
                </span>
                <span className="tabular-nums font-medium">
                  {formatRub(order.platformFeeKopecks)}
                </span>
              </div>
            </div>
          </Card>

          {/* 2. Fulfillment & Russian Delivery Card */}
          <Card className="min-w-0 overflow-hidden">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
              <div className="min-w-0 flex-1">
                <CardTitle>Доставка РФ и фулфилмент</CardTitle>
                <CardDescription>
                  Накладная перевозчика, термоэтикетка 100×150 мм и история трекинга
                </CardDescription>
              </div>
              {canCreateShipment ? (
                <Button
                  variant={shipments.length === 0 ? "primary" : "outline"}
                  size="sm"
                  onClick={openCreateShipmentModal}
                  leftIcon={<Truck className="h-4 w-4" />}
                  className="shrink-0"
                >
                  {shipments.length === 0
                    ? "Создать отправку в службе доставки"
                    : "Новое отправление"}
                </Button>
              ) : null}
            </CardHeader>

            <CardContent className="space-y-5">
              {/* Buyer Selected Delivery Info */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{
                        backgroundColor: carrierMeta?.badgeColor ?? "#4F46E5",
                      }}
                    />
                    <span className="text-sm font-bold text-slate-900">
                      {carrierMeta?.name ?? order.deliveryProvider}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="default">
                      {DELIVERY_MODE_LABELS_RU[order.deliveryMode] ??
                        order.deliveryMode}
                    </Badge>
                    <button
                      type="button"
                      onClick={() =>
                        void copyToClipboard(
                          fullAddressString,
                          "Адрес доставки",
                          "delivery-addr",
                        )
                      }
                      title="Скопировать адрес доставки"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                    >
                      {copiedKey === "delivery-addr" ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      Адрес
                    </button>
                  </div>
                </div>
                <div className="mt-2.5 flex items-start gap-2 text-xs text-slate-600">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <div>
                    <p className="font-semibold text-slate-800">
                      г. {order.deliveryCity}
                      {order.deliveryPvzName ? ` · ${order.deliveryPvzName}` : ""}
                    </p>
                    <p className="mt-0.5">{order.deliveryAddress}</p>
                    {order.deliveryPvzCode || order.deliveryEtaText ? (
                      <p className="mt-1 text-slate-500">
                        {order.deliveryPvzCode
                          ? `Код ПВЗ: ${order.deliveryPvzCode}`
                          : ""}
                        {order.deliveryPvzCode && order.deliveryEtaText
                          ? " · "
                          : ""}
                        {order.deliveryEtaText
                          ? `Срок: ${order.deliveryEtaText}`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Shipments List */}
              {shipments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-6 text-center">
                  <Truck className="mx-auto h-7 w-7 text-slate-300" />
                  {isClosedOrder ? (
                    <>
                      <p className="mt-2 text-sm font-semibold text-slate-700">
                        Отправления не создавались
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Для отменённого или возвращённого заказа регистрация накладной недоступна.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="mt-2 text-sm font-semibold text-slate-800">
                        Отправление ещё не оформлено
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {canCreateShipment
                          ? `Зарегистрируйте накладную в ${carrierMeta?.shortName ?? "службе доставки"}, чтобы получить трек-номер и штрихкод-этикетку 100×150 мм.`
                          : "Накладная появится здесь после оформления сотрудником сборки."}
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {shipments.map((shipment) => {
                    const meta = DELIVERY_PROVIDERS_CATALOG[shipment.providerCode];
                    const isTerminal = TERMINAL_SHIPMENT_STATUSES.has(
                      shipment.status,
                    );
                    const history = shipment.trackingHistory ?? [];

                    return (
                      <div
                        key={shipment.id}
                        className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 space-y-4"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-xs font-bold text-white"
                                style={{
                                  backgroundColor:
                                    meta?.badgeColor ?? "#334155",
                                }}
                              >
                                {meta?.shortName ?? shipment.providerCode}
                              </span>
                              <Badge
                                variant={SHIPMENT_STATUS_VARIANT[shipment.status]}
                                dot
                              >
                                {SHIPMENT_STATUS_LABELS_RU[shipment.status] ??
                                  shipment.status}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="break-all font-mono text-sm font-bold text-slate-900">
                                {shipment.trackingNumber}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  void copyToClipboard(
                                    shipment.trackingNumber,
                                    "Трек-номер",
                                    `trk-${shipment.id}`,
                                  )
                                }
                                title="Скопировать трек-номер"
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              >
                                {copiedKey === `trk-${shipment.id}` ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                            <p className="text-xs text-slate-500">
                              Вес: {shipment.weightGrams} г ·{" "}
                              {DELIVERY_MODE_LABELS_RU[shipment.mode] ??
                                shipment.mode}
                              {shipment.estimatedDeliveryAt
                                ? ` · Ожидается до ${formatDateRu(shipment.estimatedDeliveryAt, { short: true })}`
                                : ""}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <Button
                              variant="outline"
                              size="sm"
                              loading={printingShipmentId === shipment.id}
                              onClick={() => void handlePrintLabel(shipment.id)}
                              leftIcon={<Printer className="h-3.5 w-3.5" />}
                            >
                              Этикетка 100×150
                            </Button>
                            {canFulfillOrder ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={isTerminal}
                                loading={advancingShipmentId === shipment.id}
                                onClick={() =>
                                  void handleAdvanceTracking(shipment.id)
                                }
                                leftIcon={<FastForward className="h-3.5 w-3.5" />}
                              >
                                Обновить трекинг
                              </Button>
                            ) : null}
                          </div>
                        </div>

                        {/* Tracking History Timeline */}
                        {history.length > 0 ? (
                          <div className="border-t border-slate-100 pt-3">
                            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                              История трекинга ({history.length})
                            </p>
                            <ol className="relative ml-2 space-y-3 border-l border-slate-200 pl-4">
                              {history
                                .slice()
                                .reverse()
                                .map((ev, idx) => (
                                  <li key={`${ev.timestamp}-${idx}`} className="relative">
                                    <span
                                      className={cn(
                                        "absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white",
                                        idx === 0
                                          ? "bg-emerald-700 ring-2 ring-emerald-100"
                                          : "bg-slate-300",
                                      )}
                                    />
                                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                                      <p className="text-xs font-semibold text-slate-900">
                                        {SHIPMENT_STATUS_LABELS_RU[ev.status] ??
                                          ev.status}
                                        {ev.location ? (
                                          <span className="ml-1.5 font-normal text-slate-500">
                                            · {ev.location}
                                          </span>
                                        ) : null}
                                      </p>
                                      <span className="text-[11px] text-slate-400 tabular-nums">
                                        {formatDateRu(ev.timestamp, {
                                          short: true,
                                          withTime: true,
                                        })}
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-xs text-slate-600">
                                      {ev.description}
                                    </p>
                                  </li>
                                ))}
                            </ol>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 3. 54-ФЗ Fiscal Receipts Card */}
          <Card className="min-w-0 overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 gap-3">
              <div className="min-w-0">
                <CardTitle>Фискальные чеки 54-ФЗ</CardTitle>
                <CardDescription>
                  Электронные чеки прихода и возврата прихода для ФНС и покупателя
                </CardDescription>
              </div>
              <FileCheck2 className="h-5 w-5 shrink-0 text-emerald-600" />
            </CardHeader>
            <CardContent>
              {fiscalReceipts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-5 py-6 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    Чеки по этому заказу ещё не сформированы
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Чек 54-ФЗ формируется автоматически после подтверждения оплаты заказа.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {fiscalReceipts.map((receipt) => {
                    const isRefund = receipt.receiptType === "sell_refund";
                    const receiptHref = `${apiBase}/api/public/receipts/${receipt.id}`;
                    return (
                      <div
                        key={receipt.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/40 p-4"
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={isRefund ? "warning" : "success"}>
                              {isRefund ? "Возврат прихода" : "Приход (продажа)"}
                            </Badge>
                            <span className="text-sm font-bold text-slate-900 tabular-nums">
                              {formatRub(receipt.amountKopecks)}
                            </span>
                            {receipt.ofdName ? (
                              <span className="text-xs text-slate-500">
                                · {receipt.ofdName}
                              </span>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-600">
                            {receipt.fiscalStorageNumber ? (
                              <span className="rounded border border-slate-200 bg-white px-2 py-0.5">
                                ФН: {receipt.fiscalStorageNumber}
                              </span>
                            ) : null}
                            {receipt.fiscalDocumentNumber ? (
                              <span className="rounded border border-slate-200 bg-white px-2 py-0.5">
                                ФД: {receipt.fiscalDocumentNumber}
                              </span>
                            ) : null}
                            {receipt.fiscalSign ? (
                              <span className="rounded border border-slate-200 bg-white px-2 py-0.5">
                                ФПД: {receipt.fiscalSign}
                              </span>
                            ) : null}
                          </div>

                          <p className="text-[11px] text-slate-400">
                            Сформирован{" "}
                            {formatDateRu(receipt.issuedAt ?? receipt.createdAt, {
                              short: true,
                              withTime: true,
                            })}
                          </p>
                        </div>

                        <a
                          href={receiptHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0"
                        >
                          <Button
                            variant="outline"
                            size="sm"
                            rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
                          >
                            Открыть чек 54-ФЗ
                          </Button>
                        </a>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT SIDEBAR (4 cols) */}
        <div className="min-w-0 space-y-5 lg:col-span-4">
          {/* Customer Info Card */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle>Покупатель</CardTitle>
              <User className="h-4 w-4 text-slate-400" />
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">
                    {order.customerName}
                  </p>
                  {customer ? (
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatCountRu(customer.ordersCount, [
                        "заказ",
                        "заказа",
                        "заказов",
                      ])}{" "}
                      · LTV {formatRub(customer.totalSpentKopecks)}
                    </p>
                  ) : null}
                </div>
                <Link
                  href={`/admin/customers?search=${encodeURIComponent(order.customerEmail)}`}
                  className="shrink-0 text-xs font-semibold text-slate-700 underline underline-offset-2 hover:text-slate-950"
                >
                  В клиентах
                </Link>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <a
                    href={`mailto:${order.customerEmail}`}
                    className="flex min-w-0 items-center gap-2 text-slate-700 hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{order.customerEmail}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        order.customerEmail,
                        "E-mail покупателя",
                        "cust-email",
                      )
                    }
                    aria-label="Скопировать e-mail"
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    {copiedKey === "cust-email" ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <a
                    href={`tel:${order.customerPhone}`}
                    className="flex items-center gap-2 text-slate-700 hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>{formatPhoneRu(order.customerPhone)}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        order.customerPhone,
                        "Телефон покупателя",
                        "cust-phone",
                      )
                    }
                    aria-label="Скопировать телефон"
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    {copiedKey === "cust-phone" ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>

              {order.customerNote ? (
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 text-xs">
                  <p className="font-semibold text-amber-900">
                    Комментарий покупателя:
                  </p>
                  <p className="mt-1 text-amber-950/90 leading-relaxed">
                    {order.customerNote}
                  </p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Payment Details Card */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle>Оплата</CardTitle>
              <CreditCard className="h-4 w-4 text-slate-400" />
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Способ оплаты</span>
                <span className="font-semibold text-slate-900">
                  {paymentMeta?.shortName ?? order.paymentProvider}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Статус платежа</span>
                <Badge
                  variant={PAYMENT_STATUS_VARIANT[order.paymentStatus]}
                  dot
                >
                  {PAYMENT_STATUS_LABELS_RU[order.paymentStatus]}
                </Badge>
              </div>
              {order.paidAt ? (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Дата оплаты</span>
                  <span className="font-medium text-slate-800">
                    {formatDateRu(order.paidAt, { short: true, withTime: true })}
                  </span>
                </div>
              ) : null}
              {order.externalPaymentId ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 shrink-0">ID платежа</span>
                  <span className="truncate font-mono text-[11px] text-slate-700">
                    {order.externalPaymentId}
                  </span>
                </div>
              ) : null}
              {order.paymentProvider === "vitrina_pay" ? (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50 px-3 py-2 text-emerald-800">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span className="font-medium">
                    0% комиссии платформы через Витрина Pay
                  </span>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Internal Notes Card */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Заметки команды</CardTitle>
                <CardDescription>Видны только сотрудникам магазина</CardDescription>
              </div>
              <Clock className="h-4 w-4 text-slate-400" />
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                rows={4}
                disabled={!canFulfillOrder}
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
                placeholder="Например: согласовали доставку на пятницу после 18:00, клиент попросил подарочную упаковку..."
              />
              {canFulfillOrder ? (
                <Button
                  variant={noteDirty ? "primary" : "outline"}
                  size="sm"
                  fullWidth
                  disabled={!noteDirty}
                  loading={savingNote}
                  onClick={() => void handleSaveNote()}
                  leftIcon={<Save className="h-3.5 w-3.5" />}
                >
                  {noteDirty ? "Сохранить заметку" : "Заметка сохранена"}
                </Button>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Cancel Order Confirm Modal */}
      <Modal
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title={`Отменить заказ ${order.orderNumber}?`}
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              disabled={updatingStatus}
              onClick={() => setCancelModalOpen(false)}
            >
              Не отменять
            </Button>
            <Button
              variant="danger"
              loading={updatingStatus}
              onClick={() => void executeStatusPatch("cancelled")}
            >
              Подтвердить отмену
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-slate-600">
          <p>
            Складские остатки товаров из заказа будут автоматически возвращены на склад. Отменённый заказ нельзя вернуть в работу.
          </p>
          {order.paymentStatus === "paid" ||
          order.paymentStatus === "partially_refunded" ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Обратите внимание:</strong> заказ уже оплачен. Если требуется вернуть деньги покупателю и выпустить чек возврата 54-ФЗ, воспользуйтесь кнопкой «Возврат (54-ФЗ)».
            </div>
          ) : null}
        </div>
      </Modal>

      {/* Mark Paid Modal */}
      <Modal
        open={markPaidOpen}
        onClose={() => setMarkPaidOpen(false)}
        title="Подтвердить оплату заказа?"
        description={`Заказ ${order.orderNumber} на сумму ${formatRub(order.totalKopecks)}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setMarkPaidOpen(false)}>
              Отмена
            </Button>
            <Button
              loading={markingPaid}
              onClick={() => void handleMarkPaid()}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              Отметить оплаченным
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <p className="text-sm text-slate-600">
            Заказ получит статус «Оплачен» (а новый заказ автоматически перейдёт в «Подтверждён») и сформируется фискальный чек прихода по 54-ФЗ.
          </p>
          <Input
            label="Дата и время оплаты (необязательно)"
            type="datetime-local"
            value={markPaidAt}
            onChange={(e) => setMarkPaidAt(e.target.value)}
            hint="Оставьте пустым, чтобы зафиксировать текущее время."
          />
          <Input
            label="Комментарий к оплате (необязательно)"
            value={markPaidNote}
            onChange={(e) => setMarkPaidNote(e.target.value)}
            placeholder="Например: оплата по счёту №42 или при получении"
          />
        </div>
      </Modal>

      {/* Refund 54-ФЗ Modal */}
      <Modal
        open={refundOpen}
        onClose={() => setRefundOpen(false)}
        title="Оформить возврат (54-ФЗ)"
        description={`Доступно к возврату: ${formatRub(remainingRefundableKopecks)}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRefundOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="danger"
              loading={refunding}
              onClick={() => void handleRefund()}
              leftIcon={<RotateCcw className="h-4 w-4" />}
            >
              Оформить возврат
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Сумма возврата (₽)"
            type="number"
            min={1}
            step="0.01"
            value={refundAmountRub}
            onChange={(e) => setRefundAmountRub(e.target.value)}
            hint={`Полный возврат: ${formatRub(remainingRefundableKopecks)}. Укажите меньшую сумму для частичного возврата.`}
          />
          <Textarea
            label="Причина возврата"
            rows={3}
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder="Не подошёл размер / отказ покупателя"
          />
        </div>
      </Modal>

      {/* Create Shipment Modal */}
      <Modal
        open={shipmentOpen}
        onClose={() => setShipmentOpen(false)}
        title="Создать отправку в службе доставки"
        description={`Заказ ${order.orderNumber} · г. ${order.deliveryCity}`}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setShipmentOpen(false)}>
              Отмена
            </Button>
            <Button
              loading={creatingShipment}
              onClick={() => void handleCreateShipment()}
              leftIcon={<Truck className="h-4 w-4" />}
            >
              Создать накладную и трек-номер
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Служба доставки РФ"
            value={shipProvider}
            onChange={(e) =>
              handleCarrierChange(e.target.value as DeliveryProviderCode)
            }
            options={DELIVERY_PROVIDER_LIST.map((p) => ({
              value: p.code,
              label: p.name,
            }))}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Способ доставки"
              value={shipMode}
              onChange={(e) => setShipMode(e.target.value as DeliveryMode)}
              options={supportedModesForModal.map((m) => ({
                value: m,
                label: DELIVERY_MODE_LABELS_RU[m],
              }))}
            />
            <Input
              label="Вес отправления (г)"
              type="number"
              min={50}
              max={200000}
              value={shipWeightGrams}
              onChange={(e) => setShipWeightGrams(e.target.value)}
              hint="Рассчитан автоматически по товарам"
            />
          </div>

          <Input
            label="Код ПВЗ / постамата (если применимо)"
            value={shipPvzCode}
            onChange={(e) => setShipPvzCode(e.target.value)}
            placeholder="MSK102"
          />

          <Input
            label="Адрес доставки / ПВЗ"
            value={shipPvzAddress}
            onChange={(e) => setShipPvzAddress(e.target.value)}
            placeholder="г. Москва, ул. Тверская, д. 12"
          />
        </div>
      </Modal>
    </div>
  );
}
