export type ViewMode = "group" | "teacher" | "room";

export type RoomType = "LECTURE" | "COMPUTER_LAB" | "LAB" | "SEMINAR";

export interface GroupDTO {
  id: number;
  code: string;
  name: string;
  shift: number;
  studentCount: number;
  specialty: string;
}

export interface TeacherDTO {
  id: number;
  fullName: string;
  shortName: string;
  department: string;
  maxHoursPerWeek: number;
}

export interface RoomDTO {
  id: number;
  number: string;
  name: string;
  type: RoomType;
  capacity: number;
  building: string;
}

export interface TimeSlotDTO {
  id: number;
  shift: number;
  slotNumber: number;
  startTime: string;
  endTime: string;
}

export interface EnrichedLessonDTO {
  id: number;
  dayOfWeek: number; // 1..5
  timeSlotId: number;
  slotNumber: number;
  shift: number;
  startTime: string;
  endTime: string;
  groupId: number;
  groupCode: string;
  subjectId: number;
  subjectCode: string;
  subjectRu: string;
  subjectKz: string;
  teacherId: number;
  teacherShort: string;
  teacherFull: string;
  roomId: number;
  roomNumber: string;
  roomType: RoomType;
  isCancelled: boolean;
  hasSubstitution: boolean;
  substitutionReason?: string;
  substitutionDate?: string;
  originalTeacherShort?: string;
  originalRoomNumber?: string;
}

export interface ScheduleApiResponse {
  updatedAt: string;
  groups: GroupDTO[];
  teachers: TeacherDTO[];
  rooms: RoomDTO[];
  timeSlots: TimeSlotDTO[];
  lessons: EnrichedLessonDTO[];
}
