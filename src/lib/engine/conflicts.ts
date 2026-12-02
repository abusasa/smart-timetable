import type { RoomType } from "@/types/schedule";

export interface ConflictCandidate {
  dayOfWeek: number;
  timeSlotId: number;
  groupId: number;
  subjectId: number;
  teacherId: number;
  roomId: number;
}

export interface EngineLesson {
  id: number;
  dayOfWeek: number;
  timeSlotId: number;
  groupId: number;
  subjectId: number;
  teacherId: number;
  roomId: number;
  isCancelled: boolean;
}

export interface EngineGroup {
  id: number;
  code: string;
  shift: number;
  studentCount: number;
}

export interface EngineRoom {
  id: number;
  number: string;
  type: RoomType;
  capacity: number;
}

export interface EngineSubject {
  id: number;
  code: string;
  nameRu: string;
  nameKz: string;
  requiredRoomType: RoomType;
}

export interface EngineTeacher {
  id: number;
  shortName: string;
  department: string;
}

export interface ConflictIssue {
  code:
    | "TEACHER_CONFLICT"
    | "GROUP_CONFLICT"
    | "ROOM_CONFLICT"
    | "CAPACITY_CONFLICT"
    | "ROOM_TYPE_MISMATCH"
    | "SHIFT_MISMATCH";
  messageRu: string;
  messageKz: string;
}

export interface ConflictCheckResult {
  hasHardConflict: boolean;
  conflicts: ConflictIssue[];
  warnings: ConflictIssue[];
}

export function checkLessonConflicts(
  candidate: ConflictCandidate,
  existingLessons: EngineLesson[],
  groups: EngineGroup[],
  rooms: EngineRoom[],
  subjects: EngineSubject[],
  teachers: EngineTeacher[],
  timeSlots: Array<{ id: number; shift: number; startTime: string; endTime: string }>,
  ignoreLessonId?: number
): ConflictCheckResult {
  const conflicts: ConflictIssue[] = [];
  const warnings: ConflictIssue[] = [];

  const group = groups.find((g) => g.id === candidate.groupId);
  const room = rooms.find((r) => r.id === candidate.roomId);
  const subject = subjects.find((s) => s.id === candidate.subjectId);
  const teacher = teachers.find((t) => t.id === candidate.teacherId);
  const slot = timeSlots.find((s) => s.id === candidate.timeSlotId);

  if (group && slot && group.shift !== slot.shift) {
    conflicts.push({
      code: "SHIFT_MISMATCH",
      messageRu: `Группа ${group.code} учится в ${group.shift}-ю смену, выбран слот ${slot.shift}-й смены.`,
      messageKz: `${group.code} тобы ${group.shift}-ауысымда оқиды, ${slot.shift}-ауысым уақыты таңдалды.`,
    });
  }

  for (const l of existingLessons) {
    if (l.isCancelled) continue;
    if (ignoreLessonId !== undefined && l.id === ignoreLessonId) continue;
    if (l.dayOfWeek !== candidate.dayOfWeek || l.timeSlotId !== candidate.timeSlotId) {
      continue;
    }

    const otherGroup = groups.find((g) => g.id === l.groupId);
    const otherTeacher = teachers.find((t) => t.id === l.teacherId);
    const otherRoom = rooms.find((r) => r.id === l.roomId);

    if (l.teacherId === candidate.teacherId) {
      conflicts.push({
        code: "TEACHER_CONFLICT",
        messageRu: `Накладка преподавателя: ${teacher?.shortName || l.teacherId} уже ведёт пару у группы ${otherGroup?.code || l.groupId} в это время.`,
        messageKz: `Оқытушы қайшылығы: ${teacher?.shortName || l.teacherId} осы уақытта ${otherGroup?.code || l.groupId} тобында сабақ өтеді.`,
      });
    }

    if (l.groupId === candidate.groupId) {
      conflicts.push({
        code: "GROUP_CONFLICT",
        messageRu: `Накладка группы: у ${group?.code || l.groupId} уже стоит пара (${otherTeacher?.shortName || ""}, ауд. ${otherRoom?.number || ""}).`,
        messageKz: `Топ қайшылығы: ${group?.code || l.groupId} тобында осы уақытта сабақ бар (${otherTeacher?.shortName || ""}, ауд. ${otherRoom?.number || ""}).`,
      });
    }

    if (l.roomId === candidate.roomId) {
      conflicts.push({
        code: "ROOM_CONFLICT",
        messageRu: `Накладка аудитории: ауд. ${room?.number || l.roomId} занята группой ${otherGroup?.code || l.groupId}.`,
        messageKz: `Аудитория қайшылығы: ${room?.number || l.roomId} ауд. ${otherGroup?.code || l.groupId} тобымен бос емес.`,
      });
    }
  }

  if (group && room && room.capacity < group.studentCount) {
    conflicts.push({
      code: "CAPACITY_CONFLICT",
      messageRu: `Нехватка мест: в группе ${group.code} ${group.studentCount} чел., а ауд. ${room.number} вмещает ${room.capacity} мест.`,
      messageKz: `Орын жеткіліксіз: ${group.code} тобында ${group.studentCount} студ., ал ${room.number} ауд. сыйымдылығы ${room.capacity} орын.`,
    });
  }

  if (room && subject && room.type !== subject.requiredRoomType) {
    warnings.push({
      code: "ROOM_TYPE_MISMATCH",
      messageRu: `Тип аудитории (${room.type}) отличается от рекомендованного для предмета (${subject.requiredRoomType}).`,
      messageKz: `Аудитория түрі (${room.type}) пәнге ұсынылған түрден (${subject.requiredRoomType}) өзгеше.`,
    });
  }

  return {
    hasHardConflict: conflicts.length > 0,
    conflicts,
    warnings,
  };
}
