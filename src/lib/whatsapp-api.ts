import "server-only";
import crypto from "crypto";
import { env } from "@/env";

const GRAPH_API_VERSION = "v20.0";

async function callGraphApi(body: Record<string, unknown>) {
  // Meta expects the recipient as digits-only (country code + number, no "+").
  const normalized = typeof body.to === "string" ? { ...body, to: body.to.replace(/\D/g, "") } : body;

  const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ messaging_product: "whatsapp", ...normalized }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`WhatsApp API error (${res.status}): ${detail}`);
  }

  return res.json();
}

/**
 * Shows the "typing…" dots to the patient, tied to the specific inbound
 * message we're about to reply to (`messageId`, from the webhook payload —
 * NOT one of our own outgoing message ids). Per Meta's own API, this also
 * marks that message as read, and clears itself the moment we send our next
 * message (or after 25s, whichever comes first) — there's no separate "stop
 * typing" call. Must be called for every inbound message we're actually
 * going to answer, not fired standalone.
 */
export async function sendTypingIndicator(messageId: string) {
  return callGraphApi({
    status: "read",
    message_id: messageId,
    typing_indicator: { type: "text" },
  });
}

/** Plain text message — only deliverable within the 24h customer-service window. */
export async function sendWhatsAppText(to: string, text: string) {
  return callGraphApi({
    to,
    type: "text",
    text: { body: text, preview_url: false },
  });
}

/**
 * Free-form interactive quick-reply buttons (max 3). Only deliverable within
 * the 24h session window — i.e. the recipient must have messaged us recently.
 */
export async function sendWhatsAppButtons(
  to: string,
  bodyText: string,
  buttons: { id: string; title: string }[]
) {
  return callGraphApi({
    to,
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: bodyText },
      action: {
        buttons: buttons.slice(0, 3).map((b) => ({
          type: "reply",
          reply: { id: b.id, title: b.title.slice(0, 20) },
        })),
      },
    },
  });
}

/**
 * Interactive "CTA URL" button — a single tappable button that opens a link
 * directly (no reply id echoed back, unlike sendWhatsAppButtons). Used for
 * the PhonePe payment link so patients get a real "Pay Now" button instead
 * of a raw URL pasted in text.
 */
export async function sendWhatsAppCtaUrl(to: string, bodyText: string, buttonText: string, url: string) {
  return callGraphApi({
    to,
    type: "interactive",
    interactive: {
      type: "cta_url",
      body: { text: bodyText },
      action: {
        name: "cta_url",
        parameters: { display_text: buttonText.slice(0, 20), url },
      },
    },
  });
}

/**
 * Interactive list message (up to 10 rows) — used to turn numbered replies
 * into tappable options.
 */
export async function sendWhatsAppList(
  to: string,
  bodyText: string,
  buttonLabel: string,
  rows: { id: string; title: string; description?: string }[]
) {
  return callGraphApi({
    to,
    type: "interactive",
    interactive: {
      type: "list",
      body: { text: bodyText },
      action: {
        button: buttonLabel.slice(0, 20),
        sections: [
          {
            rows: rows.slice(0, 10).map((r) => ({
              id: r.id.slice(0, 200),
              title: r.title.slice(0, 24),
              ...(r.description ? { description: r.description.slice(0, 72) } : {}),
            })),
          },
        ],
      },
    },
  });
}

/**
 * Opens the "MrDocly Patient Intake" WhatsApp Flow at a given screen —
 * the primary patient-facing UI (booking/status/reschedule/cancel/FAQ).
 * `flowToken` is set to the patient's own WhatsApp phone number so the Flow's
 * Data Endpoint (src/app/api/webhooks/whatsapp/flow-data-endpoint/route.ts)
 * can look up their appointments without asking them to retype their number.
 */
export async function sendWhatsAppFlow(
  to: string,
  screen: string,
  flowToken: string,
  opts: { bodyText?: string; cta?: string; data?: Record<string, unknown> } = {}
) {
  const cta = opts.cta ?? "Open";
  return callGraphApi({
    to,
    type: "interactive",
    interactive: {
      type: "flow",
      body: { text: opts.bodyText ?? "Tap below to continue with MrDocly." },
      action: {
        name: "flow",
        parameters: {
          flow_message_version: "3",
          flow_token: flowToken,
          flow_id: env.WHATSAPP_FLOW_ID,
          flow_cta: cta.slice(0, 20),
          flow_action: "navigate",
          flow_action_payload: opts.data ? { screen, data: opts.data } : { screen },
          mode: env.WHATSAPP_FLOW_MODE,
        },
      },
    },
  });
}

/**
 * Cancellation notice sent to the PATIENT — must work even OUTSIDE the 24h
 * window, since a doctor can cancel at any time regardless of when the
 * patient last messaged the bot. Requires a pre-approved Meta message
 * template named "appointment_cancelled_notice":
 *   Body: "We are sorry — {{1}} is not able to see you {{2}} after all, and
 *          your appointment has had to be cancelled. We would be glad to
 *          help you find another time that works."
 *   Buttons: one Quick Reply button, "Reschedule"
 */
export async function sendCancellationTemplate(to: string, vars: { doctorName: string; whenPhrase: string; appointmentId: string }) {
  return callGraphApi({
    to,
    type: "template",
    template: {
      name: "appointment_cancelled_notice",
      language: { code: "en_US" },
      components: [
        {
          type: "body",
          parameters: [
            { type: "text", text: vars.doctorName },
            { type: "text", text: vars.whenPhrase },
          ],
        },
        {
          type: "button",
          sub_type: "quick_reply",
          index: 0,
          parameters: [{ type: "payload", payload: `RESCHEDULE_${vars.appointmentId}` }],
        },
      ],
    },
  });
}

/** Verifies Meta's X-Hub-Signature-256 header against the raw request body. */
export function verifyWebhookSignature(rawBody: string, signatureHeader: string | null) {
  if (!signatureHeader) return false;

  const expected =
    "sha256=" + crypto.createHmac("sha256", env.WHATSAPP_APP_SECRET).update(rawBody, "utf8").digest("hex");

  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * The number patients actually see when this app messages them — read from
 * Meta rather than trusted from config.
 *
 * `WHATSAPP_PHONE_NUMBER_ID` is an opaque id; nothing about it reveals which
 * number it belongs to. So the platform had two independent sources of truth
 * for "our booking number" — this id (where the bot listens) and
 * PlatformSettings.bookingWhatsapp (what every printed QR points at) — with
 * nothing comparing them. They diverged, every doctor's QR opened a chat with
 * a stranger, and the only symptom was patients who never arrived.
 *
 * Returns null on ANY failure — network, expired token, revoked permission.
 * Callers must treat null as "couldn't check", never as "mismatch": Meta
 * being unreachable is not evidence that a number is wrong, and blocking an
 * admin's unrelated settings edit on Meta's uptime would be a worse bug than
 * the one this prevents.
 */
export async function getBusinessDisplayNumber(): Promise<string | null> {
  if (!env.WHATSAPP_PHONE_NUMBER_ID || !env.WHATSAPP_ACCESS_TOKEN) return null;

  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}?fields=display_phone_number`,
      {
        headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` },
        // The admin is waiting on a form submit; a hung Meta must not hold it.
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      },
    );
    if (!res.ok) {
      console.error(`Failed to read WhatsApp display number (${res.status}):`, await res.text().catch(() => ""));
      return null;
    }
    const body = (await res.json()) as { display_phone_number?: string };
    return body.display_phone_number ?? null;
  } catch (err) {
    console.error("Failed to read WhatsApp display number:", err);
    return null;
  }
}
