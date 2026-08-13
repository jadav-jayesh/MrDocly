import "server-only";
import { db } from "@/lib/db";

/**
 * One call at the top of every Server Action that reads or writes a
 * patient-adjacent record (appointments, consultations, doctor profile).
 * Not optional for this product's domain — "who touched this record and
 * when" has to be answerable even if nothing is ever regulated as HIPAA,
 * because retrofitting an audit trail after the fact means the gap period
 * has none.
 */
export async function logAudit(input: {
  actorUserId: string | null;
  action: string;
  resourceType: string;
  resourceId?: string;
  ipAddress?: string;
  metadata?: Record<string, unknown>;
}) {
  await db.auditLog.create({
    data: {
      actorUserId: input.actorUserId,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      ipAddress: input.ipAddress,
      metadata: JSON.stringify(input.metadata ?? {}),
    },
  });
}
