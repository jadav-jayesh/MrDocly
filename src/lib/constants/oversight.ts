// Kept out of src/lib/data/oversight.ts — that module is server-only; these
// are consumed by client-side filter <select> components.
export const APPOINTMENT_STATUS_FILTERS = [
  { value: "all", label: "All statuses (default)" },
  { value: "requested", label: "Requested" },
  { value: "confirmed", label: "Confirmed" },
  { value: "in_consultation", label: "In Consultation" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "payment_pending", label: "Awaiting Payment" },
] as const;

export const CONSULTATION_STATUS_FILTERS = [
  { value: "all", label: "All statuses (default)" },
  { value: "completed", label: "Completed" },
  { value: "draft", label: "Draft (in progress)" },
] as const;
