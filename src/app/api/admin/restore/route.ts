import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  auditLogs,
  groups,
  lessons,
  rooms,
  subjects,
  substitutions,
  teachers,
  timeSlots,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth/guards";
import { checkLessonConflicts } from "@/lib/engine/conflicts";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const restoreSchema = z.object({
  auditLogId: z.number().int().positive(),
});

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = restoreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid auditLogId" }, { status: 400 });
    }

    const [entry] = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.id, parsed.data.auditLogId))
      .limit(1);

    if (!entry || !entry.diffJson) {
      return NextResponse.json(
        { error: "Restorable snapshot not found" },
        { status: 404 }
      );
    }

    const diff = JSON.parse(entry.diffJson) as Record<string, unknown>;

    if (entry.action === "LESSON_DELETE") {
      const candidate = {
        dayOfWeek: Number(diff.dayOfWeek),
        timeSlotId: Number(diff.timeSlotId),
        groupId: Number(diff.groupId),
        subjectId: Number(diff.subjectId),
        teacherId: Number(diff.teacherId),
        roomId: Number(diff.roomId),
      };

      const [allLessons, allGroups, allRooms, allSubjects, allTeachers, allSlots] =
        await Promise.all([
          db.select().from(lessons),
          db.select().from(groups),
          db.select().from(rooms),
          db.select().from(subjects),
          db.select().from(teachers),
          db.select().from(timeSlots),
        ]);

      const check = checkLessonConflicts(
        candidate,
        allLessons,
        allGroups,
        allRooms,
        allSubjects,
        allTeachers,
        allSlots
      );

      if (check.hasHardConflict) {
        return NextResponse.json(
          {
            error:
              check.conflicts[0]?.messageRu ||
              "Conflict prevents restoring lesson",
          },
          { status: 409 }
        );
      }

      const [restored] = await db
        .insert(lessons)
        .values(candidate)
        .returning();

      await logAudit({
        actorUserId: auth.user.userId,
        actorName: auth.user.displayName,
        actorRole: auth.user.role,
        action: "RESTORE_LESSON",
        entityType: "LESSON",
        entityId: restored.id,
        summary: `Восстановлена удалённая пара #${entry.entityId ?? ""} -> #${restored.id}`,
      });

      return NextResponse.json({ ok: true, restoredId: restored.id });
    }

    if (entry.action === "SUBSTITUTION_CANCEL" && diff.substitutionId) {
      const subId = Number(diff.substitutionId);
      const [restoredSub] = await db
        .update(substitutions)
        .set({ status: "ACTIVE" })
        .where(eq(substitutions.id, subId))
        .returning();

      if (!restoredSub) {
        return NextResponse.json(
          { error: "Substitution not found" },
          { status: 404 }
        );
      }

      await logAudit({
        actorUserId: auth.user.userId,
        actorName: auth.user.displayName,
        actorRole: auth.user.role,
        action: "RESTORE_SUBSTITUTION",
        entityType: "SUBSTITUTION",
        entityId: subId,
        summary: `Восстановлена отменённая замена #${subId}`,
      });

      return NextResponse.json({ ok: true, restoredId: subId });
    }

    return NextResponse.json(
      { error: "This log entry cannot be restored automatically" },
      { status: 400 }
    );
  } catch (err) {
    console.error("Restore error:", err);
    return NextResponse.json({ error: "Failed to restore item" }, { status: 500 });
  }
}
