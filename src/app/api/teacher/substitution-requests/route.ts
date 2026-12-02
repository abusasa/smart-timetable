import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { lessons, substitutionRequests } from "@/db/schema";
import { requireTeacher } from "@/lib/auth/guards";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  lessonId: z.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().min(3).max(400),
});

const updateSchema = z.object({
  requestId: z.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().min(3).max(400),
});

const deleteSchema = z.object({
  requestId: z.number().int().positive(),
});

export async function POST(req: Request) {
  const auth = await requireTeacher();
  if ("errorResponse" in auth) return auth.errorResponse;
  const teacherId = auth.user.teacherId!;

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request data" }, { status: 400 });
    }

    const { lessonId, date, reason } = parsed.data;

    const [lesson] = await db
      .select()
      .from(lessons)
      .where(and(eq(lessons.id, lessonId), eq(lessons.teacherId, teacherId)))
      .limit(1);

    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found for this teacher" }, { status: 404 });
    }

    // Prevent duplicate PENDING request for the same lesson
    const [existing] = await db
      .select()
      .from(substitutionRequests)
      .where(
        and(
          eq(substitutionRequests.lessonId, lessonId),
          eq(substitutionRequests.teacherId, teacherId),
          eq(substitutionRequests.status, "PENDING")
        )
      )
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(substitutionRequests)
        .set({ date, reason })
        .where(eq(substitutionRequests.id, existing.id))
        .returning();

      await logAudit({
        actorUserId: auth.user.userId,
        actorName: auth.user.displayName,
        actorRole: auth.user.role,
        action: "REQUEST_UPDATE",
        entityType: "SUBSTITUTION_REQUEST",
        entityId: updated.id,
        summary: `Обновлена заявка на замену (дата: ${date})`,
      });
      return NextResponse.json({ request: updated });
    }

    const [created] = await db
      .insert(substitutionRequests)
      .values({
        lessonId,
        teacherId,
        date,
        reason,
        status: "PENDING",
      })
      .returning();

    await logAudit({
      actorUserId: auth.user.userId,
      actorName: auth.user.displayName,
      actorRole: auth.user.role,
      action: "REQUEST_CREATE",
      entityType: "SUBSTITUTION_REQUEST",
      entityId: created.id,
      summary: `Создана заявка на замену (${date}): ${reason}`,
    });

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    console.error("Create substitution request error:", err);
    return NextResponse.json({ error: "Failed to create request" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireTeacher();
  if ("errorResponse" in auth) return auth.errorResponse;
  const teacherId = auth.user.teacherId!;

  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update data" }, { status: 400 });
    }

    const { requestId, date, reason } = parsed.data;
    const [existing] = await db
      .select()
      .from(substitutionRequests)
      .where(
        and(
          eq(substitutionRequests.id, requestId),
          eq(substitutionRequests.teacherId, teacherId),
          eq(substitutionRequests.status, "PENDING")
        )
      )
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Pending request not found" }, { status: 404 });
    }

    const [updated] = await db
      .update(substitutionRequests)
      .set({ date, reason })
      .where(eq(substitutionRequests.id, requestId))
      .returning();

    await logAudit({
      actorUserId: auth.user.userId,
      actorName: auth.user.displayName,
      actorRole: auth.user.role,
      action: "REQUEST_UPDATE",
      entityType: "SUBSTITUTION_REQUEST",
      entityId: updated.id,
      summary: `Изменена заявка на замену (${date}): ${reason}`,
    });

    return NextResponse.json({ request: updated });
  } catch (err) {
    console.error("Update substitution request error:", err);
    return NextResponse.json({ error: "Failed to update request" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireTeacher();
  if ("errorResponse" in auth) return auth.errorResponse;
  const teacherId = auth.user.teacherId!;

  try {
    const body = await req.json();
    const parsed = deleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request id" }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(substitutionRequests)
      .where(
        and(
          eq(substitutionRequests.id, parsed.data.requestId),
          eq(substitutionRequests.teacherId, teacherId),
          eq(substitutionRequests.status, "PENDING")
        )
      )
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Pending request not found" }, { status: 404 });
    }

    await db
      .delete(substitutionRequests)
      .where(eq(substitutionRequests.id, existing.id));

    await logAudit({
      actorUserId: auth.user.userId,
      actorName: auth.user.displayName,
      actorRole: auth.user.role,
      action: "REQUEST_WITHDRAW",
      entityType: "SUBSTITUTION_REQUEST",
      entityId: existing.id,
      summary: `Отозвана заявка на замену (${existing.date})`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete substitution request error:", err);
    return NextResponse.json({ error: "Failed to withdraw request" }, { status: 500 });
  }
}
