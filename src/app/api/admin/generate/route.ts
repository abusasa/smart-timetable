import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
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
import { planGapOptimizations } from "@/lib/engine/generator";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  try {
    const [allLessons, allGroups, allRooms, allSubjects, allTeachers, allSlots] =
      await Promise.all([
        db.select().from(lessons),
        db.select().from(groups),
        db.select().from(rooms),
        db.select().from(subjects),
        db.select().from(teachers),
        db.select().from(timeSlots),
      ]);

    const plan = planGapOptimizations(
      allLessons,
      allGroups,
      allRooms,
      allSubjects,
      allTeachers,
      allSlots
    );

    return NextResponse.json(plan);
  } catch (err) {
    console.error("Generator preview error:", err);
    return NextResponse.json({ error: "Failed to build optimization plan" }, { status: 500 });
  }
}

export async function POST() {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  try {
    const [allLessons, allGroups, allRooms, allSubjects, allTeachers, allSlots] =
      await Promise.all([
        db.select().from(lessons),
        db.select().from(groups),
        db.select().from(rooms),
        db.select().from(subjects),
        db.select().from(teachers),
        db.select().from(timeSlots),
      ]);

    const plan = planGapOptimizations(
      allLessons,
      allGroups,
      allRooms,
      allSubjects,
      allTeachers,
      allSlots
    );

    for (const move of plan.moves) {
      await db
        .update(lessons)
        .set({
          timeSlotId: move.toSlotId,
          roomId: move.roomId,
          updatedAt: new Date(),
        })
        .where(eq(lessons.id, move.lessonId));
    }

    await logAudit({
      actorUserId: auth.user.userId,
      actorName: auth.user.displayName,
      actorRole: auth.user.role,
      action: "SCHEDULE_OPTIMIZE",
      entityType: "SYSTEM",
      summary: `Оптимизация окон: перемещено пар (${plan.moves.length}), индекс качества ${plan.currentQuality.score} -> ${plan.projectedQuality.score}`,
      diff: plan.moves,
    });

    return NextResponse.json(plan);
  } catch (err) {
    console.error("Generator apply error:", err);
    return NextResponse.json({ error: "Failed to apply optimizations" }, { status: 500 });
  }
}
