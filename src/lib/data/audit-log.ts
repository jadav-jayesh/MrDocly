import "server-only";
import { db } from "@/lib/db";

export async function getAuditLog(actionFilter: string, take = 100) {
  const where = actionFilter === "all" ? {} : { action: actionFilter };
  const events = await db.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take,
  });

  const actorIds = [...new Set(events.map((e) => e.actorUserId).filter((id): id is string => !!id))];
  const actors = actorIds.length
    ? await db.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, name: true, email: true } })
    : [];
  const actorById = new Map(actors.map((a) => [a.id, a]));

  return events.map((event) => ({
    ...event,
    actor: event.actorUserId ? (actorById.get(event.actorUserId) ?? null) : null,
  }));
}
