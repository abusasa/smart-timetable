import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  groups,
  teachers,
  rooms,
  subjects,
  timeSlots,
  lessons,
  substitutions,
} from "@/db/schema";
import type { EnrichedLessonDTO, ScheduleApiResponse } from "@/types/schedule";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [
      allGroups,
      allTeachers,
      allRooms,
      allSubjects,
      allSlots,
      allLessons,
      activeSubs,
    ] = await Promise.all([
      db.select().from(groups).orderBy(asc(groups.shift), asc(groups.code)),
      db.select().from(teachers).orderBy(asc(teachers.shortName)),
      db.select().from(rooms).orderBy(asc(rooms.number)),
      db.select().from(subjects),
      db.select().from(timeSlots).orderBy(asc(timeSlots.shift), asc(timeSlots.slotNumber)),
      db.select().from(lessons),
      db.select().from(substitutions).where(eq(substitutions.status, "ACTIVE")),
    ]);

    const groupMap = new Map(allGroups.map((g) => [g.id, g]));
    const teacherMap = new Map(allTeachers.map((t) => [t.id, t]));
    const roomMap = new Map(allRooms.map((r) => [r.id, r]));
    const subjectMap = new Map(allSubjects.map((s) => [s.id, s]));
    const slotMap = new Map(allSlots.map((s) => [s.id, s]));
    const subByLesson = new Map(activeSubs.map((s) => [s.lessonId, s]));

    const enriched: EnrichedLessonDTO[] = [];

    for (const l of allLessons) {
      const grp = groupMap.get(l.groupId);
      const tchr = teacherMap.get(l.teacherId);
      const rm = roomMap.get(l.roomId);
      const subj = subjectMap.get(l.subjectId);
      const slot = slotMap.get(l.timeSlotId);
      if (!grp || !tchr || !rm || !subj || !slot) continue;

      const sub = subByLesson.get(l.id);
      const effectiveTeacher = sub ? teacherMap.get(sub.substituteTeacherId) || tchr : tchr;
      const effectiveRoom = sub ? roomMap.get(sub.substituteRoomId) || rm : rm;

      enriched.push({
        id: l.id,
        dayOfWeek: l.dayOfWeek,
        timeSlotId: slot.id,
        slotNumber: slot.slotNumber,
        shift: slot.shift,
        startTime: slot.startTime,
        endTime: slot.endTime,
        groupId: grp.id,
        groupCode: grp.code,
        subjectId: subj.id,
        subjectCode: subj.code,
        subjectRu: subj.nameRu,
        subjectKz: subj.nameKz,
        teacherId: effectiveTeacher.id,
        teacherShort: effectiveTeacher.shortName,
        teacherFull: effectiveTeacher.fullName,
        roomId: effectiveRoom.id,
        roomNumber: effectiveRoom.number,
        roomType: effectiveRoom.type,
        isCancelled: l.isCancelled,
        hasSubstitution: Boolean(sub),
        substitutionReason: sub?.reason,
        substitutionDate: sub?.date,
        originalTeacherShort: sub ? tchr.shortName : undefined,
        originalRoomNumber: sub ? rm.number : undefined,
      });
    }

    enriched.sort((a, b) => {
      if (a.dayOfWeek !== b.dayOfWeek) return a.dayOfWeek - b.dayOfWeek;
      return a.slotNumber - b.slotNumber;
    });

    const payload: ScheduleApiResponse = {
      updatedAt: new Date().toISOString(),
      groups: allGroups,
      teachers: allTeachers.map((t) => ({
        id: t.id,
        fullName: t.fullName,
        shortName: t.shortName,
        department: t.department,
        maxHoursPerWeek: t.maxHoursPerWeek,
      })),
      rooms: allRooms,
      timeSlots: allSlots,
      lessons: enriched,
    };

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err) {
    console.error("Failed to fetch schedule:", err);
    return NextResponse.json(
      { error: "Failed to load schedule from database" },
      { status: 500 }
    );
  }
}
