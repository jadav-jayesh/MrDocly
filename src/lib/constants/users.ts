// Kept out of src/lib/data/users.ts — that module is server-only; these are
// consumed by the client-side filter <select> and the tab links in
// src/app/admin/users.

/**
 * The two kinds of login identity this page lists. They used to share one
 * table, with "Admins" sitting in the same <select> as three doctor
 * verification states and reading like a fourth one. They're two different
 * populations an admin looks after for two different reasons — verification
 * for doctors, access for admins — so they're two tabs, not one list.
 */
export const USER_TABS = [
  { value: "doctor", label: "Doctors" },
  { value: "admin", label: "Admins" },
] as const;

export type UserTab = (typeof USER_TABS)[number]["value"];

export function resolveUserTab(raw: string | undefined): UserTab {
  return raw === "admin" ? "admin" : "doctor";
}

/**
 * Verification filter — doctors only. No "Doctors — " prefix any more: under
 * the Doctors tab it would repeat what the tab already says.
 */
export const USER_FILTERS = [
  { value: "all", label: "All doctors (default)" },
  { value: "pending", label: "Pending verification" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
] as const;

/**
 * A verification filter is meaningless on the Admins tab, and an `all` that
 * survives the switch keeps the URL honest — same reasoning as
 * `resolveOversightStatus` in src/lib/constants/oversight.ts.
 */
export function resolveUserFilter(tab: UserTab, raw: string | undefined): string {
  if (tab === "admin") return "all";
  return USER_FILTERS.some((filter) => filter.value === raw) ? (raw as string) : "all";
}
