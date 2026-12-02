import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  groups,
  lessons,
  rooms,
  subjects,
  teachers,
  timeSlots,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth/guards";
import { checkLessonConflicts } from "@/lib/engine/conflicts";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  dayOfWeek: z.number().int().min(1).max(5),
  timeSlotId: z.number().int().positive(),
  groupId: z.number().int().positive(),
  subjectId: z.number().int().positive(),
  teacherId: z.number().int().positive(),
  roomId: z.number().int().positive(),
  isCancelled: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;
  const lessonId = Number(id);
  if (!Number.isInteger(lessonId) || lessonId <= 0) {
    return NextResponse.json({ error: "Invalid lesson id" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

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
      parsed.data,
      allLessons,
      allGroups,
      allRooms,
      allSubjects,
      allTeachers,
      allSlots,
      lessonId
    );

    if (check.hasHardConflict) {
      return NextResponse.json(check, { status: 409 });
    }

    const [updated] = await db
      .update(lessons)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(lessons.id, lessonId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    await logAudit({
      actorUserId: auth.user.userId,
      actorName: auth.user.displayName,
      actorRole: auth.user.role,
      action: "LESSON_UPDATE",
      entityType: "LESSON",
      entityId: lessonId,
      summary: `Обновлена пара #${lessonId}`,
      diff: parsed.data,
    });

    return NextResponse.json({ lesson: updated, warnings: check.warnings });
  } catch (err) {
    console.error("Update lesson error:", err);
    return NextResponse.json({ error: "Failed to update lesson" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;
  const lessonId = Number(id);
  if (!Number.isInteger(lessonId) || lessonId <= 0) {
    return NextResponse.json({ error: "Invalid lesson id" }, { status: 400 });
  }

  try {
    const [deleted] = await db
      .delete(lessons)
      .where(eq(lessons.id, lessonId))
      .returning();

    if (!deleted) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    await logAudit({
      actorUserId: auth.user.userId,
      actorName: auth.user.displayName,
      actorRole: auth.user.role,
      action: "LESSON_DELETE",
      entityType: "LESSON",
      entityId: lessonId,
      summary: `Удалена пара #${lessonId}`,
      diff: deleted,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete lesson error:", err);
    return NextResponse.json({ error: "Failed to delete lesson" }, { status: 500 });
  }
}
