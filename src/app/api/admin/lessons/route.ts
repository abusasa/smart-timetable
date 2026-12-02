import { NextResponse } from "next/server";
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

const lessonBodySchema = z.object({
  dayOfWeek: z.number().int().min(1).max(5),
  timeSlotId: z.number().int().positive(),
  groupId: z.number().int().positive(),
  subjectId: z.number().int().positive(),
  teacherId: z.number().int().positive(),
  roomId: z.number().int().positive(),
  ignoreLessonId: z.number().int().positive().optional(),
});

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  try {
    const url = new URL(req.url);
    const dryRun = url.searchParams.get("dryRun") === "1";

    const body = await req.json();
    const parsed = lessonBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid lesson payload" }, { status: 400 });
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
      parsed.data.ignoreLessonId
    );

    if (dryRun) {
      return NextResponse.json(check);
    }

    if (check.hasHardConflict) {
      return NextResponse.json(check, { status: 409 });
    }

    const [created] = await db
      .insert(lessons)
      .values({
        dayOfWeek: parsed.data.dayOfWeek,
        timeSlotId: parsed.data.timeSlotId,
        groupId: parsed.data.groupId,
        subjectId: parsed.data.subjectId,
        teacherId: parsed.data.teacherId,
        roomId: parsed.data.roomId,
      })
      .returning();

    const grp = allGroups.find((g) => g.id === created.groupId);
    const subj = allSubjects.find((s) => s.id === created.subjectId);
    const rm = allRooms.find((r) => r.id === created.roomId);

    await logAudit({
      actorUserId: auth.user.userId,
      actorName: auth.user.displayName,
      actorRole: auth.user.role,
      action: "LESSON_CREATE",
      entityType: "LESSON",
      entityId: created.id,
      summary: `Добавлена пара: ${grp?.code || ""} - ${subj?.nameRu || ""} (ауд. ${rm?.number || ""})`,
      diff: parsed.data,
    });

    return NextResponse.json({ lesson: created, warnings: check.warnings }, { status: 201 });
  } catch (err) {
    console.error("Create lesson error:", err);
    return NextResponse.json({ error: "Failed to save lesson" }, { status: 500 });
  }
}
