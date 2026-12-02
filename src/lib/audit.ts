import { db } from "@/db";
import { auditLogs } from "@/db/schema";

interface AuditEntry {
  actorUserId?: number | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: number | null;
  summary: string;
  diff?: unknown;
}

export async function logAudit(entry: AuditEntry) {
  await db.insert(auditLogs).values({
    actorUserId: entry.actorUserId ?? null,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    summary: entry.summary,
    diffJson: entry.diff ? JSON.stringify(entry.diff) : null,
  });
}
