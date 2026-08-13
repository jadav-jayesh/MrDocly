import "server-only";
import { db } from "@/lib/db";
import { nextAvailableSlot, type NextSlot } from "@/lib/availability";

/**
 * The public shape of a doctor — everything the unauthenticated listing is
 * allowed to know, and nothing else.
 *
 * Written out as an explicit type, and built by an explicit mapper below,
 * so that adding a column to the `Doctor` or `User` model can never silently
 * widen what an anonymous caller receives. A spread of the Prisma row would
 * have exactly that failure mode.
 */
export type PublicDoctor = {
  id: string;
  name: string;
  specialty: string;
  qualification: string;
  city: string;
  clinicName: string | null;
  experienceYears: number;
  consultationFee: number;
  languages: string[];
  rating: number | null;
  reviewCount: number;
  photoUrl: string | null;
  nextSlot: NextSlot | null;
};

/** Never widened, and never `include: { user: true }` — see PublicDoctor. */
const PUBLIC_SELECT = {
  id: true,
  specialty: true,
  qualification: true,
  city: true,
  clinicName: true,
  yearsExperience: true,
  consultationFee: true,
  languages: true,
  availability: true,
  rating: true,
  reviewCount: true,
  photoUrl: true,
  // Only the display name. `email`, `passwordHash`, `role`, `active` and the
  // user's own id are all excluded at the query level, so they are never in
  // process memory on this path, let alone serialisable into a response.
  user: { select: { name: true } },
} as const;

function parseLanguages(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && item.trim() !== "");
  } catch {
    return [];
  }
}

/**
 * Verified doctors, for the public marketing listing.
 *
 * `verificationStatus: "verified"` is not a default a caller can override —
 * it is hard-coded here rather than accepted as an argument, because the one
 * consumer of this function is an unauthenticated endpoint and "pass
 * `status: 'pending'` and get the unvetted queue" is a parameter away from
 * being a data leak. The admin console reads pending doctors through
 * `src/lib/data/users.ts`, which is behind `requireAdmin()`.
 *
 * @param specialty exact-match filter; omitted or "all" returns every specialty.
 * @param limit hard-capped by the caller, defaulted here to a listing-sized page.
 */
export async function getVerifiedDoctors(
  { specialty, limit = 24 }: { specialty?: string; limit?: number } = {},
): Promise<PublicDoctor[]> {
  const rows = await db.doctor.findMany({
    where: {
      verificationStatus: "verified",
      // The account-level kill switch has to apply here too: a deactivated
      // doctor keeps `verificationStatus: "verified"`, and without this they
      // would stay listed publicly after an admin switched them off.
      user: { active: true },
      ...(specialty && specialty !== "all" ? { specialty } : {}),
    },
    select: PUBLIC_SELECT,
    orderBy: [
      // Best-rated first, but nulls (a newly verified doctor with no reviews
      // yet) sort last rather than winning the top slot by accident.
      { rating: { sort: "desc", nulls: "last" } },
      { reviewCount: "desc" },
      { yearsExperience: "desc" },
    ],
    take: limit,
  });

  const now = new Date();

  return rows.map((row) => ({
    id: row.id,
    name: row.user.name,
    specialty: row.specialty,
    qualification: row.qualification,
    city: row.city,
    clinicName: row.clinicName,
    experienceYears: row.yearsExperience,
    consultationFee: row.consultationFee,
    languages: parseLanguages(row.languages),
    rating: row.rating,
    reviewCount: row.reviewCount,
    photoUrl: row.photoUrl,
    nextSlot: nextAvailableSlot(row.availability, now),
  }));
}

/**
 * The distinct specialties that currently have at least one verified,
 * active doctor — what the listing's filter row is built from.
 *
 * Derived rather than read from `SPECIALTY_OPTIONS`: a filter pill for a
 * specialty with nothing behind it is a pill that leads to an empty state.
 */
export async function getVerifiedSpecialties(): Promise<string[]> {
  const rows = await db.doctor.findMany({
    where: { verificationStatus: "verified", user: { active: true } },
    select: { specialty: true },
    distinct: ["specialty"],
    orderBy: { specialty: "asc" },
  });
  return rows.map((row) => row.specialty);
}

/**
 * Full single-doctor detail lookup — used by the /admin/doctors/[id]
 * detail page linked from the merged Users table. There's no
 * `getDoctors()` list query anymore: the doctor list/filter/verify/reject
 * UI lives on /admin/users now (see USER_FILTERS), not as a separate page.
 */
export async function getDoctorById(id: string) {
  const doctor = await db.doctor.findUnique({
    where: { id },
    include: { user: true },
  });
  if (!doctor) return null;

  const reviewedBy = doctor.reviewedById
    ? await db.user.findUnique({ where: { id: doctor.reviewedById }, select: { name: true, email: true } })
    : null;

  return { ...doctor, reviewedBy };
}
