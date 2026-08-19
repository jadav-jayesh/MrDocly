import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import type { UserTab } from "@/lib/constants/users";

export const USERS_PAGE_SIZE = 25;

/**
 * Doctor verification lives on this same page — a doctor's account and their
 * verification status are the same underlying decision an admin is making
 * about the same row, not two separate workflows that happen to both mention
 * "doctor." Admins are a separate tab (see USER_TABS in
 * src/lib/constants/users.ts), since nothing about verification applies to
 * them.
 */
function buildWhere(tab: UserTab, filter: string, q: string): Prisma.UserWhereInput {
  return {
    role: tab,
    ...(tab === "doctor" && (filter === "pending" || filter === "verified" || filter === "rejected")
      ? { doctor: { is: { verificationStatus: filter } } }
      : {}),
    ...(q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }] } : {}),
  };
}

export async function getUsers(tab: UserTab, filter: string, page = 1, q = "") {
  const where = buildWhere(tab, filter, q);

  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      include: { doctor: { select: { id: true, specialty: true, verificationStatus: true, photoUrl: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * USERS_PAGE_SIZE,
      take: USERS_PAGE_SIZE,
    }),
    db.user.count({ where }),
  ]);

  return { users, total };
}

/**
 * Counts shown on the tabs themselves — whole populations, filtered by
 * nothing. Neither the verification <select> nor the search box applies:
 * both are refinements *within* a tab, and switching tabs drops them, so a
 * count that honoured them would describe a view you're about to leave.
 */
export async function getUserTabCounts() {
  const [doctor, admin] = await Promise.all([
    db.user.count({ where: buildWhere("doctor", "all", "") }),
    db.user.count({ where: buildWhere("admin", "all", "") }),
  ]);
  return { doctor, admin };
}
