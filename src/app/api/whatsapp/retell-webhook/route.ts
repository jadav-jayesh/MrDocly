import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/env";
import { sendWhatsAppText, sendWhatsAppButtons, sendWhatsAppFlow, sendWhatsAppCtaUrl, sendTypingIndicator, verifyWebhookSignature } from "@/lib/whatsapp-api";
import { guessGenderFromName } from "@/lib/gender-from-name";
import { findSessionForScheduledAt, formatSlotLabel } from "@/lib/slots";
import { confirmFlowBooking } from "@/lib/booking-confirmation";
import { createPhonePeOrder, isPhonePeConfigured } from "@/lib/phonepe";
import { releasePaymentForReplacement } from "@/lib/payment-carryover";
import { moveConsultationCredit } from "@/lib/data/earnings";
import { recordAppointmentEvent } from "@/lib/data/appointment-events";
import { parseDoctorTag } from "@/lib/whatsapp-link";
import { handleReviewRatingTap, findPendingReview, completePendingReview } from "@/lib/review-request";

/**
 * Full working-flow port of MediConnectAI's WhatsApp integration (see
 * /home/groovy/.claude/plans/deep-hugging-unicorn.md) — booking, payment
 * hold, reschedule, reviews, refunds. Skips the source app's dead code
 * (legacy AI-chat-approval bot, disabled Retell relay) since nothing in
 * MediConnectAI itself calls those anymore either.
 */

function normalizeDoctorName(name: string): string {
  const withoutTitle = name.trim().replace(/^dr\.\s*|^dr\s+/i, "");
  return withoutTitle ? `Dr. ${withoutTitle}` : name.trim();
}

function appUrl(): string {
  return env.APP_URL;
}

// How long a WhatsApp Flow booking's slot is held while waiting for PhonePe
// payment before the payment-status sweep (src/lib/payments.ts) releases it.
const PAYMENT_HOLD_MINUTES = 10;

// Mirrors src/lib/slots.ts's own ACTIVE_STATUSES — appointments that
// genuinely occupy a slot's capacity.
const ACTIVE_STATUSES = ["requested", "confirmed", "in_consultation", "payment_pending"];

/**
 * Thrown (and caught) inside the booking/reschedule transactions below to
 * roll back a create/update that would exceed a slot's maxPatients — the
 * DB no longer enforces this itself (see the dropped
 * Appointment_doctorId_scheduledFor_active_key index), since more than one
 * active appointment at the same doctor+time is now a valid, capacity-
 * limited state rather than always a conflict.
 */
class SlotFullError extends Error {}

/** Meta's one-time webhook verification handshake (Developer Console "Verify and Save"). */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === env.WHATSAPP_VERIFY_TOKEN && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json({ error: "Verification failed" }, { status: 403 });
}

type WhatsAppWebhookPayload = {
  entry?: {
    changes?: {
      value?: {
        messages?: {
          id: string;
          from: string;
          type: string;
          text?: { body: string };
          interactive?: {
            button_reply?: { id: string; title: string };
            list_reply?: { id: string; title: string; description?: string };
            nfm_reply?: { response_json: string; body?: string; name?: string };
          };
          button?: { payload: string; text: string };
        }[];
        contacts?: { wa_id: string; profile?: { name?: string } }[];
      };
    }[];
  }[];
};

// The language-selection gate is always presented in English, verbatim, so a
// reply choosing it is always literally one of these three words.
const GREETING_TRIGGERS = [
  "hi",
  "hii",
  "hiii",
  "hello",
  "hey",
  "hola",
  "namaste",
  "start",
  "book",
  "book appointment",
  "book an appointment",
  "i want to book an appointment",
  "see available doctors",
  "check available doctors",
  "check my appointment status",
  "general questions",
  "/book",
  "/status",
];

const ACKNOWLEDGMENT_TRIGGERS = [
  "thanks",
  "thank you",
  "thanks!",
  "thank you!",
  "thankyou",
  "ok",
  "okay",
  "ok thanks",
  "okay thanks",
  "great",
  "cool",
  "nice",
  "perfect",
  "good",
  "alright",
  "sure",
  "noted",
  "got it",
  "👍",
  "🙏",
];

function isAcknowledgment(text: string) {
  const trimmed = text.trim().toLowerCase().replace(/[!.?]+$/, "");
  return ACKNOWLEDGMENT_TRIGGERS.includes(trimmed);
}

function isFreshStartTrigger(text: string) {
  const trimmed = text.trim().toLowerCase().replace(/[!.?]+$/, "");
  if (GREETING_TRIGGERS.includes(trimmed)) return true;
  // wa.me / QR deep-links prefill a whole sentence, e.g.
  // "Hi MrDocly 👋 Let's book my appointment!" or "Hi MrDocly, I'd like to book
  // an appointment with Dr. X." Those aren't exact greetings, so match booking
  // intent too — otherwise a scanned QR falls back to the menu nudge instead of
  // opening the Flow. Emoji/punctuation are stripped to plain words first.
  const words = trimmed.replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
  if (words.startsWith("hi mrdocly") || words.startsWith("hello mrdocly")) return true;
  if (/\bbook\b/.test(words) && /\bappointment\b/.test(words)) return true;
  return false;
}

function languageToSuffix(language: string): "EN" | "HI" | "GU" {
  if (language === "Hindi") return "HI";
  if (language === "Gujarati") return "GU";
  return "EN";
}

function buildMenuNudgeText(suf: "EN" | "HI" | "GU") {
  return {
    EN: "Please use the menu below 👇",
    HI: "कृपया नीचे दिए गए मेनू का उपयोग करें 👇",
    GU: "કૃપા કરી નીચે આપેલા મેનૂનો ઉપયોગ કરો 👇",
  }[suf];
}

function showTyping(messageId: string) {
  sendTypingIndicator(messageId).catch((err) => console.error("Failed to send typing indicator:", err));
}

export async function POST(request: Request) {
  const rawBody = await request.text();

  const signature = request.headers.get("x-hub-signature-256");
  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const payload = JSON.parse(rawBody) as WhatsAppWebhookPayload;
  const messages = payload.entry?.flatMap((e) => e.changes?.flatMap((c) => c.value?.messages ?? []) ?? []) ?? [];
  // The WhatsApp-set display name arrives alongside the message (value.contacts)
  // — the only place we ever learn it — keyed by wa_id.
  const nameByPhone = new Map(
    (payload.entry?.flatMap((e) => e.changes?.flatMap((c) => c.value?.contacts ?? []) ?? []) ?? [])
      .filter((c) => c.profile?.name?.trim())
      .map((c) => [c.wa_id, c.profile!.name!.trim()] as const),
  );

  for (const message of messages) {
    // Remember the sender's profile name so the booking Flow prefills it. Done
    // before dispatch so it survives the fresh-start reset in the handler.
    const senderName = nameByPhone.get(message.from);
    if (senderName) await rememberProfileName(message.from, senderName);

    // A completed WhatsApp Flow arrives as its own distinct message shape —
    // must be handled before the generic text extraction below.
    if (message.type === "interactive" && message.interactive?.nfm_reply) {
      if (!(await claimMessage(message.id))) continue;
      showTyping(message.id);
      try {
        await handleFlowCompletion(message.from, message.interactive.nfm_reply.response_json);
      } catch (err) {
        console.error("Failed to handle WhatsApp Flow completion:", err);
      }
      continue;
    }

    // A "Reschedule" button tap from the cancellation-notice template —
    // jump straight to picking a new time for THAT appointment.
    const rescheduleButtonId = message.button?.payload ?? message.interactive?.button_reply?.id;
    if (rescheduleButtonId?.startsWith("RESCHEDULE_")) {
      const appointmentId = rescheduleButtonId.slice("RESCHEDULE_".length);
      if (!(await claimMessage(message.id))) continue;
      showTyping(message.id);
      try {
        await handleDirectReschedule(message.from, appointmentId);
      } catch (err) {
        console.error("Failed to handle direct-reschedule button tap:", err);
      }
      continue;
    }

    // Taps on the "unpaid held booking" choice buttons we offer when someone
    // returns after not completing payment (see startFreshBookingFlow's
    // pending-booking guard) — resume paying the SAME booking, start a fresh
    // one, or drop the held slot. Handled here so they never fall through to
    // the generic greeting/menu text path below.
    const pendingBtnId = message.button?.payload ?? message.interactive?.button_reply?.id;
    if (pendingBtnId === "NEWBOOK" || pendingBtnId?.startsWith("RESUMEPAY_") || pendingBtnId?.startsWith("CANCELPENDING_")) {
      if (!(await claimMessage(message.id))) continue;
      showTyping(message.id);
      try {
        if (pendingBtnId === "NEWBOOK") {
          await startFreshBookingFlow(message.from);
        } else if (pendingBtnId.startsWith("RESUMEPAY_")) {
          await handleResumePayment(message.from, pendingBtnId.slice("RESUMEPAY_".length));
        } else {
          await handleCancelPending(message.from, pendingBtnId.slice("CANCELPENDING_".length));
        }
      } catch (err) {
        console.error("Failed to handle pending-booking button:", err);
      }
      continue;
    }

    // A star-rating tap on the post-visit review request — arrives as a
    // plain interactive list reply.
    const listReplyId = message.interactive?.list_reply?.id;
    if (listReplyId?.startsWith("REVIEW_")) {
      const rest = listReplyId.slice("REVIEW_".length);
      const lastUnderscore = rest.lastIndexOf("_");
      const appointmentId = rest.slice(0, lastUnderscore);
      const rating = Number(rest.slice(lastUnderscore + 1));
      if (!(await claimMessage(message.id))) continue;
      showTyping(message.id);
      if (appointmentId && rating >= 1 && rating <= 5) {
        try {
          await handleReviewRatingTap(message.from, appointmentId, rating);
        } catch (err) {
          console.error("Failed to handle review rating tap:", err);
        }
      }
      continue;
    }

    const text =
      message.text?.body ??
      message.interactive?.button_reply?.id ??
      message.interactive?.list_reply?.id ??
      message.button?.text ??
      message.interactive?.button_reply?.title ??
      "";
    if (!text) continue;

    if (!(await claimMessage(message.id))) continue;

    showTyping(message.id);
    try {
      await handleIncomingText(message.from, text);
    } catch (err) {
      console.error("Failed to handle incoming WhatsApp message:", err);
    }
  }

  // Meta requires a fast 2xx ack regardless of processing outcome.
  return NextResponse.json({ ok: true });
}

/** Meta may redeliver the same message — dedup via ProcessedWhatsAppMessage. */
async function claimMessage(id: string): Promise<boolean> {
  try {
    await db.processedWhatsAppMessage.create({ data: { id } });
    return true;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      console.warn(`Skipping duplicate WhatsApp message delivery: ${id}`);
      return false;
    }
    // Not a duplicate — a real DB error. Don't swallow it as "already
    // processed": that would drop the message forever with no retry.
    throw err;
  }
}

/**
 * The doctor a booking QR names, if this message came from scanning one.
 *
 * The tag arrives in text the patient can see and edit, so anyone can type
 * `[ref:anything]` — an id only counts once it resolves to a doctor who is
 * actually verified. An unverified or rejected doctor's old QR must not keep
 * taking bookings.
 */
async function resolvePresetDoctor(text: string) {
  const doctorId = parseDoctorTag(text);
  if (!doctorId) return null;
  const doctor = await db.doctor.findUnique({ where: { id: doctorId }, include: { user: true } });
  if (!doctor || doctor.verificationStatus !== "verified") return null;
  return doctor;
}

async function handleIncomingText(patientPhone: string, text: string) {
  // Scanning a doctor's QR is an explicit "book with this doctor", so it takes
  // the same priority a greeting does: ahead of finishing a stray review, and
  // starting from a clean session rather than resuming a half-finished one.
  const presetDoctor = await resolvePresetDoctor(text);

  // A deliberate "start over" still takes priority over completing a stray
  // review — check that first, then only treat this message as a review
  // comment if one is genuinely still awaited for this phone.
  if (!presetDoctor && !isFreshStartTrigger(text) && (await findPendingReview(patientPhone))) {
    try {
      const result = await completePendingReview(patientPhone, text);
      if (result) {
        await sendWhatsAppText(
          patientPhone,
          `Thanks for sharing! Your ${result.rating}-star review for ${result.doctorName} has been posted.`
        ).catch((err) => console.error("Failed to send review-thanks text:", err));
      }
    } catch (err) {
      console.error("Failed to complete pending review:", err);
    }
    return;
  }

  if (presetDoctor || isFreshStartTrigger(text)) {
    // Returning with an unpaid, still-held booking? Don't make them re-fill the
    // whole form — offer to resume paying the SAME booking, start fresh, or drop
    // it. Skipped for a QR scan (presetDoctor), which is an explicit "book with
    // THIS doctor now" and should just start the new booking.
    if (!presetDoctor) {
      const pending = await db.appointment.findFirst({
        where: { patientPhone, status: "payment_pending", paymentHoldExpiresAt: { gt: new Date() } },
        include: { doctor: { include: { user: true } } },
        orderBy: { createdAt: "desc" },
      });
      if (pending) {
        await sendWhatsAppButtons(
          patientPhone,
          `You have an appointment with ${normalizeDoctorName(pending.doctor.user.name)} for ${formatSlotLabel(pending.scheduledFor)} that isn't confirmed yet — the payment wasn't completed.\n\n` +
            `Would you like to pay for it now, or start a new booking?`,
          [
            { id: `RESUMEPAY_${pending.id}`, title: "💳 Pay now" },
            { id: "NEWBOOK", title: "🆕 New booking" },
            { id: `CANCELPENDING_${pending.id}`, title: "❌ Cancel it" },
          ]
        ).catch((err) => console.error("Failed to send pending-booking choice:", err));
        return;
      }
    }

    await startFreshBookingFlow(patientPhone, presetDoctor ?? undefined);
    return;
  }

  if (isAcknowledgment(text)) {
    await sendWhatsAppText(
      patientPhone,
      "You're welcome! Message us anytime you need to book, check, or reschedule an appointment."
    ).catch((err) => console.error("Failed to send acknowledgment reply:", err));
    return;
  }

  const session = await db.retellWhatsAppSession.findUnique({ where: { patientPhone } });
  const suf = session?.language ? languageToSuffix(session.language) : null;

  try {
    await sendWhatsAppText(patientPhone, buildMenuNudgeText(suf ?? "EN"));
    await sendWhatsAppFlow(patientPhone, "LANGUAGE_SELECT", patientPhone);
  } catch (err) {
    console.error("Failed to send WhatsApp Flow:", err);
    await notifyFlowUnavailable(patientPhone);
  }
}

async function notifyFlowUnavailable(patientPhone: string) {
  await sendWhatsAppText(
    patientPhone,
    "Sorry, our booking assistant is temporarily unavailable. Please try again in a few minutes."
  ).catch((err) => console.error("Failed to send Flow-unavailable notice:", err));
}

async function handleDirectReschedule(patientPhone: string, appointmentId: string) {
  const appointment = await db.appointment.findUnique({ where: { id: appointmentId } });
  if (!appointment || appointment.patientPhone !== patientPhone) {
    await handleIncomingText(patientPhone, "reschedule");
    return;
  }

  try {
    await sendWhatsAppFlow(patientPhone, "LANGUAGE_SELECT", patientPhone, {
      data: { direct_reschedule_appointment_id: appointment.id },
    });
  } catch (err) {
    console.error("Failed to open direct-reschedule Flow screen:", err);
    await notifyFlowUnavailable(patientPhone);
  }
}

/**
 * Launches a clean booking Flow from the start (LANGUAGE_SELECT). Factored out
 * of the greeting handler so the "New booking" button can reuse the exact same
 * path. Resets the session language for a fresh booking but keeps the row —
 * profileName lives there and must survive a restart so the Flow prefills it.
 */
async function startFreshBookingFlow(
  patientPhone: string,
  presetDoctor?: NonNullable<Awaited<ReturnType<typeof resolvePresetDoctor>>>
) {
  await db.retellWhatsAppSession.updateMany({ where: { patientPhone }, data: { language: null } }).catch(() => {});
  try {
    await sendWhatsAppFlow(patientPhone, "LANGUAGE_SELECT", patientPhone, {
      bodyText: presetDoctor
        ? `Welcome to MrDocly! 👋 Let's get you booked with ${normalizeDoctorName(presetDoctor.user.name)}.`
        : "Welcome to MrDocly! 👋 Tap below to get started.",
      // Only sent when there IS one: the Flow's LANGUAGE_SELECT screen gets
      // its usual bare payload otherwise, exactly as before.
      ...(presetDoctor ? { data: { preset_doctor_id: presetDoctor.id } } : {}),
    });
  } catch (err) {
    console.error("Failed to send WhatsApp Flow on fresh start:", err);
    await notifyFlowUnavailable(patientPhone);
  }
}

/**
 * "Pay now" on the unpaid-held-booking prompt — re-generates a fresh PhonePe
 * order for the SAME appointment (no re-filling the form) and re-sends the link,
 * extending the hold. A new merchantOrderId is used each time (PhonePe rejects
 * reusing one), and stored on the row so the payment-status sweep tracks the
 * latest attempt.
 */
async function handleResumePayment(patientPhone: string, appointmentId: string) {
  const appointment = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: { doctor: { include: { user: true } } },
  });
  if (!appointment || appointment.patientPhone !== patientPhone) {
    await startFreshBookingFlow(patientPhone);
    return;
  }
  if (appointment.status !== "payment_pending") {
    if (appointment.status === "confirmed") {
      await sendWhatsAppText(
        patientPhone,
        `Good news — your appointment with ${normalizeDoctorName(appointment.doctor.user.name)} is already confirmed. No payment needed.`
      ).catch((err) => console.error("Failed to send already-confirmed notice:", err));
    } else {
      await sendWhatsAppText(
        patientPhone,
        "That held slot has already been released. Let's start a new booking."
      ).catch((err) => console.error("Failed to send slot-released notice:", err));
      await startFreshBookingFlow(patientPhone);
    }
    return;
  }

  try {
    const doctorName = normalizeDoctorName(appointment.doctor.user.name);
    const fee = appointment.fee || appointment.doctor.consultationFee;
    const amountPaise = fee * 100;
    const merchantOrderId = `${appointment.id}-r${Date.now()}`;
    const order = await createPhonePeOrder({
      merchantOrderId,
      amountPaise,
      redirectUrl: `${appUrl()}/payment-complete`,
      message: `Consultation fee for ${appointment.doctor.user.name}`,
    });
    await db.appointment.update({
      where: { id: appointment.id },
      data: {
        paymentStatus: "pending",
        paymentAmountPaise: amountPaise,
        phonepeOrderId: merchantOrderId,
        paymentInitiatedAt: new Date(),
        paymentHoldExpiresAt: new Date(Date.now() + PAYMENT_HOLD_MINUTES * 60_000),
      },
    });
    await recordAppointmentEvent({
      appointmentId: appointment.id,
      type: "payment_requested",
      actor: "patient",
      detail: { amountPaise, reason: "Patient resumed payment for a held booking" },
    });
    await sendWhatsAppCtaUrl(
      patientPhone,
      `Here's your payment link to confirm your appointment with ${doctorName} for ${formatSlotLabel(appointment.scheduledFor)} (₹${fee}).\n\n` +
        `This slot is held for ${PAYMENT_HOLD_MINUTES} more minutes — please complete payment before then.`,
      `Pay Now ₹${fee}`,
      order.redirectUrl
    ).catch((err) => console.error("Failed to resend held payment link:", err));
  } catch (err) {
    console.error("Failed to resume held payment:", err);
    await sendWhatsAppText(
      patientPhone,
      "Sorry, we couldn't generate the payment link right now. Please try again in a moment."
    ).catch((sendErr) => console.error("Failed to send resume-failure notice:", sendErr));
  }
}

/** "Cancel it" on the unpaid-held-booking prompt — releases the held slot. */
async function handleCancelPending(patientPhone: string, appointmentId: string) {
  const appointment = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: { doctor: { include: { user: true } } },
  });
  if (!appointment || appointment.patientPhone !== patientPhone || appointment.status !== "payment_pending") {
    await startFreshBookingFlow(patientPhone);
    return;
  }
  await db.appointment.update({
    where: { id: appointment.id },
    data: { status: "cancelled", paymentStatus: "failed", paymentHoldExpiresAt: null },
  });
  await recordAppointmentEvent({
    appointmentId: appointment.id,
    type: "cancelled",
    actor: "patient",
    detail: { reason: "Patient cancelled the unpaid held booking." },
  });
  await sendWhatsAppText(
    patientPhone,
    `No problem — your held appointment with ${normalizeDoctorName(appointment.doctor.user.name)} has been cancelled. Message us anytime to book again.`
  ).catch((err) => console.error("Failed to send cancel-pending confirmation:", err));
}

// Not a real Retell session — written for a patient who picked a language
// via the WhatsApp Flow. Kept only as the RetellWhatsAppSession row's
// required chatId; the Retell relay itself isn't wired up in this port.
const NO_CHAT_YET = "__none__";

/**
 * Persist the patient's WhatsApp display name on their session so the booking
 * Flow can prefill `patient_name`. Upsert (not update) because the row may not
 * exist yet — a first-time patient hasn't picked a language — and creating it
 * early is harmless: language stays null until they choose one.
 */
async function rememberProfileName(patientPhone: string, name: string) {
  const trimmed = name.trim();
  if (!trimmed) return;
  await db.retellWhatsAppSession
    .upsert({
      where: { patientPhone },
      create: { patientPhone, chatId: NO_CHAT_YET, profileName: trimmed },
      update: { profileName: trimmed },
    })
    .catch(() => {});
}

async function handleFlowCompletion(patientPhone: string, responseJson: string) {
  const data = JSON.parse(responseJson) as Record<string, unknown>;
  const language = typeof data.language === "string" ? data.language : null;

  if (language) {
    const existing = await db.retellWhatsAppSession.findUnique({ where: { patientPhone } });
    if (existing) {
      if (language !== existing.language) {
        await db.retellWhatsAppSession.update({ where: { patientPhone }, data: { language } });
      }
    } else {
      await db.retellWhatsAppSession.create({ data: { patientPhone, chatId: NO_CHAT_YET, language } });
    }
  }

  const flowAction = typeof data.flow_action === "string" ? data.flow_action : "book";

  switch (flowAction) {
    case "book":
      await handleBookingCompletion(patientPhone, data);
      break;
    case "reschedule":
      await handleRescheduleCompletion(patientPhone, data);
      break;
    case "status_ack":
    case "faq_ack":
      await sendWhatsAppText(
        patientPhone,
        "Anything else? Message me anytime to book, check status, or reschedule an appointment."
      ).catch((err) => console.error("Failed to send FAQ/status follow-up:", err));
      break;
    default:
      break;
  }
}

/**
 * Creates a real, confirmed (or payment-held) appointment. The Flow's
 * Doctor/Slot screens are backed by the Data Endpoint, so doctor_choice is
 * already a real Doctor id and slot_choice is already a real slot's ISO
 * start time.
 */
async function handleBookingCompletion(patientPhone: string, data: Record<string, unknown>) {
  const patientName = typeof data.patient_name === "string" ? data.patient_name : null;
  const doctorId = typeof data.doctor_choice === "string" ? data.doctor_choice : null;
  if (!patientName || !doctorId) return;

  // Remember the name the patient actually entered, so their next booking
  // prefills it even if WhatsApp never sent us a contact display name.
  await rememberProfileName(patientPhone, patientName);

  const doctor = await db.doctor.findUnique({ where: { id: doctorId }, include: { user: true } });
  if (!doctor) {
    console.error(`WhatsApp Flow completion: no doctor found for id "${doctorId}"`);
    return;
  }

  const patientAgeRaw = typeof data.patient_age === "string" ? parseInt(data.patient_age, 10) : null;
  const slotStartIso = typeof data.slot_choice === "string" && data.slot_choice !== "NONE" ? data.slot_choice : null;
  const scheduledFor = slotStartIso ? new Date(slotStartIso) : null;
  if (!scheduledFor) return;
  const symptoms = typeof data.symptoms === "string" ? data.symptoms : null;
  const patientLocation = typeof data.patient_location === "string" ? data.patient_location : null;
  const patientGender = typeof data.patient_gender === "string" && data.patient_gender ? data.patient_gender : guessGenderFromName(patientName);

  // WhatsApp keeps Ice Breaker suggestion chips tappable even after a
  // booking completes — tapping one again replays the whole Flow. Treat a
  // fresh "book" completion for the same phone + doctor as replacing their
  // earlier active appointment, regardless of how the name was typed this
  // time (see the reasoning kept from the earlier fix — matching a phone
  // number to multiple family members would need per-name scoping, which
  // this port deliberately trades off against not double-booking a single
  // retyped name).
  const existingActive = await db.appointment.findFirst({
    where: { patientPhone, doctorId: doctor.id, status: { in: ["confirmed", "payment_pending"] } },
  });
  // If they already paid for that earlier appointment, the payment carries
  // over to this replacement instead of charging them again below — the fee
  // was for seeing this doctor, not for that specific Flow session. Never
  // refund a carried-forward payment; only refund if it was NEVER actually
  // paid (payment_pending held that never completed).
  // Cancels the row being replaced and hands back whatever payment moves to
  // the replacement — see src/lib/payment-carryover.ts for why it's a move
  // rather than a copy.
  const carried = existingActive ? await releasePaymentForReplacement(existingActive) : null;

  // A doctor with a real fee (and PhonePe actually configured) gets a
  // hold-until-paid booking instead of an instant one. Skipped when
  // carrying forward an already-paid amount from above — never charge the
  // patient twice.
  const needsPayment = carried == null && doctor.consultationFee > 0 && isPhonePeConfigured();
  const holdExpiresAt = needsPayment ? new Date(Date.now() + PAYMENT_HOLD_MINUTES * 60_000) : null;

  const session = await findSessionForScheduledAt(doctor.id, scheduledFor);
  if (!session) {
    await sendWhatsAppText(
      patientPhone,
      `Sorry — that time is no longer available with ${doctor.user.name}. Please message us again to pick a different time.`
    ).catch((sendErr) => console.error("Failed to send unavailable-slot text:", sendErr));
    return;
  }

  let appointment;
  try {
    appointment = await db.$transaction(async (tx) => {
      // Count + create inside the same transaction — the DB no longer has a
      // unique index to catch a race here (dropped alongside single-patient
      // exclusivity), so this recount is what actually prevents overbooking
      // a capacity-limited slot.
      const activeCount = await tx.appointment.count({
        where: { doctorId: doctor.id, scheduledFor, status: { in: ACTIVE_STATUSES } },
      });
      if (activeCount >= session.maxPatients) throw new SlotFullError();

      return tx.appointment.create({
        data: {
          doctorId: doctor.id,
          patientPhone,
          patientName,
          patientAge: patientAgeRaw != null && !Number.isNaN(patientAgeRaw) ? patientAgeRaw : null,
          patientGender,
          chiefComplaint: symptoms,
          patientLocation,
          scheduledFor,
          slotMinutes: session.slotMinutes,
          tokenNumber: 0, // recomputed by confirmFlowBooking below
          fee: doctor.consultationFee,
          source: "whatsapp",
          status: needsPayment ? "payment_pending" : "confirmed",
          ...(needsPayment
            ? { paymentStatus: "pending", paymentHoldExpiresAt: holdExpiresAt }
            : carried
              ? {
                  paymentStatus: "paid",
                  paymentAmountPaise: carried.amountPaise,
                  paymentCompletedAt: new Date(),
                  // Carried across with the payment — without it this row is
                  // "paid" with no PhonePe order behind it, and a later
                  // cancellation can't refund the patient at all
                  // (initiateRefundIfPaid bails on a null order id).
                  phonepeOrderId: carried.orderId,
                  // Carry the original payment's commission snapshot across
                  // with the payment itself — this is the same money, just
                  // moved to the replacement row, so it must not be re-rated
                  // at today's rate (nor left null and vanish from earnings).
                  commissionPercent: carried.commissionPercent,
                  commissionAmountPaise: carried.commissionAmountPaise,
                }
              : {}),
        },
      });
    });
  } catch (err) {
    if (err instanceof SlotFullError) {
      await sendWhatsAppText(
        patientPhone,
        `Sorry — that time slot with ${doctor.user.name} just filled up. Please message us again to pick a different time.`
      ).catch((sendErr) => console.error("Failed to send slot-full text:", sendErr));
      return;
    }
    throw err;
  }

  await recordAppointmentEvent({
    appointmentId: appointment.id,
    type: "booked",
    actor: "patient",
    detail: { scheduledFor: appointment.scheduledFor, source: "whatsapp" },
  });

  // The doctor's credit follows the payment onto the replacement row. A move,
  // not a second credit — same rupees, and the replacement is the row that
  // now has to reach "completed" before any of it becomes payable.
  if (existingActive && carried) {
    await moveConsultationCredit(existingActive.id, appointment.id);
  }

  const replacedSlot = existingActive ? { scheduledFor: existingActive.scheduledFor } : undefined;

  if (!needsPayment) {
    await confirmFlowBooking(appointment.id, replacedSlot);
    console.log(`WhatsApp Flow booking created: appointment ${appointment.id} with ${doctor.user.name}`);
    return;
  }

  // Held pending payment: nothing genuinely booked until the payment-status
  // sweep (src/lib/payments.ts) sees it paid and calls confirmFlowBooking
  // itself, or cancels it on failure/hold-expiry.
  try {
    const amountPaise = doctor.consultationFee * 100;
    const order = await createPhonePeOrder({
      merchantOrderId: appointment.id,
      amountPaise,
      redirectUrl: `${appUrl()}/payment-complete`,
      message: `Consultation fee for ${doctor.user.name}`,
    });
    // Store OUR OWN merchantOrderId (appointment.id), never PhonePe's own
    // `order.orderId` — their status endpoint takes merchantOrderId.
    await db.appointment.update({
      where: { id: appointment.id },
      data: { paymentAmountPaise: amountPaise, phonepeOrderId: appointment.id, paymentInitiatedAt: new Date() },
    });

    await recordAppointmentEvent({
      appointmentId: appointment.id,
      type: "payment_requested",
      actor: "system",
      detail: { amountPaise },
    });

    const doctorName = normalizeDoctorName(doctor.user.name);
    const replacedNote = replacedSlot ? ` This replaces your earlier appointment, which is now cancelled.` : "";
    await sendWhatsAppCtaUrl(
      patientPhone,
      `You're almost done! Please pay the consultation fee (₹${doctor.consultationFee}) to confirm your appointment with ${doctorName}.${replacedNote}\n\n` +
        `This slot is held for ${PAYMENT_HOLD_MINUTES} minutes — if payment isn't completed by then, it'll be released.`,
      `Pay Now ₹${doctor.consultationFee}`,
      order.redirectUrl
    ).catch((err) => console.error("Failed to send payment link button:", err));

    console.log(`WhatsApp Flow booking held pending payment: appointment ${appointment.id} with ${doctor.user.name}`);
  } catch (err) {
    // PhonePe itself failed — never leave the patient with nothing; confirm
    // the booking regardless of what happens with payment, then retry once.
    console.error("Failed to initiate PhonePe payment for WhatsApp Flow booking, confirming instantly instead:", err);
    await db.appointment.update({ where: { id: appointment.id }, data: { paymentStatus: null, paymentHoldExpiresAt: null } });
    await confirmFlowBooking(appointment.id);
    await retryPaymentAfterInstantConfirm(appointment.id, { name: doctor.user.name, consultationFee: doctor.consultationFee }, patientPhone);
  }
}

/**
 * The booking above is ALREADY confirmed by the time this runs — this only
 * ever tries to still get the doctor paid; never touches the appointment's
 * status/slot either way. One retry only, after a short delay.
 */
async function retryPaymentAfterInstantConfirm(appointmentId: string, doctor: { name: string; consultationFee: number }, patientPhone: string) {
  await new Promise((resolve) => setTimeout(resolve, 3000));

  try {
    const amountPaise = doctor.consultationFee * 100;
    const order = await createPhonePeOrder({
      merchantOrderId: appointmentId,
      amountPaise,
      redirectUrl: `${appUrl()}/payment-complete`,
      message: `Consultation fee for ${doctor.name}`,
    });
    await db.appointment.update({
      where: { id: appointmentId },
      data: { paymentStatus: "pending", paymentAmountPaise: amountPaise, phonepeOrderId: appointmentId, paymentInitiatedAt: new Date() },
    });

    await recordAppointmentEvent({
      appointmentId,
      type: "payment_requested",
      actor: "system",
      detail: { amountPaise, reason: "Retried after the first attempt failed" },
    });

    const doctorName = normalizeDoctorName(doctor.name);
    await sendWhatsAppCtaUrl(
      patientPhone,
      `Your appointment is confirmed! We had a brief hiccup generating your payment link earlier — here it is now. ` +
        `Please pay the consultation fee (₹${doctor.consultationFee}) for ${doctorName}.`,
      `Pay Now ₹${doctor.consultationFee}`,
      order.redirectUrl
    ).catch((err) => console.error("Failed to send retried payment-link button:", err));

    console.log(`WhatsApp Flow booking ${appointmentId}: payment retry succeeded after instant confirm`);
  } catch (err) {
    console.error(`WhatsApp Flow booking ${appointmentId}: payment retry also failed, flagging for doctor visibility:`, err);
    await db.appointment.update({
      where: { id: appointmentId },
      data: { paymentSkipReason: "PhonePe was unreachable (network error) — booking confirmed without payment after two failed attempts." },
    });
  }
}

/** Applies a reschedule chosen on the RESCHEDULE_SLOT/RESCHEDULE_CONFIRM screens. */
async function handleRescheduleCompletion(patientPhone: string, data: Record<string, unknown>) {
  const appointmentId = typeof data.appointment_id === "string" ? data.appointment_id : null;
  const newSlotIso = typeof data.new_slot_choice === "string" ? data.new_slot_choice : null;
  if (!appointmentId || appointmentId === "NONE" || !newSlotIso || newSlotIso === "NONE") return;

  const appointment = await db.appointment.findUnique({ where: { id: appointmentId }, include: { doctor: { include: { user: true } } } });
  if (!appointment) {
    console.error(`WhatsApp Flow reschedule: appointment "${appointmentId}" not found`);
    return;
  }

  // If this booking was still awaiting payment, rescheduling must NOT
  // silently confirm it — that would let a patient dodge payment entirely
  // just by rescheduling instead of paying. Keep it held pending payment for
  // the NEW time instead; only an already-paid (or never-payment-required)
  // appointment goes straight to "confirmed" on reschedule.
  //
  // The `status === "cancelled"` half covers a distinct case: this row was
  // already cancelled before it was ever paid (hold-expiry sweep, or the
  // doctor cancelling while it was still unpaid) — it still needs a real
  // payment on reschedule, same as if it were still "payment_pending".
  //
  // A THIRD case: paymentStatus is "paid" but refundStatus is "completed" or
  // "pending" — the doctor cancelled a PAID appointment and that money
  // already went back (or is going back) to the patient. Without this
  // check, rescheduling would silently confirm a new time for free.
  const wasRefunded = appointment.refundStatus === "completed" || appointment.refundStatus === "pending";
  const wasUnpaidHold =
    appointment.status === "payment_pending" ||
    (appointment.status === "cancelled" && (appointment.paymentStatus === "failed" || appointment.paymentStatus === "pending" || wasRefunded));

  const scheduledFor = new Date(newSlotIso);
  const session = await findSessionForScheduledAt(appointment.doctor.id, scheduledFor);
  if (!session) {
    await sendWhatsAppText(
      patientPhone,
      `Sorry — that time is no longer available with ${appointment.doctor.user.name}. Please message us again to pick a different time.`
    ).catch((sendErr) => console.error("Failed to send unavailable-slot text:", sendErr));
    return;
  }

  let updated;
  try {
    updated = await db.$transaction(async (tx) => {
      const activeCount = await tx.appointment.count({
        where: { doctorId: appointment.doctor.id, scheduledFor, status: { in: ACTIVE_STATUSES }, id: { not: appointmentId } },
      });
      if (activeCount >= session.maxPatients) throw new SlotFullError();

      return tx.appointment.update({
        where: { id: appointmentId },
        data: {
          status: wasUnpaidHold ? "payment_pending" : "confirmed",
          scheduledFor,
          slotMinutes: session.slotMinutes,
          ...(wasRefunded
            ? {
                paymentStatus: null,
                refundStatus: null,
                refundAmountPaise: null,
                phonepeRefundId: null,
                refundInitiatedAt: null,
                refundCompletedAt: null,
                refundFailureReason: null,
              }
            : {}),
          ...(wasUnpaidHold ? { paymentHoldExpiresAt: new Date(Date.now() + PAYMENT_HOLD_MINUTES * 60_000) } : {}),
        },
      });
    });
  } catch (err) {
    if (err instanceof SlotFullError) {
      await sendWhatsAppText(
        patientPhone,
        `Sorry — that time slot with ${appointment.doctor.user.name} just filled up. Please message us again to pick a different time.`
      ).catch((sendErr) => console.error("Failed to send slot-full text:", sendErr));
      return;
    }
    throw err;
  }

  // `appointment` still holds the pre-update row, which is the only place
  // the OLD slot time exists — the transaction above overwrote
  // `scheduledFor` in place. Read it here or it's gone for good.
  await recordAppointmentEvent({
    appointmentId: updated.id,
    type: "rescheduled",
    actor: "patient",
    detail: { fromScheduledFor: appointment.scheduledFor, toScheduledFor: updated.scheduledFor },
  });

  const doctorName = normalizeDoctorName(appointment.doctor.user.name);
  const whenLabel = updated.scheduledFor.toLocaleString("en-US", { weekday: "long", hour: "numeric", minute: "2-digit", hour12: true });

  if (wasUnpaidHold) {
    // Nothing is confirmed yet — just a fresh payment link for the new time,
    // mirroring handleBookingCompletion.
    try {
      const amountPaise = appointment.doctor.consultationFee * 100;
      const merchantOrderId = `${updated.id}-r${Date.now()}`;
      const order = await createPhonePeOrder({
        merchantOrderId,
        amountPaise,
        redirectUrl: `${appUrl()}/payment-complete`,
        message: `Consultation fee for ${doctorName}`,
      });
      await db.appointment.update({
        where: { id: updated.id },
        data: { paymentStatus: "pending", paymentAmountPaise: amountPaise, phonepeOrderId: merchantOrderId, paymentInitiatedAt: new Date() },
      });

      await recordAppointmentEvent({
        appointmentId: updated.id,
        type: "payment_requested",
        actor: "system",
        detail: { amountPaise },
      });

      await sendWhatsAppCtaUrl(
        patientPhone,
        `Your appointment time has been moved to ${whenLabel}. Please pay the consultation fee (₹${appointment.doctor.consultationFee}) to confirm.\n\n` +
          `This slot is held for ${PAYMENT_HOLD_MINUTES} minutes — if payment isn't completed by then, it'll be released.`,
        `Pay Now ₹${appointment.doctor.consultationFee}`,
        order.redirectUrl
      ).catch((err) => console.error("Failed to send reschedule payment-link button:", err));
    } catch (err) {
      console.error("Failed to initiate PhonePe payment for rescheduled hold, confirming instantly instead:", err);
      await db.appointment.update({ where: { id: updated.id }, data: { paymentStatus: null, paymentHoldExpiresAt: null } });
      await confirmFlowBooking(updated.id);
    }
    console.log(`WhatsApp Flow reschedule: unpaid hold ${appointment.id} moved to ${scheduledFor.toISOString()}, payment still required`);
    return;
  }

  // Recompute the token number for the new day, same as a fresh confirm.
  await confirmFlowBooking(updated.id);

  console.log(`WhatsApp Flow reschedule: appointment ${appointment.id} moved to ${scheduledFor.toISOString()}`);
}
