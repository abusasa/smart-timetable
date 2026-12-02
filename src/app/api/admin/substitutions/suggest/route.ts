import { NextResponse } from "next/server";
import { db } from "@/db";
import { groups, lessons, rooms, subjects, teachers } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/guards";
import { suggestSubstitutes } from "@/lib/engine/smart-substitute";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  const url = new URL(req.url);
  const lessonId = Number(url.searchParams.get("lessonId"));
  if (!Number.isInteger(lessonId) || lessonId <= 0) {
    return NextResponse.json({ error: "Invalid lessonId" }, { status: 400 });
  }

  try {
    const [allLessons, allTeachers, allRooms, allGroups, allSubjects] =
      await Promise.all([
        db.select().from(lessons),
        db.select().from(teachers),
        db.select().from(rooms),
        db.select().from(groups),
        db.select().from(subjects),
      ]);

    const candidates = suggestSubstitutes(
      lessonId,
      allLessons,
      allTeachers,
      allRooms,
      allGroups,
      allSubjects
    );

    return NextResponse.json({ candidates });
  } catch (err) {
    console.error("Suggest substitutes error:", err);
    return NextResponse.json({ error: "Failed to suggest substitutes" }, { status: 500 });
  }
}
