import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { count } from "drizzle-orm";
import {
  teachers,
  users,
  groups,
  subjects,
  rooms,
  timeSlots,
  lessons,
  substitutions,
  substitutionRequests,
  auditLogs,
} from "./schema";
import { hashPassword } from "../lib/auth/password";

async function seed() {
  const { db } = await import("./index");
  const [{ value: existingLessons }] = await db
    .select({ value: count() })
    .from(lessons);

  if (existingLessons > 0) {
    console.log("Database already seeded, skipping.");
    return;
  }

  // Clean up any partial previous seed attempt
  await db.delete(auditLogs);
  await db.delete(substitutionRequests);
  await db.delete(substitutions);
  await db.delete(lessons);
  await db.delete(timeSlots);
  await db.delete(subjects);
  await db.delete(rooms);
  await db.delete(groups);
  await db.delete(users);
  await db.delete(teachers);

  console.log("Seeding Neon PostgreSQL with fictional demo data...");

  // 1. 12 fictional teachers
  const insertedTeachers = await db
    .insert(teachers)
    .values([
      { fullName: "Ахметов Серік Қанатұлы", shortName: "Ахметов С.К.", department: "Информационные технологии", maxHoursPerWeek: 24, email: "akhmetov@demo.edu.kz" },
      { fullName: "Нұрланова Айгерім Болатқызы", shortName: "Нұрланова А.Б.", department: "Информационные технологии", maxHoursPerWeek: 24, email: "nurlanova@demo.edu.kz" },
      { fullName: "Сериков Данияр Талғатұлы", shortName: "Сериков Д.Т.", department: "Базы данных и сети", maxHoursPerWeek: 22, email: "serikov@demo.edu.kz" },
      { fullName: "Омарова Гүлмира Маратқызы", shortName: "Омарова Г.М.", department: "Математика и моделирование", maxHoursPerWeek: 24, email: "omarova@demo.edu.kz" },
      { fullName: "Қасымов Ерлан Русланұлы", shortName: "Қасымов Е.Р.", department: "Базы данных и сети", maxHoursPerWeek: 24, email: "kasymov@demo.edu.kz" },
      { fullName: "Төлегенова Мадина Асқарқызы", shortName: "Төлегенова М.А.", department: "Гуманитарные дисциплины", maxHoursPerWeek: 20, email: "tolegenova@demo.edu.kz" },
      { fullName: "Исмаилов Бауыржан Нұрланұлы", shortName: "Исмаилов Б.Н.", department: "Кибербезопасность", maxHoursPerWeek: 22, email: "ismailov@demo.edu.kz" },
      { fullName: "Жұмабаева Лаура Сәбитқызы", shortName: "Жұмабаева Л.С.", department: "Информационные технологии", maxHoursPerWeek: 24, email: "zhumabaeva@demo.edu.kz" },
      { fullName: "Әлімов Тимур Қайратұлы", shortName: "Әлімов Т.Қ.", department: "Кибербезопасность", maxHoursPerWeek: 22, email: "alimov@demo.edu.kz" },
      { fullName: "Бекболатова Зарина Ермекқызы", shortName: "Бекболатова З.Е.", department: "Информационные технологии", maxHoursPerWeek: 24, email: "bekbolatova@demo.edu.kz" },
      { fullName: "Мұратов Арман Дәуренұлы", shortName: "Мұратов А.Д.", department: "Архитектура и аппаратура", maxHoursPerWeek: 20, email: "muratov@demo.edu.kz" },
      { fullName: "Сүлейменова Камила Олжасқызы", shortName: "Сүлейменова К.О.", department: "Гуманитарные дисциплины", maxHoursPerWeek: 20, email: "suleimenova@demo.edu.kz" },
    ])
    .returning();

  const teacherByShort = new Map(insertedTeachers.map((t) => [t.shortName, t]));

  // 2. Demo users (1 admin + 3 teachers)
  const insertedUsers = await db
    .insert(users)
    .values([
      {
        username: "admin",
        passwordHash: hashPassword("admin123"),
        role: "ADMIN",
        teacherId: null,
        displayName: "Администратор (демо)",
      },
      {
        username: "akhmetov",
        passwordHash: hashPassword("teacher123"),
        role: "TEACHER",
        teacherId: teacherByShort.get("Ахметов С.К.")!.id,
        displayName: "Ахметов С.К.",
      },
      {
        username: "nurlanova",
        passwordHash: hashPassword("teacher123"),
        role: "TEACHER",
        teacherId: teacherByShort.get("Нұрланова А.Б.")!.id,
        displayName: "Нұрланова А.Б.",
      },
      {
        username: "serikov",
        passwordHash: hashPassword("teacher123"),
        role: "TEACHER",
        teacherId: teacherByShort.get("Сериков Д.Т.")!.id,
        displayName: "Сериков Д.Т.",
      },
    ])
    .returning();

  const adminUser = insertedUsers[0];

  // 3. 7 fictional groups across 2 shifts
  const insertedGroups = await db
    .insert(groups)
    .values([
      { code: "ИТ-24-1", name: "ИТ-24-1", shift: 1, studentCount: 24, specialty: "Информационные системы" },
      { code: "ИТ-24-2", name: "ИТ-24-2", shift: 1, studentCount: 26, specialty: "Информационные системы" },
      { code: "КИБ-24-1", name: "КИБ-24-1", shift: 1, studentCount: 20, specialty: "Кибербезопасность" },
      { code: "ПО-25-1", name: "ПО-25-1", shift: 1, studentCount: 30, specialty: "Программное обеспечение" },
      { code: "ИТ-25-1", name: "ИТ-25-1", shift: 2, studentCount: 25, specialty: "Информационные системы" },
      { code: "ВТ-25-2", name: "ВТ-25-2", shift: 2, studentCount: 18, specialty: "Вычислительная техника" },
      { code: "СЕТ-24-1", name: "СЕТ-24-1", shift: 2, studentCount: 22, specialty: "Сетевые технологии" },
    ])
    .returning();

  const groupByCode = new Map(insertedGroups.map((g) => [g.code, g]));

  // 4. 9 rooms across all 4 types
  const insertedRooms = await db
    .insert(rooms)
    .values([
      { number: "101", name: "Аудитория 101", type: "SEMINAR", capacity: 32, building: "Корпус А" },
      { number: "102", name: "Аудитория 102", type: "SEMINAR", capacity: 28, building: "Корпус А" },
      { number: "201", name: "Комп. класс 201", type: "COMPUTER_LAB", capacity: 28, building: "Корпус Б" },
      { number: "202", name: "Комп. класс 202", type: "COMPUTER_LAB", capacity: 26, building: "Корпус Б" },
      { number: "205", name: "Лаборатория ОС 205", type: "LAB", capacity: 22, building: "Корпус Б" },
      { number: "301", name: "Комп. класс 301", type: "COMPUTER_LAB", capacity: 32, building: "Корпус Б" },
      { number: "304", name: "Сетевая лаборатория 304", type: "LAB", capacity: 26, building: "Корпус В" },
      { number: "305", name: "Лаборатория ИБ 305", type: "LAB", capacity: 24, building: "Корпус В" },
      { number: "401", name: "Лекционный зал 401", type: "LECTURE", capacity: 60, building: "Корпус А" },
    ])
    .returning();

  const roomByNum = new Map(insertedRooms.map((r) => [r.number, r]));

  // 5. 14 bilingual subjects
  const insertedSubjects = await db
    .insert(subjects)
    .values([
      { code: "ALG", nameRu: "Алгоритмы и структуры данных", nameKz: "Алгоритмдер және деректер құрылымдары", requiredRoomType: "COMPUTER_LAB", weeklyHours: 4 },
      { code: "WEB", nameRu: "Веб-программирование", nameKz: "Веб-бағдарламалау", requiredRoomType: "COMPUTER_LAB", weeklyHours: 4 },
      { code: "DB", nameRu: "Базы данных (PostgreSQL)", nameKz: "Деректер қоры (PostgreSQL)", requiredRoomType: "COMPUTER_LAB", weeklyHours: 4 },
      { code: "NET", nameRu: "Компьютерные сети", nameKz: "Компьютерлік желілер", requiredRoomType: "LAB", weeklyHours: 4 },
      { code: "LINUX", nameRu: "Операционные системы Linux", nameKz: "Linux операциялық жүйелері", requiredRoomType: "LAB", weeklyHours: 4 },
      { code: "KAZ", nameRu: "Казахский язык", nameKz: "Қазақ тілі", requiredRoomType: "SEMINAR", weeklyHours: 2 },
      { code: "SEC", nameRu: "Основы кибербезопасности", nameKz: "Киберқауіпсіздік негіздері", requiredRoomType: "LAB", weeklyHours: 4 },
      { code: "MATH", nameRu: "Математика для ИТ", nameKz: "АТ математикасы", requiredRoomType: "LECTURE", weeklyHours: 4 },
      { code: "TS", nameRu: "TypeScript и React", nameKz: "TypeScript және React", requiredRoomType: "COMPUTER_LAB", weeklyHours: 4 },
      { code: "ARCH", nameRu: "Архитектура ЭВМ", nameKz: "ЭЕМ архитектурасы", requiredRoomType: "LECTURE", weeklyHours: 2 },
      { code: "ENG", nameRu: "Английский язык (IT)", nameKz: "Ағылшын тілі (IT)", requiredRoomType: "SEMINAR", weeklyHours: 2 },
      { code: "PROJ", nameRu: "Проектный практикум", nameKz: "Жобалық практикум", requiredRoomType: "COMPUTER_LAB", weeklyHours: 2 },
      { code: "QA", nameRu: "Тестирование ПО", nameKz: "БҚ тестілеу", requiredRoomType: "COMPUTER_LAB", weeklyHours: 2 },
      { code: "INTRO", nameRu: "Введение в программирование", nameKz: "Бағдарламалауға кіріспе", requiredRoomType: "COMPUTER_LAB", weeklyHours: 4 },
    ])
    .returning();

  const subjectByCode = new Map(insertedSubjects.map((s) => [s.code, s]));

  // 6. Time slots (5 for Shift 1, 5 for Shift 2)
  const insertedSlots = await db
    .insert(timeSlots)
    .values([
      { shift: 1, slotNumber: 1, startTime: "08:30", endTime: "10:00" },
      { shift: 1, slotNumber: 2, startTime: "10:15", endTime: "11:45" },
      { shift: 1, slotNumber: 3, startTime: "12:00", endTime: "13:30" },
      { shift: 1, slotNumber: 4, startTime: "13:45", endTime: "15:15" },
      { shift: 1, slotNumber: 5, startTime: "15:30", endTime: "17:00" },
      { shift: 2, slotNumber: 1, startTime: "13:30", endTime: "15:00" },
      { shift: 2, slotNumber: 2, startTime: "15:15", endTime: "16:45" },
      { shift: 2, slotNumber: 3, startTime: "17:00", endTime: "18:30" },
      { shift: 2, slotNumber: 4, startTime: "18:45", endTime: "20:15" },
      { shift: 2, slotNumber: 5, startTime: "20:25", endTime: "21:55" },
    ])
    .returning();

  const slotKey = (shift: number, num: number) =>
    insertedSlots.find((s) => s.shift === shift && s.slotNumber === num)!;

  // 7. Conflict-free weekly lessons
  type LessonPlanItem = {
    day: number; // 1..5
    shift: number;
    slot: number;
    group: string;
    subject: string;
    teacher: string;
    room: string;
  };

  const plan: LessonPlanItem[] = [
    // --- Shift 1: ИТ-24-1 (24), ИТ-24-2 (26), КИБ-24-1 (20), ПО-25-1 (30) ---
    // Monday (1)
    { day: 1, shift: 1, slot: 1, group: "ИТ-24-1", subject: "ALG", teacher: "Ахметов С.К.", room: "301" },
    { day: 1, shift: 1, slot: 2, group: "ИТ-24-1", subject: "WEB", teacher: "Нұрланова А.Б.", room: "201" },
    { day: 1, shift: 1, slot: 3, group: "ИТ-24-1", subject: "DB", teacher: "Сериков Д.Т.", room: "202" },

    { day: 1, shift: 1, slot: 1, group: "ИТ-24-2", subject: "WEB", teacher: "Бекболатова З.Е.", room: "202" },
    { day: 1, shift: 1, slot: 2, group: "ИТ-24-2", subject: "DB", teacher: "Сериков Д.Т.", room: "202" },
    { day: 1, shift: 1, slot: 3, group: "ИТ-24-2", subject: "KAZ", teacher: "Төлегенова М.А.", room: "102" },

    { day: 1, shift: 1, slot: 1, group: "КИБ-24-1", subject: "SEC", teacher: "Исмаилов Б.Н.", room: "305" },
    { day: 1, shift: 1, slot: 2, group: "КИБ-24-1", subject: "NET", teacher: "Қасымов Е.Р.", room: "304" },

    { day: 1, shift: 1, slot: 1, group: "ПО-25-1", subject: "MATH", teacher: "Омарова Г.М.", room: "401" },
    { day: 1, shift: 1, slot: 2, group: "ПО-25-1", subject: "INTRO", teacher: "Жұмабаева Л.С.", room: "301" },

    // Tuesday (2)
    { day: 2, shift: 1, slot: 1, group: "ИТ-24-1", subject: "NET", teacher: "Қасымов Е.Р.", room: "304" },
    { day: 2, shift: 1, slot: 2, group: "ИТ-24-1", subject: "LINUX", teacher: "Әлімов Т.Қ.", room: "305" },
    { day: 2, shift: 1, slot: 3, group: "ИТ-24-1", subject: "KAZ", teacher: "Төлегенова М.А.", room: "101" },

    { day: 2, shift: 1, slot: 1, group: "ИТ-24-2", subject: "MATH", teacher: "Омарова Г.М.", room: "401" },
    { day: 2, shift: 1, slot: 2, group: "ИТ-24-2", subject: "ALG", teacher: "Ахметов С.К.", room: "201" },

    { day: 2, shift: 1, slot: 1, group: "КИБ-24-1", subject: "LINUX", teacher: "Әлімов Т.Қ.", room: "205" },
    { day: 2, shift: 1, slot: 2, group: "КИБ-24-1", subject: "ENG", teacher: "Сүлейменова К.О.", room: "102" },

    { day: 2, shift: 1, slot: 1, group: "ПО-25-1", subject: "KAZ", teacher: "Төлегенова М.А.", room: "101" },
    { day: 2, shift: 1, slot: 2, group: "ПО-25-1", subject: "WEB", teacher: "Бекболатова З.Е.", room: "301" },

    // Wednesday (3)
    { day: 3, shift: 1, slot: 1, group: "ИТ-24-1", subject: "SEC", teacher: "Исмаилов Б.Н.", room: "305" },
    { day: 3, shift: 1, slot: 2, group: "ИТ-24-1", subject: "MATH", teacher: "Омарова Г.М.", room: "401" },

    { day: 3, shift: 1, slot: 1, group: "ИТ-24-2", subject: "NET", teacher: "Қасымов Е.Р.", room: "304" },
    { day: 3, shift: 1, slot: 2, group: "ИТ-24-2", subject: "ENG", teacher: "Сүлейменова К.О.", room: "101" },

    { day: 3, shift: 1, slot: 1, group: "КИБ-24-1", subject: "ALG", teacher: "Ахметов С.К.", room: "201" },
    { day: 3, shift: 1, slot: 2, group: "КИБ-24-1", subject: "DB", teacher: "Сериков Д.Т.", room: "202" },

    { day: 3, shift: 1, slot: 1, group: "ПО-25-1", subject: "ARCH", teacher: "Мұратов А.Д.", room: "401" },
    { day: 3, shift: 1, slot: 2, group: "ПО-25-1", subject: "TS", teacher: "Нұрланова А.Б.", room: "301" },

    // Thursday (4)
    { day: 4, shift: 1, slot: 1, group: "ИТ-24-1", subject: "TS", teacher: "Нұрланова А.Б.", room: "201" },
    { day: 4, shift: 1, slot: 2, group: "ИТ-24-1", subject: "ARCH", teacher: "Мұратов А.Д.", room: "401" },

    { day: 4, shift: 1, slot: 1, group: "ИТ-24-2", subject: "LINUX", teacher: "Әлімов Т.Қ.", room: "304" },
    { day: 4, shift: 1, slot: 2, group: "ИТ-24-2", subject: "QA", teacher: "Жұмабаева Л.С.", room: "202" },

    { day: 4, shift: 1, slot: 1, group: "КИБ-24-1", subject: "SEC", teacher: "Исмаилов Б.Н.", room: "305" },
    { day: 4, shift: 1, slot: 3, group: "КИБ-24-1", subject: "MATH", teacher: "Омарова Г.М.", room: "401" },

    { day: 4, shift: 1, slot: 1, group: "ПО-25-1", subject: "ENG", teacher: "Сүлейменова К.О.", room: "101" },
    { day: 4, shift: 1, slot: 2, group: "ПО-25-1", subject: "INTRO", teacher: "Ахметов С.К.", room: "301" },

    // Friday (5)
    { day: 5, shift: 1, slot: 1, group: "ИТ-24-1", subject: "ENG", teacher: "Сүлейменова К.О.", room: "101" },
    { day: 5, shift: 1, slot: 2, group: "ИТ-24-1", subject: "PROJ", teacher: "Ахметов С.К.", room: "301" },

    { day: 5, shift: 1, slot: 1, group: "ИТ-24-2", subject: "TS", teacher: "Нұрланова А.Б.", room: "202" },
    { day: 5, shift: 1, slot: 2, group: "ИТ-24-2", subject: "SEC", teacher: "Исмаилов Б.Н.", room: "304" },

    { day: 5, shift: 1, slot: 1, group: "КИБ-24-1", subject: "KAZ", teacher: "Төлегенова М.А.", room: "102" },
    { day: 5, shift: 1, slot: 2, group: "КИБ-24-1", subject: "LINUX", teacher: "Әлімов Т.Қ.", room: "205" },

    { day: 5, shift: 1, slot: 1, group: "ПО-25-1", subject: "ALG", teacher: "Жұмабаева Л.С.", room: "301" },
    { day: 5, shift: 1, slot: 2, group: "ПО-25-1", subject: "DB", teacher: "Сериков Д.Т.", room: "301" }, // wait check slot 1 vs 2: slot 2 only ПО-25-1 uses 301? No, ИТ-24-1 uses 301 in slot 2! Let's fix room to 201 for ПО-25-1? Wait ПО-25-1 has 30 students! Let's move ИТ-24-1 PROJ to 201 (24<=28) and ПО-25-1 DB to 301 (30<=32)!

    // --- Shift 2: ИТ-25-1 (25), ВТ-25-2 (18), СЕТ-24-1 (22) ---
    // Monday (1)
    { day: 1, shift: 2, slot: 1, group: "ИТ-25-1", subject: "INTRO", teacher: "Жұмабаева Л.С.", room: "201" },
    { day: 1, shift: 2, slot: 2, group: "ИТ-25-1", subject: "MATH", teacher: "Омарова Г.М.", room: "401" },
    { day: 1, shift: 2, slot: 1, group: "ВТ-25-2", subject: "ARCH", teacher: "Мұратов А.Д.", room: "401" },
    { day: 1, shift: 2, slot: 2, group: "ВТ-25-2", subject: "INTRO", teacher: "Жұмабаева Л.С.", room: "202" },
    { day: 1, shift: 2, slot: 1, group: "СЕТ-24-1", subject: "NET", teacher: "Қасымов Е.Р.", room: "304" },
    { day: 1, shift: 2, slot: 2, group: "СЕТ-24-1", subject: "LINUX", teacher: "Әлімов Т.Қ.", room: "205" },

    // Tuesday (2)
    { day: 2, shift: 2, slot: 1, group: "ИТ-25-1", subject: "WEB", teacher: "Бекболатова З.Е.", room: "202" },
    { day: 2, shift: 2, slot: 2, group: "ИТ-25-1", subject: "KAZ", teacher: "Төлегенова М.А.", room: "101" },
    { day: 2, shift: 2, slot: 1, group: "ВТ-25-2", subject: "ENG", teacher: "Сүлейменова К.О.", room: "102" },
    { day: 2, shift: 2, slot: 2, group: "ВТ-25-2", subject: "DB", teacher: "Сериков Д.Т.", room: "201" },
    { day: 2, shift: 2, slot: 1, group: "СЕТ-24-1", subject: "SEC", teacher: "Исмаилов Б.Н.", room: "305" },
    { day: 2, shift: 2, slot: 2, group: "СЕТ-24-1", subject: "NET", teacher: "Қасымов Е.Р.", room: "304" },

    // Wednesday (3)
    { day: 3, shift: 2, slot: 1, group: "ИТ-25-1", subject: "LINUX", teacher: "Әлімов Т.Қ.", room: "304" },
    { day: 3, shift: 2, slot: 2, group: "ИТ-25-1", subject: "ENG", teacher: "Сүлейменова К.О.", room: "102" },
    { day: 3, shift: 2, slot: 1, group: "ВТ-25-2", subject: "QA", teacher: "Бекболатова З.Е.", room: "202" },
    { day: 3, shift: 2, slot: 2, group: "ВТ-25-2", subject: "KAZ", teacher: "Төлегенова М.А.", room: "101" },
    { day: 3, shift: 2, slot: 1, group: "СЕТ-24-1", subject: "DB", teacher: "Сериков Д.Т.", room: "201" },
    { day: 3, shift: 2, slot: 2, group: "СЕТ-24-1", subject: "SEC", teacher: "Исмаилов Б.Н.", room: "305" },

    // Thursday (4)
    { day: 4, shift: 2, slot: 1, group: "ИТ-25-1", subject: "TS", teacher: "Нұрланова А.Б.", room: "201" },
    { day: 4, shift: 2, slot: 2, group: "ИТ-25-1", subject: "DB", teacher: "Сериков Д.Т.", room: "202" },
    { day: 4, shift: 2, slot: 1, group: "ВТ-25-2", subject: "MATH", teacher: "Омарова Г.М.", room: "401" },
    { day: 4, shift: 2, slot: 1, group: "СЕТ-24-1", subject: "ARCH", teacher: "Мұратов А.Д.", room: "401" }, // wait same day/slot room 401! Let's move СЕТ-24-1 ARCH to slot 2!
    { day: 4, shift: 2, slot: 2, group: "СЕТ-24-1", subject: "PROJ", teacher: "Нұрланова А.Б.", room: "201" },

    // Friday (5)
    { day: 5, shift: 2, slot: 1, group: "ИТ-25-1", subject: "NET", teacher: "Қасымов Е.Р.", room: "304" },
    { day: 5, shift: 2, slot: 2, group: "ИТ-25-1", subject: "QA", teacher: "Жұмабаева Л.С.", room: "201" },
    { day: 5, shift: 2, slot: 1, group: "ВТ-25-2", subject: "LINUX", teacher: "Әлімов Т.Қ.", room: "205" },
    { day: 5, shift: 2, slot: 1, group: "СЕТ-24-1", subject: "PROJ", teacher: "Нұрланова А.Б.", room: "202" },
  ];

  // Fix the two spotted overlaps right before inserting:
  // 1) Friday Shift 1 Slot 2: ИТ-24-1 PROJ -> room 201 (so ПО-25-1 keeps 301)
  const friIt24 = plan.find((p) => p.day === 5 && p.shift === 1 && p.slot === 2 && p.group === "ИТ-24-1");
  if (friIt24) friIt24.room = "201";
  // 2) Thursday Shift 2: move ВТ-25-2 MATH to slot 2 so 401 isn't shared with СЕТ-24-1 ARCH in slot 1, and move СЕТ-24-1 ARCH to slot 1
  const thuVt25 = plan.find((p) => p.day === 4 && p.shift === 2 && p.slot === 1 && p.group === "ВТ-25-2");
  if (thuVt25) thuVt25.slot = 2;

  // Validate zero conflicts & capacity/type rules in seed
  const usedTeacher = new Set<string>();
  const usedRoom = new Set<string>();
  const usedGroup = new Set<string>();

  const lessonRows = plan.map((item) => {
    const slot = slotKey(item.shift, item.slot);
    const grp = groupByCode.get(item.group)!;
    const subj = subjectByCode.get(item.subject)!;
    const tchr = teacherByShort.get(item.teacher)!;
    const rm = roomByNum.get(item.room)!;

    const tKey = `${item.day}-${slot.id}-${tchr.id}`;
    const rKey = `${item.day}-${slot.id}-${rm.id}`;
    const gKey = `${item.day}-${slot.id}-${grp.id}`;

    if (usedTeacher.has(tKey)) throw new Error(`Seed conflict teacher: ${tKey}`);
    if (usedRoom.has(rKey)) throw new Error(`Seed conflict room: ${rKey}`);
    if (usedGroup.has(gKey)) throw new Error(`Seed conflict group: ${gKey}`);
    if (rm.capacity < grp.studentCount) throw new Error(`Seed capacity mismatch: ${grp.code} in ${rm.number}`);
    if (rm.type !== subj.requiredRoomType) throw new Error(`Seed room type mismatch: ${subj.code} in ${rm.number}`);

    usedTeacher.add(tKey);
    usedRoom.add(rKey);
    usedGroup.add(gKey);

    return {
      dayOfWeek: item.day,
      timeSlotId: slot.id,
      groupId: grp.id,
      subjectId: subj.id,
      teacherId: tchr.id,
      roomId: rm.id,
    };
  });

  const insertedLessons = await db.insert(lessons).values(lessonRows).returning();

  // 8. 2 active substitutions + 2 pending requests
  const subLesson1 = insertedLessons[1]; // Mon ИТ-24-1 WEB (Нұрланова -> Бекболатова or Жұмабаева)
  const subLesson2 = insertedLessons[10]; // Tue ИТ-24-1 NET
  const reqLesson1 = insertedLessons.find(
    (l) => l.dayOfWeek === 5 && l.groupId === groupByCode.get("ИТ-24-1")!.id && l.teacherId === teacherByShort.get("Ахметов С.К.")!.id
  )!;
  const reqLesson2 = insertedLessons.find(
    (l) => l.dayOfWeek === 1 && l.groupId === groupByCode.get("ИТ-24-2")!.id && l.teacherId === teacherByShort.get("Сериков Д.Т.")!.id
  )!;

  await db.insert(substitutions).values([
    {
      lessonId: subLesson1.id,
      date: "2026-12-07",
      originalTeacherId: subLesson1.teacherId,
      substituteTeacherId: teacherByShort.get("Жұмабаева Л.С.")!.id,
      originalRoomId: subLesson1.roomId,
      substituteRoomId: subLesson1.roomId,
      reason: "Участие в методической комиссии",
      status: "ACTIVE",
      createdByUserId: adminUser.id,
    },
    {
      lessonId: subLesson2.id,
      date: "2026-12-08",
      originalTeacherId: subLesson2.teacherId,
      substituteTeacherId: teacherByShort.get("Исмаилов Б.Н.")!.id,
      originalRoomId: subLesson2.roomId,
      substituteRoomId: roomByNum.get("305")!.id,
      reason: "Настройка серверной стойки",
      status: "ACTIVE",
      createdByUserId: adminUser.id,
    },
  ]);

  await db.insert(substitutionRequests).values([
    {
      lessonId: reqLesson1.id,
      teacherId: teacherByShort.get("Ахметов С.К.")!.id,
      date: "2026-12-04",
      reason: "Выезд со студентами на областную олимпиаду",
      status: "PENDING",
    },
    {
      lessonId: reqLesson2.id,
      teacherId: teacherByShort.get("Сериков Д.Т.")!.id,
      date: "2026-12-07",
      reason: "Повышение квалификации",
      status: "PENDING",
    },
  ]);

  await db.insert(auditLogs).values([
    {
      actorUserId: adminUser.id,
      actorName: adminUser.displayName,
      actorRole: "ADMIN",
      action: "SEED_INIT",
      entityType: "SYSTEM",
      entityId: null,
      summary: "Инициализирована демонстрационная база расписания (12 преподавателей, 7 групп, 9 аудиторий)",
      diffJson: null,
    },
  ]);

  console.log(`Seed complete: ${insertedTeachers.length} teachers, ${insertedGroups.length} groups, ${insertedRooms.length} rooms, ${insertedLessons.length} lessons.`);
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
