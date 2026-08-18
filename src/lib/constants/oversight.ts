// Kept out of src/lib/data/oversight.ts — that module is server-only; these
// are consumed by client-side filter <select> components.

/**
 * The two record types the oversight page can list. They were separate nav
 * entries and separate routes, which meant two near-identical pages and an
 * admin having to leave the page to answer "and what came of that visit?".
 * One route, one `?type=` filter.
 */
export const OVERSIGHT_TYPES = [
  { value: "appointments", label: "Appointments" },
  { value: "consultations", label: "Consultations" },
  // The audit log was its own nav entry, which split one investigation across
  // two places: this table says what happened to a booking, that one says who
  // did it. Same question, so the same destination.
  { value: "audit", label: "Audit log" },
] as const;

export type OversightType = (typeof OVERSIGHT_TYPES)[number]["value"];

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

export function resolveOversightType(raw: string | undefined): OversightType {
  return OVERSIGHT_TYPES.some((option) => option.value === raw)
    ? (raw as OversightType)
    : "appointments";
}

export function statusFiltersFor(type: OversightType) {
  // Audit rows have no status — they filter by action, from a different list
  // (AUDIT_ACTION_FILTERS) — so they never reach this.
  return type === "consultations" ? CONSULTATION_STATUS_FILTERS : APPOINTMENT_STATUS_FILTERS;
}

/**
 * The two types share a `?status=` param but not its vocabulary — only
 * appointments have `payment_pending`, only consultations have `draft`. A
 * status the current type can't produce is treated as "all" rather than
 * queried, so switching type (or editing the URL) never lands on a table
 * that is empty for a reason the UI doesn't show.
 */
export function resolveOversightStatus(type: OversightType, raw: string | undefined): string {
  const allowed = statusFiltersFor(type);
  return allowed.some((filter) => filter.value === raw) ? (raw as string) : "all";
}
