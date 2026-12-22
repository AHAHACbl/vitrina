import { randomUUID } from "node:crypto";
import { and, eq, getDb, webhooks, type WebhookRow } from "@vitrina/db";
import { signWebhookPayload } from "@vitrina/shared";
import { assertSafeOutboundUrl } from "./url-safety.js";

export interface WebhookDeliveryResult {
  webhookId: string;
  url: string;
  ok: boolean;
  statusCode: number | null;
  durationMs: number;
  error?: string;
}

const WEBHOOK_TIMEOUT_MS = 4_000;

export async function deliverWebhookNow(
  webhook: WebhookRow,
  event: string,
  payload: Record<string, unknown>,
): Promise<WebhookDeliveryResult> {
  const deliveryId = randomUUID();
  const startedAt = Date.now();
  const body = JSON.stringify({
    id: deliveryId,
    event,
    storeId: webhook.storeId,
    timestamp: new Date().toISOString(),
    data: payload,
  });

  const signature = signWebhookPayload(body, webhook.secret);
  let statusCode: number | null = null;
  let ok = false;
  let errorMessage: string | undefined;

  try {
    const safeUrl = await assertSafeOutboundUrl(webhook.url, {
      requireDnsResolution: true,
    });
    const response = await fetch(safeUrl.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Vitrina-Webhooks/1.0",
        "X-Vitrina-Event": event,
        "X-Vitrina-Delivery": deliveryId,
        "X-Vitrina-Signature": `sha256=${signature}`,
      },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
    });

    statusCode = response.status;
    ok = response.ok;
    if (!ok) {
      errorMessage = `Удалённый сервер вернул HTTP ${response.status}`;
    }
  } catch (err) {
    errorMessage =
      err instanceof Error
        ? err.message
        : "Не удалось установить соединение с сервером вебхука";
  }

  const durationMs = Date.now() - startedAt;

  try {
    const db = await getDb();
    await db
      .update(webhooks)
      .set({
        lastDeliveredAt: new Date(),
        lastStatusCode: statusCode,
        failureCount: ok ? 0 : webhook.failureCount + 1,
        updatedAt: new Date(),
      })
      .where(eq(webhooks.id, webhook.id));
  } catch (dbErr) {
    console.error("[webhooks] failed to update delivery status:", dbErr);
  }

  return {
    webhookId: webhook.id,
    url: webhook.url,
    ok,
    statusCode,
    durationMs,
    ...(errorMessage ? { error: errorMessage } : {}),
  };
}

/**
 * Signs and dispatches outgoing store webhooks asynchronously without blocking the caller.
 */
export async function dispatchStoreWebhooks(
  storeId: string,
  event: string,
  payload: Record<string, unknown>,
): Promise<void> {
  try {
    const db = await getDb();
    const activeHooks = await db
      .select()
      .from(webhooks)
      .where(and(eq(webhooks.storeId, storeId), eq(webhooks.isActive, true)));

    const matching = activeHooks.filter(
      (hook) => hook.events.includes(event) || hook.events.includes("*"),
    );

    if (matching.length === 0) {
      return;
    }

    for (const hook of matching) {
      void deliverWebhookNow(hook, event, payload).catch((err) => {
        console.error("[webhooks] async delivery failed:", err);
      });
    }
  } catch (err) {
    console.error("[webhooks] failed to query store webhooks:", err);
  }
}
