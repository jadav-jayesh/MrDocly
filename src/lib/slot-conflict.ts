import { Prisma } from "@prisma/client";

/**
 * True when a Prisma write failed because of the DB-level
 * Appointment_doctorId_scheduledFor_active_key partial unique index (see
 * migration 20260813112000_active_slot_unique_index) — i.e. someone else
 * booked/rescheduled into this exact doctor+time slot in the race window
 * between our availability check and this write.
 */
export function isSlotConflictError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}
