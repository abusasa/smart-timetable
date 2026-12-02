import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { groups, rooms, subjects, teachers } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/guards";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const teacherSchema = z.object({
  fullName: z.string().trim().min(3).max(120),
  shortName: z.string().trim().min(2).max(60),
  department: z.string().trim().min(2).max(120),
  email: z.string().email(),
});

const groupSchema = z.object({
  code: z.string().trim().min(2).max(30),
  shift: z.number().int().min(1).max(2),
  studentCount: z.number().int().min(5).max(80),
  specialty: z.string().trim().min(2).max(120),
});

const roomSchema = z.object({
  number: z.string().trim().min(1).max(20),
  name: z.string().trim().min(2).max(100),
  type: z.enum(["LECTURE", "COMPUTER_LAB", "LAB", "SEMINAR"]),
  capacity: z.number().int().min(5).max(300),
  building: z.string().trim().min(1).max(60).default("Корпус А"),
});

const subjectSchema = z.object({
  code: z.string().trim().min(2).max(20),
  nameRu: z.string().trim().min(2).max(120),
  nameKz: z.string().trim().min(2).max(120),
  requiredRoomType: z.enum(["LECTURE", "COMPUTER_LAB", "LAB", "SEMINAR"]),
  weeklyHours: z.number().int().min(1).max(12).default(2),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ entity: string }> }
) {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  const { entity } = await context.params;
  try {
    const body = await req.json();

    if (entity === "teachers") {
      const parsed = teacherSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Invalid teacher" }, { status: 400 });
      const [created] = await db.insert(teachers).values(parsed.data).returning();
      await logAudit({
        actorUserId: auth.user.userId,
        actorName: auth.user.displayName,
        actorRole: auth.user.role,
        action: "DICT_CREATE",
        entityType: "TEACHER",
        entityId: created.id,
        summary: `Добавлен преподаватель: ${created.shortName}`,
      });
      return NextResponse.json({ item: created }, { status: 201 });
    }

    if (entity === "groups") {
      const parsed = groupSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Invalid group" }, { status: 400 });
      const [created] = await db
        .insert(groups)
        .values({ ...parsed.data, name: parsed.data.code })
        .returning();
      await logAudit({
        actorUserId: auth.user.userId,
        actorName: auth.user.displayName,
        actorRole: auth.user.role,
        action: "DICT_CREATE",
        entityType: "GROUP",
        entityId: created.id,
        summary: `Добавлена группа: ${created.code}`,
      });
      return NextResponse.json({ item: created }, { status: 201 });
    }

    if (entity === "rooms") {
      const parsed = roomSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Invalid room" }, { status: 400 });
      const [created] = await db.insert(rooms).values(parsed.data).returning();
      await logAudit({
        actorUserId: auth.user.userId,
        actorName: auth.user.displayName,
        actorRole: auth.user.role,
        action: "DICT_CREATE",
        entityType: "ROOM",
        entityId: created.id,
        summary: `Добавлена аудитория: ${created.number}`,
      });
      return NextResponse.json({ item: created }, { status: 201 });
    }

    if (entity === "subjects") {
      const parsed = subjectSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Invalid subject" }, { status: 400 });
      const [created] = await db.insert(subjects).values(parsed.data).returning();
      await logAudit({
        actorUserId: auth.user.userId,
        actorName: auth.user.displayName,
        actorRole: auth.user.role,
        action: "DICT_CREATE",
        entityType: "SUBJECT",
        entityId: created.id,
        summary: `Добавлен предмет: ${created.nameRu}`,
      });
      return NextResponse.json({ item: created }, { status: 201 });
    }

    return NextResponse.json({ error: "Unknown entity" }, { status: 404 });
  } catch (err) {
    console.error("Dictionary create error:", err);
    return NextResponse.json({ error: "Failed to create item" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ entity: string }> }
) {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  const { entity } = await context.params;
  try {
    const { id } = (await req.json()) as { id?: number };
    if (!id || !Number.isInteger(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    let deletedRow: unknown = null;
    if (entity === "teachers") {
      [deletedRow] = await db.delete(teachers).where(eq(teachers.id, id)).returning();
    } else if (entity === "groups") {
      [deletedRow] = await db.delete(groups).where(eq(groups.id, id)).returning();
    } else if (entity === "rooms") {
      [deletedRow] = await db.delete(rooms).where(eq(rooms.id, id)).returning();
    } else if (entity === "subjects") {
      [deletedRow] = await db.delete(subjects).where(eq(subjects.id, id)).returning();
    } else {
      return NextResponse.json({ error: "Unknown entity" }, { status: 404 });
    }

    if (!deletedRow) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }

    await logAudit({
      actorUserId: auth.user.userId,
      actorName: auth.user.displayName,
      actorRole: auth.user.role,
      action: "DICT_DELETE",
      entityType: entity.toUpperCase(),
      entityId: id,
      summary: `Удалена запись #${id} из ${entity}`,
      diff: deletedRow,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Dictionary delete error:", err);
    return NextResponse.json(
      { error: "Cannot delete record because it is referenced in schedule" },
      { status: 409 }
    );
  }
}
