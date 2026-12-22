"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Lock,
  QrCode,
  Settings2,
  ShieldCheck,
  Store,
  XCircle,
} from "lucide-react";
import {
  formatRub,
  PAYMENT_PROVIDERS_CATALOG,
  type PaymentProviderCode,
} from "@vitrina/shared";
import { ApiError, apiGet, apiPost, getApiBaseUrl } from "@/lib/api";
import { cn } from "@/lib/cn";
import {
  Button,
  Input,
  PageLoader,
  Select,
  useToast,
} from "@/components/ui";

interface SandboxPaymentInfo {
  kind: "order" | "billing_invoice";
  externalPaymentId: string;
  orderId?: string;
  invoiceId?: string;
  reference: string;
  storeId: string;
  storeName: string;
  storeSlug: string;
  provider: PaymentProviderCode;
  amountKopecks: number;
  currency: string;
  description: string;
  status: string;
  alreadyPaid: boolean;
  customerEmail?: string | null;
  customerName?: string | null;
  sbpQrPayload: string;
  returnUrl: string;
}

interface SandboxCompleteResponse {
  kind: "order" | "billing_invoice";
  status: "succeeded";
  alreadyPaid: boolean;
  receiptUrl: string | null;
  returnUrl: string;
}

interface SandboxFailResponse {
  kind: "order" | "billing_invoice";
  status: "failed";
  reason: string;
  storeSuspended?: boolean;
}

const DECLINE_REASONS = [
  "Отклонено банком-эмитентом (тестовый отказ)",
  "Недостаточно средств на карте",
  "Превышен лимит на онлайн-операции",
  "Отказ подтверждения 3-D Secure",
];

const CARD_BRANDS = [
  { value: "Мир", label: "Мир" },
  { value: "Visa", label: "Visa" },
  { value: "Mastercard", label: "Mastercard" },
] as const;

function normalizeReturnPath(
  rawUrl: string,
  info: SandboxPaymentInfo,
): string {
  try {
    const parsed = new URL(rawUrl);
    let path = `${parsed.pathname}${parsed.search}`;
    if (path.startsWith("/dashboard/billing")) {
      path = path.replace("/dashboard/billing", "/admin/billing");
    }
    if (
      info.kind === "order" &&
      path.startsWith(`/s/${info.storeSlug}/orders/`)
    ) {
      path = path.replace(
        `/s/${info.storeSlug}/orders/`,
        `/s/${info.storeSlug}/track/`,
      );
    }
    return path;
  } catch {
    if (info.kind === "billing_invoice") {
      return `/admin/billing${info.invoiceId ? `?invoiceId=${info.invoiceId}` : ""}`;
    }
    return `/s/${info.storeSlug}/track/${encodeURIComponent(info.reference)}`;
  }
}

/** Deterministic SVG QR-like matrix generated from the real NSPK SBP payload string. */
function SandboxQrGraphic({ payload }: { payload: string }) {
  const cells = useMemo(() => {
    const size = 21;
    const grid: boolean[] = new Array(size * size).fill(false);

    const setFinder = (ox: number, oy: number) => {
      for (let y = 0; y < 7; y += 1) {
        for (let x = 0; x < 7; x += 1) {
          const border = x === 0 || x === 6 || y === 0 || y === 6;
          const center = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          grid[(oy + y) * size + (ox + x)] = border || center;
        }
      }
    };

    setFinder(0, 0);
    setFinder(size - 7, 0);
    setFinder(0, size - 7);

    let seed = 2166136261;
    for (let i = 0; i < payload.length; i += 1) {
      seed ^= payload.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const inFinder =
          (x < 8 && y < 8) ||
          (x >= size - 8 && y < 8) ||
          (x < 8 && y >= size - 8);
        if (inFinder) continue;
        seed = Math.imul(seed ^ (x * 31 + y * 17), 1664525) + 1013904223;
        grid[y * size + x] = (seed >>> 28) % 2 === 0;
      }
    }
    return { size, grid };
  }, [payload]);

  return (
    <svg
      viewBox={`0 0 ${cells.size} ${cells.size}`}
      className="h-36 w-36 rounded-xl bg-white p-2.5 border border-slate-200 shadow-xs"
      role="img"
      aria-label="QR-код СБП для тестовой оплаты"
    >
      <rect width={cells.size} height={cells.size} fill="#FFFFFF" />
      {cells.grid.map((filled, index) => {
        if (!filled) return null;
        const x = index % cells.size;
        const y = Math.floor(index / cells.size);
        return (
          <rect key={index} x={x} y={y} width={1} height={1} fill="#111827" />
        );
      })}
    </svg>
  );
}

export default function SandboxPayPage() {
  const params = useParams<{ paymentId: string }>();
  const paymentId = params?.paymentId ?? "";
  const router = useRouter();
  const toast = useToast();

  const [payment, setPayment] = useState<SandboxPaymentInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [method, setMethod] = useState<"bank_card" | "sbp">("bank_card");
  const [cardBrand, setCardBrand] = useState<"Мир" | "Visa" | "Mastercard">(
    "Мир",
  );
  const [cardLast4, setCardLast4] = useState("4421");
  const [savePaymentMethod, setSavePaymentMethod] = useState(true);
  const [cardOptionsOpen, setCardOptionsOpen] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState(DECLINE_REASONS[0]!);

  const [processing, setProcessing] = useState<"complete" | "fail" | null>(
    null,
  );
  const [completedResult, setCompletedResult] =
    useState<SandboxCompleteResponse | null>(null);
  const [failedResult, setFailedResult] = useState<SandboxFailResponse | null>(
    null,
  );

  const fetchPayment = useCallback(async () => {
    if (!paymentId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await apiGet<SandboxPaymentInfo>(
        `/api/payments/sandbox/${encodeURIComponent(paymentId)}`,
        { skipAuthRefresh: true },
      );
      setPayment(data);
      if (data.provider === "sbp") {
        setMethod("sbp");
      }
    } catch (err) {
      setLoadError(
        err instanceof ApiError
          ? err.message
          : "Не удалось загрузить данные тестового платежа.",
      );
    } finally {
      setLoading(false);
    }
  }, [paymentId]);

  useEffect(() => {
    void fetchPayment();
  }, [fetchPayment]);

  async function handleCompletePayment() {
    if (!payment) return;
    const sanitizedLast4 = /^\d{4}$/.test(cardLast4) ? cardLast4 : "4421";

    setProcessing("complete");
    setFailedResult(null);
    try {
      const result = await apiPost<SandboxCompleteResponse>(
        `/api/payments/sandbox/${encodeURIComponent(paymentId)}/complete`,
        {
          method,
          cardBrand,
          cardLast4: sanitizedLast4,
          savePaymentMethod,
        },
        { skipAuthRefresh: true },
      );
      setCompletedResult(result);
      toast.success(
        "Тестовая оплата прошла успешно",
        payment.kind === "order"
          ? "Заказ оплачен, фискальный чек 54-ФЗ сформирован."
          : "Подписка активирована, счёт оплачен.",
      );

      const targetPath = normalizeReturnPath(result.returnUrl, payment);
      window.setTimeout(() => {
        router.push(targetPath);
      }, 1300);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Не удалось подтвердить тестовый платёж.";
      toast.error("Ошибка подтверждения", msg);
    } finally {
      setProcessing(null);
    }
  }

  async function handleFailPayment() {
    if (!payment) return;
    setProcessing("fail");
    try {
      const result = await apiPost<SandboxFailResponse>(
        `/api/payments/sandbox/${encodeURIComponent(paymentId)}/fail`,
        { reason: declineReason },
        { skipAuthRefresh: true },
      );
      setFailedResult(result);
      toast.info("Симулирован отказ банка", result.reason);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Не удалось выполнить симуляцию отказа.";
      toast.error("Ошибка симуляции", msg);
    } finally {
      setProcessing(null);
    }
  }

  function handleCopySbpLink() {
    if (!payment?.sbpQrPayload) return;
    void navigator.clipboard?.writeText(payment.sbpQrPayload);
    toast.info("Ссылка СБП скопирована");
  }

  if (loading) {
    return (
      <PageLoader fullScreen label="Подготавливаем тестовую страницу оплаты..." />
    );
  }

  if (loadError || !payment) {
    return (
      <div className="min-h-screen bg-[#F6F6F7] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-[#E1E3E5] bg-white p-8 text-center shadow-sm space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-950">
            Платёж не найден
          </h1>
          <p className="text-sm text-slate-500">
            {loadError || "Проверьте идентификатор тестового платежа."}
          </p>
          <div className="pt-2">
            <Link href="/">
              <Button
                variant="outline"
                leftIcon={<ArrowLeft className="h-4 w-4" />}
              >
                На главную Витрины
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const providerMeta =
    PAYMENT_PROVIDERS_CATALOG[payment.provider] ??
    PAYMENT_PROVIDERS_CATALOG.vitrina_pay;
  const returnPath = normalizeReturnPath(
    completedResult?.returnUrl ?? payment.returnUrl,
    payment,
  );
  const displayLast4 = /^\d{4}$/.test(cardLast4) ? cardLast4 : "4421";

  return (
    <div className="min-h-screen bg-[#F6F6F7] py-8 px-4 sm:py-14 flex flex-col items-center justify-center">
      <div className="w-full max-w-lg space-y-4">
        {/* Clear Top Sandbox Pill Badge */}
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/90 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-950 shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
            Тестовая оплата (деньги не списываются)
          </span>
          <span className="hidden sm:inline font-mono text-[11px] text-slate-400">
            {payment.externalPaymentId}
          </span>
        </div>

        {/* Stripe / Polaris Grade Checkout Card */}
        <div className="overflow-hidden rounded-2xl border border-[#E1E3E5] bg-white shadow-[0_10px_32px_rgba(15,23,42,0.06)]">
          {/* Clean Merchant & Amount Summary Header */}
          <div className="border-b border-[#EBEDEF] bg-[#FAFAFB] px-6 py-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E1E3E5] bg-white text-slate-800 shadow-2xs">
                  <Store className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-500">
                    Магазин
                  </p>
                  <p className="truncate text-sm font-semibold text-slate-950">
                    {payment.storeName}
                  </p>
                </div>
              </div>

              <span className="shrink-0 rounded-md border border-[#E1E3E5] bg-white px-2.5 py-1 text-xs font-medium text-slate-700">
                {providerMeta.shortName}
              </span>
            </div>

            <div className="mt-5 flex items-baseline justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500">К оплате</p>
                <p className="mt-0.5 text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 tabular-nums">
                  {formatRub(payment.amountKopecks)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-medium text-slate-500">
                  {payment.kind === "order" ? "Номер заказа" : "Счёт подписки"}
                </p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
                  {payment.reference}
                </p>
              </div>
            </div>

            {payment.description ? (
              <p className="mt-2.5 text-xs text-slate-500 leading-relaxed">
                {payment.description}
              </p>
            ) : null}
          </div>

          {/* Interactive Payment Body */}
          <div className="p-6 space-y-5">
            {payment.alreadyPaid || completedResult ? (
              <div className="space-y-5 py-3 text-center animate-fade-in">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200/70">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-xl font-bold text-slate-950">
                    Оплата подтверждена
                  </h2>
                  <p className="text-sm text-slate-500 leading-relaxed">
                    {payment.kind === "order"
                      ? `Заказ ${payment.reference} успешно оплачен. Переходим на страницу отслеживания заказа...`
                      : `Счёт ${payment.reference} оплачен, тариф магазина активирован.`}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                  <Link href={returnPath} className="w-full sm:w-auto">
                    <Button
                      variant="primary"
                      fullWidth
                      rightIcon={<ArrowRight className="h-4 w-4" />}
                    >
                      {payment.kind === "order"
                        ? "Перейти к заказу"
                        : "Вернуться в биллинг"}
                    </Button>
                  </Link>
                  {completedResult?.receiptUrl ? (
                    <a
                      href={`${getApiBaseUrl()}${completedResult.receiptUrl}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full sm:w-auto"
                    >
                      <Button
                        variant="outline"
                        fullWidth
                        leftIcon={<FileText className="h-4 w-4" />}
                        rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
                      >
                        Чек 54-ФЗ
                      </Button>
                    </a>
                  ) : null}
                </div>
              </div>
            ) : (
              <>
                {/* Simulated Decline Alert */}
                {failedResult ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50/90 p-4 space-y-2.5 animate-fade-in">
                    <div className="flex items-start gap-2.5">
                      <XCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold text-rose-950">
                          Операция отклонена банком
                        </p>
                        <p className="mt-0.5 text-xs text-rose-700">
                          {failedResult.reason}
                        </p>
                        {failedResult.storeSuspended ? (
                          <p className="mt-1 text-xs font-medium text-rose-800">
                            Превышен лимит попыток списания по подписке.
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}

                {/* Method Selector */}
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F2F3F5] p-1">
                  <button
                    type="button"
                    onClick={() => setMethod("bank_card")}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-all",
                      method === "bank_card"
                        ? "bg-white text-slate-950 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900",
                    )}
                  >
                    <CreditCard className="h-4 w-4" />
                    Банковская карта
                  </button>
                  <button
                    type="button"
                    onClick={() => setMethod("sbp")}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-all",
                      method === "sbp"
                        ? "bg-white text-slate-950 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900",
                    )}
                  >
                    <QrCode className="h-4 w-4" />
                    СБП по QR-коду
                  </button>
                </div>

                {/* Prefilled Ready-to-Pay Method Summary */}
                {method === "bank_card" ? (
                  <div className="rounded-xl border border-[#E1E3E5] bg-[#FAFAFB] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-10 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white tracking-tight">
                          {cardBrand}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-950 font-mono">
                            •••• {displayLast4}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            Готовая тестовая карта · ввод данных не требуется
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCardOptionsOpen((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-950 shrink-0"
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                        <span>{cardOptionsOpen ? "Скрыть" : "Настроить"}</span>
                      </button>
                    </div>

                    {cardOptionsOpen ? (
                      <div className="pt-3 border-t border-[#E6E8EB] space-y-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <Select
                            label="Платёжная система"
                            value={cardBrand}
                            onChange={(e) =>
                              setCardBrand(
                                e.target.value as "Мир" | "Visa" | "Mastercard",
                              )
                            }
                            options={CARD_BRANDS.map((b) => ({
                              value: b.value,
                              label: b.label,
                            }))}
                          />
                          <Input
                            label="Последние 4 цифры"
                            maxLength={4}
                            value={cardLast4}
                            onChange={(e) =>
                              setCardLast4(
                                e.target.value.replace(/\D/g, "").slice(0, 4),
                              )
                            }
                            placeholder="4421"
                            className="font-mono"
                          />
                        </div>

                        <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-600">
                          <input
                            type="checkbox"
                            checked={savePaymentMethod}
                            onChange={(e) =>
                              setSavePaymentMethod(e.target.checked)
                            }
                            className="h-4 w-4 rounded border-slate-300 text-slate-900"
                          />
                          <span>
                            Сохранить токен карты для последующих оплат
                          </span>
                        </label>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#E1E3E5] bg-[#FAFAFB] p-4 flex flex-col sm:flex-row items-center gap-4">
                    <SandboxQrGraphic payload={payment.sbpQrPayload} />
                    <div className="space-y-2 text-center sm:text-left">
                      <p className="text-sm font-semibold text-slate-950">
                        Система быстрых платежей (НСПК)
                      </p>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        В тестовом режиме сканировать QR-код не нужно — нажмите
                        кнопку ниже для мгновенного подтверждения оплаты.
                      </p>
                      <button
                        type="button"
                        onClick={handleCopySbpLink}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Скопировать payload СБП
                      </button>
                    </div>
                  </div>
                )}

                {/* Prominent 1-Click Primary Success Button */}
                <button
                  type="button"
                  disabled={processing !== null}
                  onClick={() => void handleCompletePayment()}
                  className="w-full min-h-[50px] rounded-xl bg-[#111213] hover:bg-[#232629] active:bg-black disabled:opacity-60 text-white px-5 py-3.5 text-sm sm:text-[15px] font-semibold shadow-sm transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                  <span>
                    {processing === "complete"
                      ? "Подтверждаем тестовую оплату..."
                      : `Симулировать успешную оплату · ${formatRub(payment.amountKopecks)}`}
                  </span>
                </button>

                {/* Optional Expandable Test-Decline Toggle */}
                <div className="pt-1 border-t border-[#EFF1F3]">
                  <button
                    type="button"
                    aria-expanded={declineOpen}
                    onClick={() => setDeclineOpen((v) => !v)}
                    className="w-full flex items-center justify-between py-2 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors"
                  >
                    <span>Проверить сценарий отказа банка</span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 transition-transform",
                        declineOpen && "rotate-180",
                      )}
                    />
                  </button>

                  {declineOpen ? (
                    <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-3">
                      <Select
                        label="Причина тестового отклонения"
                        value={declineReason}
                        onChange={(e) => setDeclineReason(e.target.value)}
                        options={DECLINE_REASONS.map((r) => ({
                          value: r,
                          label: r,
                        }))}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        fullWidth
                        loading={processing === "fail"}
                        disabled={processing !== null}
                        onClick={handleFailPayment}
                        className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:border-rose-300"
                        leftIcon={<XCircle className="h-4 w-4" />}
                      >
                        Симулировать отказ банка
                      </Button>
                    </div>
                  ) : null}
                </div>
              </>
            )}
          </div>

          {/* Crisp Security & Cancel Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EBEDEF] bg-[#FAFAFB] px-6 py-3.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-emerald-600" />
              Защищённый шлюз · чек 54-ФЗ
            </span>
            <Link
              href={returnPath}
              className="font-medium text-slate-600 hover:text-slate-950 inline-flex items-center gap-1 transition-colors"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Вернуться в магазин
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
