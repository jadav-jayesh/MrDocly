// The doctor panel's two-level views: one nav entry, a `?type=`/`?tab=` switch
// inside it. Kept out of the data modules so the tab components (and any
// client component that ever needs the labels) don't drag Prisma in.

/**
 * Appointments and consultations are two readings of the same visit — what is
 * booked, and what was written down afterwards — so they are one destination
 * with a switch rather than two nav entries a doctor has to choose between
 * before knowing which one holds what they're looking for.
 */
export const DOCTOR_RECORD_TYPES = [
  { value: "appointments", label: "Appointments" },
  { value: "consultations", label: "Consultations" },
] as const;

export type DoctorRecordType = (typeof DOCTOR_RECORD_TYPES)[number]["value"];

export function resolveDoctorRecordType(raw: string | undefined): DoctorRecordType {
  return raw === "consultations" ? "consultations" : "appointments";
}

/** The profile page's own switch: the practice details, and what patients said about the practice. */
export const PROFILE_TABS = [
  { value: "profile", label: "Profile" },
  { value: "reviews", label: "Reviews" },
] as const;

export type ProfileTab = (typeof PROFILE_TABS)[number]["value"];

export function resolveProfileTab(raw: string | undefined): ProfileTab {
  return raw === "reviews" ? "reviews" : "profile";
}
