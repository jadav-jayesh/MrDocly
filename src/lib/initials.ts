/**
 * Two-letter avatar initials for a display name.
 *
 * Honorifics are stripped first — every doctor in this app is stored as
 * "Dr. Chetan Shah", so first-letter-of-each-word would render every single
 * doctor avatar as "DS"/"DC" and make them useless as a way to tell accounts
 * apart. First + last initial of the actual name, so "Dr. Chetan Shah" is
 * "CS".
 */
const HONORIFIC = /^(dr|mr|mrs|ms|prof)\b\.?\s*/i;

export function initials(name: string): string {
  const words = name.replace(HONORIFIC, "").trim().split(/\s+/).filter(Boolean);
  const first = words[0];
  const last = words[words.length - 1];
  if (!first || !last) return "?";
  if (words.length === 1) return first.slice(0, 2).toUpperCase();
  // charAt, not [0] — `noUncheckedIndexedAccess` types indexed access as
  // possibly undefined, and charAt returns "" rather than needing a guard.
  return (first.charAt(0) + last.charAt(0)).toUpperCase();
}
