"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Loader2,
  Lock,
  MapPin,
  Package,
  Phone,
  RotateCcw,
  Truck,
  XCircle,
} from "lucide-react";
import {
  formatDateRu,
  formatRub,
  ORDER_STATUS_LABELS_RU,
  PAYMENT_STATUS_LABELS_RU,
  SHIPMENT_STATUS_LABELS_RU,
  type OrderStatus,
  type ThemeTokens,
} from "@vitrina/shared";
import { ApiError, apiGet, getApiBaseUrl } from "@/lib/api";
import { useToast } from "@/components/ui";
import {
  isDarkColor,
  isLegacyOrMissingImageUrl,
  resolveFontFamily,
  useStorefront,
  type TrackOrderResponse,
} from "@/components/storefront/types";

const ORDER_STEPS: readonly { status: OrderStatus; label: string }[] = [
  { status: "new", label: "Оформлен" },
  { status: "confirmed", label: "Подтверждён" },
  { status: "processing", label: "В сборке" },
  { status: "shipped", label: "В доставке" },
  { status: "delivered", label: "Доставлен" },
];

function getStepIndex(status: OrderStatus): number {
  return ORDER_STEPS.findIndex((s) => s.status === status);
}

function getInnerRadius(cardRadius: ThemeTokens["radiusCard"]): string {
  switch (cardRadius) {
    case "0px":
      return "0px";
    case "4px":
      return "4px";
    case "24px":
      return "14px";
    case "16px":
      return "10px";
    default:
      return "8px";
  }
}

function withAlpha(color: string, alpha: number, fallback: string): string {
  const clean = color.trim().replace(/^#/, "");
  let r = NaN;
  let g = NaN;
  let b = NaN;
  if (clean.length === 3) {
    r = parseInt((clean[0] ?? "") + (clean[0] ?? ""), 16);
    g = parseInt((clean[1] ?? "") + (clean[1] ?? ""), 16);
    b = parseInt((clean[2] ?? "") + (clean[2] ?? ""), 16);
  } else if (clean.length >= 6) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  }
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return fallback;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function isMeaningfulVariantTitle(title?: string | null): boolean {
  if (!title) return false;
  const norm = title.trim().toLowerCase();
  return (
    norm.length > 0 &&
    norm !== "базовый" &&
    norm !== "по умолчанию" &&
    norm !== "default" &&
    norm !== "default title"
  );
}

function resolveSafePaymentHref(rawUrl?: string | null): string | null {
  const clean = rawUrl?.trim() ?? "";
  if (!clean) return null;
  if (clean.startsWith("/") && !clean.startsWith("//")) return clean;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    if (parsed.pathname.startsWith("/checkout/sandbox-pay/")) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    return clean;
  } catch {
    return null;
  }
}

export default function StorefrontTrackOrderPage() {
  const params = useParams<{ orderNumber: string }>();
  const orderNumber =
    typeof params?.orderNumber === "string"
      ? decodeURIComponent(params.orderNumber)
      : "";

  const { slug, data, tokens, openTrackModal } = useStorefront();
  const toast = useToast();
  const themeCode = data.theme.config.themeCode;

  const [trackData, setTrackData] = useState<TrackOrderResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);

  const [verifyPhone, setVerifyPhone] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const fetchOrder = useCallback(
    async (phone?: string, signal?: AbortSignal) => {
      if (!orderNumber) return;
      if (phone) {
        setVerifying(true);
        setVerifyError(null);
      } else {
        setLoading(true);
        setError(null);
        setIsNotFound(false);
      }
      try {
        const res = await apiGet<TrackOrderResponse>(
          `/api/storefront/${encodeURIComponent(slug)}/track/${encodeURIComponent(orderNumber)}`,
          {
            skipAuthRefresh: true,
            signal,
            headers: phone ? { "x-order-phone": phone.trim() } : undefined,
          },
        );
        if (signal?.aborted) return;
        setTrackData(res);
        if (phone && !res.isVerifiedContact) {
          setVerifyError(
            "Номер телефона не совпал с указанным при оформлении заказа.",
          );
          toast.error(
            "Телефон не совпал",
            "Укажите номер телефона, который использовался при оформлении заказа.",
          );
        } else if (phone && res.isVerifiedContact) {
          setVerifyError(null);
          toast.success(
            "Контакт подтверждён",
            "Показаны полные детали заказа и доставки.",
          );
        }
      } catch (err) {
        if (signal?.aborted) return;
        if (err instanceof ApiError && err.status === 404) {
          setIsNotFound(true);
        }
        const msg =
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить данные заказа.";
        if (phone) {
          setVerifyError(msg);
        } else {
          setError(msg);
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setVerifying(false);
        }
      }
    },
    [slug, orderNumber, toast],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    void fetchOrder(undefined, ctrl.signal);
    return () => ctrl.abort();
  }, [fetchOrder]);

  function handleCopyText(label: string, value: string) {
    void navigator.clipboard?.writeText(value);
    toast.info(label, value);
  }

  const isDark = isDarkColor(tokens.colorSurface);
  const innerRadius = getInnerRadius(tokens.radiusCard);
  const primaryFg =
    tokens.colorPrimaryText ||
    (isDarkColor(tokens.colorPrimary) ? "#FFFFFF" : "#111111");
  const subtleBg = isDark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.035)";
  const activeStepBg = withAlpha(
    tokens.colorPrimary,
    isDark ? 0.18 : 0.07,
    subtleBg,
  );
  const successColor = isDark ? "#6EE7B7" : "#15803D";
  const dangerColor = isDark ? "#FDA4AF" : "#BE123C";

  if (loading) {
    return (
      <main className="flex-1 flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-3">
          <Loader2
            className="h-7 w-7 animate-spin"
            style={{ color: tokens.colorPrimary }}
          />
          <span className="text-sm" style={{ color: tokens.colorMuted }}>
            Проверяем статус заказа {orderNumber}...
          </span>
        </div>
      </main>
    );
  }

  if (error || !trackData) {
    return (
      <main className="flex-1 py-20 px-4">
        <div
          className="mx-auto max-w-md p-8 text-center space-y-4"
          style={{
            backgroundColor: tokens.colorSurface,
            border: `1px solid ${tokens.colorBorder}`,
            borderRadius: tokens.radiusCard,
          }}
        >
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
            style={{
              backgroundColor: subtleBg,
              border: `1px solid ${tokens.colorBorder}`,
              color: dangerColor,
            }}
          >
            <XCircle className="h-6 w-6" />
          </div>
          <h1
            className="text-xl font-semibold tracking-tight"
            style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
          >
            {isNotFound ? "Заказ не найден" : "Не удалось загрузить заказ"}
          </h1>
          <p
            className="text-sm leading-relaxed"
            style={{ color: tokens.colorMuted }}
          >
            {error ||
              `Заказ ${orderNumber} не найден в магазине «${data.store.name}».`}
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
            {!isNotFound ? (
              <button
                type="button"
                onClick={() => void fetchOrder()}
                className="inline-flex min-h-[44px] items-center gap-2 px-4 py-2.5 text-sm font-medium"
                style={{
                  backgroundColor: tokens.colorBg,
                  color: tokens.colorText,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusButton,
                }}
              >
                <RotateCcw className="h-4 w-4" />
                Повторить
              </button>
            ) : (
              <button
                type="button"
                onClick={openTrackModal}
                className="inline-flex min-h-[44px] items-center gap-2 px-4 py-2.5 text-sm font-medium"
                style={{
                  backgroundColor: tokens.colorBg,
                  color: tokens.colorText,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusButton,
                }}
              >
                Другой номер заказа
              </button>
            )}
            <Link
              href={`/s/${encodeURIComponent(slug)}/catalog`}
              className="inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 text-sm font-medium"
              style={{
                backgroundColor: tokens.colorPrimary,
                color: primaryFg,
                borderRadius: tokens.radiusButton,
              }}
            >
              <ArrowLeft className="h-4 w-4" />
              В каталог
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const {
    order,
    items,
    shipments,
    fiscalReceipts,
    isVerifiedContact,
    store: storeContact,
  } = trackData;
  const isCancelledOrRefunded =
    order.status === "cancelled" || order.status === "refunded";
  const currentStepIdx = getStepIndex(order.status);
  const isPendingOnlinePayment =
    order.paymentStatus === "pending" &&
    order.paymentProvider !== "cod" &&
    order.paymentProvider !== "invoice_b2b";

  const hasStoreContacts = Boolean(
    storeContact.contactPhone ||
      storeContact.contactEmail ||
      storeContact.supportTelegram,
  );

  const paymentHref =
    order.paymentStatus === "pending"
      ? resolveSafePaymentHref(order.paymentUrl)
      : null;

  const telegramHref = storeContact.supportTelegram
    ? /^https?:\/\//i.test(storeContact.supportTelegram.trim())
      ? storeContact.supportTelegram.trim()
      : `https://t.me/${storeContact.supportTelegram.trim().replace(/^@/, "")}`
    : null;

  return (
    <main className="flex-1 py-6 sm:py-10">
      <div
        className="mx-auto px-4 sm:px-6 space-y-6"
        style={{ maxWidth: tokens.containerMaxWidth }}
      >
        {/* Top Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <Link
            href={`/s/${encodeURIComponent(slug)}/catalog`}
            className="inline-flex items-center gap-1.5 font-medium hover:underline underline-offset-4"
            style={{ color: tokens.colorMuted }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Продолжить покупки в «{data.store.name}»
          </Link>

          <button
            type="button"
            onClick={openTrackModal}
            className="font-medium underline underline-offset-4 hover:opacity-80"
            style={{ color: tokens.colorMuted }}
          >
            Проверить другой заказ
          </button>
        </div>

        {/* Order Status Header & Progress */}
        <section
          className="p-5 sm:p-7 space-y-6"
          style={{
            backgroundColor: tokens.colorSurface,
            border: `1px solid ${tokens.colorBorder}`,
            borderRadius: tokens.radiusCard,
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 font-medium"
                  style={{
                    backgroundColor: isCancelledOrRefunded
                      ? isDark
                        ? "rgba(244,63,94,0.16)"
                        : "rgba(244,63,94,0.1)"
                      : activeStepBg,
                    color: isCancelledOrRefunded
                      ? dangerColor
                      : tokens.colorText,
                    border: `1px solid ${tokens.colorBorder}`,
                    borderRadius: tokens.radiusButton,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: isCancelledOrRefunded
                        ? dangerColor
                        : successColor,
                    }}
                  />
                  {ORDER_STATUS_LABELS_RU[order.status] ?? order.statusLabel}
                </span>
                <span style={{ color: tokens.colorMuted }}>
                  от {formatDateRu(order.createdAt, { withTime: true })}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <h1
                  className={
                    themeCode === "urban"
                      ? "text-2xl sm:text-3xl font-extrabold uppercase tracking-tight"
                      : "text-2xl sm:text-3xl font-semibold tracking-tight"
                  }
                  style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
                >
                  Заказ {order.orderNumber}
                </h1>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText("Номер заказа скопирован", order.orderNumber)
                  }
                  aria-label="Скопировать номер заказа"
                  className="flex h-8 w-8 items-center justify-center opacity-60 hover:opacity-100 transition-opacity"
                  style={{
                    color: tokens.colorMuted,
                    borderRadius: tokens.radiusButton,
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {paymentHref ? (
                <a
                  href={paymentHref}
                  className="inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: tokens.colorPrimary,
                    color: primaryFg,
                    borderRadius: tokens.radiusButton,
                  }}
                >
                  <CreditCard className="h-4 w-4" />
                  <span>Оплатить {formatRub(order.totalKopecks)}</span>
                </a>
              ) : null}

              {fiscalReceipts.length > 0 ? (
                <a
                  href={`${getApiBaseUrl()}${fiscalReceipts[0]!.receiptUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium transition-opacity hover:opacity-85"
                  style={{
                    backgroundColor: tokens.colorBg,
                    color: tokens.colorText,
                    border: `1px solid ${tokens.colorBorder}`,
                    borderRadius: tokens.radiusButton,
                  }}
                >
                  <FileText className="h-4 w-4" />
                  <span>Электронный чек</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-60" />
                </a>
              ) : null}
            </div>
          </div>

          {/* Order Status Stepper */}
          {!isCancelledOrRefunded ? (
            <div className="space-y-3">
              {/* Desktop 5-Column Stepper */}
              <ol
                aria-label="Этапы выполнения заказа"
                className="hidden sm:grid sm:grid-cols-5 gap-2.5"
              >
                {ORDER_STEPS.map((step, idx) => {
                  const completed = currentStepIdx >= idx;
                  const isCurrent = currentStepIdx === idx;
                  return (
                    <li
                      key={step.status}
                      aria-current={isCurrent ? "step" : undefined}
                      className="p-3 flex items-center gap-2.5 transition-colors"
                      style={{
                        backgroundColor: isCurrent
                          ? activeStepBg
                          : tokens.colorBg,
                        border: isCurrent
                          ? `1.5px solid ${tokens.colorPrimary}`
                          : `1px solid ${tokens.colorBorder}`,
                        borderRadius: innerRadius,
                        opacity: completed ? 1 : 0.55,
                      }}
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-medium"
                        style={{
                          backgroundColor: completed
                            ? tokens.colorPrimary
                            : tokens.colorBorder,
                          color: completed ? primaryFg : tokens.colorMuted,
                        }}
                      >
                        {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                      </span>
                      <span className="text-xs font-medium leading-tight">
                        {step.label}
                      </span>
                    </li>
                  );
                })}
              </ol>

              {/* Mobile Clean Progress Bar + Steps */}
              <div className="sm:hidden space-y-2.5">
                <div
                  className="grid grid-cols-5 gap-1.5"
                  aria-hidden="true"
                >
                  {ORDER_STEPS.map((step, idx) => {
                    const completed = currentStepIdx >= idx;
                    return (
                      <div
                        key={step.status}
                        className="h-1.5 rounded-full"
                        style={{
                          backgroundColor: completed
                            ? tokens.colorPrimary
                            : tokens.colorBorder,
                        }}
                      />
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">
                    Этап {Math.max(1, currentStepIdx + 1)} из{" "}
                    {ORDER_STEPS.length}:{" "}
                    {ORDER_STEPS[Math.max(0, currentStepIdx)]?.label ??
                      order.statusLabel}
                  </span>
                  {currentStepIdx >= 0 &&
                  currentStepIdx < ORDER_STEPS.length - 1 ? (
                    <span style={{ color: tokens.colorMuted }}>
                      Далее: {ORDER_STEPS[currentStepIdx + 1]?.label}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            <div
              className="p-3.5 text-xs font-medium"
              style={{
                borderRadius: innerRadius,
                backgroundColor: isDark
                  ? "rgba(244,63,94,0.14)"
                  : "rgba(244,63,94,0.08)",
                border: `1px solid ${
                  isDark
                    ? "rgba(251,113,133,0.35)"
                    : "rgba(225,29,72,0.25)"
                }`,
                color: dangerColor,
              }}
            >
              Текущий статус заказа:{" "}
              {ORDER_STATUS_LABELS_RU[order.status] ?? order.statusLabel}.
            </div>
          )}
        </section>

        {/* Prominent Phone Verification Card (shown until buyer confirms phone via x-order-phone) */}
        {!isVerifiedContact ? (
          <section
            className="p-5 sm:p-6"
            style={{
              backgroundColor: tokens.colorSurface,
              border: `1px solid ${tokens.colorBorder}`,
              borderRadius: tokens.radiusCard,
            }}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (verifyPhone.trim()) {
                  void fetchOrder(verifyPhone.trim());
                }
              }}
              className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between"
            >
              <div className="space-y-1 max-w-xl">
                <h2 className="text-sm font-semibold inline-flex items-center gap-2">
                  <Lock
                    className="h-4 w-4 shrink-0"
                    style={{ color: tokens.colorMuted }}
                  />
                  <span>Подтвердите номер телефона из заказа</span>
                </h2>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: tokens.colorMuted }}
                >
                  Введите телефон получателя ({order.customerPhone}), чтобы
                  открыть полный адрес доставки, состав заказа, трек-номер
                  {isPendingOnlinePayment ? " и ссылку на оплату" : ""}.
                </p>
                {verifyError ? (
                  <p
                    role="alert"
                    className="pt-1 text-xs inline-flex items-center gap-1.5"
                    style={{ color: dangerColor }}
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{verifyError}</span>
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto">
                <div className="relative sm:w-60">
                  <label htmlFor="verifyOrderPhone" className="sr-only">
                    Номер телефона из заказа
                  </label>
                  <Phone
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: tokens.colorMuted }}
                  />
                  <input
                    id="verifyOrderPhone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={verifyPhone}
                    onChange={(e) => {
                      setVerifyPhone(e.target.value);
                      if (verifyError) setVerifyError(null);
                    }}
                    placeholder="+7 (999) 123-45-67"
                    className="h-11 w-full pl-10 pr-3.5 text-sm font-mono focus:outline-none"
                    style={{
                      backgroundColor: tokens.colorBg,
                      color: tokens.colorText,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: tokens.radiusButton,
                    }}
                  />
                </div>
                <button
                  type="submit"
                  disabled={verifying || !verifyPhone.trim()}
                  className="min-h-[44px] px-5 text-sm font-medium inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-45 shrink-0"
                  style={{
                    backgroundColor: tokens.colorPrimary,
                    color: primaryFg,
                    borderRadius: tokens.radiusButton,
                  }}
                >
                  {verifying ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : null}
                  <span>Показать детали</span>
                </button>
              </div>
            </form>
          </section>
        ) : null}

        {/* Main 2-Column Details */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left: Delivery Tracking Timeline + Items */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            {/* Delivery & Shipments */}
            <section
              className="p-5 sm:p-6 space-y-5"
              style={{
                backgroundColor: tokens.colorSurface,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusCard,
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  className="text-lg font-semibold tracking-tight inline-flex items-center gap-2"
                  style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
                >
                  <Truck
                    className="h-4 w-4 shrink-0"
                    style={{ color: tokens.colorMuted }}
                  />
                  <span>Доставка</span>
                </h2>
                <span
                  className="px-2.5 py-1 text-xs font-medium"
                  style={{
                    backgroundColor: tokens.colorBg,
                    color: tokens.colorText,
                    border: `1px solid ${tokens.colorBorder}`,
                    borderRadius: tokens.radiusButton,
                  }}
                >
                  {order.deliveryProviderName}
                </span>
              </div>

              <div
                className="p-4 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs"
                style={{
                  backgroundColor: tokens.colorBg,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: innerRadius,
                }}
              >
                <div className="space-y-0.5">
                  <p style={{ color: tokens.colorMuted }}>Способ получения</p>
                  <p className="font-medium text-sm">
                    {order.deliveryModeLabel}
                    {order.deliveryEtaText ? ` · ${order.deliveryEtaText}` : ""}
                  </p>
                </div>
                <div className="space-y-0.5">
                  <p style={{ color: tokens.colorMuted }}>Адрес получения</p>
                  {isVerifiedContact ? (
                    <p className="font-medium text-sm leading-snug">
                      {order.deliveryPvzName
                        ? `${order.deliveryPvzName} — `
                        : ""}
                      {order.deliveryAddress}
                    </p>
                  ) : (
                    <p className="font-medium text-sm">
                      г. {order.deliveryCity}
                      <span
                        className="block text-xs font-normal mt-0.5"
                        style={{ color: tokens.colorMuted }}
                      >
                        Точный адрес скрыт до подтверждения телефона
                      </span>
                    </p>
                  )}
                </div>
              </div>

              {!isVerifiedContact ? (
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: tokens.colorMuted }}
                >
                  Трек-номер и история перемещений откроются после подтверждения
                  номера телефона из заказа.
                </p>
              ) : shipments.length === 0 ? (
                <div
                  className="p-4 text-xs flex items-start gap-3 leading-relaxed"
                  style={{
                    backgroundColor: tokens.colorBg,
                    border: `1px solid ${tokens.colorBorder}`,
                    borderRadius: innerRadius,
                    color: tokens.colorMuted,
                  }}
                >
                  <Clock className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    Заказ готовится к отправке. Когда магазин передаст посылку в
                    службу {order.deliveryProviderName}, здесь появятся
                    трек-номер и статусы движения.
                  </span>
                </div>
              ) : (
                <div className="space-y-5">
                  {shipments.map((shipment) => (
                    <div key={shipment.id} className="space-y-4">
                      <div
                        className="flex flex-wrap items-center justify-between gap-3 p-3.5"
                        style={{
                          backgroundColor: tokens.colorBg,
                          border: `1px solid ${tokens.colorBorder}`,
                          borderRadius: innerRadius,
                        }}
                      >
                        <div>
                          <p
                            className="text-[11px]"
                            style={{ color: tokens.colorMuted }}
                          >
                            Трек-номер отправления
                          </p>
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span className="font-mono text-sm font-semibold">
                              {shipment.trackingNumber}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyText(
                                  "Трек-номер скопирован",
                                  shipment.trackingNumber,
                                )
                              }
                              aria-label="Скопировать трек-номер"
                              className="flex h-7 w-7 items-center justify-center opacity-70 hover:opacity-100"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <span
                          className="px-2.5 py-1 text-xs font-medium"
                          style={{
                            backgroundColor: activeStepBg,
                            color: tokens.colorText,
                            border: `1px solid ${tokens.colorBorder}`,
                            borderRadius: tokens.radiusButton,
                          }}
                        >
                          {SHIPMENT_STATUS_LABELS_RU[shipment.status] ??
                            shipment.statusLabel}
                        </span>
                      </div>

                      {shipment.trackingHistory.length > 0 ? (
                        <ol
                          className="relative ml-2.5 space-y-4 border-l pl-5"
                          style={{ borderColor: tokens.colorBorder }}
                        >
                          {[...shipment.trackingHistory]
                            .reverse()
                            .map((ev, idx) => (
                              <li key={idx} className="relative">
                                <span
                                  className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full"
                                  style={{
                                    backgroundColor:
                                      idx === 0
                                        ? tokens.colorPrimary
                                        : tokens.colorBorder,
                                  }}
                                />
                                <p className="text-xs font-semibold">
                                  {SHIPMENT_STATUS_LABELS_RU[ev.status] ??
                                    ev.status}
                                </p>
                                <p
                                  className="mt-0.5 text-xs leading-relaxed"
                                  style={{ color: tokens.colorMuted }}
                                >
                                  {ev.description}
                                </p>
                                <p
                                  className="mt-1 text-[11px] flex flex-wrap items-center gap-2"
                                  style={{ color: tokens.colorMuted }}
                                >
                                  {ev.location ? (
                                    <>
                                      <span className="inline-flex items-center gap-1">
                                        <MapPin className="h-3 w-3" />
                                        {ev.location}
                                      </span>
                                      <span>·</span>
                                    </>
                                  ) : null}
                                  <span>
                                    {formatDateRu(ev.timestamp, {
                                      short: true,
                                      withTime: true,
                                    })}
                                  </span>
                                </p>
                              </li>
                            ))}
                        </ol>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Items Summary */}
            <section
              className="p-5 sm:p-6 space-y-4"
              style={{
                backgroundColor: tokens.colorSurface,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusCard,
              }}
            >
              <h2
                className="text-lg font-semibold tracking-tight"
                style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
              >
                Состав заказа
              </h2>

              {!isVerifiedContact ? (
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: tokens.colorMuted }}
                >
                  Список заказанных позиций скрыт до подтверждения номера
                  телефона.
                </p>
              ) : items.length === 0 ? (
                <p className="text-xs" style={{ color: tokens.colorMuted }}>
                  Позиции заказа не найдены.
                </p>
              ) : (
                <ul
                  className="divide-y"
                  style={{ borderColor: tokens.colorBorder }}
                >
                  {items.map((item) => {
                    const safeImg = !isLegacyOrMissingImageUrl(item.imageUrl)
                      ? item.imageUrl!.trim()
                      : null;
                    const showVariant = isMeaningfulVariantTitle(
                      item.variantTitle,
                    );

                    return (
                      <li
                        key={item.id}
                        className="py-3.5 first:pt-1 last:pb-1 flex items-center gap-3.5"
                        style={{ borderColor: tokens.colorBorder }}
                      >
                        <div
                          className="h-16 w-14 shrink-0 overflow-hidden flex items-center justify-center"
                          style={{
                            backgroundColor: tokens.colorBg,
                            border: `1px solid ${tokens.colorBorder}`,
                            borderRadius: innerRadius,
                          }}
                        >
                          {safeImg ? (
                            <img
                              src={safeImg}
                              alt={item.title}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Package className="h-5 w-5 opacity-30" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-sm font-medium leading-snug">
                            {item.title}
                          </p>
                          <p
                            className="text-xs"
                            style={{ color: tokens.colorMuted }}
                          >
                            {showVariant ? `${item.variantTitle} · ` : ""}
                            {item.sku ? `Арт. ${item.sku} · ` : ""}
                            {item.quantity} шт. ×{" "}
                            {formatRub(item.unitPriceKopecks)}
                          </p>
                        </div>
                        <span className="text-sm font-semibold tabular-nums shrink-0">
                          {formatRub(item.totalPriceKopecks)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Right Column: Payment, Confirmed Receipts, Recipient & Store Contacts */}
          <aside className="lg:col-span-5 xl:col-span-4 space-y-5">
            {/* Payment & Totals Card */}
            <div
              className="p-5 sm:p-6 space-y-4"
              style={{
                backgroundColor: tokens.colorSurface,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusCard,
              }}
            >
              <h2
                className="text-base font-semibold tracking-tight"
                style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
              >
                Оплата и сумма
              </h2>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between gap-3">
                  <span style={{ color: tokens.colorMuted }}>
                    Способ оплаты
                  </span>
                  <span className="font-medium text-right">
                    {order.paymentProviderName}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span style={{ color: tokens.colorMuted }}>
                    Статус оплаты
                  </span>
                  <span
                    className="font-medium text-right"
                    style={{
                      color:
                        order.paymentStatus === "paid"
                          ? successColor
                          : order.paymentStatus === "failed"
                            ? dangerColor
                            : tokens.colorText,
                    }}
                  >
                    {PAYMENT_STATUS_LABELS_RU[order.paymentStatus] ??
                      order.paymentStatusLabel}
                  </span>
                </div>
              </div>

              <div
                className="pt-3 space-y-1.5 text-sm"
                style={{ borderTop: `1px solid ${tokens.colorBorder}` }}
              >
                <div className="flex justify-between text-xs sm:text-sm">
                  <span style={{ color: tokens.colorMuted }}>Товары</span>
                  <span className="tabular-nums">
                    {formatRub(order.subtotalKopecks)}
                  </span>
                </div>
                {order.discountKopecks > 0 ? (
                  <div
                    className="flex justify-between text-xs sm:text-sm"
                    style={{ color: successColor }}
                  >
                    <span>Скидка</span>
                    <span className="tabular-nums">
                      −{formatRub(order.discountKopecks)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between text-xs sm:text-sm">
                  <span style={{ color: tokens.colorMuted }}>Доставка</span>
                  <span className="tabular-nums">
                    {order.deliveryKopecks === 0
                      ? "Бесплатно"
                      : formatRub(order.deliveryKopecks)}
                  </span>
                </div>
                <div
                  className="pt-2.5 flex items-baseline justify-between text-base font-semibold"
                  style={{ borderTop: `1px solid ${tokens.colorBorder}` }}
                >
                  <span>Итого</span>
                  <span className="tabular-nums text-lg">
                    {formatRub(order.totalKopecks)}
                  </span>
                </div>
              </div>

              {paymentHref ? (
                <a
                  href={paymentHref}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 px-4 text-sm font-medium transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: tokens.colorPrimary,
                    color: primaryFg,
                    borderRadius: tokens.radiusButton,
                  }}
                >
                  <CreditCard className="h-4 w-4" />
                  <span>Перейти к оплате</span>
                </a>
              ) : null}
            </div>

            {/* Confirmed Electronic Receipts (only rendered when actual receipts exist) */}
            {fiscalReceipts.length > 0 ? (
              <div
                className="p-5 sm:p-6 space-y-3"
                style={{
                  backgroundColor: tokens.colorSurface,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusCard,
                }}
              >
                <h2 className="text-sm font-semibold">Чеки по заказу</h2>
                <div className="space-y-2.5">
                  {fiscalReceipts.map((r) => (
                    <div
                      key={r.id}
                      className="p-3.5 text-xs space-y-1.5"
                      style={{
                        backgroundColor: tokens.colorBg,
                        border: `1px solid ${tokens.colorBorder}`,
                        borderRadius: innerRadius,
                      }}
                    >
                      <div className="flex justify-between font-medium">
                        <span>
                          {r.receiptType === "sell_refund"
                            ? "Чек возврата"
                            : "Чек оплаты"}
                        </span>
                        <span className="tabular-nums">
                          {formatRub(r.amountKopecks)}
                        </span>
                      </div>
                      {r.ofdName ? (
                        <p style={{ color: tokens.colorMuted }}>{r.ofdName}</p>
                      ) : null}
                      {r.fiscalDocumentNumber ? (
                        <p
                          className="font-mono text-[11px]"
                          style={{ color: tokens.colorMuted }}
                        >
                          ФД {r.fiscalDocumentNumber}
                          {r.fiscalSign ? ` · ФП ${r.fiscalSign}` : ""}
                        </p>
                      ) : null}
                      <a
                        href={`${getApiBaseUrl()}${r.receiptUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 pt-1 font-medium underline underline-offset-2"
                        style={{ color: tokens.colorText }}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>Открыть чек</span>
                        <ExternalLink className="h-3 w-3 opacity-65" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Recipient Summary */}
            <div
              className="p-5 sm:p-6 space-y-3"
              style={{
                backgroundColor: tokens.colorSurface,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusCard,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">Получатель</h2>
                {isVerifiedContact ? (
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-medium"
                    style={{ color: successColor }}
                  >
                    <Check className="h-3 w-3" />
                    Подтверждён
                  </span>
                ) : null}
              </div>

              <dl className="text-xs space-y-1.5">
                <div className="flex justify-between gap-3">
                  <dt style={{ color: tokens.colorMuted }}>Имя</dt>
                  <dd className="font-medium text-right">
                    {order.customerName}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt style={{ color: tokens.colorMuted }}>Телефон</dt>
                  <dd className="font-mono font-medium text-right">
                    {order.customerPhone}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt style={{ color: tokens.colorMuted }}>Почта</dt>
                  <dd className="font-medium text-right truncate">
                    {order.customerEmail}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Store Contacts (rendered only when configured on store) */}
            {hasStoreContacts ? (
              <div
                className="p-5 sm:p-6 space-y-2.5 text-xs"
                style={{
                  backgroundColor: tokens.colorSurface,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusCard,
                }}
              >
                <h2 className="text-sm font-semibold">Связь с магазином</h2>
                <div className="space-y-1.5" style={{ color: tokens.colorMuted }}>
                  {storeContact.contactPhone ? (
                    <p>
                      Телефон:{" "}
                      <a
                        href={`tel:${storeContact.contactPhone}`}
                        className="font-medium underline underline-offset-2"
                        style={{ color: tokens.colorText }}
                      >
                        {storeContact.contactPhone}
                      </a>
                    </p>
                  ) : null}
                  {storeContact.contactEmail ? (
                    <p>
                      Почта:{" "}
                      <a
                        href={`mailto:${storeContact.contactEmail}`}
                        className="font-medium underline underline-offset-2"
                        style={{ color: tokens.colorText }}
                      >
                        {storeContact.contactEmail}
                      </a>
                    </p>
                  ) : null}
                  {telegramHref ? (
                    <p>
                      Telegram:{" "}
                      <a
                        href={telegramHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium underline underline-offset-2"
                        style={{ color: tokens.colorText }}
                      >
                        {storeContact.supportTelegram}
                      </a>
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    </main>
  );
}
