import {
  checkLessonConflicts,
  type EngineGroup,
  type EngineLesson,
  type EngineRoom,
  type EngineSubject,
  type EngineTeacher,
} from "@/lib/engine/conflicts";
import {
  calculateScheduleQuality,
  type QualityReportDTO,
} from "@/lib/engine/quality";

export interface OptimizationMoveDTO {
  lessonId: number;
  groupCode: string;
  subjectRu: string;
  subjectKz: string;
  dayOfWeek: number;
  fromSlotId: number;
  fromSlotNumber: number;
  toSlotId: number;
  toSlotNumber: number;
  roomId: number;
  roomNumber: string;
}

export interface OptimizationPlanDTO {
  currentQuality: QualityReportDTO;
  projectedQuality: QualityReportDTO;
  moves: OptimizationMoveDTO[];
}

export function planGapOptimizations(
  lessons: EngineLesson[],
  groups: EngineGroup[],
  rooms: EngineRoom[],
  subjects: EngineSubject[],
  teachers: EngineTeacher[],
  timeSlots: Array<{ id: number; shift: number; slotNumber: number; startTime: string; endTime: string }>
): OptimizationPlanDTO {
  const currentQuality = calculateScheduleQuality(
    lessons,
    groups,
    rooms,
    subjects,
    teachers,
    timeSlots
  );

  const simulated = lessons.map((l) => ({ ...l }));
  const moves: OptimizationMoveDTO[] = [];
  const slotMap = new Map(timeSlots.map((s) => [s.id, s]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));

  for (const gap of currentQuality.gaps) {
    const groupLessonsOnDay = simulated
      .filter(
        (l) =>
          !l.isCancelled &&
          l.groupId === gap.groupId &&
          l.dayOfWeek === gap.dayOfWeek
      )
      .map((l) => ({
        lesson: l,
        slotNumber: slotMap.get(l.timeSlotId)?.slotNumber ?? 0,
      }))
      .filter((x) => x.slotNumber > gap.emptySlotNumber)
      .sort((a, b) => b.slotNumber - a.slotNumber);

    for (const candidateItem of groupLessonsOnDay) {
      const targetLesson = candidateItem.lesson;
      const subj = subjectMap.get(targetLesson.subjectId);
      const grp = groups.find((g) => g.id === gap.groupId);

      // Try current room first, then any compatible room
      const roomOrder = [
        rooms.find((r) => r.id === targetLesson.roomId),
        ...rooms.filter((r) => r.id !== targetLesson.roomId),
      ].filter((r): r is EngineRoom => Boolean(r));

      let placed = false;
      for (const rm of roomOrder) {
        const check = checkLessonConflicts(
          {
            dayOfWeek: targetLesson.dayOfWeek,
            timeSlotId: gap.emptySlotId,
            groupId: targetLesson.groupId,
            subjectId: targetLesson.subjectId,
            teacherId: targetLesson.teacherId,
            roomId: rm.id,
          },
          simulated,
          groups,
          rooms,
          subjects,
          teachers,
          timeSlots,
          targetLesson.id
        );

        if (!check.hasHardConflict && check.warnings.length === 0) {
          const originalSlotId = targetLesson.timeSlotId;
          targetLesson.timeSlotId = gap.emptySlotId;
          targetLesson.roomId = rm.id;
          moves.push({
            lessonId: targetLesson.id,
            groupCode: grp?.code || "",
            subjectRu: subj?.nameRu || "",
            subjectKz: subj?.nameKz || "",
            dayOfWeek: targetLesson.dayOfWeek,
            fromSlotId: originalSlotId,
            fromSlotNumber: candidateItem.slotNumber,
            toSlotId: gap.emptySlotId,
            toSlotNumber: gap.emptySlotNumber,
            roomId: rm.id,
            roomNumber: roomMap.get(rm.id)?.number || rm.number,
          });
          placed = true;
          break;
        }
      }
      if (placed) break;
    }
  }

  const projectedQuality = calculateScheduleQuality(
    simulated,
    groups,
    rooms,
    subjects,
    teachers,
    timeSlots
  );

  return {
    currentQuality,
    projectedQuality,
    moves,
  };
}
