import "server-only";
import { db } from "@/lib/db";
import { sendWhatsAppText } from "@/lib/whatsapp-api";
import { formatSlotLabel } from "@/lib/slots";

function normalizeDoctorName(name: string): string {
  const withoutTitle = name.trim().replace(/^dr\.\s*|^dr\s+/i, "");
  return withoutTitle ? `Dr. ${withoutTitle}` : name.trim();
}

/**
 * Finalizes a WhatsApp Flow booking as actually confirmed — computes the
 * token number and sends the patient their confirmation text. Shared by two
 * callers that reach "this booking is real now" at different points:
 * instant-confirm (no payment required) and the payment-status sweep
 * (deferred-confirm — PhonePe reported the held slot's payment as
 * COMPLETED). Both call this only once something is genuinely booked;
 * neither the notification nor the token number should ever be produced
 * earlier than that.
 */
export async function confirmFlowBooking(appointmentId: string, replacedSlot?: { scheduledFor: Date | null }) {
  const appointment = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: { doctor: { include: { user: true } } },
  });
  if (!appointment) {
    console.error(`confirmFlowBooking: appointment "${appointmentId}" not found`);
    return;
  }

  // Chronological rank by scheduled time (not booking order) among this
  // doctor's other non-cancelled appointments the same day — matches the
  // dashboard queue's own ordering (see src/lib/actions/appointments.ts),
  // so what we tell the patient here always agrees with what the doctor sees.
  const dayStart = new Date(appointment.scheduledFor);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);
  const sameDay = await db.appointment.findMany({
    where: { doctorId: appointment.doctorId, scheduledFor: { gte: dayStart, lt: dayEnd }, status: { not: "cancelled" } },
    select: { id: true },
    orderBy: { scheduledFor: "asc" },
  });
  const tokenNumber = sameDay.findIndex((a) => a.id === appointment.id) + 1;

  const updated = await db.appointment.update({
    where: { id: appointmentId },
    data: { status: "confirmed", tokenNumber },
  });

  if (updated.patientPhone) {
    const doctorName = normalizeDoctorName(appointment.doctor.user.name);
    const when = formatSlotLabel(updated.scheduledFor);
    // Make it explicit when this booking replaced an earlier active one for
    // the same doctor (see the duplicate-booking guard in the webhook) —
    // otherwise the patient has no way to know their previous slot was
    // cancelled rather than a second appointment being added.
    const replacedNote = replacedSlot?.scheduledFor
      ? `\n\n_Note: this replaces your earlier appointment for ${formatSlotLabel(replacedSlot.scheduledFor)}, which is now cancelled._`
      : "";
    await sendWhatsAppText(
      updated.patientPhone,
      `✅ *Appointment Confirmed*\n\n` +
        `Doctor: *${doctorName}*\n` +
        `Date & time: *${when}*\n` +
        `Token number: *#${tokenNumber}*` +
        `${replacedNote}\n\n` +
        `We'll remind you 30 minutes before your appointment.\n\n` +
        `Thank you for choosing MrDocly. 🙏`
    ).catch((err) => console.error("Failed to send booking confirmation text:", err));
  }

  console.log(`WhatsApp Flow booking confirmed: appointment ${appointment.id} with ${appointment.doctor.user.name}`);
}
