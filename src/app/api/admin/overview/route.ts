import { NextResponse } from "next/server";
import { asc, desc } from "drizzle-orm";
import { db } from "@/db";
import {
  teachers,
  groups,
  subjects,
  rooms,
  timeSlots,
  lessons,
  substitutions,
  substitutionRequests,
  auditLogs,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth/guards";
import { calculateTeacherWorkloads } from "@/lib/engine/workload";
import { calculateScheduleQuality } from "@/lib/engine/quality";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  try {
    const [
      allTeachers,
      allGroups,
      allSubjects,
      allRooms,
      allSlots,
      allLessons,
      allSubs,
      allRequests,
      recentLogs,
    ] = await Promise.all([
      db.select().from(teachers).orderBy(asc(teachers.shortName)),
      db.select().from(groups).orderBy(asc(groups.shift), asc(groups.code)),
      db.select().from(subjects).orderBy(asc(subjects.nameRu)),
      db.select().from(rooms).orderBy(asc(rooms.number)),
      db
        .select()
        .from(timeSlots)
        .orderBy(asc(timeSlots.shift), asc(timeSlots.slotNumber)),
      db.select().from(lessons),
      db.select().from(substitutions).orderBy(desc(substitutions.createdAt)),
      db
        .select()
        .from(substitutionRequests)
        .orderBy(desc(substitutionRequests.createdAt)),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(50),
    ]);

    const workloads = calculateTeacherWorkloads(allTeachers, allLessons);
    const quality = calculateScheduleQuality(
      allLessons,
      allGroups,
      allRooms,
      allSubjects,
      allTeachers,
      allSlots
    );

    const groupMap = new Map(allGroups.map((g) => [g.id, g]));
    const teacherMap = new Map(allTeachers.map((t) => [t.id, t]));
    const roomMap = new Map(allRooms.map((r) => [r.id, r]));
    const subjectMap = new Map(allSubjects.map((s) => [s.id, s]));
    const slotMap = new Map(allSlots.map((s) => [s.id, s]));
    const activeSubByLesson = new Map(
      allSubs.filter((s) => s.status === "ACTIVE").map((s) => [s.lessonId, s])
    );

    const enrichedLessons = allLessons
      .map((l) => {
        const grp = groupMap.get(l.groupId);
        const sub = activeSubByLesson.get(l.id);
        const tchr = sub
          ? teacherMap.get(sub.substituteTeacherId) || teacherMap.get(l.teacherId)
          : teacherMap.get(l.teacherId);
        const rm = sub
          ? roomMap.get(sub.substituteRoomId) || roomMap.get(l.roomId)
          : roomMap.get(l.roomId);
        const subj = subjectMap.get(l.subjectId);
        const slot = slotMap.get(l.timeSlotId);
        return {
          ...l,
          groupCode: grp?.code ?? "",
          teacherShort: tchr?.shortName ?? "",
          roomNumber: rm?.number ?? "",
          roomType: rm?.type ?? "LECTURE",
          subjectRu: subj?.nameRu ?? "",
          subjectKz: subj?.nameKz ?? "",
          slotNumber: slot?.slotNumber ?? 1,
          startTime: slot?.startTime ?? "",
          endTime: slot?.endTime ?? "",
          shift: slot?.shift ?? 1,
          hasSubstitution: Boolean(sub),
          substitutionReason: sub?.reason,
        };
      })
      .sort((a, b) =>
        a.dayOfWeek !== b.dayOfWeek
          ? a.dayOfWeek - b.dayOfWeek
          : a.slotNumber - b.slotNumber
      );

    const enrichedRequests = allRequests.map((r) => {
      const l = allLessons.find((x) => x.id === r.lessonId);
      return {
        ...r,
        teacherShort: teacherMap.get(r.teacherId)?.shortName ?? "",
        groupCode: l ? groupMap.get(l.groupId)?.code ?? "" : "",
        subjectRu: l ? subjectMap.get(l.subjectId)?.nameRu ?? "" : "",
        subjectKz: l ? subjectMap.get(l.subjectId)?.nameKz ?? "" : "",
        dayOfWeek: l?.dayOfWeek ?? 1,
        startTime: l ? slotMap.get(l.timeSlotId)?.startTime ?? "" : "",
        endTime: l ? slotMap.get(l.timeSlotId)?.endTime ?? "" : "",
      };
    });

    const enrichedSubs = allSubs.map((s) => {
      const l = allLessons.find((x) => x.id === s.lessonId);
      return {
        ...s,
        groupCode: l ? groupMap.get(l.groupId)?.code ?? "" : "",
        subjectRu: l ? subjectMap.get(l.subjectId)?.nameRu ?? "" : "",
        subjectKz: l ? subjectMap.get(l.subjectId)?.nameKz ?? "" : "",
        dayOfWeek: l?.dayOfWeek ?? 1,
        startTime: l ? slotMap.get(l.timeSlotId)?.startTime ?? "" : "",
        originalTeacherShort:
          teacherMap.get(s.originalTeacherId)?.shortName ?? "",
        substituteTeacherShort:
          teacherMap.get(s.substituteTeacherId)?.shortName ?? "",
        substituteRoomNumber: roomMap.get(s.substituteRoomId)?.number ?? "",
      };
    });

    return NextResponse.json(
      {
        teachers: allTeachers,
        groups: allGroups,
        subjects: allSubjects,
        rooms: allRooms,
        timeSlots: allSlots,
        lessons: enrichedLessons,
        substitutions: enrichedSubs,
        substitutionRequests: enrichedRequests,
        workloads,
        quality,
        auditLogs: recentLogs,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("Admin overview error:", err);
    return NextResponse.json(
      { error: "Failed to load admin overview" },
      { status: 500 }
    );
  }
}
