/**
 * The vocabulary of the appointment history timeline: what can happen to a
 * booking, and how each thing reads to a human.
 *
 * Pure and DB-free on purpose — the same describe/format pair runs in the
 * doctor panel, the admin console, and the tests, and none of them should
 * need a Prisma client to turn a stored row into a sentence.
 *
 * The stored `type` is a plain string (see the AppointmentEvent model), so
 * an event written by a newer deploy and read by an older one is possible.
 * `describeAppointmentEvent` therefore always returns something printable
 * rather than throwing on an unknown type — a timeline with one vague row
 * beats a page that 500s.
 */

import { formatPaise } from "@/lib/payouts";

export const APPOINTMENT_EVENT_TYPES = [
  "booked",
  "rescheduled",
  "queue_reordered",
  "payment_requested",
  "payment_completed",
  "payment_failed",
  "hold_expired",
  "cancelled",
  "refund_initiated",
  "refund_completed",
  "refund_failed",
  "consultation_started",
  "completed",
] as const;

export type AppointmentEventType = (typeof APPOINTMENT_EVENT_TYPES)[number];

/**
 * Patients have no login — they exist only as a phone number on WhatsApp —
 * which is the whole reason these events can't live in AuditLog.
 * "system" covers the unattended sweeps: hold expiry, payment polling.
 */
export type AppointmentActor = "patient" | "doctor" | "admin" | "system";

export type AppointmentEventDetail = {
  fromScheduledFor?: string | Date | null;
  toScheduledFor?: string | Date | null;
  scheduledFor?: string | Date | null;
  amountPaise?: number | null;
  source?: string | null;
  reason?: string | null;
};

export type AppointmentEventRecord = {
  type: string;
  actor: string;
  detailJson: string;
  createdAt: Date;
};

/** Never throws on malformed JSON — a bad detail blob costs one line of the timeline, not the page. */
export function parseEventDetail(detailJson: string): AppointmentEventDetail {
  try {
    const parsed = JSON.parse(detailJson);
    return parsed && typeof parsed === "object" ? (parsed as AppointmentEventDetail) : {};
  } catch {
    return {};
  }
}

/**
 * Tone drives the timeline dot's colour. Deliberately coarse: the reader is
 * scanning for "did something go wrong here", not grading each event.
 */
export type EventTone = "neutral" | "positive" | "warning" | "danger";

const TONES: Record<AppointmentEventType, EventTone> = {
  booked: "positive",
  rescheduled: "warning",
  queue_reordered: "neutral",
  payment_requested: "neutral",
  payment_completed: "positive",
  payment_failed: "danger",
  hold_expired: "warning",
  cancelled: "danger",
  refund_initiated: "warning",
  refund_completed: "neutral",
  refund_failed: "danger",
  consultation_started: "neutral",
  completed: "positive",
};

const ACTOR_LABELS: Record<AppointmentActor, string> = {
  patient: "by the patient",
  doctor: "by the doctor",
  admin: "by an admin",
  system: "automatically",
};

function formatWhen(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/**
 * Turns one stored event into the two lines the timeline renders: a title
 * that stands alone, and an optional detail that only exists when it says
 * something the title doesn't.
 */
export function describeAppointmentEvent(event: AppointmentEventRecord): {
  title: string;
  detail: string | null;
  tone: EventTone;
} {
  const detail = parseEventDetail(event.detailJson);
  const actor = ACTOR_LABELS[event.actor as AppointmentActor] ?? "";
  const tone = TONES[event.type as AppointmentEventType] ?? "neutral";
  const amount = typeof detail.amountPaise === "number" ? formatPaise(detail.amountPaise) : null;

  switch (event.type) {
    case "booked": {
      const when = formatWhen(detail.scheduledFor);
      const via = detail.source === "whatsapp" ? " on WhatsApp" : "";
      return {
        title: `Appointment booked${via}`,
        detail: when ? `Slot: ${when}` : null,
        tone,
      };
    }

    case "rescheduled": {
      const from = formatWhen(detail.fromScheduledFor);
      const to = formatWhen(detail.toScheduledFor);
      return {
        title: `Rescheduled ${actor}`.trim(),
        // The only event whose whole point is the pair of times. Without
        // both halves the row would be indistinguishable from any other
        // status change, which is exactly the gap this table was added for.
        detail: from && to ? `${from} → ${to}` : (to ?? from),
        tone,
      };
    }

    case "queue_reordered": {
      const to = formatWhen(detail.toScheduledFor);
      return {
        title: detail.reason === "skipped" ? "Moved back in the queue" : "Called in out of turn",
        detail: to ? `Now at ${to}` : null,
        tone,
      };
    }

    case "payment_requested":
      return { title: "Payment link sent", detail: amount, tone };

    case "payment_completed":
      return { title: "Payment received", detail: amount, tone };

    case "payment_failed":
      return { title: "Payment failed", detail: detail.reason ?? amount, tone };

    case "hold_expired":
      return {
        title: "Hold expired — slot released",
        detail: "Payment wasn't completed in time.",
        tone,
      };

    case "cancelled":
      return { title: `Cancelled ${actor}`.trim(), detail: detail.reason ?? null, tone };

    case "refund_initiated":
      return { title: "Refund started", detail: amount, tone };

    case "refund_completed":
      return { title: "Refund completed", detail: amount, tone };

    case "refund_failed":
      return { title: "Refund failed", detail: detail.reason ?? null, tone };

    case "consultation_started":
      return { title: "Consultation started", detail: null, tone };

    case "completed":
      return { title: "Visit completed", detail: null, tone };

    default:
      // Forward compatibility, not laziness — see the header note.
      return { title: event.type.replace(/_/g, " "), detail: null, tone: "neutral" };
  }
}
