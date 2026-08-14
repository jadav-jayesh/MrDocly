import "server-only";
import { db } from "@/lib/db";

export const AUDIT_LOG_PAGE_SIZE = 20;

export async function getAuditLog(actionFilter: string, page = 1) {
  const where = actionFilter === "all" ? {} : { action: actionFilter };
  const [events, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * AUDIT_LOG_PAGE_SIZE,
      take: AUDIT_LOG_PAGE_SIZE,
    }),
    db.auditLog.count({ where }),
  ]);

  const actorIds = [...new Set(events.map((e) => e.actorUserId).filter((id): id is string => !!id))];
  const actors = actorIds.length
    ? await db.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, name: true, email: true } })
    : [];
  const actorById = new Map(actors.map((a) => [a.id, a]));

  return {
    events: events.map((event) => ({
      ...event,
      actor: event.actorUserId ? (actorById.get(event.actorUserId) ?? null) : null,
    })),
    total,
  };
}
