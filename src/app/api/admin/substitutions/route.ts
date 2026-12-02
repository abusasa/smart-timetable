import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  lessons,
  substitutions,
  substitutionRequests,
  teachers,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth/guards";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const createSubSchema = z.object({
  lessonId: z.number().int().positive(),
  substituteTeacherId: z.number().int().positive(),
  substituteRoomId: z.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().min(2).max(400),
  requestId: z.number().int().positive().optional(),
});

const cancelSubSchema = z.object({
  substitutionId: z.number().int().positive(),
});

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = createSubSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid substitution data" }, { status: 400 });
    }

    const {
      lessonId,
      substituteTeacherId,
      substituteRoomId,
      date,
      reason,
      requestId,
    } = parsed.data;

    const [lesson] = await db
      .select()
      .from(lessons)
      .where(eq(lessons.id, lessonId))
      .limit(1);

    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    // Cancel any existing active substitution on the same lesson
    await db
      .update(substitutions)
      .set({ status: "CANCELLED" })
      .where(eq(substitutions.lessonId, lessonId));

    const [created] = await db
      .insert(substitutions)
      .values({
        lessonId,
        date,
        originalTeacherId: lesson.teacherId,
        substituteTeacherId,
        originalRoomId: lesson.roomId,
        substituteRoomId,
        reason,
        status: "ACTIVE",
        createdByUserId: auth.user.userId,
      })
      .returning();

    if (requestId) {
      await db
        .update(substitutionRequests)
        .set({ status: "APPROVED", resolvedAt: new Date() })
        .where(eq(substitutionRequests.id, requestId));
    }

    const [subTeacher] = await db
      .select()
      .from(teachers)
      .where(eq(teachers.id, substituteTeacherId))
      .limit(1);

    await logAudit({
      actorUserId: auth.user.userId,
      actorName: auth.user.displayName,
      actorRole: auth.user.role,
      action: "SUBSTITUTION_ASSIGN",
      entityType: "SUBSTITUTION",
      entityId: created.id,
      summary: `Назначена замена для пары #${lessonId}: ${subTeacher?.shortName || substituteTeacherId} (${date})`,
    });

    return NextResponse.json({ substitution: created }, { status: 201 });
  } catch (err) {
    console.error("Assign substitution error:", err);
    return NextResponse.json({ error: "Failed to assign substitution" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = cancelSubSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid substitution id" }, { status: 400 });
    }

    await db
      .update(substitutions)
      .set({ status: "CANCELLED" })
      .where(eq(substitutions.id, parsed.data.substitutionId));

    await logAudit({
      actorUserId: auth.user.userId,
      actorName: auth.user.displayName,
      actorRole: auth.user.role,
      action: "SUBSTITUTION_CANCEL",
      entityType: "SUBSTITUTION",
      entityId: parsed.data.substitutionId,
      summary: `Отменена замена #${parsed.data.substitutionId}`,
      diff: { substitutionId: parsed.data.substitutionId },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Cancel substitution error:", err);
    return NextResponse.json({ error: "Failed to cancel substitution" }, { status: 500 });
  }
}
