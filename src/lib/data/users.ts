import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";

export const USERS_PAGE_SIZE = 25;

/**
 * Doctor verification lives on this same page (see USER_FILTERS in
 * src/lib/constants/users.ts) — a doctor's account and their verification
 * status are the same underlying decision an admin is making about the
 * same row, not two separate workflows that happen to both mention
 * "doctor."
 */
export async function getUsers(filter: string, page = 1, q = "") {
  const where: Prisma.UserWhereInput = {
    ...(filter === "pending" || filter === "verified" || filter === "rejected"
      ? { doctor: { is: { verificationStatus: filter } } }
      : filter === "admin"
        ? { role: "admin" }
        : {}),
    ...(q
      ? { OR: [{ name: { contains: q } }, { email: { contains: q } }] }
      : {}),
  };

  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      include: { doctor: { select: { id: true, specialty: true, verificationStatus: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * USERS_PAGE_SIZE,
      take: USERS_PAGE_SIZE,
    }),
    db.user.count({ where }),
  ]);

  return { users, total };
}
