import { randomBytes } from "node:crypto";
import {
  and,
  billingInvoices,
  count,
  desc,
  eq,
  fiscalReceipts,
  getDb,
  gt,
  lte,
  or,
  platformFeeLedger,
  products,
  sql,
  storeInvitations,
  storeMembers,
  stores,
  subscriptions,
  type BillingInvoiceLineItemJson,
  type BillingInvoiceRow,
  type FiscalReceiptRow,
  type StoreRow,
  type SubscriptionRow,
} from "@vitrina/db";
import {
  PLAN_LIST,
  PLANS,
  TRIAL_DAYS,
  calculatePlanPriceKopecks,
  decryptJson,
  encryptJson,
  getPlan,
  validateInn,
  type BillingCycle,
  type PaymentProviderCode,
  type PlanCode,
  type PlanDefinition,
} from "@vitrina/shared";
import { recordAuditLog } from "../../lib/auth.js";
import { env } from "../../lib/env.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { issueFiscalReceipt } from "../payments/service.js";
import { chargeTkassaRecurrent, initTkassaPayment } from "./tkassa.client.js";
import {
  createYookassaPayment,
  generateSandboxSbpQrPayload,
} from "./yookassa.client.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const DUNNING_RETRY_OFFSETS_DAYS = [1, 3, 7] as const;
const MAX_DUNNING_ATTEMPTS = 3;

export type SubscriptionPaymentMethod =
  | "yookassa"
  | "tkassa"
  | "sbp"
  | "invoice_b2b";

interface StoredRecurringToken {
  provider: "yookassa" | "tkassa";
  token: string;
  label: string;
  isSandbox: boolean;
  savedAt: string;
}

export interface SanitizedSubscription {
  id: string;
  storeId: string;
  planCode: PlanCode;
  billingCycle: BillingCycle;
  status: SubscriptionRow["status"];
  priceKopecks: number;
  trialEndsAt: string | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  autoRenew: boolean;
  paymentProvider: PaymentProviderCode | null;
  hasSavedPaymentMethod: boolean;
  paymentMethodLabel: string | null;
  dunningAttempts: number;
  nextRetryAt: string | null;
  lastPaymentError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProrationBreakdown {
  fromPlanCode: PlanCode;
  toPlanCode: PlanCode;
  billingCycle: BillingCycle;
  fullPriceKopecks: number;
  prorationCreditKopecks: number;
  netAmountKopecks: number;
  remainingDays: number;
  totalDays: number;
}

export interface BillingOverview {
  subscription: SanitizedSubscription;
  plan: PlanDefinition;
  storeStatus: StoreRow["status"];
  usage: {
    products: { used: number; limit: number };
    staff: { used: number; limit: number };
    stores: { used: number; limit: number };
    unbilledPlatformFeesKopecks: number;
  };
  plans: readonly PlanDefinition[];
  invoices: BillingInvoiceRow[];
  receipts: FiscalReceiptRow[];
  dunningScheduleDays: readonly number[];
}

export interface BillingCycleRunResult {
  executedAt: string;
  processedTrials: number;
  processedRenewals: number;
  processedDunningRetries: number;
  chargedCount: number;
  failedCount: number;
  cancelledCount: number;
  suspendedCount: number;
}

// ============================================================================
// Pure Helpers
// ============================================================================

export function sanitizeSubscription(sub: SubscriptionRow): SanitizedSubscription {
  return {
    id: sub.id,
    storeId: sub.storeId,
    planCode: sub.planCode,
    billingCycle: sub.billingCycle,
    status: sub.status,
    priceKopecks: sub.priceKopecks,
    trialEndsAt: sub.trialEndsAt?.toISOString() ?? null,
    currentPeriodStart: sub.currentPeriodStart.toISOString(),
    currentPeriodEnd: sub.currentPeriodEnd.toISOString(),
    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    autoRenew: sub.autoRenew,
    paymentProvider: sub.paymentProvider ?? null,
    hasSavedPaymentMethod: Boolean(sub.encryptedPaymentToken),
    paymentMethodLabel: sub.paymentMethodLabel ?? null,
    dunningAttempts: sub.dunningAttempts,
    nextRetryAt: sub.nextRetryAt?.toISOString() ?? null,
    lastPaymentError: sub.lastPaymentError ?? null,
    createdAt: sub.createdAt.toISOString(),
    updatedAt: sub.updatedAt.toISOString(),
  };
}

function addBillingPeriod(start: Date, cycle: BillingCycle): Date {
  const days = cycle === "annual" ? 365 : 30;
  return new Date(start.getTime() + days * DAY_MS);
}

function generateInvoiceNumber(storeSlug: string, prefix = "INV"): string {
  const year = new Date().getFullYear();
  const slugTag =
    storeSlug
      .replace(/[^a-z0-9]/gi, "")
      .slice(0, 4)
      .toUpperCase() || "VT";
  const rand = randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${year}-${slugTag}-${rand}`;
}

function buildSubscriptionDescription(
  plan: PlanDefinition,
  cycle: BillingCycle,
): string {
  const cycleLabel =
    cycle === "annual" ? "годовой период (-25%)" : "ежемесячный период";
  return `Подписка «Витрина — ${plan.name}» (${cycleLabel})`;
}

function inferPlanAndCycleFromInvoice(
  invoice: BillingInvoiceRow,
  fallbackSub: SubscriptionRow | null,
): { planCode: PlanCode; billingCycle: BillingCycle } {
  const haystack = `${invoice.description} ${invoice.lineItems[0]?.title ?? ""}`;

  let planCode: PlanCode = fallbackSub?.planCode ?? "starter";
  for (const plan of PLAN_LIST) {
    if (
      haystack.includes(`«Витрина — ${plan.name}»`) ||
      haystack.includes(`«${plan.name}»`)
    ) {
      planCode = plan.code;
      break;
    }
  }

  let billingCycle: BillingCycle = fallbackSub?.billingCycle ?? "monthly";
  if (invoice.periodStart && invoice.periodEnd) {
    const durationDays =
      (invoice.periodEnd.getTime() - invoice.periodStart.getTime()) / DAY_MS;
    billingCycle = durationDays >= 180 ? "annual" : "monthly";
  } else if (haystack.toLowerCase().includes("годов")) {
    billingCycle = "annual";
  } else if (haystack.toLowerCase().includes("ежемесяч")) {
    billingCycle = "monthly";
  }

  return { planCode, billingCycle };
}

function computeNextDunningRetryAt(attemptsAfterFailure: number, now: Date): Date | null {
  if (attemptsAfterFailure >= MAX_DUNNING_ATTEMPTS) {
    return null;
  }
  // Attempt 1 -> +1 day (Day +1), Attempt 2 -> +2 days (Day +3), Attempt 3 -> Day +7 -> suspend
  const deltaDays =
    attemptsAfterFailure === 1
      ? DUNNING_RETRY_OFFSETS_DAYS[0]
      : attemptsAfterFailure === 2
        ? DUNNING_RETRY_OFFSETS_DAYS[1] - DUNNING_RETRY_OFFSETS_DAYS[0]
        : DUNNING_RETRY_OFFSETS_DAYS[2] - DUNNING_RETRY_OFFSETS_DAYS[1];
  return new Date(now.getTime() + deltaDays * DAY_MS);
}

function calculateUpgradeProration(
  sub: SubscriptionRow,
  targetPlanCode: PlanCode,
  targetCycle: BillingCycle,
  now: Date,
): ProrationBreakdown {
  const fullPriceKopecks = calculatePlanPriceKopecks(targetPlanCode, targetCycle);
  const totalMs = Math.max(
    DAY_MS,
    sub.currentPeriodEnd.getTime() - sub.currentPeriodStart.getTime(),
  );
  const remainingMs = Math.max(0, sub.currentPeriodEnd.getTime() - now.getTime());
  const totalDays = Math.max(1, Math.round(totalMs / DAY_MS));
  const remainingDays = Math.floor(remainingMs / DAY_MS);

  let prorationCreditKopecks = 0;
  const isPaidActive = sub.status === "active" && sub.priceKopecks > 0;
  const isUpgrade =
    fullPriceKopecks > sub.priceKopecks ||
    (targetCycle === "annual" && sub.billingCycle === "monthly");

  if (isPaidActive && remainingDays > 0 && isUpgrade) {
    const unusedCredit = Math.round((sub.priceKopecks * remainingDays) / totalDays);
    prorationCreditKopecks = Math.min(fullPriceKopecks, Math.max(0, unusedCredit));
  }

  return {
    fromPlanCode: sub.planCode,
    toPlanCode: targetPlanCode,
    billingCycle: targetCycle,
    fullPriceKopecks,
    prorationCreditKopecks,
    netAmountKopecks: Math.max(0, fullPriceKopecks - prorationCreditKopecks),
    remainingDays,
    totalDays,
  };
}

async function ensureStoreSubscription(store: StoreRow): Promise<SubscriptionRow> {
  const db = await getDb();
  const [existing] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.storeId, store.id))
    .limit(1);

  if (existing) {
    return existing;
  }

  const now = new Date();
  const trialEnd = new Date(now.getTime() + TRIAL_DAYS * DAY_MS);
  const [created] = await db
    .insert(subscriptions)
    .values({
      storeId: store.id,
      planCode: "starter",
      billingCycle: "monthly",
      status: "trialing",
      priceKopecks: calculatePlanPriceKopecks("starter", "monthly"),
      trialEndsAt: trialEnd,
      currentPeriodStart: now,
      currentPeriodEnd: trialEnd,
      autoRenew: true,
    })
    .returning();

  if (!created) {
    throw badRequest("Не удалось инициализировать подписку магазина.");
  }

  return created;
}

function decryptRecurringToken(
  encryptedToken: string | null,
): StoredRecurringToken | null {
  if (!encryptedToken) {
    return null;
  }
  try {
    return decryptJson<StoredRecurringToken>(encryptedToken);
  } catch {
    return null;
  }
}

// ============================================================================
// Billing Overview
// ============================================================================

export async function getStoreBillingOverview(
  storeId: string,
): Promise<BillingOverview> {
  const db = await getDb();

  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }

  const sub = await ensureStoreSubscription(store);
  const plan = getPlan(sub.planCode);

  const [
    productsCountRows,
    membersCountRows,
    invitesCountRows,
    ownedStoresCountRows,
    unbilledFeesRows,
    recentInvoices,
    subReceipts,
  ] = await Promise.all([
    db
      .select({ total: count() })
      .from(products)
      .where(eq(products.storeId, storeId)),
    db
      .select({ total: count() })
      .from(storeMembers)
      .where(eq(storeMembers.storeId, storeId)),
    db
      .select({ total: count() })
      .from(storeInvitations)
      .where(
        and(
          eq(storeInvitations.storeId, storeId),
          eq(storeInvitations.status, "pending"),
          gt(storeInvitations.expiresAt, new Date()),
        ),
      ),
    db
      .select({ total: count() })
      .from(stores)
      .where(eq(stores.ownerId, store.ownerId)),
    db
      .select({
        total: sql<number>`coalesce(sum(${platformFeeLedger.feeAmountKopecks}), 0)`,
      })
      .from(platformFeeLedger)
      .where(
        and(
          eq(platformFeeLedger.storeId, storeId),
          eq(platformFeeLedger.status, "accrued"),
        ),
      ),
    db
      .select()
      .from(billingInvoices)
      .where(eq(billingInvoices.storeId, storeId))
      .orderBy(desc(billingInvoices.createdAt))
      .limit(30),
    db
      .select()
      .from(fiscalReceipts)
      .where(
        and(
          eq(fiscalReceipts.storeId, storeId),
          eq(fiscalReceipts.receiptType, "subscription"),
        ),
      )
      .orderBy(desc(fiscalReceipts.createdAt))
      .limit(30),
  ]);

  const productsUsed = Number(productsCountRows[0]?.total ?? 0);
  const staffUsed =
    Number(membersCountRows[0]?.total ?? 0) +
    Number(invitesCountRows[0]?.total ?? 0);
  const storesUsed = Number(ownedStoresCountRows[0]?.total ?? 0);
  const unbilledPlatformFeesKopecks = Number(unbilledFeesRows[0]?.total ?? 0);

  return {
    subscription: sanitizeSubscription(sub),
    plan,
    storeStatus: store.status,
    usage: {
      products: { used: productsUsed, limit: plan.quotas.maxProducts },
      staff: { used: staffUsed, limit: plan.quotas.maxStaff },
      stores: { used: storesUsed, limit: plan.quotas.maxStores },
      unbilledPlatformFeesKopecks,
    },
    plans: PLAN_LIST,
    invoices: recentInvoices,
    receipts: subReceipts,
    dunningScheduleDays: DUNNING_RETRY_OFFSETS_DAYS,
  };
}

// ============================================================================
// Confirm / Fail SaaS Billing Invoice Payment
// ============================================================================

export async function confirmBillingInvoicePayment(params: {
  invoiceId?: string;
  externalPaymentId?: string;
  paidAt?: Date;
  paymentProvider?: SubscriptionPaymentMethod;
  recurringToken?: {
    provider: "yookassa" | "tkassa";
    token: string;
    label: string;
    isSandbox: boolean;
  } | null;
  planCodeOverride?: PlanCode;
  billingCycleOverride?: BillingCycle;
  issueReceipt?: boolean;
  actorUserId?: string | null;
  actorEmail?: string | null;
}): Promise<{
  invoice: BillingInvoiceRow;
  subscription: SanitizedSubscription;
  fiscalReceipt: FiscalReceiptRow | null;
  alreadyPaid: boolean;
}> {
  const db = await getDb();

  let invoice: BillingInvoiceRow | undefined;
  if (params.invoiceId) {
    const [found] = await db
      .select()
      .from(billingInvoices)
      .where(eq(billingInvoices.id, params.invoiceId))
      .limit(1);
    invoice = found;
  } else if (params.externalPaymentId) {
    const [found] = await db
      .select()
      .from(billingInvoices)
      .where(eq(billingInvoices.externalPaymentId, params.externalPaymentId))
      .limit(1);
    invoice = found;
  }

  if (!invoice) {
    throw notFound("Счёт на оплату подписки не найден.");
  }

  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, invoice.storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин для счёта не найден.");
  }

  const currentSub = await ensureStoreSubscription(store);

  if (invoice.status === "paid") {
    const [existingReceipt] = await db
      .select()
      .from(fiscalReceipts)
      .where(eq(fiscalReceipts.billingInvoiceId, invoice.id))
      .orderBy(desc(fiscalReceipts.createdAt))
      .limit(1);

    return {
      invoice,
      subscription: sanitizeSubscription(currentSub),
      fiscalReceipt: existingReceipt ?? null,
      alreadyPaid: true,
    };
  }

  const paidAt = params.paidAt ?? new Date();
  const inferred = inferPlanAndCycleFromInvoice(invoice, currentSub);
  const targetPlanCode = params.planCodeOverride ?? inferred.planCode;
  const targetCycle = params.billingCycleOverride ?? inferred.billingCycle;
  const planPriceKopecks = calculatePlanPriceKopecks(targetPlanCode, targetCycle);

  const periodStart = invoice.periodStart ?? paidAt;
  const periodEnd = invoice.periodEnd ?? addBillingPeriod(periodStart, targetCycle);

  const [updatedInvoice] = await db
    .update(billingInvoices)
    .set({
      status: "paid",
      paidAt,
      externalPaymentId: params.externalPaymentId ?? invoice.externalPaymentId,
      updatedAt: new Date(),
    })
    .where(eq(billingInvoices.id, invoice.id))
    .returning();

  const finalInvoice = updatedInvoice ?? invoice;

  let encryptedPaymentToken = currentSub.encryptedPaymentToken;
  let paymentMethodLabel = currentSub.paymentMethodLabel;
  let paymentProvider: PaymentProviderCode | null =
    params.paymentProvider ?? currentSub.paymentProvider;

  if (params.recurringToken) {
    const tokenPayload: StoredRecurringToken = {
      provider: params.recurringToken.provider,
      token: params.recurringToken.token,
      label: params.recurringToken.label,
      isSandbox: params.recurringToken.isSandbox,
      savedAt: paidAt.toISOString(),
    };
    encryptedPaymentToken = encryptJson(tokenPayload);
    paymentMethodLabel = params.recurringToken.label;
    paymentProvider = params.recurringToken.provider;
  }

  const [updatedSub] = await db
    .update(subscriptions)
    .set({
      planCode: targetPlanCode,
      billingCycle: targetCycle,
      status: "active",
      priceKopecks: planPriceKopecks,
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: false,
      autoRenew: true,
      paymentProvider,
      encryptedPaymentToken,
      paymentMethodLabel,
      dunningAttempts: 0,
      nextRetryAt: null,
      lastPaymentError: null,
      updatedAt: new Date(),
    })
    .where(eq(subscriptions.id, currentSub.id))
    .returning();

  const finalSub = updatedSub ?? currentSub;

  // Reactivate store if it was suspended for non-payment
  if (store.status === "suspended") {
    await db
      .update(stores)
      .set({ status: "active", updatedAt: new Date() })
      .where(eq(stores.id, store.id));
  }

  // Issue 54-ФЗ receipt for online card/SBP subscription payments (B2B bank transfer uses УПД)
  let fiscalReceipt: FiscalReceiptRow | null = null;
  const shouldIssueReceipt =
    params.issueReceipt ??
    (params.paymentProvider !== "invoice_b2b" && finalInvoice.amountKopecks > 0);

  if (shouldIssueReceipt && finalInvoice.amountKopecks > 0) {
    fiscalReceipt = await issueFiscalReceipt({
      store,
      billingInvoice: finalInvoice,
      receiptType: "subscription",
      customerEmail: store.contactEmail ?? params.actorEmail ?? "billing@vitrina.ru",
      customerPhone: store.contactPhone,
      amountKopecks: finalInvoice.amountKopecks,
      fiscalProvider: "yookassa_54fz",
      taxSystem: "osn",
    });
  }

  await recordAuditLog({
    storeId: store.id,
    actorUserId: params.actorUserId ?? null,
    actorEmail: params.actorEmail ?? null,
    action: "billing.invoice_paid",
    entityType: "billing_invoice",
    entityId: finalInvoice.id,
    metadata: {
      invoiceNumber: finalInvoice.invoiceNumber,
      amountKopecks: finalInvoice.amountKopecks,
      planCode: targetPlanCode,
      billingCycle: targetCycle,
      fiscalReceiptId: fiscalReceipt?.id ?? null,
    },
  });

  return {
    invoice: finalInvoice,
    subscription: sanitizeSubscription(finalSub),
    fiscalReceipt,
    alreadyPaid: false,
  };
}

export async function handleBillingInvoicePaymentFailure(params: {
  invoiceId?: string;
  externalPaymentId?: string;
  reason?: string;
}): Promise<{
  invoice: BillingInvoiceRow;
  subscription: SanitizedSubscription;
  storeSuspended: boolean;
}> {
  const db = await getDb();

  let invoice: BillingInvoiceRow | undefined;
  if (params.invoiceId) {
    const [found] = await db
      .select()
      .from(billingInvoices)
      .where(eq(billingInvoices.id, params.invoiceId))
      .limit(1);
    invoice = found;
  } else if (params.externalPaymentId) {
    const [found] = await db
      .select()
      .from(billingInvoices)
      .where(eq(billingInvoices.externalPaymentId, params.externalPaymentId))
      .limit(1);
    invoice = found;
  }

  if (!invoice) {
    throw notFound("Счёт на оплату подписки не найден.");
  }

  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, invoice.storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }

  const sub = await ensureStoreSubscription(store);
  const now = new Date();
  const reason =
    params.reason?.trim() || "Банк отклонил списание по привязанной карте";

  const [updatedInvoice] = await db
    .update(billingInvoices)
    .set({
      status: "overdue",
      updatedAt: now,
    })
    .where(eq(billingInvoices.id, invoice.id))
    .returning();

  const nextAttempts = sub.dunningAttempts + 1;
  const nextRetryAt = computeNextDunningRetryAt(nextAttempts, now);
  const shouldSuspend = nextAttempts >= MAX_DUNNING_ATTEMPTS;

  const [updatedSub] = await db
    .update(subscriptions)
    .set({
      status: "past_due",
      dunningAttempts: nextAttempts,
      nextRetryAt,
      lastPaymentError: reason,
      updatedAt: now,
    })
    .where(eq(subscriptions.id, sub.id))
    .returning();

  if (shouldSuspend && store.status !== "suspended") {
    await db
      .update(stores)
      .set({ status: "suspended", updatedAt: now })
      .where(eq(stores.id, store.id));
  }

  await recordAuditLog({
    storeId: store.id,
    action: shouldSuspend ? "billing.store_suspended" : "billing.payment_failed",
    entityType: "subscription",
    entityId: sub.id,
    metadata: {
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      dunningAttempts: nextAttempts,
      nextRetryAt: nextRetryAt?.toISOString() ?? null,
      reason,
      storeSuspended: shouldSuspend,
    },
  });

  return {
    invoice: updatedInvoice ?? invoice,
    subscription: sanitizeSubscription(updatedSub ?? sub),
    storeSuspended: shouldSuspend,
  };
}

// ============================================================================
// Change Plan (Upgrade / Downgrade + Mid-Cycle Proration)
// ============================================================================

export async function changeStorePlan(params: {
  storeId: string;
  planCode: PlanCode;
  billingCycle: BillingCycle;
  paymentProvider?: SubscriptionPaymentMethod;
  returnUrl?: string;
  instantSandboxPay?: boolean;
  savePaymentMethod?: boolean;
  actorUserId?: string | null;
  actorEmail?: string | null;
  ipAddress?: string | null;
}): Promise<{
  invoice: BillingInvoiceRow;
  subscription: SanitizedSubscription;
  proration: ProrationBreakdown;
  payment: {
    provider: SubscriptionPaymentMethod;
    externalPaymentId: string | null;
    confirmationUrl: string | null;
    sbpQrPayload: string | null;
    isSandbox: boolean;
    status: string;
  };
  fiscalReceipt: FiscalReceiptRow | null;
  documentUrls: {
    invoice: string;
    upd: string;
  };
}> {
  const db = await getDb();
  const { storeId, planCode, billingCycle } = params;
  const provider: SubscriptionPaymentMethod = params.paymentProvider ?? "yookassa";
  const savePaymentMethod = params.savePaymentMethod ?? provider !== "invoice_b2b";

  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }

  const sub = await ensureStoreSubscription(store);
  const now = new Date();
  const targetPlan = getPlan(planCode);
  const oldPlan = getPlan(sub.planCode);
  const proration = calculateUpgradeProration(sub, planCode, billingCycle, now);

  const periodStart = now;
  const periodEnd = addBillingPeriod(periodStart, billingCycle);
  const description = buildSubscriptionDescription(targetPlan, billingCycle);

  const lineItems: BillingInvoiceLineItemJson[] = [
    {
      title: description,
      quantity: 1,
      unitPriceKopecks: proration.fullPriceKopecks,
      totalKopecks: proration.fullPriceKopecks,
    },
  ];

  if (proration.prorationCreditKopecks > 0) {
    lineItems.push({
      title: `Зачёт неиспользованного периода тарифа «${oldPlan.name}» (${proration.remainingDays} из ${proration.totalDays} дн.)`,
      quantity: 1,
      unitPriceKopecks: -proration.prorationCreditKopecks,
      totalKopecks: -proration.prorationCreditKopecks,
    });
  }

  const invoiceNumber = generateInvoiceNumber(store.slug);
  const dueAt = new Date(now.getTime() + 5 * DAY_MS);

  const [invoice] = await db
    .insert(billingInvoices)
    .values({
      storeId: store.id,
      subscriptionId: sub.id,
      invoiceNumber,
      type: "subscription",
      status: "pending",
      amountKopecks: proration.netAmountKopecks,
      currency: "RUB",
      description,
      periodStart,
      periodEnd,
      dueAt,
      lineItems,
    })
    .returning();

  if (!invoice) {
    throw badRequest("Не удалось создать счёт на смену тарифа.");
  }

  const documentUrls = {
    invoice: `/api/stores/${store.id}/billing/invoices/${invoice.id}/document?kind=invoice`,
    upd: `/api/stores/${store.id}/billing/invoices/${invoice.id}/document?kind=upd`,
  };

  // Zero net amount (fully covered by proration credit) -> activate immediately
  if (proration.netAmountKopecks === 0) {
    const confirmed = await confirmBillingInvoicePayment({
      invoiceId: invoice.id,
      paymentProvider: provider,
      planCodeOverride: planCode,
      billingCycleOverride: billingCycle,
      issueReceipt: false,
      actorUserId: params.actorUserId,
      actorEmail: params.actorEmail,
    });

    return {
      invoice: confirmed.invoice,
      subscription: confirmed.subscription,
      proration,
      payment: {
        provider,
        externalPaymentId: null,
        confirmationUrl: null,
        sbpQrPayload: null,
        isSandbox: true,
        status: "succeeded",
      },
      fiscalReceipt: confirmed.fiscalReceipt,
      documentUrls,
    };
  }

  // B2B Bank transfer invoice
  if (provider === "invoice_b2b") {
    await recordAuditLog({
      storeId: store.id,
      actorUserId: params.actorUserId ?? null,
      actorEmail: params.actorEmail ?? null,
      action: "billing.b2b_invoice_created",
      entityType: "billing_invoice",
      entityId: invoice.id,
      metadata: {
        invoiceNumber: invoice.invoiceNumber,
        planCode,
        billingCycle,
        amountKopecks: invoice.amountKopecks,
      },
      ipAddress: params.ipAddress ?? null,
    });

    return {
      invoice,
      subscription: sanitizeSubscription(sub),
      proration,
      payment: {
        provider: "invoice_b2b",
        externalPaymentId: null,
        confirmationUrl: documentUrls.invoice,
        sbpQrPayload: null,
        isSandbox: false,
        status: "pending",
      },
      fiscalReceipt: null,
      documentUrls,
    };
  }

  const returnUrl =
    params.returnUrl ?? `${env.webUrl}/admin/billing?invoiceId=${invoice.id}`;
  const isPlatformSandbox = process.env["VITRINA_PAY_SANDBOX"] !== "false";

  // Instant sandbox activation flow (one-click test upgrade)
  if (params.instantSandboxPay && isPlatformSandbox) {
    const externalId =
      provider === "tkassa"
        ? `tk_sbx_${randomBytes(8).toString("hex")}`
        : `yk_sbx_${randomBytes(8).toString("hex")}`;

    const recurringToken =
      savePaymentMethod && provider !== "sbp"
        ? {
            provider: (provider === "tkassa" ? "tkassa" : "yookassa") as
              | "yookassa"
              | "tkassa",
            token:
              provider === "tkassa"
                ? `rbl_sbx_${randomBytes(8).toString("hex")}`
                : `pm_sbx_${randomBytes(8).toString("hex")}`,
            label:
              provider === "tkassa"
                ? "Т-Банк Мир •••• 7789"
                : "Мир •••• 4421",
            isSandbox: true,
          }
        : null;

    const confirmed = await confirmBillingInvoicePayment({
      invoiceId: invoice.id,
      externalPaymentId: externalId,
      paymentProvider: provider,
      recurringToken,
      planCodeOverride: planCode,
      billingCycleOverride: billingCycle,
      issueReceipt: true,
      actorUserId: params.actorUserId,
      actorEmail: params.actorEmail,
    });

    return {
      invoice: confirmed.invoice,
      subscription: confirmed.subscription,
      proration,
      payment: {
        provider,
        externalPaymentId: externalId,
        confirmationUrl: null,
        sbpQrPayload:
          provider === "sbp"
            ? generateSandboxSbpQrPayload(invoice.amountKopecks, externalId)
            : null,
        isSandbox: true,
        status: "succeeded",
      },
      fiscalReceipt: confirmed.fiscalReceipt,
      documentUrls,
    };
  }

  // Initiate real or interactive sandbox gateway payment
  const paymentInit = await initiateBillingInvoiceGatewayPayment({
    store,
    invoice,
    provider,
    returnUrl,
    savePaymentMethod,
    planCode,
    billingCycle,
    customerEmail: store.contactEmail ?? params.actorEmail ?? "billing@vitrina.ru",
  });

  return {
    invoice: paymentInit.invoice,
    subscription: sanitizeSubscription(sub),
    proration,
    payment: {
      provider,
      externalPaymentId: paymentInit.externalPaymentId,
      confirmationUrl: paymentInit.confirmationUrl,
      sbpQrPayload: paymentInit.sbpQrPayload,
      isSandbox: paymentInit.isSandbox,
      status: paymentInit.status,
    },
    fiscalReceipt: null,
    documentUrls,
  };
}

async function initiateBillingInvoiceGatewayPayment(params: {
  store: StoreRow;
  invoice: BillingInvoiceRow;
  provider: Exclude<SubscriptionPaymentMethod, "invoice_b2b">;
  returnUrl: string;
  savePaymentMethod: boolean;
  planCode: PlanCode;
  billingCycle: BillingCycle;
  customerEmail: string;
}): Promise<{
  invoice: BillingInvoiceRow;
  externalPaymentId: string;
  confirmationUrl: string | null;
  sbpQrPayload: string | null;
  isSandbox: boolean;
  status: string;
}> {
  const db = await getDb();
  const { store, invoice, provider } = params;
  const isPlatformSandbox = process.env["VITRINA_PAY_SANDBOX"] !== "false";

  if (provider === "tkassa") {
    const tkRes = await initTkassaPayment({
      orderId: invoice.id,
      amountKopecks: invoice.amountKopecks,
      description: invoice.description,
      successUrl: params.returnUrl,
      failUrl: params.returnUrl,
      notificationUrl: `${env.apiUrl}/api/webhooks/tkassa`,
      recurrent: params.savePaymentMethod,
      customerKey: store.id,
      receipt54Fz: {
        taxSystem: "osn",
        email: params.customerEmail,
        phone: store.contactPhone ?? undefined,
        items: [
          {
            name: invoice.description,
            priceKopecks: invoice.amountKopecks,
            quantity: 1,
            amountKopecks: invoice.amountKopecks,
            vatCode: 4,
            paymentMethod: "full_payment",
            paymentObject: "service",
          },
        ],
      },
      data: {
        kind: "billing_invoice",
        invoiceId: invoice.id,
        storeId: store.id,
        planCode: params.planCode,
        billingCycle: params.billingCycle,
      },
      isSandbox: isPlatformSandbox,
    });

    const [updated] = await db
      .update(billingInvoices)
      .set({
        externalPaymentId: tkRes.paymentId,
        updatedAt: new Date(),
      })
      .where(eq(billingInvoices.id, invoice.id))
      .returning();

    return {
      invoice: updated ?? invoice,
      externalPaymentId: tkRes.paymentId,
      confirmationUrl: tkRes.confirmationUrl,
      sbpQrPayload: tkRes.sbpQrPayload,
      isSandbox: tkRes.isSandbox,
      status: tkRes.status,
    };
  }

  // yookassa or sbp
  const ykRes = await createYookassaPayment({
    amountKopecks: invoice.amountKopecks,
    description: invoice.description,
    returnUrl: params.returnUrl,
    savePaymentMethod: provider === "yookassa" && params.savePaymentMethod,
    paymentMethodType: provider === "sbp" ? "sbp" : "bank_card",
    receipt54Fz: {
      taxSystem: "osn",
      customerEmail: params.customerEmail,
      customerPhone: store.contactPhone ?? undefined,
      customerFullName: store.legalName ?? store.name,
      customerInn: store.inn ?? undefined,
      items: [
        {
          description: invoice.description,
          quantity: 1,
          amountKopecks: invoice.amountKopecks,
          vatCode: 4,
          paymentMode: "full_payment",
          paymentSubject: "service",
        },
      ],
    },
    metadata: {
      kind: "billing_invoice",
      invoiceId: invoice.id,
      storeId: store.id,
      planCode: params.planCode,
      billingCycle: params.billingCycle,
    },
    idempotenceKey: `inv-${invoice.id}-${provider}`,
    isSandbox: isPlatformSandbox,
  });

  const [updated] = await db
    .update(billingInvoices)
    .set({
      externalPaymentId: ykRes.id,
      updatedAt: new Date(),
    })
    .where(eq(billingInvoices.id, invoice.id))
    .returning();

  return {
    invoice: updated ?? invoice,
    externalPaymentId: ykRes.id,
    confirmationUrl: ykRes.confirmationUrl,
    sbpQrPayload: ykRes.sbpQrPayload,
    isSandbox: ykRes.isSandbox,
    status: ykRes.status,
  };
}

// ============================================================================
// Pay Pending / Overdue Invoice
// ============================================================================

export async function payBillingInvoice(params: {
  storeId: string;
  invoiceId: string;
  paymentProvider?: SubscriptionPaymentMethod;
  returnUrl?: string;
  instantSandboxPay?: boolean;
  confirmBankTransfer?: boolean;
  savePaymentMethod?: boolean;
  actorUserId?: string | null;
  actorEmail?: string | null;
}): Promise<{
  invoice: BillingInvoiceRow;
  subscription: SanitizedSubscription;
  payment: {
    provider: SubscriptionPaymentMethod;
    externalPaymentId: string | null;
    confirmationUrl: string | null;
    sbpQrPayload: string | null;
    isSandbox: boolean;
    status: string;
  };
  fiscalReceipt: FiscalReceiptRow | null;
}> {
  const db = await getDb();
  const provider: SubscriptionPaymentMethod = params.paymentProvider ?? "yookassa";

  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, params.storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }

  const [invoice] = await db
    .select()
    .from(billingInvoices)
    .where(
      and(
        eq(billingInvoices.id, params.invoiceId),
        eq(billingInvoices.storeId, params.storeId),
      ),
    )
    .limit(1);

  if (!invoice) {
    throw notFound("Счёт не найден.");
  }

  if (invoice.status === "paid") {
    throw badRequest("Этот счёт уже оплачен.");
  }
  if (invoice.status === "void") {
    throw badRequest("Аннулированный счёт нельзя оплатить.");
  }

  const sub = await ensureStoreSubscription(store);
  const { planCode, billingCycle } = inferPlanAndCycleFromInvoice(invoice, sub);
  const isPlatformSandbox = process.env["VITRINA_PAY_SANDBOX"] !== "false";

  // Manual B2B bank transfer confirmation (sandbox or admin)
  if (
    provider === "invoice_b2b" &&
    (params.confirmBankTransfer || params.instantSandboxPay || isPlatformSandbox)
  ) {
    const confirmed = await confirmBillingInvoicePayment({
      invoiceId: invoice.id,
      externalPaymentId: `b2b_paid_${invoice.invoiceNumber}`,
      paymentProvider: "invoice_b2b",
      planCodeOverride: planCode,
      billingCycleOverride: billingCycle,
      issueReceipt: false, // B2B bank transfers close via УПД/Акт
      actorUserId: params.actorUserId,
      actorEmail: params.actorEmail,
    });

    return {
      invoice: confirmed.invoice,
      subscription: confirmed.subscription,
      payment: {
        provider: "invoice_b2b",
        externalPaymentId: confirmed.invoice.externalPaymentId,
        confirmationUrl: null,
        sbpQrPayload: null,
        isSandbox: isPlatformSandbox,
        status: "succeeded",
      },
      fiscalReceipt: confirmed.fiscalReceipt,
    };
  }

  if (provider === "invoice_b2b") {
    return {
      invoice,
      subscription: sanitizeSubscription(sub),
      payment: {
        provider: "invoice_b2b",
        externalPaymentId: invoice.externalPaymentId,
        confirmationUrl: `/api/stores/${store.id}/billing/invoices/${invoice.id}/document?kind=invoice`,
        sbpQrPayload: null,
        isSandbox: false,
        status: "pending",
      },
      fiscalReceipt: null,
    };
  }

  if (params.instantSandboxPay && isPlatformSandbox) {
    const externalId =
      provider === "tkassa"
        ? `tk_sbx_${randomBytes(8).toString("hex")}`
        : `yk_sbx_${randomBytes(8).toString("hex")}`;

    const saveCard = params.savePaymentMethod ?? provider !== "sbp";
    const recurringToken =
      saveCard && provider !== "sbp"
        ? {
            provider: (provider === "tkassa" ? "tkassa" : "yookassa") as
              | "yookassa"
              | "tkassa",
            token:
              provider === "tkassa"
                ? `rbl_sbx_${randomBytes(8).toString("hex")}`
                : `pm_sbx_${randomBytes(8).toString("hex")}`,
            label:
              provider === "tkassa"
                ? "Т-Банк Мир •••• 7789"
                : "Мир •••• 4421",
            isSandbox: true,
          }
        : null;

    const confirmed = await confirmBillingInvoicePayment({
      invoiceId: invoice.id,
      externalPaymentId: externalId,
      paymentProvider: provider,
      recurringToken,
      planCodeOverride: planCode,
      billingCycleOverride: billingCycle,
      issueReceipt: true,
      actorUserId: params.actorUserId,
      actorEmail: params.actorEmail,
    });

    return {
      invoice: confirmed.invoice,
      subscription: confirmed.subscription,
      payment: {
        provider,
        externalPaymentId: externalId,
        confirmationUrl: null,
        sbpQrPayload:
          provider === "sbp"
            ? generateSandboxSbpQrPayload(invoice.amountKopecks, externalId)
            : null,
        isSandbox: true,
        status: "succeeded",
      },
      fiscalReceipt: confirmed.fiscalReceipt,
    };
  }

  const returnUrl =
    params.returnUrl ?? `${env.webUrl}/admin/billing?invoiceId=${invoice.id}`;

  const paymentInit = await initiateBillingInvoiceGatewayPayment({
    store,
    invoice,
    provider,
    returnUrl,
    savePaymentMethod: params.savePaymentMethod ?? provider !== "sbp",
    planCode,
    billingCycle,
    customerEmail: store.contactEmail ?? params.actorEmail ?? "billing@vitrina.ru",
  });

  return {
    invoice: paymentInit.invoice,
    subscription: sanitizeSubscription(sub),
    payment: {
      provider,
      externalPaymentId: paymentInit.externalPaymentId,
      confirmationUrl: paymentInit.confirmationUrl,
      sbpQrPayload: paymentInit.sbpQrPayload,
      isSandbox: paymentInit.isSandbox,
      status: paymentInit.status,
    },
    fiscalReceipt: null,
  };
}

// ============================================================================
// Generate B2B Bank Transfer Invoice (ИП / ООО)
// ============================================================================

export async function createB2bInvoice(params: {
  storeId: string;
  planCode: PlanCode;
  billingCycle: BillingCycle;
  legalName?: string;
  inn?: string;
  kpp?: string;
  legalAddress?: string;
  saveRequisitesToStore?: boolean;
  actorUserId?: string | null;
  actorEmail?: string | null;
  ipAddress?: string | null;
}): Promise<{
  invoice: BillingInvoiceRow;
  documentUrl: string;
  updUrl: string;
  buyer: {
    legalName: string;
    inn: string;
    kpp: string | null;
    legalAddress: string | null;
  };
}> {
  const db = await getDb();

  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, params.storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }

  const legalName = (params.legalName ?? store.legalName ?? "").trim();
  const inn = (params.inn ?? store.inn ?? "").trim();
  const kpp = (params.kpp ?? store.kpp ?? "").trim() || null;
  const legalAddress = (params.legalAddress ?? store.legalAddress ?? "").trim() || null;

  if (legalName.length < 3) {
    throw badRequest(
      "Укажите полное наименование организации или ИП для выставления B2B-счёта.",
    );
  }
  if (!inn || !validateInn(inn)) {
    throw badRequest(
      "Укажите корректный ИНН (10 цифр для ООО или 12 цифр для ИП с проверкой контрольной суммы ФНС).",
    );
  }
  if (kpp && !/^\d{9}$/.test(kpp)) {
    throw badRequest("КПП должен состоять ровно из 9 цифр.");
  }

  // Persist legal details to store if requested or store didn't have INN yet
  if (params.saveRequisitesToStore !== false && (!store.inn || params.inn || params.legalName)) {
    await db
      .update(stores)
      .set({
        legalName,
        inn,
        kpp,
        legalAddress: legalAddress ?? store.legalAddress,
        updatedAt: new Date(),
      })
      .where(eq(stores.id, store.id));
  }

  const sub = await ensureStoreSubscription(store);
  const plan = getPlan(params.planCode);
  const amountKopecks = calculatePlanPriceKopecks(
    params.planCode,
    params.billingCycle,
  );
  const now = new Date();
  const periodStart = now;
  const periodEnd = addBillingPeriod(periodStart, params.billingCycle);
  const dueAt = new Date(now.getTime() + 5 * DAY_MS);
  const description = buildSubscriptionDescription(plan, params.billingCycle);
  const invoiceNumber = generateInvoiceNumber(store.slug, "B2B");

  const [invoice] = await db
    .insert(billingInvoices)
    .values({
      storeId: store.id,
      subscriptionId: sub.id,
      invoiceNumber,
      type: "subscription",
      status: "pending",
      amountKopecks,
      currency: "RUB",
      description,
      periodStart,
      periodEnd,
      dueAt,
      lineItems: [
        {
          title: description,
          quantity: 1,
          unitPriceKopecks: amountKopecks,
          totalKopecks: amountKopecks,
        },
      ],
    })
    .returning();

  if (!invoice) {
    throw badRequest("Не удалось сформировать безналичный счёт.");
  }

  await recordAuditLog({
    storeId: store.id,
    actorUserId: params.actorUserId ?? null,
    actorEmail: params.actorEmail ?? null,
    action: "billing.b2b_invoice_generated",
    entityType: "billing_invoice",
    entityId: invoice.id,
    metadata: {
      invoiceNumber: invoice.invoiceNumber,
      planCode: params.planCode,
      billingCycle: params.billingCycle,
      amountKopecks,
      inn,
      legalName,
    },
    ipAddress: params.ipAddress ?? null,
  });

  return {
    invoice,
    documentUrl: `/api/stores/${store.id}/billing/invoices/${invoice.id}/document?kind=invoice`,
    updUrl: `/api/stores/${store.id}/billing/invoices/${invoice.id}/document?kind=upd`,
    buyer: { legalName, inn, kpp, legalAddress },
  };
}

export async function getBillingInvoiceWithStore(
  storeId: string,
  invoiceId: string,
): Promise<{ invoice: BillingInvoiceRow; store: StoreRow }> {
  const db = await getDb();
  const [invoice] = await db
    .select()
    .from(billingInvoices)
    .where(
      and(
        eq(billingInvoices.id, invoiceId),
        eq(billingInvoices.storeId, storeId),
      ),
    )
    .limit(1);

  if (!invoice) {
    throw notFound("Счёт не найден.");
  }

  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }

  return { invoice, store };
}

// ============================================================================
// Cancel / Reactivate / Simulate Dunning
// ============================================================================

export async function cancelStoreSubscription(params: {
  storeId: string;
  immediate?: boolean;
  reason?: string;
  actorUserId?: string | null;
  actorEmail?: string | null;
  ipAddress?: string | null;
}): Promise<SanitizedSubscription> {
  const db = await getDb();
  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, params.storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }

  const sub = await ensureStoreSubscription(store);
  const now = new Date();

  const [updated] = await db
    .update(subscriptions)
    .set(
      params.immediate
        ? {
            status: "cancelled",
            cancelAtPeriodEnd: false,
            autoRenew: false,
            nextRetryAt: null,
            updatedAt: now,
          }
        : {
            cancelAtPeriodEnd: true,
            autoRenew: false,
            updatedAt: now,
          },
    )
    .where(eq(subscriptions.id, sub.id))
    .returning();

  await recordAuditLog({
    storeId: store.id,
    actorUserId: params.actorUserId ?? null,
    actorEmail: params.actorEmail ?? null,
    action: params.immediate
      ? "billing.subscription_cancelled_immediately"
      : "billing.subscription_cancel_scheduled",
    entityType: "subscription",
    entityId: sub.id,
    metadata: {
      planCode: sub.planCode,
      immediate: Boolean(params.immediate),
      reason: params.reason ?? null,
    },
    ipAddress: params.ipAddress ?? null,
  });

  return sanitizeSubscription(updated ?? sub);
}

export async function reactivateStoreSubscription(params: {
  storeId: string;
  actorUserId?: string | null;
  actorEmail?: string | null;
  ipAddress?: string | null;
}): Promise<SanitizedSubscription> {
  const db = await getDb();
  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, params.storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }

  const sub = await ensureStoreSubscription(store);
  const now = new Date();
  const periodStillValid = sub.currentPeriodEnd.getTime() > now.getTime();
  const nextStatus: SubscriptionRow["status"] =
    sub.status === "cancelled"
      ? periodStillValid
        ? "active"
        : "past_due"
      : sub.status;

  const [updated] = await db
    .update(subscriptions)
    .set({
      status: nextStatus,
      cancelAtPeriodEnd: false,
      autoRenew: true,
      updatedAt: now,
    })
    .where(eq(subscriptions.id, sub.id))
    .returning();

  if (nextStatus === "active" && store.status === "suspended") {
    await db
      .update(stores)
      .set({ status: "active", updatedAt: now })
      .where(eq(stores.id, store.id));
  }

  await recordAuditLog({
    storeId: store.id,
    actorUserId: params.actorUserId ?? null,
    actorEmail: params.actorEmail ?? null,
    action: "billing.subscription_reactivated",
    entityType: "subscription",
    entityId: sub.id,
    metadata: {
      planCode: sub.planCode,
      status: nextStatus,
    },
    ipAddress: params.ipAddress ?? null,
  });

  return sanitizeSubscription(updated ?? sub);
}

export async function simulateSubscriptionDunning(params: {
  storeId: string;
  mode?: "fail_once" | "exhaust_and_suspend" | "recover";
  reason?: string;
  actorUserId?: string | null;
  actorEmail?: string | null;
  ipAddress?: string | null;
}): Promise<{
  mode: "fail_once" | "exhaust_and_suspend" | "recover";
  subscription: SanitizedSubscription;
  invoice: BillingInvoiceRow;
  storeStatus: StoreRow["status"];
  fiscalReceipt: FiscalReceiptRow | null;
}> {
  const db = await getDb();
  const mode = params.mode ?? "fail_once";

  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.id, params.storeId))
    .limit(1);

  if (!store) {
    throw notFound("Магазин не найден.");
  }

  const sub = await ensureStoreSubscription(store);
  const plan = getPlan(sub.planCode);
  const now = new Date();

  // Reuse latest unpaid invoice or create a simulated renewal invoice
  let [invoice] = await db
    .select()
    .from(billingInvoices)
    .where(
      and(
        eq(billingInvoices.storeId, store.id),
        or(
          eq(billingInvoices.status, "pending"),
          eq(billingInvoices.status, "overdue"),
        ),
      ),
    )
    .orderBy(desc(billingInvoices.createdAt))
    .limit(1);

  if (!invoice) {
    const amountKopecks = calculatePlanPriceKopecks(sub.planCode, sub.billingCycle);
    const description = buildSubscriptionDescription(plan, sub.billingCycle);
    const [created] = await db
      .insert(billingInvoices)
      .values({
        storeId: store.id,
        subscriptionId: sub.id,
        invoiceNumber: generateInvoiceNumber(store.slug, "DUN"),
        type: "subscription",
        status: "overdue",
        amountKopecks,
        currency: "RUB",
        description,
        periodStart: now,
        periodEnd: addBillingPeriod(now, sub.billingCycle),
        dueAt: now,
        lineItems: [
          {
            title: description,
            quantity: 1,
            unitPriceKopecks: amountKopecks,
            totalKopecks: amountKopecks,
          },
        ],
      })
      .returning();

    if (!created) {
      throw badRequest("Не удалось создать тестовый счёт для симуляции dunning.");
    }
    invoice = created;
  }

  if (mode === "recover") {
    const confirmed = await confirmBillingInvoicePayment({
      invoiceId: invoice.id,
      externalPaymentId: `yk_sbx_recover_${randomBytes(6).toString("hex")}`,
      paymentProvider: "yookassa",
      issueReceipt: true,
      actorUserId: params.actorUserId,
      actorEmail: params.actorEmail,
    });

    return {
      mode,
      subscription: confirmed.subscription,
      invoice: confirmed.invoice,
      storeStatus: "active",
      fiscalReceipt: confirmed.fiscalReceipt,
    };
  }

  if (mode === "exhaust_and_suspend") {
    const reason =
      params.reason?.trim() ||
      "Исчерпаны все 3 попытки автосписания (День +1, +3, +7): недостаточно средств";

    const [updatedInvoice] = await db
      .update(billingInvoices)
      .set({ status: "overdue", updatedAt: now })
      .where(eq(billingInvoices.id, invoice.id))
      .returning();

    const [updatedSub] = await db
      .update(subscriptions)
      .set({
        status: "past_due",
        dunningAttempts: MAX_DUNNING_ATTEMPTS,
        nextRetryAt: null,
        lastPaymentError: reason,
        updatedAt: now,
      })
      .where(eq(subscriptions.id, sub.id))
      .returning();

    await db
      .update(stores)
      .set({ status: "suspended", updatedAt: now })
      .where(eq(stores.id, store.id));

    await recordAuditLog({
      storeId: store.id,
      actorUserId: params.actorUserId ?? null,
      actorEmail: params.actorEmail ?? null,
      action: "billing.dunning_simulated_suspend",
      entityType: "subscription",
      entityId: sub.id,
      metadata: { invoiceId: invoice.id, reason },
      ipAddress: params.ipAddress ?? null,
    });

    return {
      mode,
      subscription: sanitizeSubscription(updatedSub ?? sub),
      invoice: updatedInvoice ?? invoice,
      storeStatus: "suspended",
      fiscalReceipt: null,
    };
  }

  // Default: fail_once -> increments dunningAttempts (1 -> Day+1, 2 -> Day+3, 3 -> suspend)
  const failed = await handleBillingInvoicePaymentFailure({
    invoiceId: invoice.id,
    reason:
      params.reason?.trim() ||
      "Тестовый отказ банка-эмитента (недостаточно средств на карте)",
  });

  return {
    mode,
    subscription: failed.subscription,
    invoice: failed.invoice,
    storeStatus: failed.storeSuspended ? "suspended" : store.status,
    fiscalReceipt: null,
  };
}

// ============================================================================
// Recurring Auto-Charge Helper & Background Billing Cycle Worker
// ============================================================================

async function attemptRecurringCharge(params: {
  store: StoreRow;
  sub: SubscriptionRow;
  invoice: BillingInvoiceRow;
}): Promise<{
  ok: boolean;
  externalPaymentId?: string;
  errorMessage?: string;
}> {
  const { store, sub, invoice } = params;
  const savedToken = decryptRecurringToken(sub.encryptedPaymentToken);

  if (!sub.autoRenew || !savedToken) {
    return {
      ok: false,
      errorMessage: "Не привязан способ оплаты для автоматического продления",
    };
  }

  try {
    if (savedToken.provider === "tkassa") {
      const res = await chargeTkassaRecurrent({
        orderId: invoice.id,
        amountKopecks: invoice.amountKopecks,
        rebillId: savedToken.token,
        customerKey: store.id,
        description: invoice.description,
        isSandbox: savedToken.isSandbox,
      });

      if (res.paid) {
        return { ok: true, externalPaymentId: res.paymentId };
      }
      return {
        ok: false,
        externalPaymentId: res.paymentId,
        errorMessage:
          res.errorMessage ?? `Платёж отклонён Т-Касса (статус ${res.status})`,
      };
    }

    // ЮKassa recurring via saved payment_method_id
    const res = await createYookassaPayment({
      amountKopecks: invoice.amountKopecks,
      description: invoice.description,
      returnUrl: `${env.webUrl}/admin/billing`,
      paymentMethodId: savedToken.token,
      metadata: {
        kind: "billing_invoice",
        invoiceId: invoice.id,
        storeId: store.id,
        planCode: sub.planCode,
        billingCycle: sub.billingCycle,
      },
      idempotenceKey: `renew-${invoice.id}-${sub.dunningAttempts}`,
      isSandbox: savedToken.isSandbox,
    });

    if (res.paid && res.status === "succeeded") {
      return { ok: true, externalPaymentId: res.id };
    }
    return {
      ok: false,
      externalPaymentId: res.id,
      errorMessage: res.cancellationReason
        ? `Отказ ЮKassa: ${res.cancellationReason}`
        : `Не удалось списать оплату (статус ${res.status})`,
    };
  } catch (err) {
    return {
      ok: false,
      errorMessage:
        err instanceof Error ? err.message : "Ошибка при списании автоплатежа",
    };
  }
}

async function createRenewalInvoiceForSub(
  store: StoreRow,
  sub: SubscriptionRow,
  now: Date,
): Promise<BillingInvoiceRow> {
  const db = await getDb();
  const plan = getPlan(sub.planCode);
  const amountKopecks = calculatePlanPriceKopecks(sub.planCode, sub.billingCycle);
  const description = buildSubscriptionDescription(plan, sub.billingCycle);

  const [created] = await db
    .insert(billingInvoices)
    .values({
      storeId: store.id,
      subscriptionId: sub.id,
      invoiceNumber: generateInvoiceNumber(store.slug, "REN"),
      type: "subscription",
      status: "pending",
      amountKopecks,
      currency: "RUB",
      description,
      periodStart: now,
      periodEnd: addBillingPeriod(now, sub.billingCycle),
      dueAt: now,
      lineItems: [
        {
          title: description,
          quantity: 1,
          unitPriceKopecks: amountKopecks,
          totalKopecks: amountKopecks,
        },
      ],
    })
    .returning();

  if (!created) {
    throw badRequest("Не удалось создать счёт на продление подписки.");
  }
  return created;
}

/**
 * Background SaaS billing worker cycle:
 * 1. Converts expired trials (charges saved token or transitions to past_due)
 * 2. Renews or cancels expired active subscriptions
 * 3. Executes due dunning retries (Day +1 / Day +3 / Day +7 -> suspend store)
 */
export async function runSubscriptionBillingCycle(): Promise<BillingCycleRunResult> {
  const db = await getDb();
  const now = new Date();

  const summary: BillingCycleRunResult = {
    executedAt: now.toISOString(),
    processedTrials: 0,
    processedRenewals: 0,
    processedDunningRetries: 0,
    chargedCount: 0,
    failedCount: 0,
    cancelledCount: 0,
    suspendedCount: 0,
  };

  // 1. Expired trialing subscriptions
  const expiredTrials = await db
    .select()
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.status, "trialing"),
        or(
          lte(subscriptions.trialEndsAt, now),
          lte(subscriptions.currentPeriodEnd, now),
        ),
      ),
    );

  for (const sub of expiredTrials) {
    const [store] = await db
      .select()
      .from(stores)
      .where(eq(stores.id, sub.storeId))
      .limit(1);
    if (!store) continue;

    summary.processedTrials += 1;
    const invoice = await createRenewalInvoiceForSub(store, sub, now);

    if (sub.autoRenew && sub.encryptedPaymentToken) {
      const charge = await attemptRecurringCharge({ store, sub, invoice });
      if (charge.ok) {
        await confirmBillingInvoicePayment({
          invoiceId: invoice.id,
          externalPaymentId: charge.externalPaymentId,
          planCodeOverride: sub.planCode,
          billingCycleOverride: sub.billingCycle,
          issueReceipt: true,
        });
        summary.chargedCount += 1;
      } else {
        const failRes = await handleBillingInvoicePaymentFailure({
          invoiceId: invoice.id,
          reason: charge.errorMessage ?? "Ошибка списания после завершения триала",
        });
        summary.failedCount += 1;
        if (failRes.storeSuspended) summary.suspendedCount += 1;
      }
    } else {
      const failRes = await handleBillingInvoicePaymentFailure({
        invoiceId: invoice.id,
        reason:
          "Пробный 14-дневный период завершён. Привяжите карту или оплатите счёт для активации подписки.",
      });
      summary.failedCount += 1;
      if (failRes.storeSuspended) summary.suspendedCount += 1;
    }
  }

  // 2. Active subscriptions past currentPeriodEnd
  const expiredActive = await db
    .select()
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.status, "active"),
        lte(subscriptions.currentPeriodEnd, now),
      ),
    );

  for (const sub of expiredActive) {
    const [store] = await db
      .select()
      .from(stores)
      .where(eq(stores.id, sub.storeId))
      .limit(1);
    if (!store) continue;

    summary.processedRenewals += 1;

    if (sub.cancelAtPeriodEnd) {
      await db
        .update(subscriptions)
        .set({
          status: "cancelled",
          cancelAtPeriodEnd: false,
          autoRenew: false,
          nextRetryAt: null,
          updatedAt: now,
        })
        .where(eq(subscriptions.id, sub.id));
      summary.cancelledCount += 1;
      continue;
    }

    const invoice = await createRenewalInvoiceForSub(store, sub, now);
    const charge = await attemptRecurringCharge({ store, sub, invoice });

    if (charge.ok) {
      await confirmBillingInvoicePayment({
        invoiceId: invoice.id,
        externalPaymentId: charge.externalPaymentId,
        planCodeOverride: sub.planCode,
        billingCycleOverride: sub.billingCycle,
        issueReceipt: true,
      });
      summary.chargedCount += 1;
    } else {
      const failRes = await handleBillingInvoicePaymentFailure({
        invoiceId: invoice.id,
        reason: charge.errorMessage ?? "Ошибка автопродления подписки",
      });
      summary.failedCount += 1;
      if (failRes.storeSuspended) summary.suspendedCount += 1;
    }
  }

  // 3. Due dunning retries (past_due with nextRetryAt <= now)
  const dueDunning = await db
    .select()
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.status, "past_due"),
        lte(subscriptions.nextRetryAt, now),
      ),
    );

  for (const sub of dueDunning) {
    const [store] = await db
      .select()
      .from(stores)
      .where(eq(stores.id, sub.storeId))
      .limit(1);
    if (!store) continue;

    summary.processedDunningRetries += 1;

    let [invoice] = await db
      .select()
      .from(billingInvoices)
      .where(
        and(
          eq(billingInvoices.storeId, store.id),
          or(
            eq(billingInvoices.status, "overdue"),
            eq(billingInvoices.status, "pending"),
          ),
        ),
      )
      .orderBy(desc(billingInvoices.createdAt))
      .limit(1);

    if (!invoice) {
      invoice = await createRenewalInvoiceForSub(store, sub, now);
    }

    const charge = await attemptRecurringCharge({ store, sub, invoice });
    if (charge.ok) {
      await confirmBillingInvoicePayment({
        invoiceId: invoice.id,
        externalPaymentId: charge.externalPaymentId,
        planCodeOverride: sub.planCode,
        billingCycleOverride: sub.billingCycle,
        issueReceipt: true,
      });
      summary.chargedCount += 1;
    } else {
      const failRes = await handleBillingInvoicePaymentFailure({
        invoiceId: invoice.id,
        reason: charge.errorMessage ?? "Повторное списание по подписке не удалось",
      });
      summary.failedCount += 1;
      if (failRes.storeSuspended) summary.suspendedCount += 1;
    }
  }

  return summary;
}
