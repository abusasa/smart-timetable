import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  teachers,
  lessons,
  groups,
  subjects,
  rooms,
  timeSlots,
  substitutions,
  substitutionRequests,
} from "@/db/schema";
import { requireTeacher } from "@/lib/auth/guards";
import { calculateTeacherWorkloads } from "@/lib/engine/workload";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireTeacher();
  if ("errorResponse" in auth) return auth.errorResponse;
  const teacherId = auth.user.teacherId!;

  try {
    const [
      [teacher],
      allTeachers,
      allGroups,
      allSubjects,
      allRooms,
      allSlots,
      allLessons,
      activeSubs,
      myRequests,
    ] = await Promise.all([
      db.select().from(teachers).where(eq(teachers.id, teacherId)).limit(1),
      db.select().from(teachers),
      db.select().from(groups),
      db.select().from(subjects),
      db.select().from(rooms),
      db.select().from(timeSlots).orderBy(asc(timeSlots.slotNumber)),
      db.select().from(lessons),
      db.select().from(substitutions).where(eq(substitutions.status, "ACTIVE")),
      db
        .select()
        .from(substitutionRequests)
        .where(eq(substitutionRequests.teacherId, teacherId))
        .orderBy(desc(substitutionRequests.createdAt)),
    ]);

    if (!teacher) {
      return NextResponse.json({ error: "Teacher profile not found" }, { status: 404 });
    }

    const groupMap = new Map(allGroups.map((g) => [g.id, g]));
    const subjectMap = new Map(allSubjects.map((s) => [s.id, s]));
    const roomMap = new Map(allRooms.map((r) => [r.id, r]));
    const slotMap = new Map(allSlots.map((s) => [s.id, s]));
    const teacherMap = new Map(allTeachers.map((t) => [t.id, t]));
    const subByLesson = new Map(activeSubs.map((s) => [s.lessonId, s]));

    const myLessons = allLessons
      .filter((l) => l.teacherId === teacherId && !l.isCancelled)
      .map((l) => {
        const grp = groupMap.get(l.groupId);
        const subj = subjectMap.get(l.subjectId);
        const rm = roomMap.get(l.roomId);
        const slot = slotMap.get(l.timeSlotId);
        const sub = subByLesson.get(l.id);
        return {
          id: l.id,
          dayOfWeek: l.dayOfWeek,
          slotNumber: slot?.slotNumber ?? 1,
          startTime: slot?.startTime ?? "",
          endTime: slot?.endTime ?? "",
          groupCode: grp?.code ?? "",
          subjectRu: subj?.nameRu ?? "",
          subjectKz: subj?.nameKz ?? "",
          roomNumber: rm?.number ?? "",
          hasSubstitution: Boolean(sub),
          substituteTeacherShort: sub
            ? teacherMap.get(sub.substituteTeacherId)?.shortName
            : undefined,
        };
      })
      .sort((a, b) =>
        a.dayOfWeek !== b.dayOfWeek
          ? a.dayOfWeek - b.dayOfWeek
          : a.slotNumber - b.slotNumber
      );

    const workloads = calculateTeacherWorkloads([teacher], allLessons);
    const myWorkload = workloads[0] || {
      teacherId,
      shortName: teacher.shortName,
      department: teacher.department,
      lessonsPerWeek: 0,
      hoursPerWeek: 0,
      byDay: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    };

    const enrichedRequests = myRequests.map((r) => {
      const lesson = allLessons.find((l) => l.id === r.lessonId);
      const grp = lesson ? groupMap.get(lesson.groupId) : undefined;
      const subj = lesson ? subjectMap.get(lesson.subjectId) : undefined;
      const slot = lesson ? slotMap.get(lesson.timeSlotId) : undefined;
      return {
        id: r.id,
        lessonId: r.lessonId,
        dayOfWeek: lesson?.dayOfWeek ?? 1,
        startTime: slot?.startTime ?? "",
        endTime: slot?.endTime ?? "",
        groupCode: grp?.code ?? "",
        subjectRu: subj?.nameRu ?? "",
        subjectKz: subj?.nameKz ?? "",
        date: r.date,
        reason: r.reason,
        status: r.status,
        adminNote: r.adminNote,
        createdAt: r.createdAt,
      };
    });

    return NextResponse.json(
      {
        teacher,
        workload: myWorkload,
        lessons: myLessons,
        requests: enrichedRequests,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("Teacher dashboard error:", err);
    return NextResponse.json({ error: "Failed to load dashboard" }, { status: 500 });
  }
}
