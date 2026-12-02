import type { EngineLesson, EngineTeacher } from "@/lib/engine/conflicts";

export interface TeacherWorkloadDTO {
  teacherId: number;
  shortName: string;
  department: string;
  lessonsPerWeek: number;
  hoursPerWeek: number;
  byDay: Record<number, number>;
}

const ACADEMIC_HOURS_PER_LESSON = 2;

export function calculateTeacherWorkloads(
  teachers: EngineTeacher[],
  lessons: EngineLesson[]
): TeacherWorkloadDTO[] {
  return teachers.map((teacher) => {
    const own = lessons.filter(
      (l) => l.teacherId === teacher.id && !l.isCancelled
    );
    const byDay: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const l of own) {
      byDay[l.dayOfWeek] = (byDay[l.dayOfWeek] || 0) + 1;
    }
    return {
      teacherId: teacher.id,
      shortName: teacher.shortName,
      department: teacher.department,
      lessonsPerWeek: own.length,
      hoursPerWeek: own.length * ACADEMIC_HOURS_PER_LESSON,
      byDay,
    };
  });
}
