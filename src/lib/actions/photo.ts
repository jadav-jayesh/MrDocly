"use server";

import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireDoctorAccount, requireAdmin } from "@/lib/auth/guards";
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

type PhotoActionResult = { success: true; photoUrl: string } | { success: false; error: string };

export async function updateProfilePhotoAction(formData: FormData): Promise<PhotoActionResult> {
  // Admin path: a "doctorId" field means an admin is setting someone else's
  // photo from /admin/doctors/[id]. Otherwise it's a doctor editing their own.
  const targetDoctorId = formData.get("doctorId");
  let doctorId: string;
  let actorUserId: string;
  if (typeof targetDoctorId === "string" && targetDoctorId) {
    const admin = await requireAdmin();
    doctorId = targetDoctorId;
    actorUserId = admin.id;
  } else {
    const user = await requireDoctorAccount();
    doctorId = user.doctorId;
    actorUserId = user.id;
  }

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
    action: "profile.photo_update",
    resourceType: "Doctor",
    resourceId: doctorId,
    ipAddress: await getClientIp(),
  });

  revalidatePath("/dashboard/profile");
  revalidatePath(`/admin/doctors/${doctorId}`);
  return { success: true, photoUrl };
}
