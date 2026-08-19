"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import { logAudit } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/request-info";
import { invalidateSpecialtyCache } from "@/lib/data/specialties";
import { createSpecialtySchema, updateSpecialtySchema } from "@/lib/validation/specialties";
import type { ActionResult } from "@/lib/actions/types";

function fieldErrorsFrom(error: { issues: { path: (string | number)[]; message: string }[] }) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

/**
 * Every write here ends the same way: drop the cache and revalidate the
 * pages that render a specialty picker. The cache is per-instance and
 * short-lived (see data/specialties.ts), so this is about the admin seeing
 * their own edit land, not about correctness elsewhere.
 */
async function afterWrite() {
  invalidateSpecialtyCache();
  revalidatePath("/admin/settings");
  revalidatePath("/admin/users");
  revalidatePath("/register");
  revalidatePath("/dashboard/profile");
}

export async function createSpecialtyAction(input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = createSpecialtySchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error) };
  }
  const { name, keywords } = parsed.data;

  // Checked here as well as by the unique index so a duplicate reaches the
  // admin as a field error rather than a raw Prisma P2002 — same pattern as
  // the email checks in actions/users.ts.
  const clash = await db.specialty.findUnique({ where: { name } });
  if (clash) {
    return { success: false, error: "That specialty already exists.", fieldErrors: { name: "Already in the list" } };
  }

  // Appended, not inserted: sortOrder also decides symptom-matching
  // precedence, and quietly slotting a new specialty above the existing ones
  // would re-route patients whose symptoms nobody re-examined.
  const last = await db.specialty.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });

  const created = await db.specialty.create({
    data: { name, keywords: JSON.stringify(keywords), sortOrder: (last?.sortOrder ?? 0) + 1 },
  });

  await logAudit({
    actorUserId: admin.id,
    action: "specialty.create",
    resourceType: "Specialty",
    resourceId: created.id,
    ipAddress: await getClientIp(),
    metadata: { name, keywordCount: keywords.length },
  });

  await afterWrite();
  return { success: true };
}

/**
 * Rename, re-key the symptom keywords, and reorder — one form, one action.
 *
 * The rename is the part that has to be a transaction. `Doctor.specialty`
 * stores the name, so renaming the catalogue row alone would strand every
 * doctor holding the old string: they would keep a value the picker no
 * longer offers, and the next save of their profile would fail validation on
 * a field they never touched.
 */
export async function updateSpecialtyAction(input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = updateSpecialtySchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error) };
  }
  const { id, name, keywords, sortOrder } = parsed.data;

  const existing = await db.specialty.findUnique({ where: { id } });
  if (!existing) return { success: false, error: "That specialty no longer exists." };

  if (name !== existing.name) {
    const clash = await db.specialty.findUnique({ where: { name } });
    if (clash) {
      return { success: false, error: "That specialty already exists.", fieldErrors: { name: "Already in the list" } };
    }
  }

  const [, moved] = await db.$transaction([
    db.specialty.update({ where: { id }, data: { name, keywords: JSON.stringify(keywords), sortOrder } }),
    db.doctor.updateMany({ where: { specialty: existing.name }, data: { specialty: name } }),
  ]);

  await logAudit({
    actorUserId: admin.id,
    action: "specialty.update",
    resourceType: "Specialty",
    resourceId: id,
    ipAddress: await getClientIp(),
    // The doctor count is the part worth being able to read back later: a
    // rename silently rewrote rows in another table.
    metadata: { from: existing.name, to: name, doctorsRenamed: moved.count, keywordCount: keywords.length },
  });

  await afterWrite();
  return { success: true };
}

/**
 * Retire a specialty, or bring it back.
 *
 * Deliberately not a delete. Doctors store the name, so removing the row
 * would leave them holding a value no picker offers and no validation
 * accepts. Inactive keeps every existing doctor exactly as they are and only
 * stops the specialty being offered to anyone new.
 */
export async function setSpecialtyActiveAction(id: string, active: boolean): Promise<ActionResult> {
  const admin = await requireAdmin();

  const existing = await db.specialty.findUnique({ where: { id } });
  if (!existing) return { success: false, error: "That specialty no longer exists." };

  const doctorCount = await db.doctor.count({ where: { specialty: existing.name } });

  // The last active specialty can't be retired: registration would offer an
  // empty <select>, and a doctor could neither sign up nor save a profile.
  if (!active) {
    const activeCount = await db.specialty.count({ where: { active: true } });
    if (activeCount <= 1) {
      return { success: false, error: "At least one specialty has to stay active — doctors can't register without one." };
    }
  }

  await db.specialty.update({ where: { id }, data: { active } });

  await logAudit({
    actorUserId: admin.id,
    action: active ? "specialty.activate" : "specialty.retire",
    resourceType: "Specialty",
    resourceId: id,
    ipAddress: await getClientIp(),
    metadata: { name: existing.name, doctorsHolding: doctorCount },
  });

  await afterWrite();
  return { success: true };
}
