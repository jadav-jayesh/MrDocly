import "server-only";
import { db } from "@/lib/db";

/**
 * Doctor verification lives on this same page (see USER_FILTERS in
 * src/lib/constants/users.ts) — a doctor's account and their verification
 * status are the same underlying decision an admin is making about the
 * same row, not two separate workflows that happen to both mention
 * "doctor."
 */
export async function getUsers(filter: string) {
  const where =
    filter === "pending" || filter === "verified" || filter === "rejected"
      ? { doctor: { is: { verificationStatus: filter } } }
      : filter === "admin"
        ? { role: "admin" }
        : {};

  return db.user.findMany({
    where,
    include: { doctor: { select: { id: true, specialty: true, verificationStatus: true } } },
    orderBy: { createdAt: "desc" },
  });
}
