import "server-only";
import { createHash, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/env";
import { getPhonePeOrderStatus, isPhonePeConfigured } from "@/lib/phonepe";
import { applyPhonePeResult } from "@/lib/payments";

// PhonePe's Standard Checkout webhook: PhonePe pushes a POST here the instant an
// order's state changes, instead of us waiting for the next 5s poll (payments.ts).
// This is a speed optimization only — the webhook body itself is NEVER trusted for
// the actual state; it's treated purely as a "check now" trigger, and we still call
// PhonePe's real order-status API (same one the sweep uses) to get the state we
// actually act on.
//
// Auth: PhonePe signs webhooks with `Authorization: SHA256(username:password)`,
// where username/password are whatever you set for this webhook in the PhonePe
// merchant dashboard (not your API client_id/secret) — must match
// PHONEPE_WEBHOOK_USERNAME / PHONEPE_WEBHOOK_PASSWORD exactly.

function expectedAuthHeader(): string | null {
  const { PHONEPE_WEBHOOK_USERNAME: username, PHONEPE_WEBHOOK_PASSWORD: password } = env;
  if (!username || !password) return null;
  return createHash("sha256").update(`${username}:${password}`).digest("hex");
}

function isAuthorized(req: NextRequest): boolean {
  const expected = expectedAuthHeader();
  if (!expected) return false; // webhook creds not configured — refuse rather than accept unauthenticated pushes

  const received = req.headers.get("authorization")?.trim();
  if (!received) return false;

  const expectedBuf = Buffer.from(expected, "utf8");
  const receivedBuf = Buffer.from(received, "utf8");
  if (expectedBuf.length !== receivedBuf.length) return false; // timingSafeEqual requires equal length
  return timingSafeEqual(expectedBuf, receivedBuf);
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const merchantOrderId: string | undefined = body?.payload?.merchantOrderId ?? body?.payload?.orderId;

  if (!merchantOrderId) {
    return NextResponse.json({ ok: true });
  }

  const appointment = await db.appointment.findFirst({
    where: { phonepeOrderId: merchantOrderId, paymentStatus: "pending" },
    include: { doctor: { include: { user: true } } },
  });

  if (!appointment || !isPhonePeConfigured()) {
    return NextResponse.json({ ok: true });
  }

  try {
    const result = await getPhonePeOrderStatus(appointment.phonepeOrderId!);
    await applyPhonePeResult(appointment, result);
  } catch (err) {
    console.error(`PhonePe webhook: failed to resolve appointment ${appointment.id}:`, err);
    // Still 200 — the sweep will pick this appointment up regardless.
  }

  return NextResponse.json({ ok: true });
}
