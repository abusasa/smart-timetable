import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";

export const teachers = pgTable("teachers", {
  id: serial("id").primaryKey(),
  fullName: text("full_name").notNull(),
  shortName: text("short_name").notNull(),
  department: text("department").notNull(),
  maxHoursPerWeek: integer("max_hours_per_week").notNull().default(24),
  email: text("email").notNull(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<"ADMIN" | "TEACHER">().notNull(),
  teacherId: integer("teacher_id").references(() => teachers.id, {
    onDelete: "set null",
  }),
  displayName: text("display_name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const groups = pgTable("groups", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  shift: integer("shift").notNull(), // 1 = morning, 2 = afternoon
  studentCount: integer("student_count").notNull(),
  specialty: text("specialty").notNull(),
});

export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  nameRu: text("name_ru").notNull(),
  nameKz: text("name_kz").notNull(),
  requiredRoomType: text("required_room_type")
    .$type<"LECTURE" | "COMPUTER_LAB" | "LAB" | "SEMINAR">()
    .notNull(),
  weeklyHours: integer("weekly_hours").notNull().default(2),
});

export const rooms = pgTable("rooms", {
  id: serial("id").primaryKey(),
  number: text("number").notNull().unique(),
  name: text("name").notNull(),
  type: text("type")
    .$type<"LECTURE" | "COMPUTER_LAB" | "LAB" | "SEMINAR">()
    .notNull(),
  capacity: integer("capacity").notNull(),
  building: text("building").notNull().default("Главный корпус"),
});

export const timeSlots = pgTable("time_slots", {
  id: serial("id").primaryKey(),
  shift: integer("shift").notNull(), // 1 or 2
  slotNumber: integer("slot_number").notNull(), // 1..5
  startTime: text("start_time").notNull(), // HH:MM
  endTime: text("end_time").notNull(), // HH:MM
});

export const lessons = pgTable("lessons", {
  id: serial("id").primaryKey(),
  dayOfWeek: integer("day_of_week").notNull(), // 1..5 (Mon..Fri)
  timeSlotId: integer("time_slot_id")
    .notNull()
    .references(() => timeSlots.id, { onDelete: "cascade" }),
  groupId: integer("group_id")
    .notNull()
    .references(() => groups.id, { onDelete: "cascade" }),
  subjectId: integer("subject_id")
    .notNull()
    .references(() => subjects.id, { onDelete: "cascade" }),
  teacherId: integer("teacher_id")
    .notNull()
    .references(() => teachers.id, { onDelete: "cascade" }),
  roomId: integer("room_id")
    .notNull()
    .references(() => rooms.id, { onDelete: "cascade" }),
  isCancelled: boolean("is_cancelled").notNull().default(false),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const substitutions = pgTable("substitutions", {
  id: serial("id").primaryKey(),
  lessonId: integer("lesson_id")
    .notNull()
    .references(() => lessons.id, { onDelete: "cascade" }),
  date: text("date").notNull(), // YYYY-MM-DD
  originalTeacherId: integer("original_teacher_id")
    .notNull()
    .references(() => teachers.id, { onDelete: "cascade" }),
  substituteTeacherId: integer("substitute_teacher_id")
    .notNull()
    .references(() => teachers.id, { onDelete: "cascade" }),
  originalRoomId: integer("original_room_id")
    .notNull()
    .references(() => rooms.id, { onDelete: "cascade" }),
  substituteRoomId: integer("substitute_room_id")
    .notNull()
    .references(() => rooms.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  status: text("status").$type<"ACTIVE" | "CANCELLED">().notNull().default("ACTIVE"),
  createdByUserId: integer("created_by_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const substitutionRequests = pgTable("substitution_requests", {
  id: serial("id").primaryKey(),
  lessonId: integer("lesson_id")
    .notNull()
    .references(() => lessons.id, { onDelete: "cascade" }),
  teacherId: integer("teacher_id")
    .notNull()
    .references(() => teachers.id, { onDelete: "cascade" }),
  date: text("date").notNull(), // YYYY-MM-DD
  reason: text("reason").notNull(),
  status: text("status")
    .$type<"PENDING" | "APPROVED" | "REJECTED">()
    .notNull()
    .default("PENDING"),
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  resolvedAt: timestamp("resolved_at"),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  actorUserId: integer("actor_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  actorName: text("actor_name").notNull(),
  actorRole: text("actor_role").notNull(),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id"),
  summary: text("summary").notNull(),
  diffJson: text("diff_json"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
