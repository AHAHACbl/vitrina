import { getEnv } from "./lib/env.js";
import { runSubscriptionBillingCycle } from "./modules/billing/service.js";
import { runScheduledMarketplaceSync } from "./modules/imports/service.js";

export interface BackgroundSchedulerHandle {
  stop(): void;
}

function parseInterval(envName: string, fallbackMs: number): number {
  const raw = process.env[envName];
  if (!raw) {
    return fallbackMs;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 5_000 ? parsed : fallbackMs;
}

/**
 * Starts periodic background workers for recurring SaaS subscription billing / dunning
 * and scheduled marketplace catalog/stock synchronization.
 * Automatically disabled when DISABLE_BACKGROUND_WORKERS=true or NODE_ENV=test.
 */
export function startBackgroundScheduler(): BackgroundSchedulerHandle {
  if (getEnv().disableBackgroundWorkers) {
    return {
      stop() {
        // No-op when workers are disabled
      },
    };
  }

  const billingIntervalMs = parseInterval(
    "BILLING_CYCLE_INTERVAL_MS",
    15 * 60 * 1000, // 15 minutes
  );
  const marketplaceSyncIntervalMs = parseInterval(
    "MARKETPLACE_SYNC_INTERVAL_MS",
    5 * 60 * 1000, // 5 minutes
  );

  let billingRunning = false;
  let syncRunning = false;

  const tickBilling = async () => {
    if (billingRunning) {
      return;
    }
    billingRunning = true;
    try {
      await runSubscriptionBillingCycle();
    } catch (err) {
      console.error("[worker] subscription billing cycle failed:", err);
    } finally {
      billingRunning = false;
    }
  };

  const tickMarketplaceSync = async () => {
    if (syncRunning) {
      return;
    }
    syncRunning = true;
    try {
      await runScheduledMarketplaceSync();
    } catch (err) {
      console.error("[worker] scheduled marketplace sync failed:", err);
    } finally {
      syncRunning = false;
    }
  };

  const billingTimer = setInterval(() => {
    void tickBilling();
  }, billingIntervalMs);
  billingTimer.unref();

  const syncTimer = setInterval(() => {
    void tickMarketplaceSync();
  }, marketplaceSyncIntervalMs);
  syncTimer.unref();

  return {
    stop() {
      clearInterval(billingTimer);
      clearInterval(syncTimer);
    },
  };
}
