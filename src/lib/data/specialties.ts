import "server-only";
import { db } from "@/lib/db";

export type SpecialtyRow = {
  id: string;
  name: string;
  active: boolean;
  sortOrder: number;
  keywords: string[];
};

/**
 * The specialty catalogue, cached in-process.
 *
 * Every doctor form and every WhatsApp Flow request needs this list, and it
 * changes a few times a year — re-reading ten rows on each of those is a
 * query bought for nothing. The TTL, not the explicit invalidation below, is
 * what makes the cache correct: an admin's edit clears only the instance
 * that served it, so on more than one instance the others catch up when
 * their own entry expires. A minute of staleness on a picker nobody is
 * mid-edit on is the right trade for that simplicity.
 */
const TTL_MS = 60_000;
let cache: { at: number; rows: SpecialtyRow[] } | null = null;

/** Call after any write to the catalogue so the admin sees their own change immediately. */
export function invalidateSpecialtyCache(): void {
  cache = null;
}

function parseKeywords(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    // A hand-edited row shouldn't be able to break symptom routing for
    // everyone — anything that isn't an array of strings reads as "no
    // keywords", which costs this one specialty its matching and nothing else.
    return Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === "string") : [];
  } catch {
    return [];
  }
}

/** Every specialty, active or not, in display order. Ties break on name, so an all-zero sortOrder is alphabetical. */
export async function getSpecialties(): Promise<SpecialtyRow[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.rows;

  const rows = await db.specialty.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  const parsed = rows.map((row) => ({
    id: row.id,
    name: row.name,
    active: row.active,
    sortOrder: row.sortOrder,
    keywords: parseKeywords(row.keywords),
  }));

  cache = { at: Date.now(), rows: parsed };
  return parsed;
}

/**
 * What a picker offers. Inactive specialties are excluded — they exist only
 * so the doctors already holding them keep a valid value.
 */
export async function getActiveSpecialtyNames(): Promise<string[]> {
  return (await getSpecialties()).filter((s) => s.active).map((s) => s.name);
}

/**
 * Whether `name` is a specialty a doctor may be given right now.
 *
 * This is the check that replaced `z.enum(SPECIALTY_OPTIONS)`. A zod enum
 * could be built from the catalogue at module load, but it would then be
 * frozen for the life of the process — a specialty added by an admin would
 * be rejected by the very form that just offered it.
 *
 * `current` is the value already on the row. Passing it lets a doctor whose
 * specialty has since been retired go on editing their fee, hours and
 * clinic: without it, the first save of an untouched profile fails on a
 * field they never chose and cannot now select.
 */
export async function isAssignableSpecialty(name: string, current?: string | null): Promise<boolean> {
  if (current && name === current) return true;
  return (await getActiveSpecialtyNames()).includes(name);
}

/**
 * The catalogue as the admin panel needs it — every specialty, active or
 * retired, with how many doctors hold each.
 *
 * Uncached, unlike the reads above: this one exists to be looked at and
 * edited, so a minute-old doctor count would be a minute-old answer to
 * "is anything relying on this before I retire it?".
 */
export async function getSpecialtyAdminRows() {
  const [specialties, counts] = await Promise.all([
    db.specialty.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.doctor.groupBy({ by: ["specialty"], _count: { _all: true } }),
  ]);

  const byName = new Map(counts.map((row) => [row.specialty, row._count._all]));

  return specialties.map((row) => ({
    id: row.id,
    name: row.name,
    active: row.active,
    sortOrder: row.sortOrder,
    keywords: parseKeywords(row.keywords),
    doctorCount: byName.get(row.name) ?? 0,
  }));
}
