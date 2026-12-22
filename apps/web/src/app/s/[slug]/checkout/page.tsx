"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  Check,
  ChevronDown,
  CreditCard,
  Loader2,
  MapPin,
  Package,
  QrCode,
  RotateCcw,
  Search,
  ShoppingBag,
  Tag,
  Truck,
} from "lucide-react";
import {
  DELIVERY_MODE_LABELS_RU,
  formatCountRu,
  formatRub,
  RUSSIAN_CITIES,
  type DeliveryMode,
  type DeliveryTariff,
  type PaymentProviderCode,
  type PickupPoint,
  type ThemeTokens,
} from "@vitrina/shared";
import { ApiError, apiPost } from "@/lib/api";
import { useToast } from "@/components/ui";
import { useCart } from "@/components/storefront/CartProvider";
import { PvzMapPicker } from "@/components/storefront/PvzMapPicker";
import {
  isDarkColor,
  isLegacyOrMissingImageUrl,
  resolveFontFamily,
  useStorefront,
} from "@/components/storefront/types";

interface DeliveryQuoteApiResponse {
  fromCity: string;
  toCity: string;
  weightGrams: number;
  tariffs: DeliveryTariff[];
}

interface CheckoutApiResponse {
  order: {
    id: string;
    orderNumber: string;
    status: string;
    paymentStatus?: string;
    totalKopecks: number;
  };
  orderNumber?: string;
  message?: string;
  paymentAvailable?: boolean;
  payment: {
    provider: PaymentProviderCode;
    externalPaymentId: string | null;
    paymentUrl: string | null;
    qrPayload: string | null;
    isSandbox: boolean;
    status: string;
    instructions: string | null;
  };
  paymentUrl: string | null;
  qrPayload?: string | null;
}

const DEFAULT_POPULAR_CITIES = [
  "Москва",
  "Санкт-Петербург",
  "Казань",
  "Екатеринбург",
  "Новосибирск",
  "Краснодар",
];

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

function isPickupMode(mode: DeliveryMode): boolean {
  return (
    mode === "pvz" ||
    mode === "postamat" ||
    mode === "post_office" ||
    mode === "pickup"
  );
}

function formatEtaText(minDays: number, maxDays: number): string {
  if (minDays <= 0 && maxDays <= 0) return "сегодня";
  if (minDays === maxDays) return `${minDays} дн.`;
  return `${minDays}–${maxDays} дн.`;
}

function formatRuPhoneInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  let clean = digits;
  if (clean.startsWith("8")) clean = "7" + clean.slice(1);
  if (!clean.startsWith("7")) clean = "7" + clean;
  clean = clean.slice(0, 11);

  const p1 = clean.slice(1, 4);
  const p2 = clean.slice(4, 7);
  const p3 = clean.slice(7, 9);
  const p4 = clean.slice(9, 11);

  let out = "+7";
  if (p1) out += ` (${p1}`;
  if (p1.length === 3) out += ")";
  if (p2) out += ` ${p2}`;
  if (p3) out += `-${p3}`;
  if (p4) out += `-${p4}`;
  return out;
}

function resolvePaymentNavigation(paymentUrl: string): {
  internalPath: string | null;
  externalUrl: string | null;
} {
  const clean = paymentUrl.trim();
  if (clean.startsWith("/") && !clean.startsWith("//")) {
    return { internalPath: clean, externalUrl: clean };
  }
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { internalPath: null, externalUrl: null };
    }
    if (
      typeof window !== "undefined" &&
      parsed.origin === window.location.origin
    ) {
      return {
        internalPath: `${parsed.pathname}${parsed.search}${parsed.hash}`,
        externalUrl: clean,
      };
    }
    if (parsed.pathname.startsWith("/checkout/sandbox-pay/")) {
      return {
        internalPath: `${parsed.pathname}${parsed.search}${parsed.hash}`,
        externalUrl: clean,
      };
    }
    return { internalPath: null, externalUrl: clean };
  } catch {
    return { internalPath: null, externalUrl: null };
  }
}

export default function StorefrontCheckoutPage() {
  const router = useRouter();
  const { slug, data, tokens } = useStorefront();
  const cart = useCart();
  const toast = useToast();
  const isDark = isDarkColor(tokens.colorSurface);
  const themeCode = data.theme.config.themeCode;

  const initialCity = data.store.city?.trim() || "Москва";

  // Section 1: Customer
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("+7 ");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [consent152Fz, setConsent152Fz] = useState(true);
  const [acceptsMarketing, setAcceptsMarketing] = useState(false);

  // Section 2: City & Delivery
  const [selectedCity, setSelectedCity] = useState(initialCity);
  const [citySearch, setCitySearch] = useState(initialCity);
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);

  const [tariffs, setTariffs] = useState<DeliveryTariff[]>([]);
  const [tariffsLoading, setTariffsLoading] = useState(false);
  const [tariffsError, setTariffsError] = useState<string | null>(null);
  const [quotedSignature, setQuotedSignature] = useState<string | null>(null);
  const [quotesReloadTick, setQuotesReloadTick] = useState(0);
  const quoteRequestIdRef = useRef(0);
  const [selectedTariffKey, setSelectedTariffKey] = useState<string | null>(
    null,
  );
  const [selectedPvz, setSelectedPvz] = useState<PickupPoint | null>(null);

  // Courier address fields
  const [courierStreet, setCourierStreet] = useState("");
  const [courierHouse, setCourierHouse] = useState("");
  const [courierApartment, setCourierApartment] = useState("");
  const [courierPostalCode, setCourierPostalCode] = useState("");

  // Section 3: Payment
  const paymentProviders = data.paymentProviders ?? [];
  const [selectedPaymentProvider, setSelectedPaymentProvider] =
    useState<PaymentProviderCode>(
      paymentProviders[0]?.providerCode ?? "vitrina_pay",
    );

  // Promo code inline state
  const [promoInput, setPromoInput] = useState(cart.promoCode ?? "");
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  // Mobile order summary drawer toggle
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);

  // Submission & post-submit redirect state
  const [submitting, setSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<{
    orderNumber: string;
    targetHref: string;
    isPaymentRedirect: boolean;
    paymentUnavailable: boolean;
    message: string | null;
  } | null>(null);

  const errorBannerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPromoInput(cart.promoCode ?? "");
  }, [cart.promoCode]);

  useEffect(() => {
    if (
      paymentProviders.length > 0 &&
      !paymentProviders.some((p) => p.providerCode === selectedPaymentProvider)
    ) {
      setSelectedPaymentProvider(paymentProviders[0]!.providerCode);
    }
  }, [paymentProviders, selectedPaymentProvider]);

  useEffect(() => {
    if (submitError && errorBannerRef.current) {
      errorBannerRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [submitError]);

  const popularCities = useMemo(() => {
    const storeCity = data.store.city?.trim();
    if (
      storeCity &&
      !DEFAULT_POPULAR_CITIES.some(
        (c) => c.toLowerCase() === storeCity.toLowerCase(),
      )
    ) {
      return [storeCity, ...DEFAULT_POPULAR_CITIES.slice(0, 5)];
    }
    return DEFAULT_POPULAR_CITIES;
  }, [data.store.city]);

  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    if (!q) return RUSSIAN_CITIES;
    return RUSSIAN_CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q),
    );
  }, [citySearch]);

  // Published legal pages (only link pages that actually exist in store)
  const privacyPage = useMemo(
    () =>
      data.pages.find(
        (p) =>
          p.slug.includes("politika") ||
          p.slug.includes("privacy") ||
          p.slug.includes("konfident"),
      ) ?? null,
    [data.pages],
  );

  const offerPage = useMemo(
    () =>
      data.pages.find(
        (p) =>
          p.slug.includes("oferta") ||
          p.slug.includes("terms") ||
          p.slug.includes("usloviya"),
      ) ?? null,
    [data.pages],
  );

  const effectiveQuoteWeight = Math.max(50, cart.totalWeightGrams || 700);
  const currentQuoteSignature = `${selectedCity.trim().toLowerCase()}|${effectiveQuoteWeight}|${cart.subtotalKopecks}`;
  const cityInputDirty =
    citySearch.trim().length > 0 &&
    citySearch.trim().toLowerCase() !== selectedCity.trim().toLowerCase();

  // Fetch live delivery quotes when city or cart totals change
  const loadQuotes = useCallback(
    async (signal?: AbortSignal) => {
      const cityToQuote = selectedCity.trim();
      if (!cityToQuote || cart.items.length === 0) return;
      const reqId = ++quoteRequestIdRef.current;
      const weightToQuote = Math.max(50, cart.totalWeightGrams || 700);
      const subtotalToQuote = cart.subtotalKopecks;
      const signature = `${cityToQuote.toLowerCase()}|${weightToQuote}|${subtotalToQuote}`;

      setTariffsLoading(true);
      setTariffsError(null);
      try {
        const res = await apiPost<DeliveryQuoteApiResponse>(
          `/api/storefront/${encodeURIComponent(slug)}/delivery/quote`,
          {
            city: cityToQuote,
            weightGrams: weightToQuote,
            subtotalKopecks: subtotalToQuote,
          },
          { skipAuthRefresh: true, signal },
        );
        if (signal?.aborted || reqId !== quoteRequestIdRef.current) return;
        const list = res.tariffs ?? [];
        setTariffs(list);
        setQuotedSignature(signature);
        setSelectedTariffKey((prev) => {
          if (
            prev &&
            list.some((t) => `${t.providerCode}:${t.tariffCode}` === prev)
          ) {
            return prev;
          }
          const first = list[0];
          return first ? `${first.providerCode}:${first.tariffCode}` : null;
        });
      } catch (err) {
        if (signal?.aborted || reqId !== quoteRequestIdRef.current) return;
        setQuotedSignature(null);
        setTariffs([]);
        setSelectedTariffKey(null);
        setTariffsError(
          err instanceof ApiError
            ? err.message
            : "Не удалось рассчитать стоимость доставки.",
        );
      } finally {
        if (!signal?.aborted && reqId === quoteRequestIdRef.current) {
          setTariffsLoading(false);
        }
      }
    },
    [
      slug,
      selectedCity,
      cart.totalWeightGrams,
      cart.subtotalKopecks,
      cart.items.length,
    ],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    void loadQuotes(ctrl.signal);
    return () => ctrl.abort();
  }, [loadQuotes, quotesReloadTick]);

  const tariffsAreFresh =
    !tariffsLoading &&
    !tariffsError &&
    !cityInputDirty &&
    quotedSignature === currentQuoteSignature;

  const selectedTariff = useMemo(() => {
    if (!tariffsAreFresh) return null;
    if (!selectedTariffKey) return tariffs[0] ?? null;
    return (
      tariffs.find(
        (t) => `${t.providerCode}:${t.tariffCode}` === selectedTariffKey,
      ) ??
      tariffs[0] ??
      null
    );
  }, [tariffs, selectedTariffKey, tariffsAreFresh]);

  // Reset selected PVZ when switching carrier or city
  useEffect(() => {
    setSelectedPvz(null);
  }, [selectedCity, selectedTariff?.providerCode, selectedTariff?.mode]);

  const effectiveDeliveryKopecks = useMemo(() => {
    if (!selectedTariff) return 0;
    if (cart.promoValidation?.valid && cart.promoValidation.freeShipping) {
      return 0;
    }
    return selectedTariff.priceKopecks;
  }, [selectedTariff, cart.promoValidation]);

  const finalTotalKopecks = Math.max(
    0,
    cart.subtotalKopecks - cart.discountKopecks + effectiveDeliveryKopecks,
  );

  const minOrderKopecks = data.store.settings?.minOrderKopecks ?? 0;
  const belowMinOrder =
    minOrderKopecks > 0 && cart.subtotalKopecks < minOrderKopecks;

  function chooseCity(cityName: string) {
    const clean = cityName.trim();
    if (!clean) return;
    const changed = clean.toLowerCase() !== selectedCity.trim().toLowerCase();
    setCitySearch(clean);
    setCityDropdownOpen(false);
    if (changed) {
      setTariffs([]);
      setSelectedTariffKey(null);
      setSelectedPvz(null);
      setQuotedSignature(null);
      setTariffsError(null);
      setTariffsLoading(true);
      setSelectedCity(clean);
    } else if (clean !== selectedCity) {
      setSelectedCity(clean);
    }
  }

  function commitCityInputOnBlur() {
    setCityDropdownOpen(false);
    const trimmed = citySearch.trim();
    if (!trimmed) {
      setCitySearch(selectedCity);
      return;
    }
    const exactMatch = RUSSIAN_CITIES.find(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (exactMatch) {
      chooseCity(exactMatch.name);
      return;
    }
    if (trimmed.length >= 2) {
      chooseCity(trimmed);
    } else {
      setCitySearch(selectedCity);
    }
  }

  async function handleApplyPromo() {
    const code = promoInput.trim();
    if (!code) return;
    setPromoBusy(true);
    setPromoError(null);
    try {
      const res = await cart.applyPromo(code);
      if (!res.valid) {
        setPromoError(res.message);
      } else {
        toast.success("Промокод применён", res.message);
      }
    } finally {
      setPromoBusy(false);
    }
  }

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitInFlightRef.current || submitting || completedOrder) {
      return;
    }
    setSubmitError(null);

    if (
      !paymentProviders.some(
        (p) => p.providerCode === selectedPaymentProvider,
      )
    ) {
      setSubmitError("Выберите доступный способ оплаты.");
      return;
    }
    if (belowMinOrder) {
      setSubmitError(
        `Минимальная сумма заказа — ${formatRub(minOrderKopecks)}.`,
      );
      return;
    }
    if (!customerName.trim() || customerName.trim().length < 2) {
      setSubmitError("Укажите имя и фамилию получателя (минимум 2 символа).");
      return;
    }
    if (customerPhone.replace(/\D/g, "").length !== 11) {
      setSubmitError("Укажите номер телефона в формате +7 (999) 123-45-67.");
      return;
    }
    if (!customerEmail.trim() || !customerEmail.includes("@")) {
      setSubmitError("Укажите корректный адрес электронной почты.");
      return;
    }
    if (!consent152Fz) {
      setSubmitError(
        "Для оформления заказа необходимо согласие на обработку персональных данных.",
      );
      return;
    }
    if (cityInputDirty || tariffsLoading || !tariffsAreFresh || !selectedTariff) {
      setSubmitError(
        "Дождитесь расчёта актуальных тарифов доставки для выбранного города.",
      );
      return;
    }

    let deliveryAddress = "";
    let deliveryPvzCode: string | null = null;
    let deliveryPvzName: string | null = null;

    if (isPickupMode(selectedTariff.mode)) {
      if (!selectedPvz) {
        setSubmitError("Выберите пункт выдачи на карте или в списке.");
        return;
      }
      deliveryAddress = selectedPvz.address;
      deliveryPvzCode = selectedPvz.code;
      deliveryPvzName = selectedPvz.name;
    } else {
      if (!courierStreet.trim() || !courierHouse.trim()) {
        setSubmitError("Укажите улицу и номер дома для доставки курьером.");
        return;
      }
      const parts = [
        courierPostalCode.trim() ? courierPostalCode.trim() : null,
        `г. ${selectedCity}`,
        courierStreet.trim(),
        `д. ${courierHouse.trim()}`,
        courierApartment.trim() ? `кв./оф. ${courierApartment.trim()}` : null,
      ].filter(Boolean);
      deliveryAddress = parts.join(", ");
    }

    submitInFlightRef.current = true;
    setSubmitting(true);
    try {
      const res = await apiPost<CheckoutApiResponse>(
        `/api/storefront/${encodeURIComponent(slug)}/checkout`,
        {
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          deliveryProvider: selectedTariff.providerCode,
          deliveryMode: selectedTariff.mode,
          deliveryCity: selectedCity,
          deliveryAddress,
          deliveryPvzCode,
          deliveryPvzName,
          deliveryTariffCode: selectedTariff.tariffCode,
          paymentProvider: selectedPaymentProvider,
          promoCode:
            cart.promoValidation?.valid && cart.promoCode
              ? cart.promoCode
              : null,
          customerNote: customerNote.trim() || null,
          consent152Fz,
          acceptsMarketing,
          sessionToken: cart.sessionToken ?? undefined,
          items: cart.items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        },
        {
          skipAuthRefresh: true,
          headers: cart.sessionToken
            ? { "x-cart-token": cart.sessionToken }
            : undefined,
        },
      );

      const createdOrderNumber =
        res.order?.orderNumber || res.orderNumber || "";
      const payUrl =
        res.paymentUrl ??
        res.payment?.paymentUrl ??
        res.qrPayload ??
        res.payment?.qrPayload ??
        null;
      const trackPath = `/s/${encodeURIComponent(slug)}/track/${encodeURIComponent(createdOrderNumber)}`;

      const effectiveProvider = res.payment?.provider ?? selectedPaymentProvider;
      const isOfflineProvider =
        effectiveProvider === "cod" || effectiveProvider === "invoice_b2b";
      const paymentStatusLower = (res.payment?.status ?? "").trim().toLowerCase();
      const explicitPaymentFailure =
        res.paymentAvailable === false ||
        paymentStatusLower === "failed" ||
        paymentStatusLower === "canceled" ||
        paymentStatusLower === "cancelled" ||
        paymentStatusLower === "rejected" ||
        paymentStatusLower === "error";

      let targetHref = trackPath;
      let internalTarget: string | null = trackPath;
      let hasValidPayTarget = false;
      if (!explicitPaymentFailure && payUrl) {
        const nav = resolvePaymentNavigation(payUrl);
        if (nav.internalPath) {
          internalTarget = nav.internalPath;
          targetHref = nav.internalPath;
          hasValidPayTarget = true;
        } else if (nav.externalUrl) {
          internalTarget = null;
          targetHref = nav.externalUrl;
          hasValidPayTarget = true;
        }
      }

      const paymentUnavailable =
        explicitPaymentFailure || (!isOfflineProvider && !hasValidPayTarget);
      const fallbackUnavailableMsg = `Заказ ${createdOrderNumber} оформлен, но переход к онлайн-оплате сейчас временно недоступен. Пожалуйста, не оформляйте заказ повторно — сохраните номер заказа для проверки статуса и оплаты позже.`;
      const resultMessage = paymentUnavailable
        ? res.message || res.payment?.instructions || fallbackUnavailableMsg
        : res.payment?.instructions || null;

      setCompletedOrder({
        orderNumber: createdOrderNumber,
        targetHref: paymentUnavailable ? trackPath : targetHref,
        isPaymentRedirect: !paymentUnavailable && hasValidPayTarget,
        paymentUnavailable,
        message: resultMessage,
      });

      // Refresh cart (server cleared it)
      await cart.refreshCart();

      if (paymentUnavailable) {
        toast.info(
          `Заказ ${createdOrderNumber} оформлен`,
          resultMessage ?? fallbackUnavailableMsg,
        );
        return;
      }

      toast.success(
        `Заказ ${createdOrderNumber} оформлен`,
        hasValidPayTarget
          ? "Переходим к оплате заказа..."
          : "Переходим на страницу отслеживания.",
      );

      if (internalTarget) {
        router.push(internalTarget);
      } else {
        window.location.href = targetHref;
      }
    } catch (err) {
      const detailsObj =
        err instanceof ApiError &&
        err.details &&
        typeof err.details === "object"
          ? (err.details as Record<string, unknown>)
          : null;
      const errOrderNumber =
        typeof detailsObj?.orderNumber === "string" &&
        detailsObj.orderNumber.trim()
          ? detailsObj.orderNumber.trim()
          : null;

      if (errOrderNumber) {
        const trackPath = `/s/${encodeURIComponent(slug)}/track/${encodeURIComponent(errOrderNumber)}`;
        const msg =
          err instanceof ApiError && err.message
            ? err.message
            : `Заказ ${errOrderNumber} уже создан, но онлайн-оплата временно недоступна. Не оформляйте заказ повторно.`;
        setCompletedOrder({
          orderNumber: errOrderNumber,
          targetHref: trackPath,
          isPaymentRedirect: false,
          paymentUnavailable: true,
          message: msg,
        });
        void cart.refreshCart();
        toast.info(`Заказ ${errOrderNumber} оформлен`, msg);
        return;
      }

      submitInFlightRef.current = false;
      setSubmitting(false);
      const msg =
        err instanceof ApiError
          ? err.message
          : "Не удалось оформить заказ. Проверьте введённые данные и попробуйте снова.";
      setSubmitError(msg);
      toast.error("Ошибка оформления заказа", msg);
    }
  }

  const innerRadius = getInnerRadius(tokens.radiusCard);
  const primaryFg =
    tokens.colorPrimaryText ||
    (isDarkColor(tokens.colorPrimary) ? "#FFFFFF" : "#111111");
  const subtleBg = isDark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.035)";
  const selectedTint = withAlpha(
    tokens.colorPrimary,
    isDark ? 0.16 : 0.06,
    subtleBg,
  );
  const successColor = isDark ? "#6EE7B7" : "#15803D";
  const dangerColor = isDark ? "#FDA4AF" : "#BE123C";

  const inputStyle: React.CSSProperties = {
    backgroundColor: tokens.colorBg,
    color: tokens.colorText,
    border: `1px solid ${tokens.colorBorder}`,
    borderRadius: tokens.radiusButton,
  };

  const textareaStyle: React.CSSProperties = {
    backgroundColor: tokens.colorBg,
    color: tokens.colorText,
    border: `1px solid ${tokens.colorBorder}`,
    borderRadius: innerRadius,
  };

  if (completedOrder) {
    if (completedOrder.paymentUnavailable) {
      return (
        <main className="flex-1 py-20 px-4">
          <div
            role="status"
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
                color: tokens.colorPrimary,
              }}
            >
              <AlertCircle className="h-6 w-6" />
            </div>
            <h1
              className="text-xl font-semibold tracking-tight"
              style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
            >
              Заказ {completedOrder.orderNumber} оформлен
            </h1>
            <p
              className="text-sm leading-relaxed"
              style={{ color: tokens.colorMuted }}
            >
              {completedOrder.message ??
                `Онлайн-оплата сейчас временно недоступна. Пожалуйста, не оформляйте заказ повторно — заказ № ${completedOrder.orderNumber} уже сохранён и ожидает оплаты.`}
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <Link
                href={completedOrder.targetHref}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium"
                style={{
                  backgroundColor: tokens.colorPrimary,
                  color: primaryFg,
                  borderRadius: tokens.radiusButton,
                }}
              >
                <span>Открыть заказ</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={`/s/${encodeURIComponent(slug)}/catalog`}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium"
                style={{
                  backgroundColor: tokens.colorBg,
                  color: tokens.colorText,
                  border: `1px solid ${tokens.colorBorder}`,
                  borderRadius: tokens.radiusButton,
                }}
              >
                <span>В каталог</span>
              </Link>
            </div>
          </div>
        </main>
      );
    }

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
          <Loader2
            className="mx-auto h-7 w-7 animate-spin"
            style={{ color: tokens.colorPrimary }}
          />
          <h1
            className="text-xl font-semibold tracking-tight"
            style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
          >
            Заказ {completedOrder.orderNumber} оформлен
          </h1>
          <p className="text-sm" style={{ color: tokens.colorMuted }}>
            {completedOrder.isPaymentRedirect
              ? "Перенаправляем на страницу оплаты..."
              : "Открываем страницу отслеживания заказа..."}
          </p>
          <div className="pt-2">
            <a
              href={completedOrder.targetHref}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium"
              style={{
                backgroundColor: tokens.colorPrimary,
                color: primaryFg,
                borderRadius: tokens.radiusButton,
              }}
            >
              <span>
                {completedOrder.isPaymentRedirect
                  ? "Перейти к оплате"
                  : "Открыть заказ"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </main>
    );
  }

  if (cart.loading) {
    return (
      <main className="flex-1 flex items-center justify-center py-24">
        <Loader2
          className="h-7 w-7 animate-spin"
          style={{ color: tokens.colorPrimary }}
        />
      </main>
    );
  }

  if (cart.items.length === 0) {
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
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-full"
            style={{
              backgroundColor: subtleBg,
              border: `1px solid ${tokens.colorBorder}`,
            }}
          >
            <ShoppingBag
              className="h-6 w-6"
              style={{ color: tokens.colorMuted }}
            />
          </div>
          <h1
            className="text-2xl font-semibold tracking-tight"
            style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
          >
            В корзине пока пусто
          </h1>
          <p
            className="text-sm leading-relaxed"
            style={{ color: tokens.colorMuted }}
          >
            Добавьте товары из каталога «{data.store.name}», чтобы перейти к
            оформлению заказа.
          </p>
          <Link
            href={`/s/${encodeURIComponent(slug)}/catalog`}
            className="inline-flex min-h-[44px] items-center gap-2 px-6 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
            style={{
              backgroundColor: tokens.colorPrimary,
              color: primaryFg,
              borderRadius: tokens.radiusButton,
            }}
          >
            <ArrowLeft className="h-4 w-4" />
            Перейти в каталог
          </Link>
        </div>
      </main>
    );
  }

  const renderSummaryLineItems = () => (
    <ul
      className="space-y-3 max-h-64 overflow-y-auto pr-1"
      style={{
        borderBottom: `1px solid ${tokens.colorBorder}`,
        paddingBottom: "16px",
      }}
    >
      {cart.items.map((item) => {
        const safeImg = !isLegacyOrMissingImageUrl(item.imageUrl)
          ? item.imageUrl!.trim()
          : null;
        const showVariant = isMeaningfulVariantTitle(item.variantTitle);
        return (
          <li key={item.variantId} className="flex items-center gap-3">
            <div
              className="h-14 w-12 shrink-0 overflow-hidden flex items-center justify-center"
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
                <Package className="h-4 w-4 opacity-35" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium leading-snug line-clamp-2">
                {item.title}
              </p>
              <p className="text-[11px]" style={{ color: tokens.colorMuted }}>
                {showVariant ? `${item.variantTitle} · ` : ""}
                {item.quantity} шт.
              </p>
            </div>
            <span className="text-xs font-semibold tabular-nums shrink-0">
              {formatRub(item.unitPriceKopecks * item.quantity)}
            </span>
          </li>
        );
      })}
    </ul>
  );

  return (
    <main className="flex-1 py-6 sm:py-10">
      <div
        className="mx-auto px-4 sm:px-6 space-y-6"
        style={{ maxWidth: tokens.containerMaxWidth }}
      >
        {/* Top Back Navigation & Heading */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Link
              href={`/s/${encodeURIComponent(slug)}/catalog`}
              className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline underline-offset-4"
              style={{ color: tokens.colorMuted }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Вернуться в каталог
            </Link>
            <h1
              className={
                themeCode === "urban"
                  ? "mt-1.5 text-2xl sm:text-4xl font-extrabold uppercase tracking-tight"
                  : "mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight"
              }
              style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
            >
              Оформление заказа
            </h1>
          </div>

          <button
            type="button"
            onClick={cart.openDrawer}
            className="text-xs font-medium underline underline-offset-4 hover:opacity-80"
            style={{ color: tokens.colorMuted }}
          >
            Изменить корзину ({cart.itemCount})
          </button>
        </div>

        {/* Cart Warnings if stock changed */}
        {cart.warnings.length > 0 ? (
          <div className="space-y-1.5" role="status">
            {cart.warnings.map((w, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 p-3.5 text-xs"
                style={{
                  borderRadius: innerRadius,
                  backgroundColor: isDark
                    ? "rgba(245, 158, 11, 0.14)"
                    : "rgba(245, 158, 11, 0.1)",
                  border: `1px solid ${
                    isDark
                      ? "rgba(251, 191, 36, 0.3)"
                      : "rgba(217, 119, 6, 0.25)"
                  }`,
                  color: isDark ? "#FDE68A" : "#92400E",
                }}
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        ) : null}

        {/* Mobile Collapsible Order Summary Bar */}
        <div
          className="lg:hidden overflow-hidden"
          style={{
            backgroundColor: tokens.colorSurface,
            border: `1px solid ${tokens.colorBorder}`,
            borderRadius: tokens.radiusCard,
          }}
        >
          <button
            type="button"
            onClick={() => setMobileSummaryOpen((v) => !v)}
            aria-expanded={mobileSummaryOpen}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
          >
            <span className="inline-flex items-center gap-2 text-sm font-medium">
              <ShoppingBag
                className="h-4 w-4 shrink-0"
                style={{ color: tokens.colorMuted }}
              />
              <span>
                Состав заказа (
                {formatCountRu(cart.itemCount, ["товар", "товара", "товаров"])})
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  mobileSummaryOpen ? "rotate-180" : ""
                }`}
                style={{ color: tokens.colorMuted }}
              />
            </span>
            <span className="text-base font-semibold tabular-nums">
              {formatRub(finalTotalKopecks)}
            </span>
          </button>

          {mobileSummaryOpen ? (
            <div
              className="px-4 pb-4 pt-3 space-y-3"
              style={{ borderTop: `1px solid ${tokens.colorBorder}` }}
            >
              {renderSummaryLineItems()}
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span style={{ color: tokens.colorMuted }}>Товары</span>
                  <span className="tabular-nums">
                    {formatRub(cart.subtotalKopecks)}
                  </span>
                </div>
                {cart.discountKopecks > 0 ? (
                  <div
                    className="flex justify-between"
                    style={{ color: successColor }}
                  >
                    <span>Скидка</span>
                    <span className="tabular-nums">
                      −{formatRub(cart.discountKopecks)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span style={{ color: tokens.colorMuted }}>
                    Доставка{" "}
                    {selectedTariff ? `(${selectedTariff.providerName})` : ""}
                  </span>
                  <span className="tabular-nums">
                    {selectedTariff
                      ? effectiveDeliveryKopecks === 0
                        ? "Бесплатно"
                        : formatRub(effectiveDeliveryKopecks)
                      : "—"}
                  </span>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <form
          onSubmit={handleCheckoutSubmit}
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8 items-start"
        >
          {/* Left Column: 3 Steps */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            {/* STEP 1: Customer */}
            <section
              className="p-5 sm:p-7 space-y-5"
              style={{
                backgroundColor: tokens.colorSurface,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusCard,
              }}
            >
              <div className="flex items-center gap-3">
                <span
                  className="flex h-6 w-6 items-center justify-center text-xs font-semibold"
                  style={{
                    backgroundColor: tokens.colorPrimary,
                    color: primaryFg,
                    borderRadius: themeCode === "urban" ? "0px" : "9999px",
                  }}
                >
                  1
                </span>
                <h2
                  className="text-lg font-semibold tracking-tight"
                  style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
                >
                  Контактные данные
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2 space-y-1.5">
                  <label
                    htmlFor="customerName"
                    className="block text-xs font-medium"
                  >
                    Имя и фамилия получателя{" "}
                    <span style={{ color: dangerColor }}>*</span>
                  </label>
                  <input
                    type="text"
                    required
                    id="customerName"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Алексей Иванов"
                    className="h-11 w-full px-3.5 text-sm focus:outline-none"
                    style={inputStyle}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="customerPhone"
                    className="block text-xs font-medium"
                  >
                    Телефон <span style={{ color: dangerColor }}>*</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    id="customerPhone"
                    autoComplete="tel"
                    value={customerPhone}
                    onChange={(e) =>
                      setCustomerPhone(formatRuPhoneInput(e.target.value))
                    }
                    placeholder="+7 (999) 123-45-67"
                    className="h-11 w-full px-3.5 text-sm font-mono focus:outline-none"
                    style={inputStyle}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="customerEmail"
                    className="block text-xs font-medium"
                  >
                    Электронная почта{" "}
                    <span style={{ color: dangerColor }}>*</span>
                  </label>
                  <input
                    type="email"
                    inputMode="email"
                    required
                    id="customerEmail"
                    autoComplete="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="alexey@example.ru"
                    className="h-11 w-full px-3.5 text-sm focus:outline-none"
                    style={inputStyle}
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label
                    htmlFor="customerNote"
                    className="block text-xs font-medium"
                  >
                    Комментарий к заказу (необязательно)
                  </label>
                  <textarea
                    id="customerNote"
                    rows={2}
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    placeholder="Пожелания по комплектации или времени звонка"
                    className="w-full p-3.5 text-sm focus:outline-none"
                    style={textareaStyle}
                  />
                </div>
              </div>

              {/* Personal Data Consent */}
              <div
                className="pt-3.5 space-y-2.5 text-xs leading-relaxed"
                style={{ borderTop: `1px solid ${tokens.colorBorder}` }}
              >
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={consent152Fz}
                    onChange={(e) => setConsent152Fz(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded accent-current"
                  />
                  <span style={{ color: tokens.colorMuted }}>
                    Соглашаюсь на обработку персональных данных для оформления и
                    исполнения заказа
                    {privacyPage ? (
                      <>
                        {" "}
                        согласно{" "}
                        <Link
                          href={`/s/${encodeURIComponent(slug)}/pages/${encodeURIComponent(privacyPage.slug)}`}
                          target="_blank"
                          className="underline underline-offset-2 font-medium"
                          style={{ color: tokens.colorText }}
                        >
                          политике конфиденциальности
                        </Link>
                      </>
                    ) : null}
                    {offerPage ? (
                      <>
                        {privacyPage ? " и " : " согласно "}
                        <Link
                          href={`/s/${encodeURIComponent(slug)}/pages/${encodeURIComponent(offerPage.slug)}`}
                          target="_blank"
                          className="underline underline-offset-2 font-medium"
                          style={{ color: tokens.colorText }}
                        >
                          условиям оферты
                        </Link>
                      </>
                    ) : null}
                    . <span style={{ color: dangerColor }}>*</span>
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={acceptsMarketing}
                    onChange={(e) => setAcceptsMarketing(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded accent-current"
                  />
                  <span style={{ color: tokens.colorMuted }}>
                    Получать новости магазина и предложения по электронной почте
                  </span>
                </label>
              </div>
            </section>

            {/* STEP 2: City & Delivery */}
            <section
              className="p-5 sm:p-7 space-y-5"
              style={{
                backgroundColor: tokens.colorSurface,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusCard,
              }}
            >
              <div className="flex items-center gap-3">
                <span
                  className="flex h-6 w-6 items-center justify-center text-xs font-semibold"
                  style={{
                    backgroundColor: tokens.colorPrimary,
                    color: primaryFg,
                    borderRadius: themeCode === "urban" ? "0px" : "9999px",
                  }}
                >
                  2
                </span>
                <div>
                  <h2
                    className="text-lg font-semibold tracking-tight"
                    style={{
                      fontFamily: resolveFontFamily(tokens.fontHeading),
                    }}
                  >
                    Доставка
                  </h2>
                  <p className="text-xs" style={{ color: tokens.colorMuted }}>
                    Отправление из г. {data.store.city} · расчётный вес{" "}
                    {(Math.max(50, cart.totalWeightGrams) / 1000).toFixed(2)} кг
                  </p>
                </div>
              </div>

              {/* Searchable City Picker */}
              <div className="space-y-2.5">
                <label
                  htmlFor="deliveryCityInput"
                  className="block text-xs font-medium"
                >
                  Город или населённый пункт{" "}
                  <span style={{ color: dangerColor }}>*</span>
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: tokens.colorMuted }}
                  />
                  <input
                    id="deliveryCityInput"
                    type="text"
                    autoComplete="address-level2"
                    value={citySearch}
                    onFocus={() => setCityDropdownOpen(true)}
                    onBlur={commitCityInputOnBlur}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setCityDropdownOpen(false);
                        setCitySearch(selectedCity);
                      } else if (e.key === "Enter") {
                        e.preventDefault();
                        if (filteredCities[0]) {
                          chooseCity(filteredCities[0].name);
                        } else if (citySearch.trim().length >= 2) {
                          chooseCity(citySearch.trim());
                        }
                      }
                    }}
                    onChange={(e) => {
                      setCitySearch(e.target.value);
                      setCityDropdownOpen(true);
                    }}
                    placeholder="Введите название города..."
                    className="h-11 w-full pl-10 pr-4 text-sm font-medium focus:outline-none"
                    style={inputStyle}
                  />

                  {cityDropdownOpen ? (
                    <div
                      className="absolute left-0 right-0 top-12 z-20 max-h-60 overflow-y-auto shadow-xl"
                      style={{
                        backgroundColor: tokens.colorSurface,
                        border: `1px solid ${tokens.colorBorder}`,
                        borderRadius: innerRadius,
                      }}
                    >
                      {filteredCities.length === 0 ? (
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            if (citySearch.trim().length >= 2) {
                              chooseCity(citySearch.trim());
                            }
                          }}
                          className="w-full p-3 text-left text-xs"
                          style={{ color: tokens.colorMuted }}
                        >
                          Использовать населённый пункт «{citySearch.trim()}»
                        </button>
                      ) : (
                        filteredCities.map((city) => {
                          const active = city.name === selectedCity;
                          return (
                            <button
                              key={city.code}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => chooseCity(city.name)}
                              className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-xs transition-colors hover:opacity-85"
                              style={{
                                backgroundColor: active
                                  ? selectedTint
                                  : "transparent",
                                borderBottom: `1px solid ${tokens.colorBorder}`,
                              }}
                            >
                              <span className="font-medium">{city.name}</span>
                              <span style={{ color: tokens.colorMuted }}>
                                {city.region}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  ) : null}
                </div>

                {/* Quick City Buttons */}
                <div className="flex flex-wrap gap-1.5">
                  {popularCities.map((cityName) => {
                    const active = selectedCity === cityName;
                    return (
                      <button
                        key={cityName}
                        type="button"
                        aria-pressed={active}
                        onClick={() => chooseCity(cityName)}
                        className="min-h-[32px] px-3 py-1 text-xs font-medium transition-colors"
                        style={{
                          backgroundColor: active
                            ? tokens.colorPrimary
                            : tokens.colorBg,
                          color: active ? primaryFg : tokens.colorMuted,
                          border: `1px solid ${
                            active ? tokens.colorPrimary : tokens.colorBorder
                          }`,
                          borderRadius: tokens.radiusButton,
                        }}
                      >
                        {cityName}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selectable Carrier Tariffs */}
              <div className="space-y-2.5">
                <p className="text-xs font-medium">Способ получения</p>

                {tariffsLoading ||
                (!tariffsError &&
                  quotedSignature !== currentQuoteSignature &&
                  !cityInputDirty) ? (
                  <div
                    className="flex items-center gap-2.5 p-5 text-xs"
                    style={{
                      backgroundColor: tokens.colorBg,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: innerRadius,
                      color: tokens.colorMuted,
                    }}
                  >
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Рассчитываем доступные способы доставки...</span>
                  </div>
                ) : cityInputDirty ? (
                  <div
                    className="p-5 text-xs leading-relaxed"
                    style={{
                      backgroundColor: tokens.colorBg,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: innerRadius,
                      color: tokens.colorMuted,
                    }}
                  >
                    Выберите населённый пункт из списка или нажмите Enter для
                    обновления тарифов доставки.
                  </div>
                ) : tariffsError ? (
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
                    style={{
                      backgroundColor: tokens.colorBg,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: innerRadius,
                      color: dangerColor,
                    }}
                  >
                    <span>{tariffsError}</span>
                    <button
                      type="button"
                      onClick={() => setQuotesReloadTick((t) => t + 1)}
                      className="inline-flex items-center gap-1.5 font-medium underline underline-offset-2"
                      style={{ color: tokens.colorText }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Повторить
                    </button>
                  </div>
                ) : tariffs.length === 0 ? (
                  <div
                    className="p-5 text-xs leading-relaxed"
                    style={{
                      backgroundColor: tokens.colorBg,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: innerRadius,
                      color: tokens.colorMuted,
                    }}
                  >
                    Для выбранного населённого пункта сейчас нет доступных
                    тарифов доставки. Проверьте название города или выберите
                    другой населённый пункт.
                  </div>
                ) : (
                  <div
                    role="radiogroup"
                    aria-label="Способы доставки"
                    className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                  >
                    {tariffs.map((tariff) => {
                      const key = `${tariff.providerCode}:${tariff.tariffCode}`;
                      const isSelected = Boolean(
                        selectedTariff &&
                          `${selectedTariff.providerCode}:${selectedTariff.tariffCode}` ===
                            key,
                      );
                      const isFree =
                        tariff.priceKopecks === 0 ||
                        (cart.promoValidation?.valid &&
                          cart.promoValidation.freeShipping);

                      return (
                        <button
                          key={key}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => setSelectedTariffKey(key)}
                          className="text-left p-4 transition-colors flex flex-col justify-between gap-2"
                          style={{
                            backgroundColor: isSelected
                              ? selectedTint
                              : tokens.colorBg,
                            border: isSelected
                              ? `1.5px solid ${tokens.colorPrimary}`
                              : `1px solid ${tokens.colorBorder}`,
                            borderRadius: innerRadius,
                          }}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 space-y-0.5">
                              <p
                                className="text-[11px] font-medium"
                                style={{ color: tokens.colorMuted }}
                              >
                                {tariff.providerName} ·{" "}
                                {DELIVERY_MODE_LABELS_RU[tariff.mode]}
                              </p>
                              <p className="text-sm font-medium leading-snug">
                                {tariff.tariffName}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <p
                                className="text-sm font-semibold tabular-nums"
                                style={{
                                  color: isFree
                                    ? successColor
                                    : tokens.colorText,
                                }}
                              >
                                {isFree
                                  ? "Бесплатно"
                                  : formatRub(tariff.priceKopecks)}
                              </p>
                              <p
                                className="text-[11px]"
                                style={{ color: tokens.colorMuted }}
                              >
                                {formatEtaText(
                                  tariff.etaMinDays,
                                  tariff.etaMaxDays,
                                )}
                              </p>
                            </div>
                          </div>

                          {tariff.fittingSupported || tariff.codSupported ? (
                            <p
                              className="text-[11px]"
                              style={{ color: tokens.colorMuted }}
                            >
                              {[
                                tariff.fittingSupported
                                  ? "Возможна примерка"
                                  : null,
                                tariff.codSupported
                                  ? "Оплата при получении"
                                  : null,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* PVZ Map Picker OR Courier Address Form */}
              {selectedTariff ? (
                isPickupMode(selectedTariff.mode) ? (
                  <div className="space-y-3 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-medium inline-flex items-center gap-1.5">
                        <MapPin
                          className="h-4 w-4 shrink-0"
                          style={{ color: tokens.colorMuted }}
                        />
                        <span>
                          Пункт получения (
                          {DELIVERY_MODE_LABELS_RU[selectedTariff.mode]})
                        </span>
                      </p>
                      {selectedPvz ? (
                        <span
                          className="inline-flex items-center gap-1 text-xs font-medium"
                          style={{ color: successColor }}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {selectedPvz.name}
                        </span>
                      ) : null}
                    </div>

                    <PvzMapPicker
                      slug={slug}
                      city={selectedCity}
                      providerCode={selectedTariff.providerCode}
                      mode={selectedTariff.mode}
                      selectedPointId={selectedPvz?.id ?? null}
                      onSelect={(point) => setSelectedPvz(point)}
                      tokens={tokens}
                    />
                  </div>
                ) : (
                  <div
                    className="p-4 sm:p-5 space-y-3.5"
                    style={{
                      backgroundColor: tokens.colorBg,
                      border: `1px solid ${tokens.colorBorder}`,
                      borderRadius: innerRadius,
                    }}
                  >
                    <p className="text-xs font-medium inline-flex items-center gap-1.5">
                      <Truck
                        className="h-4 w-4 shrink-0"
                        style={{ color: tokens.colorMuted }}
                      />
                      <span>Адрес доставки в г. {selectedCity}</span>
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-6 space-y-1">
                        <label
                          htmlFor="courierStreet"
                          className="block text-xs font-medium"
                        >
                          Улица <span style={{ color: dangerColor }}>*</span>
                        </label>
                        <input
                          id="courierStreet"
                          type="text"
                          required
                          autoComplete="address-line1"
                          value={courierStreet}
                          onChange={(e) => setCourierStreet(e.target.value)}
                          placeholder="ул. Тверская"
                          className="h-11 w-full px-3.5 text-sm focus:outline-none"
                          style={{
                            ...inputStyle,
                            backgroundColor: tokens.colorSurface,
                          }}
                        />
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <label
                          htmlFor="courierHouse"
                          className="block text-xs font-medium"
                        >
                          Дом <span style={{ color: dangerColor }}>*</span>
                        </label>
                        <input
                          id="courierHouse"
                          type="text"
                          required
                          value={courierHouse}
                          onChange={(e) => setCourierHouse(e.target.value)}
                          placeholder="12к1"
                          className="h-11 w-full px-3 text-sm focus:outline-none"
                          style={{
                            ...inputStyle,
                            backgroundColor: tokens.colorSurface,
                          }}
                        />
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <label
                          htmlFor="courierApartment"
                          className="block text-xs font-medium"
                        >
                          Кв. / офис
                        </label>
                        <input
                          id="courierApartment"
                          type="text"
                          value={courierApartment}
                          onChange={(e) => setCourierApartment(e.target.value)}
                          placeholder="45"
                          className="h-11 w-full px-3 text-sm focus:outline-none"
                          style={{
                            ...inputStyle,
                            backgroundColor: tokens.colorSurface,
                          }}
                        />
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <label
                          htmlFor="courierPostalCode"
                          className="block text-xs font-medium"
                        >
                          Индекс
                        </label>
                        <input
                          id="courierPostalCode"
                          type="text"
                          inputMode="numeric"
                          autoComplete="postal-code"
                          maxLength={6}
                          value={courierPostalCode}
                          onChange={(e) =>
                            setCourierPostalCode(
                              e.target.value.replace(/\D/g, "").slice(0, 6),
                            )
                          }
                          placeholder="125009"
                          className="h-11 w-full px-3 text-sm font-mono focus:outline-none"
                          style={{
                            ...inputStyle,
                            backgroundColor: tokens.colorSurface,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                )
              ) : null}
            </section>

            {/* STEP 3: Payment Provider */}
            <section
              className="p-5 sm:p-7 space-y-4"
              style={{
                backgroundColor: tokens.colorSurface,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusCard,
              }}
            >
              <div className="flex items-center gap-3">
                <span
                  className="flex h-6 w-6 items-center justify-center text-xs font-semibold"
                  style={{
                    backgroundColor: tokens.colorPrimary,
                    color: primaryFg,
                    borderRadius: themeCode === "urban" ? "0px" : "9999px",
                  }}
                >
                  3
                </span>
                <h2
                  className="text-lg font-semibold tracking-tight"
                  style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
                >
                  Оплата
                </h2>
              </div>

              {paymentProviders.length === 0 ? (
                <div
                  role="status"
                  className="p-4 text-sm leading-relaxed"
                  style={{
                    backgroundColor: tokens.colorBg,
                    border: `1px solid ${tokens.colorBorder}`,
                    borderRadius: innerRadius,
                    color: tokens.colorMuted,
                  }}
                >
                  Магазин пока не подключил оплату. Оформление заказа временно
                  недоступно.
                </div>
              ) : (
                <div
                  role="radiogroup"
                  aria-label="Способы оплаты"
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                >
                  {paymentProviders.map((provider) => {
                    const selected =
                      selectedPaymentProvider === provider.providerCode;
                    const Icon =
                      provider.providerCode === "sbp"
                        ? QrCode
                        : provider.providerCode === "cod"
                          ? Banknote
                          : provider.providerCode === "invoice_b2b"
                            ? Building2
                            : CreditCard;

                    return (
                      <button
                        key={provider.providerCode}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() =>
                          setSelectedPaymentProvider(provider.providerCode)
                        }
                        className="text-left p-4 transition-colors space-y-2"
                        style={{
                          backgroundColor: selected
                            ? selectedTint
                            : tokens.colorBg,
                          border: selected
                            ? `1.5px solid ${tokens.colorPrimary}`
                            : `1px solid ${tokens.colorBorder}`,
                          borderRadius: innerRadius,
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Icon
                              className="h-4 w-4 shrink-0"
                              style={{ color: tokens.colorText }}
                            />
                            <span className="text-sm font-medium truncate">
                              {provider.displayName || provider.meta.shortName}
                            </span>
                          </div>
                          {selected ? (
                            <Check
                              className="h-4 w-4 shrink-0"
                              style={{ color: tokens.colorPrimary }}
                            />
                          ) : null}
                        </div>

                        <p
                          className="text-xs leading-relaxed line-clamp-2"
                          style={{ color: tokens.colorMuted }}
                        >
                          {provider.meta.description}
                        </p>

                        {provider.isSandbox ? (
                          <p
                            className="text-[11px]"
                            style={{ color: tokens.colorMuted }}
                          >
                            Тестовый режим оплаты
                          </p>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Sticky Order Summary */}
          <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-8 space-y-4">
            <div
              className="p-5 sm:p-6 space-y-5"
              style={{
                backgroundColor: tokens.colorSurface,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusCard,
              }}
            >
              <div className="flex items-baseline justify-between gap-2">
                <h2
                  className="text-lg font-semibold tracking-tight"
                  style={{ fontFamily: resolveFontFamily(tokens.fontHeading) }}
                >
                  Ваш заказ
                </h2>
                <span className="text-xs" style={{ color: tokens.colorMuted }}>
                  {formatCountRu(cart.itemCount, ["товар", "товара", "товаров"])}
                </span>
              </div>

              {/* Line Items (hidden on mobile if top summary already covers it? Keep visible here too so user sees full summary right above submit button!) */}
              {renderSummaryLineItems()}

              {/* Promo Code Input */}
              {data.store.settings?.enablePromoCodes !== false ? (
                <div className="space-y-1.5">
                  {cart.promoCode && cart.promoValidation?.valid ? (
                    <div
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                      style={{
                        backgroundColor: subtleBg,
                        border: `1px solid ${tokens.colorBorder}`,
                        borderRadius: innerRadius,
                      }}
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium truncate">
                        <Check
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: successColor }}
                        />
                        <span>Промокод {cart.promoCode} учтён</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void cart.applyPromo(null)}
                        className="underline underline-offset-2 opacity-75 hover:opacity-100 shrink-0"
                        style={{ color: tokens.colorMuted }}
                      >
                        Убрать
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Tag
                          className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
                          style={{ color: tokens.colorMuted }}
                        />
                        <input
                          id="checkoutPromoInput"
                          type="text"
                          aria-label="Промокод"
                          value={promoInput}
                          onChange={(e) => {
                            setPromoInput(e.target.value.toUpperCase());
                            if (promoError) setPromoError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void handleApplyPromo();
                            }
                          }}
                          placeholder="Промокод"
                          className="h-10 w-full pl-8 pr-2.5 text-xs font-medium uppercase focus:outline-none"
                          style={inputStyle}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={promoBusy || !promoInput.trim()}
                        onClick={() => void handleApplyPromo()}
                        className="h-10 px-3.5 text-xs font-medium transition-opacity hover:opacity-90 disabled:opacity-40"
                        style={{
                          backgroundColor: tokens.colorBg,
                          color: tokens.colorText,
                          border: `1px solid ${tokens.colorBorder}`,
                          borderRadius: tokens.radiusButton,
                        }}
                      >
                        {promoBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          "Применить"
                        )}
                      </button>
                    </div>
                  )}
                  {promoError ? (
                    <p
                      role="alert"
                      className="text-xs leading-snug"
                      style={{ color: dangerColor }}
                    >
                      {promoError}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {/* Totals Breakdown */}
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-xs sm:text-sm">
                  <span style={{ color: tokens.colorMuted }}>Товары</span>
                  <span className="tabular-nums font-medium">
                    {formatRub(cart.subtotalKopecks)}
                  </span>
                </div>
                {cart.discountKopecks > 0 ? (
                  <div
                    className="flex justify-between text-xs sm:text-sm"
                    style={{ color: successColor }}
                  >
                    <span>Скидка</span>
                    <span className="tabular-nums font-medium">
                      −{formatRub(cart.discountKopecks)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between gap-2 text-xs sm:text-sm">
                  <span className="truncate" style={{ color: tokens.colorMuted }}>
                    Доставка ({selectedTariff?.providerName ?? selectedCity})
                  </span>
                  <span
                    className="tabular-nums font-medium shrink-0"
                    style={{
                      color:
                        selectedTariff && effectiveDeliveryKopecks === 0
                          ? successColor
                          : tokens.colorText,
                    }}
                  >
                    {selectedTariff
                      ? effectiveDeliveryKopecks === 0
                        ? "Бесплатно"
                        : formatRub(effectiveDeliveryKopecks)
                      : "—"}
                  </span>
                </div>

                {selectedPvz ? (
                  <p
                    className="text-xs leading-relaxed pt-0.5"
                    style={{ color: tokens.colorMuted }}
                  >
                    Пункт выдачи: {selectedPvz.name}, {selectedPvz.address}
                  </p>
                ) : null}

                <div
                  className="pt-3 flex items-baseline justify-between text-base sm:text-lg font-semibold"
                  style={{ borderTop: `1px solid ${tokens.colorBorder}` }}
                >
                  <span>Итого к оплате</span>
                  <span className="tabular-nums text-xl">
                    {formatRub(finalTotalKopecks)}
                  </span>
                </div>
              </div>

              {/* Minimum Order Notice */}
              {belowMinOrder ? (
                <div
                  role="status"
                  className="p-3 text-xs leading-relaxed space-y-1.5"
                  style={{
                    backgroundColor: tokens.colorBg,
                    border: `1px solid ${tokens.colorBorder}`,
                    borderRadius: innerRadius,
                    color: tokens.colorMuted,
                  }}
                >
                  <p>
                    Минимальная сумма заказа —{" "}
                    <strong style={{ color: tokens.colorText }}>
                      {formatRub(minOrderKopecks)}
                    </strong>
                    . Добавьте товаров ещё на{" "}
                    <strong style={{ color: tokens.colorText }}>
                      {formatRub(minOrderKopecks - cart.subtotalKopecks)}
                    </strong>
                    .
                  </p>
                  <Link
                    href={`/s/${encodeURIComponent(slug)}/catalog`}
                    className="inline-block font-medium underline underline-offset-2"
                    style={{ color: tokens.colorText }}
                  >
                    Перейти в каталог
                  </Link>
                </div>
              ) : null}

              {/* Submit Error Alert */}
              {submitError ? (
                <div
                  ref={errorBannerRef}
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 text-xs leading-relaxed"
                  style={{
                    borderRadius: innerRadius,
                    backgroundColor: isDark
                      ? "rgba(244, 63, 94, 0.14)"
                      : "rgba(244, 63, 94, 0.08)",
                    border: `1px solid ${
                      isDark
                        ? "rgba(251, 113, 133, 0.35)"
                        : "rgba(225, 29, 72, 0.25)"
                    }`,
                    color: dangerColor,
                  }}
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              ) : null}

              <button
                type="submit"
                disabled={
                  submitting ||
                  tariffsLoading ||
                  cityInputDirty ||
                  !tariffsAreFresh ||
                  !selectedTariff ||
                  paymentProviders.length === 0 ||
                  belowMinOrder
                }
                className={`min-h-[48px] w-full px-5 flex items-center justify-center gap-2 text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-45 ${
                  themeCode === "urban" ? "uppercase tracking-[0.08em]" : ""
                }`}
                style={{
                  backgroundColor: tokens.colorPrimary,
                  color: primaryFg,
                  borderRadius: tokens.radiusButton,
                }}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Оформляем заказ...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {!paymentProviders.length
                        ? "Оплата не подключена"
                        : selectedPaymentProvider === "cod" ||
                            selectedPaymentProvider === "invoice_b2b"
                          ? `Подтвердить заказ · ${formatRub(finalTotalKopecks)}`
                          : `Перейти к оплате · ${formatRub(finalTotalKopecks)}`}
                    </span>
                    {paymentProviders.length > 0 ? (
                      <ArrowRight className="h-4 w-4" />
                    ) : null}
                  </>
                )}
              </button>
            </div>
          </aside>
        </form>
      </div>
    </main>
  );
}
