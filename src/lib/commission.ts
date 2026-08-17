/**
 * Platform commission resolution.
 *
 * Two levels, deliberately: a global default on `PlatformSettings` and an
 * optional per-doctor override on `Doctor.commissionPercent`. A doctor whose
 * override is null INHERITS the global rate — that's what lets an admin move
 * the platform rate once and have it apply to everyone who isn't on a
 * negotiated deal, instead of rewriting every doctor row.
 *
 * No `server-only` here on purpose: this is pure arithmetic with no DB or
 * secret access, and the admin UI renders the resolved rate client-side too.
 */

/** Commission is stored as a percent (8 means 8%), not a fraction. */
export const MAX_COMMISSION_PERCENT = 100;

export type CommissionSource = "override" | "default" | "disabled";

export type ResolvedCommission = {
  percent: number;
  /** Which level actually supplied the rate — surfaced in the admin UI so it's never ambiguous which one is in force. */
  source: CommissionSource;
};

/**
 * `doctorPercent` is the per-doctor override (null/undefined = inherit).
 * Note `0` is a real, meaningful override (a zero-commission doctor) and must
 * NOT fall through to the default — hence the explicit null check rather than
 * a `||` fallback.
 *
 * `enabled` is the platform master switch (`PlatformSettings.commissionEnabled`)
 * and is checked FIRST: while commission is off, everyone is free, including
 * doctors carrying a negotiated override. Defaults to true so a caller that
 * predates the switch keeps charging rather than silently going to zero.
 */
export function resolveCommission(
  doctorPercent: number | null | undefined,
  defaultPercent: number,
  enabled = true,
): ResolvedCommission {
  if (!enabled) return { percent: 0, source: "disabled" };
  if (doctorPercent == null) return { percent: defaultPercent, source: "default" };
  return { percent: doctorPercent, source: "override" };
}

/**
 * Commission on a captured payment, in paise. Rounded to a whole paise —
 * money never carries a fractional smallest-unit — and clamped so a bad rate
 * can never produce a negative or above-total cut.
 */
export function commissionPaise(amountPaise: number, percent: number): number {
  if (!Number.isFinite(amountPaise) || amountPaise <= 0) return 0;
  const safePercent = Math.min(Math.max(percent, 0), MAX_COMMISSION_PERCENT);
  return Math.min(Math.round((amountPaise * safePercent) / 100), amountPaise);
}

/** Formats a rate for display without trailing noise: 10 -> "10%", 8.5 -> "8.5%". */
export function formatCommissionPercent(percent: number): string {
  return `${Number(percent.toFixed(2))}%`;
}
