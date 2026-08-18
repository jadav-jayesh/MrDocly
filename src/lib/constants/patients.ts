// Shared with the Appointments page's status <select> (a Client Component),
// so this can't live in `src/lib/data/patients.ts` — that module imports
// "server-only" and pulls Prisma into any bundle that imports anything from
// it at all, even a plain constant.
export const PATIENT_STATUS_FILTERS = [
  { value: "active", label: "Active (default)" },
  { value: "all", label: "All statuses" },
  { value: "payment_pending", label: "Awaiting Payment" },
  { value: "confirmed", label: "Confirmed" },
  { value: "in_consultation", label: "In Consultation" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
] as const;
