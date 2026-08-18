import { guessGenderFromName } from "@/lib/gender-from-name";

const MALE = ["/avatars/male-1.svg", "/avatars/male-2.svg", "/avatars/male-3.svg", "/avatars/male-4.svg"];
const FEMALE = ["/avatars/female-1.svg", "/avatars/female-2.svg", "/avatars/female-3.svg", "/avatars/female-4.svg"];

/**
 * A gender-matched vector avatar (from public/avatars) used as a doctor's
 * default photo, so every profile shows a clean face until a real photo is
 * uploaded — which simply overwrites Doctor.photoUrl. Deterministic per name so
 * the same doctor always gets the same avatar.
 */
export function defaultDoctorAvatar(name: string): string {
  const pool = guessGenderFromName(name) === "Female" ? FEMALE : MALE;
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[h % pool.length] ?? MALE[0]!;
}
