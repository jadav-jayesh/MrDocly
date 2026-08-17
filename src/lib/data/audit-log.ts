import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";

export const AUDIT_LOG_PAGE_SIZE = 20;

export async function getAuditLog(
  actionFilter: string,
  page = 1,
  range: { gte?: Date; lt?: Date } = {},
) {
  const where: Prisma.AuditLogWhereInput = {
    ...(actionFilter === "all" ? {} : { action: actionFilter }),
    // Spreads to nothing when neither bound is set, so an unfiltered call
    // still hits the same query shape it always did.
    ...(range.gte || range.lt ? { createdAt: range } : {}),
  };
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
