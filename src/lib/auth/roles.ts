/**
 * `User.role` is a plain string column in Prisma (SQLite doesn't support
 * Prisma enums), enforced only by convention at the DB layer. This module
 * is the single TS-level source of truth for the two allowed values, so
 * role comparisons across the app are type-checked instead of scattered
 * string literals.
 */
export const ROLES = ["admin", "doctor"] as const;

export type Role = (typeof ROLES)[number];

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}
