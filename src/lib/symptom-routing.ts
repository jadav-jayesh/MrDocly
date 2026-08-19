import "server-only";
import { getSpecialties, type SpecialtyRow } from "@/lib/data/specialties";

/**
 * Deterministic keyword-based symptom → specialty matcher for the WhatsApp
 * Flow's Data Endpoint, which needs a fast answer (no LLM round trip).
 *
 * The rules used to be a hardcoded table in this file, which made adding a
 * specialty a two-place change — and the second place was easy to forget.
 * They now live on `Specialty.keywords`, so an admin adding "Urology" with
 * its symptoms gets WhatsApp routing for it without a deploy. Reads go
 * through the cache in data/specialties.ts; this runs on every booking
 * message and must not cost a query.
 *
 * That move also closed the bug this file shipped with: three rules named a
 * practitioner ("Gynecologist", "Pediatrician", "Psychiatrist") where
 * Doctor.specialty stores a field ("Gynecology", "Pediatrics",
 * "Psychiatry"). The where-clause is an exact match, so those rules found
 * zero doctors every time and fell through to the generic list — a patient
 * typing "pregnancy" was never once shown a gynecologist. Keywords hanging
 * off the specialty row itself cannot drift from it.
 */

/**
 * First match wins, in catalogue order — so `sortOrder` decides precedence
 * where keywords overlap, and reordering the list in the admin panel
 * reorders the routing with it. Inactive specialties are skipped: nobody can
 * be booked into one.
 */
function firstMatch(specialties: SpecialtyRow[], text: string): string | null {
  for (const specialty of specialties) {
    if (!specialty.active) continue;
    if (specialty.keywords.some((keyword) => keyword && text.includes(keyword.toLowerCase()))) {
      return specialty.name;
    }
  }
  return null;
}

/** The best-matching specialty for freeform symptom text, or null if nothing matches (caller should show all doctors). */
export async function matchSpecialtyFromSymptoms(symptoms: string): Promise<string | null> {
  const text = symptoms.toLowerCase();
  if (!text.trim()) return null;
  return firstMatch(await getSpecialties(), text);
}

/** Same matching, against rows you already hold — the unit-testable core. */
export function matchSpecialtyIn(specialties: SpecialtyRow[], symptoms: string): string | null {
  const text = symptoms.toLowerCase();
  if (!text.trim()) return null;
  return firstMatch(specialties, text);
}
