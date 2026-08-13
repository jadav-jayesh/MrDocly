-- Prevents two active appointments for the same doctor at the exact same
-- scheduledFor (double-booking). Application-level checks alone (read
-- available slots, then insert) allow a race between near-simultaneous
-- bookings (e.g. a retried WhatsApp webhook delivery) to both pass and both
-- succeed. This makes the database the final authority.
--
-- Excludes cancelled/completed rows so a slot is rebookable after
-- cancellation and completed visits never occupy anything.
CREATE UNIQUE INDEX "Appointment_doctorId_scheduledFor_active_key"
  ON "Appointment" ("doctorId", "scheduledFor")
  WHERE "status" IN ('requested', 'confirmed', 'in_consultation', 'payment_pending');
