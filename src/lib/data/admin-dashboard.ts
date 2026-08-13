import "server-only";
import { db } from "@/lib/db";
import { getAuditLog } from "@/lib/data/audit-log";

export async function getOverviewStats() {
  const [pending, verified, rejected, totalUsers] = await Promise.all([
    db.doctor.count({ where: { verificationStatus: "pending" } }),
    db.doctor.count({ where: { verificationStatus: "verified" } }),
    db.doctor.count({ where: { verificationStatus: "rejected" } }),
    db.user.count(),
  ]);
  return { pending, verified, rejected, totalDoctors: pending + verified + rejected, totalUsers };
}

export async function getRecentAuditEvents(take = 8) {
  return getAuditLog("all", take);
}
