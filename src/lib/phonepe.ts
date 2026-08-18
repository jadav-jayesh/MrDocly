import "server-only";
import { env } from "@/env";

// PhonePe's Standard Checkout API (v2) — OAuth-style auth (client_id/client_version/
// client_secret → access_token), not the older X-VERIFY checksum scheme. Every
// export here throws if PHONEPE_* env vars aren't set; callers must catch and
// degrade gracefully (payment is additive to booking, never allowed to block it).

const SANDBOX_BASE = "https://api-preprod.phonepe.com/apis/pg-sandbox";
const PRODUCTION_BASE = "https://api.phonepe.com/apis/pg";
const SANDBOX_AUTH_BASE = "https://api-preprod.phonepe.com/apis/pg-sandbox";
const PRODUCTION_AUTH_BASE = "https://api.phonepe.com/apis/identity-manager";

function isSandbox() {
  return env.PHONEPE_ENV !== "production";
}

function getConfig() {
  const { PHONEPE_CLIENT_ID: clientId, PHONEPE_CLIENT_VERSION: clientVersion, PHONEPE_CLIENT_SECRET: clientSecret } = env;
  if (!clientId || !clientVersion || !clientSecret) {
    throw new Error("PhonePe is not configured. Set PHONEPE_CLIENT_ID, PHONEPE_CLIENT_VERSION, PHONEPE_CLIENT_SECRET (and optionally PHONEPE_ENV=production).");
  }
  return { clientId, clientVersion, clientSecret };
}

type TokenCache = { accessToken: string; expiresAtMs: number };
let tokenCache: TokenCache | null = null;

/** OAuth access token, cached in-process until shortly before it expires. */
async function getAccessToken(): Promise<string> {
  if (tokenCache && tokenCache.expiresAtMs > Date.now() + 60_000) {
    return tokenCache.accessToken;
  }

  const { clientId, clientVersion, clientSecret } = getConfig();
  const base = isSandbox() ? SANDBOX_AUTH_BASE : PRODUCTION_AUTH_BASE;

  const res = await fetch(`${base}/v1/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_version: clientVersion,
      client_secret: clientSecret,
      grant_type: "client_credentials",
    }),
  });
  if (!res.ok) {
    throw new Error(`PhonePe OAuth token error (${res.status}): ${await res.text().catch(() => "")}`);
  }

  const data = await res.json();
  tokenCache = { accessToken: data.access_token, expiresAtMs: data.expires_at * 1000 };
  return tokenCache.accessToken;
}

export type CreatePhonePeOrderResult = {
  orderId: string;
  redirectUrl: string;
  state: string;
};

/**
 * Creates a PhonePe Standard Checkout order for a consultation fee.
 * `merchantOrderId` must be unique per attempt.
 */
export async function createPhonePeOrder(params: {
  merchantOrderId: string;
  amountPaise: number;
  redirectUrl: string;
  message: string;
}): Promise<CreatePhonePeOrderResult> {
  const token = await getAccessToken();
  const base = isSandbox() ? SANDBOX_BASE : PRODUCTION_BASE;

  const res = await fetch(`${base}/checkout/v2/pay`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `O-Bearer ${token}`,
    },
    body: JSON.stringify({
      merchantOrderId: params.merchantOrderId,
      amount: params.amountPaise,
      expireAfter: 1200, // 20 minutes to complete payment
      paymentFlow: {
        type: "PG_CHECKOUT",
        message: params.message,
        merchantUrls: { redirectUrl: params.redirectUrl },
        // No paymentModeConfig => PhonePe shows every method enabled on the
        // merchant account (UPI intent/collect/QR, cards, net-banking,
        // wallets). Restricting it here previously hid UPI on web/in-app
        // browsers, where UPI_INTENT can't launch an app so only CARD showed.
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`PhonePe create-order error (${res.status}): ${await res.text().catch(() => "")}`);
  }

  const data = await res.json();
  return { orderId: data.orderId, redirectUrl: data.redirectUrl, state: data.state };
}

export type PhonePeOrderStatus = {
  state: "PENDING" | "COMPLETED" | "FAILED" | string;
  amount: number;
};

/**
 * Polled periodically by the payment-status sweep, and re-checked by the
 * webhook route as the authoritative source (never trusts the webhook body's
 * own claimed state).
 *
 * `merchantOrderId` must be the ORIGINAL id WE passed into createPhonePeOrder
 * — never the `orderId` PhonePe returns in its response.
 */
export async function getPhonePeOrderStatus(merchantOrderId: string): Promise<PhonePeOrderStatus> {
  const token = await getAccessToken();
  const base = isSandbox() ? SANDBOX_BASE : PRODUCTION_BASE;

  const res = await fetch(`${base}/checkout/v2/order/${encodeURIComponent(merchantOrderId)}/status`, {
    headers: {
      "Content-Type": "application/json",
      Authorization: `O-Bearer ${token}`,
    },
  });
  if (!res.ok) {
    throw new Error(`PhonePe order-status error (${res.status}): ${await res.text().catch(() => "")}`);
  }

  // An order with no payment attempt yet returns 204 No Content, not a JSON
  // body — treat that the same as still-PENDING.
  const raw = await res.text();
  if (!raw) return { state: "PENDING", amount: 0 };

  const data = JSON.parse(raw);
  return { state: data.state, amount: data.amount };
}

export type CreatePhonePeRefundResult = {
  refundId: string;
  state: string;
};

/**
 * Initiates a refund for a completed order.
 *
 * `merchantRefundId` must be OUR OWN id, generated by the caller — never a
 * value PhonePe returns.
 */
export async function createPhonePeRefund(params: {
  merchantRefundId: string;
  originalMerchantOrderId: string;
  amountPaise: number;
}): Promise<CreatePhonePeRefundResult> {
  const token = await getAccessToken();
  const base = isSandbox() ? SANDBOX_BASE : PRODUCTION_BASE;

  const res = await fetch(`${base}/payments/v2/refund`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `O-Bearer ${token}`,
    },
    body: JSON.stringify({
      merchantRefundId: params.merchantRefundId,
      originalMerchantOrderId: params.originalMerchantOrderId,
      amount: params.amountPaise,
    }),
  });
  if (!res.ok) {
    throw new Error(`PhonePe create-refund error (${res.status}): ${await res.text().catch(() => "")}`);
  }

  const data = await res.json();
  return { refundId: data.refundId, state: data.state };
}

export type PhonePeRefundStatus = {
  state: "PENDING" | "COMPLETED" | "FAILED" | string;
  amount: number;
};

/**
 * Polled periodically by the refund-status sweep (mirrors
 * getPhonePeOrderStatus for payments).
 *
 * `merchantRefundId` must be the id WE generated and passed into
 * createPhonePeRefund — not PhonePe's own returned `refundId`.
 */
export async function getPhonePeRefundStatus(merchantRefundId: string): Promise<PhonePeRefundStatus> {
  const token = await getAccessToken();
  const base = isSandbox() ? SANDBOX_BASE : PRODUCTION_BASE;

  const res = await fetch(`${base}/payments/v2/refund/${encodeURIComponent(merchantRefundId)}/status`, {
    headers: {
      "Content-Type": "application/json",
      Authorization: `O-Bearer ${token}`,
    },
  });
  if (!res.ok) {
    throw new Error(`PhonePe refund-status error (${res.status}): ${await res.text().catch(() => "")}`);
  }

  const raw = await res.text();
  if (!raw) return { state: "PENDING", amount: 0 };

  const data = JSON.parse(raw);
  return { state: data.state, amount: data.amount };
}

/** True only when PHONEPE_* env vars are all present — lets callers skip the whole payment step cleanly when it's not configured, instead of throwing. */
export function isPhonePeConfigured(): boolean {
  return Boolean(env.PHONEPE_CLIENT_ID && env.PHONEPE_CLIENT_VERSION && env.PHONEPE_CLIENT_SECRET);
}
