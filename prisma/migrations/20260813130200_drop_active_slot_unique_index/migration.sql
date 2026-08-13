-- Multi-patient-per-slot capacity (maxPatients on each availability session)
-- makes this index's "exactly one active appointment per doctor+time"
-- invariant wrong by design. Race protection at booking time is now an
-- explicit transactional capacity count instead (see
-- src/app/api/whatsapp/retell-webhook/route.ts).
DROP INDEX "Appointment_doctorId_scheduledFor_active_key";
