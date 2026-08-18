"use server";

import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin, requireDoctorAccount } from "@/lib/auth/guards";
import { logAudit } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/request-info";

const MAX_BYTES = 3 * 1024 * 1024; // 3MB
const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// Uploaded profile photos go straight to public/ and only their path is
// stored on Doctor.photoUrl — matches the schema's own comment that this
// belongs "on object storage or the app's own /public, not in a row that
// gets read on every list," rather than the data-URI-in-DB approach.
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "doctors");

export type PhotoActionResult = { success: true; photoUrl: string } | { success: false; error: string };

/**
 * Validates, writes and records one photo for `doctorId`.
 *
 * Takes the doctor id as an argument rather than reading it off the session:
 * the doctor's own upload and an admin uploading on their behalf differ only
 * in who is allowed to do it and what gets audited, so the authorization check
 * stays in the two exported actions and the file handling lives here once.
 * Nothing calls this without having answered "may this actor touch this
 * doctor?" first.
 */
async function savePhoto(input: {
  doctorId: string;
  actorUserId: string;
  action: string;
  formData: FormData;
  revalidate: string[];
}): Promise<PhotoActionResult> {
  const { doctorId, actorUserId, action, formData, revalidate } = input;

  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return { success: false, error: "Choose an image file." };
  }
  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    return { success: false, error: "Only JPEG, PNG, or WEBP images are allowed." };
  }
  if (file.size > MAX_BYTES) {
    return { success: false, error: "Image must be under 3MB." };
  }

  const doctor = await db.doctor.findUniqueOrThrow({ where: { id: doctorId }, select: { photoUrl: true } });

  const filename = `${doctorId}-${Date.now()}.${ext}`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, filename), Buffer.from(await file.arrayBuffer()));

  const photoUrl = `/uploads/doctors/${filename}`;
  await db.doctor.update({ where: { id: doctorId }, data: { photoUrl } });

  // Best-effort cleanup of the previous photo — never blocks the update
  // above, and only ever touches files this same upload path created.
  if (doctor.photoUrl?.startsWith("/uploads/doctors/")) {
    unlink(path.join(process.cwd(), "public", doctor.photoUrl)).catch(() => {});
  }

  await logAudit({
    actorUserId,
    action,
    resourceType: "Doctor",
    resourceId: doctorId,
    ipAddress: await getClientIp(),
  });

  for (const p of revalidate) revalidatePath(p);
  return { success: true, photoUrl };
}

/** The doctor replacing their own photo. */
export async function updateProfilePhotoAction(formData: FormData): Promise<PhotoActionResult> {
  const user = await requireDoctorAccount();
  return savePhoto({
    doctorId: user.doctorId,
    actorUserId: user.id,
    action: "profile.photo_update",
    formData,
    revalidate: ["/dashboard/profile"],
  });
}

/**
 * An admin setting a photo for a doctor who hasn't uploaded one — the common
 * case being a doctor onboarded over the phone (addDoctorAction), who has a
 * live public listing before they ever sign in.
 *
 * Audited under its own action name so the trail distinguishes "the doctor
 * changed their photo" from "an admin changed it for them".
 */
export async function adminUpdateDoctorPhotoAction(
  doctorId: string,
  formData: FormData,
): Promise<PhotoActionResult> {
  const admin = await requireAdmin();
  return savePhoto({
    doctorId,
    actorUserId: admin.id,
    action: "doctor.photo_update",
    formData,
    // The photo shows on the admin's own page, the doctor's profile, and the
    // public doctor listing the landing site reads.
    revalidate: [`/admin/doctors/${doctorId}`, "/admin/doctors", "/dashboard/profile"],
  });
}
