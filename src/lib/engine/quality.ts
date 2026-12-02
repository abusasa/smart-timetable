import {
  checkLessonConflicts,
  type EngineGroup,
  type EngineLesson,
  type EngineRoom,
  type EngineSubject,
  type EngineTeacher,
} from "@/lib/engine/conflicts";

export interface ScheduleGapItem {
  groupId: number;
  groupCode: string;
  dayOfWeek: number;
  emptySlotId: number;
  emptySlotNumber: number;
}

export interface QualityReportDTO {
  score: number; // 0..100
  conflictScore: number; // max 40
  roomScore: number; // max 25
  gapScore: number; // max 20
  balanceScore: number; // max 15
  hardConflictCount: number;
  roomMismatchCount: number;
  gapCount: number;
  gaps: ScheduleGapItem[];
}

export function calculateScheduleQuality(
  lessons: EngineLesson[],
  groups: EngineGroup[],
  rooms: EngineRoom[],
  subjects: EngineSubject[],
  teachers: EngineTeacher[],
  timeSlots: Array<{ id: number; shift: number; slotNumber: number; startTime: string; endTime: string }>
): QualityReportDTO {
  const active = lessons.filter((l) => !l.isCancelled);
  let hardConflicts = 0;
  let roomMismatches = 0;

  for (const l of active) {
    const res = checkLessonConflicts(
      l,
      active,
      groups,
      rooms,
      subjects,
      teachers,
      timeSlots,
      l.id
    );
    hardConflicts += res.conflicts.length;
    roomMismatches += res.warnings.length;
  }

  // Pair conflicts get counted twice (once from each lesson), normalize by /2
  const normalizedConflicts = Math.ceil(hardConflicts / 2);

  // Detect group gaps ("окна")
  const slotMap = new Map(timeSlots.map((s) => [s.id, s]));
  const gaps: ScheduleGapItem[] = [];

  for (const group of groups) {
    const shiftSlots = timeSlots
      .filter((s) => s.shift === group.shift)
      .sort((a, b) => a.slotNumber - b.slotNumber);

    for (let day = 1; day <= 5; day++) {
      const dayLessons = active.filter(
        (l) => l.groupId === group.id && l.dayOfWeek === day
      );
      if (dayLessons.length < 2) continue;
      const occupiedNumbers = new Set(
        dayLessons
          .map((l) => slotMap.get(l.timeSlotId)?.slotNumber)
          .filter((n): n is number => typeof n === "number")
      );
      const minSlot = Math.min(...occupiedNumbers);
      const maxSlot = Math.max(...occupiedNumbers);

      for (let sNum = minSlot + 1; sNum < maxSlot; sNum++) {
        if (!occupiedNumbers.has(sNum)) {
          const emptySlot = shiftSlots.find((s) => s.slotNumber === sNum);
          if (emptySlot) {
            gaps.push({
              groupId: group.id,
              groupCode: group.code,
              dayOfWeek: day,
              emptySlotId: emptySlot.id,
              emptySlotNumber: sNum,
            });
          }
        }
      }
    }
  }

  // Daily load balance: check max-min lessons per day across groups
  let balancePenalty = 0;
  for (const group of groups) {
    const counts = [1, 2, 3, 4, 5].map(
      (day) => active.filter((l) => l.groupId === group.id && l.dayOfWeek === day).length
    );
    const spread = Math.max(...counts) - Math.min(...counts);
    if (spread > 2) balancePenalty += 1;
  }

  const conflictScore = Math.max(0, 40 - normalizedConflicts * 10);
  const roomScore = Math.max(0, 25 - roomMismatches * 3);
  const gapScore = Math.max(0, 20 - gaps.length * 4);
  const balanceScore = Math.max(0, 15 - balancePenalty * 3);
  const score = Math.min(100, conflictScore + roomScore + gapScore + balanceScore);

  return {
    score,
    conflictScore,
    roomScore,
    gapScore,
    balanceScore,
    hardConflictCount: normalizedConflicts,
    roomMismatchCount: roomMismatches,
    gapCount: gaps.length,
    gaps,
  };
}
