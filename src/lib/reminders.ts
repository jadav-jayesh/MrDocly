import "server-only";
import { db } from "@/lib/db";
import { sendWhatsAppText } from "@/lib/whatsapp-api";

const SWEEP_INTERVAL_MS = 60_000;
const REMINDER_LEAD_MINUTES = 30;

let started = false;

/** Idempotent — Next can re-evaluate instrumentation.ts across hot reloads in dev; only ever run one interval per server process. */
export function startReminderSweep() {
  if (started) return;
  started = true;
  setInterval(() => {
    runReminderSweep().catch((err) => console.error("Reminder sweep failed:", err));
  }, SWEEP_INTERVAL_MS);
}

async function runReminderSweep() {
  const now = new Date();
  const leadCutoff = new Date(now.getTime() + REMINDER_LEAD_MINUTES * 60_000);

  // Window is (now, now+30min] — an appointment confirmed with less than 30
  // minutes' notice still gets caught on the next tick; one already in the
  // past by the time the server got to it is skipped, not worth reminding.
  const due = await db.appointment.findMany({
    where: {
      status: "confirmed",
      scheduledFor: { gt: now, lte: leadCutoff },
      reminderSentAt: null,
    },
    include: { doctor: { include: { user: true } } },
  });

  for (const appointment of due) {
    try {
      const time = appointment.scheduledFor.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
      await sendWhatsAppText(
        appointment.patientPhone,
        `⏰ *Appointment reminder*\n\n${appointment.patientName}'s appointment with *${appointment.doctor.user.name}* (${appointment.doctor.specialty}) is at *${time}* — in about *${REMINDER_LEAD_MINUTES} minutes*.\n\nPlease arrive a few minutes early. 🙏`
      );
      await db.appointment.update({
        where: { id: appointment.id },
        data: { reminderSentAt: new Date() },
      });
    } catch (err) {
      console.error(`Failed to send reminder for appointment ${appointment.id}:`, err);
    }
  }
}
