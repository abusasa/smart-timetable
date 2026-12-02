import type {
  EngineGroup,
  EngineLesson,
  EngineRoom,
  EngineSubject,
  EngineTeacher,
} from "@/lib/engine/conflicts";
import { calculateTeacherWorkloads } from "@/lib/engine/workload";

export interface SubstituteCandidateDTO {
  teacherId: number;
  shortName: string;
  department: string;
  sameDepartment: boolean;
  hoursPerWeek: number;
  recommendedRoomId: number;
  recommendedRoomNumber: string;
  recommendedRoomCapacity: number;
}

export function suggestSubstitutes(
  targetLessonId: number,
  allLessons: EngineLesson[],
  teachers: EngineTeacher[],
  rooms: EngineRoom[],
  groups: EngineGroup[],
  subjects: EngineSubject[]
): SubstituteCandidateDTO[] {
  const target = allLessons.find((l) => l.id === targetLessonId);
  if (!target) return [];

  const origTeacher = teachers.find((t) => t.id === target.teacherId);
  const group = groups.find((g) => g.id === target.groupId);
  const subject = subjects.find((s) => s.id === target.subjectId);
  const currentRoom = rooms.find((r) => r.id === target.roomId);

  const busyTeachers = new Set(
    allLessons
      .filter(
        (l) =>
          !l.isCancelled &&
          l.dayOfWeek === target.dayOfWeek &&
          l.timeSlotId === target.timeSlotId
      )
      .map((l) => l.teacherId)
  );

  const busyRooms = new Set(
    allLessons
      .filter(
        (l) =>
          !l.isCancelled &&
          l.id !== target.id &&
          l.dayOfWeek === target.dayOfWeek &&
          l.timeSlotId === target.timeSlotId
      )
      .map((l) => l.roomId)
  );

  // Choose best available room (keep current room if valid, otherwise pick compatible free room)
  let chosenRoom = currentRoom;
  if (
    !chosenRoom ||
    busyRooms.has(chosenRoom.id) ||
    (group && chosenRoom.capacity < group.studentCount)
  ) {
    const validRooms = rooms
      .filter(
        (r) =>
          !busyRooms.has(r.id) &&
          (!group || r.capacity >= group.studentCount)
      )
      .sort((a, b) => {
        const aTypeMatch = subject && a.type === subject.requiredRoomType ? 0 : 1;
        const bTypeMatch = subject && b.type === subject.requiredRoomType ? 0 : 1;
        if (aTypeMatch !== bTypeMatch) return aTypeMatch - bTypeMatch;
        return a.capacity - b.capacity;
      });
    chosenRoom = validRooms[0] || currentRoom;
  }

  if (!chosenRoom) return [];

  const workloads = calculateTeacherWorkloads(teachers, allLessons);
  const workloadMap = new Map(workloads.map((w) => [w.teacherId, w.hoursPerWeek]));

  return teachers
    .filter((t) => t.id !== target.teacherId && !busyTeachers.has(t.id))
    .map((t) => ({
      teacherId: t.id,
      shortName: t.shortName,
      department: t.department,
      sameDepartment: Boolean(origTeacher && t.department === origTeacher.department),
      hoursPerWeek: workloadMap.get(t.id) ?? 0,
      recommendedRoomId: chosenRoom!.id,
      recommendedRoomNumber: chosenRoom!.number,
      recommendedRoomCapacity: chosenRoom!.capacity,
    }))
    .sort((a, b) => {
      if (a.sameDepartment !== b.sameDepartment) {
        return a.sameDepartment ? -1 : 1;
      }
      return a.hoursPerWeek - b.hoursPerWeek;
    });
}
