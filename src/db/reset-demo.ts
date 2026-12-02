import { count } from "drizzle-orm";
import { db } from "./index";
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

export async function seedOrResetDemoData(options: { force: boolean }) {
  if (!options.force) {
    const [{ value: existingLessons }] = await db
      .select({ value: count() })
      .from(lessons);

    if (existingLessons > 0) {
      return { skipped: true, teachers: 0, groups: 0, rooms: 0, lessons: existingLessons, adminUser: null };
    }
  }

  // Clean existing rows safely in FK dependency order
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

  type LessonPlanItem = {
    day: number;
    shift: number;
    slot: number;
    group: string;
    subject: string;
    teacher: string;
    room: string;
  };

  const plan: LessonPlanItem[] = [
    // Shift 1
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

    { day: 2, shift: 1, slot: 1, group: "ИТ-24-1", subject: "NET", teacher: "Қасымов Е.Р.", room: "304" },
    { day: 2, shift: 1, slot: 2, group: "ИТ-24-1", subject: "LINUX", teacher: "Әлімов Т.Қ.", room: "305" },
    { day: 2, shift: 1, slot: 3, group: "ИТ-24-1", subject: "KAZ", teacher: "Төлегенова М.А.", room: "101" },
    { day: 2, shift: 1, slot: 1, group: "ИТ-24-2", subject: "MATH", teacher: "Омарова Г.М.", room: "401" },
    { day: 2, shift: 1, slot: 2, group: "ИТ-24-2", subject: "ALG", teacher: "Ахметов С.К.", room: "201" },
    { day: 2, shift: 1, slot: 1, group: "КИБ-24-1", subject: "LINUX", teacher: "Әлімов Т.Қ.", room: "205" },
    { day: 2, shift: 1, slot: 2, group: "КИБ-24-1", subject: "ENG", teacher: "Сүлейменова К.О.", room: "102" },
    { day: 2, shift: 1, slot: 1, group: "ПО-25-1", subject: "KAZ", teacher: "Төлегенова М.А.", room: "101" },
    { day: 2, shift: 1, slot: 2, group: "ПО-25-1", subject: "WEB", teacher: "Бекболатова З.Е.", room: "301" },

    { day: 3, shift: 1, slot: 1, group: "ИТ-24-1", subject: "SEC", teacher: "Исмаилов Б.Н.", room: "305" },
    { day: 3, shift: 1, slot: 2, group: "ИТ-24-1", subject: "MATH", teacher: "Омарова Г.М.", room: "401" },
    { day: 3, shift: 1, slot: 1, group: "ИТ-24-2", subject: "NET", teacher: "Қасымов Е.Р.", room: "304" },
    { day: 3, shift: 1, slot: 2, group: "ИТ-24-2", subject: "ENG", teacher: "Сүлейменова К.О.", room: "101" },
    { day: 3, shift: 1, slot: 1, group: "КИБ-24-1", subject: "ALG", teacher: "Ахметов С.К.", room: "201" },
    { day: 3, shift: 1, slot: 2, group: "КИБ-24-1", subject: "DB", teacher: "Сериков Д.Т.", room: "202" },
    { day: 3, shift: 1, slot: 1, group: "ПО-25-1", subject: "ARCH", teacher: "Мұратов А.Д.", room: "401" },
    { day: 3, shift: 1, slot: 2, group: "ПО-25-1", subject: "TS", teacher: "Нұрланова А.Б.", room: "301" },

    { day: 4, shift: 1, slot: 1, group: "ИТ-24-1", subject: "TS", teacher: "Нұрланова А.Б.", room: "201" },
    { day: 4, shift: 1, slot: 2, group: "ИТ-24-1", subject: "ARCH", teacher: "Мұратов А.Д.", room: "401" },
    { day: 4, shift: 1, slot: 1, group: "ИТ-24-2", subject: "LINUX", teacher: "Әлімов Т.Қ.", room: "304" },
    { day: 4, shift: 1, slot: 2, group: "ИТ-24-2", subject: "QA", teacher: "Жұмабаева Л.С.", room: "202" },
    { day: 4, shift: 1, slot: 1, group: "КИБ-24-1", subject: "SEC", teacher: "Исмаилов Б.Н.", room: "305" },
    { day: 4, shift: 1, slot: 3, group: "КИБ-24-1", subject: "MATH", teacher: "Омарова Г.М.", room: "401" },
    { day: 4, shift: 1, slot: 1, group: "ПО-25-1", subject: "ENG", teacher: "Сүлейменова К.О.", room: "101" },
    { day: 4, shift: 1, slot: 2, group: "ПО-25-1", subject: "INTRO", teacher: "Ахметов С.К.", room: "301" },

    { day: 5, shift: 1, slot: 1, group: "ИТ-24-1", subject: "ENG", teacher: "Сүлейменова К.О.", room: "101" },
    { day: 5, shift: 1, slot: 2, group: "ИТ-24-1", subject: "PROJ", teacher: "Ахметов С.К.", room: "201" },
    { day: 5, shift: 1, slot: 1, group: "ИТ-24-2", subject: "TS", teacher: "Нұрланова А.Б.", room: "202" },
    { day: 5, shift: 1, slot: 2, group: "ИТ-24-2", subject: "SEC", teacher: "Исмаилов Б.Н.", room: "304" },
    { day: 5, shift: 1, slot: 1, group: "КИБ-24-1", subject: "KAZ", teacher: "Төлегенова М.А.", room: "102" },
    { day: 5, shift: 1, slot: 2, group: "КИБ-24-1", subject: "LINUX", teacher: "Әлімов Т.Қ.", room: "205" },
    { day: 5, shift: 1, slot: 1, group: "ПО-25-1", subject: "ALG", teacher: "Жұмабаева Л.С.", room: "301" },
    { day: 5, shift: 1, slot: 2, group: "ПО-25-1", subject: "DB", teacher: "Сериков Д.Т.", room: "301" },

    // Shift 2
    { day: 1, shift: 2, slot: 1, group: "ИТ-25-1", subject: "INTRO", teacher: "Жұмабаева Л.С.", room: "201" },
    { day: 1, shift: 2, slot: 2, group: "ИТ-25-1", subject: "MATH", teacher: "Омарова Г.М.", room: "401" },
    { day: 1, shift: 2, slot: 1, group: "ВТ-25-2", subject: "ARCH", teacher: "Мұратов А.Д.", room: "401" },
    { day: 1, shift: 2, slot: 2, group: "ВТ-25-2", subject: "INTRO", teacher: "Жұмабаева Л.С.", room: "202" },
    { day: 1, shift: 2, slot: 1, group: "СЕТ-24-1", subject: "NET", teacher: "Қасымов Е.Р.", room: "304" },
    { day: 1, shift: 2, slot: 2, group: "СЕТ-24-1", subject: "LINUX", teacher: "Әлімов Т.Қ.", room: "205" },

    { day: 2, shift: 2, slot: 1, group: "ИТ-25-1", subject: "WEB", teacher: "Бекболатова З.Е.", room: "202" },
    { day: 2, shift: 2, slot: 2, group: "ИТ-25-1", subject: "KAZ", teacher: "Төлегенова М.А.", room: "101" },
    { day: 2, shift: 2, slot: 1, group: "ВТ-25-2", subject: "ENG", teacher: "Сүлейменова К.О.", room: "102" },
    { day: 2, shift: 2, slot: 2, group: "ВТ-25-2", subject: "DB", teacher: "Сериков Д.Т.", room: "201" },
    { day: 2, shift: 2, slot: 1, group: "СЕТ-24-1", subject: "SEC", teacher: "Исмаилов Б.Н.", room: "305" },
    { day: 2, shift: 2, slot: 2, group: "СЕТ-24-1", subject: "NET", teacher: "Қасымов Е.Р.", room: "304" },

    { day: 3, shift: 2, slot: 1, group: "ИТ-25-1", subject: "LINUX", teacher: "Әлімов Т.Қ.", room: "304" },
    { day: 3, shift: 2, slot: 2, group: "ИТ-25-1", subject: "ENG", teacher: "Сүлейменова К.О.", room: "102" },
    { day: 3, shift: 2, slot: 1, group: "ВТ-25-2", subject: "QA", teacher: "Бекболатова З.Е.", room: "202" },
    { day: 3, shift: 2, slot: 2, group: "ВТ-25-2", subject: "KAZ", teacher: "Төлегенова М.А.", room: "101" },
    { day: 3, shift: 2, slot: 1, group: "СЕТ-24-1", subject: "DB", teacher: "Сериков Д.Т.", room: "201" },
    { day: 3, shift: 2, slot: 2, group: "СЕТ-24-1", subject: "SEC", teacher: "Исмаилов Б.Н.", room: "305" },

    { day: 4, shift: 2, slot: 1, group: "ИТ-25-1", subject: "TS", teacher: "Нұрланова А.Б.", room: "201" },
    { day: 4, shift: 2, slot: 2, group: "ИТ-25-1", subject: "DB", teacher: "Сериков Д.Т.", room: "202" },
    { day: 4, shift: 2, slot: 2, group: "ВТ-25-2", subject: "MATH", teacher: "Омарова Г.М.", room: "401" },
    { day: 4, shift: 2, slot: 1, group: "СЕТ-24-1", subject: "ARCH", teacher: "Мұратов А.Д.", room: "401" },
    { day: 4, shift: 2, slot: 2, group: "СЕТ-24-1", subject: "PROJ", teacher: "Нұрланова А.Б.", room: "201" },

    { day: 5, shift: 2, slot: 1, group: "ИТ-25-1", subject: "NET", teacher: "Қасымов Е.Р.", room: "304" },
    { day: 5, shift: 2, slot: 2, group: "ИТ-25-1", subject: "QA", teacher: "Жұмабаева Л.С.", room: "201" },
    { day: 5, shift: 2, slot: 1, group: "ВТ-25-2", subject: "LINUX", teacher: "Әлімов Т.Қ.", room: "205" },
    { day: 5, shift: 2, slot: 1, group: "СЕТ-24-1", subject: "PROJ", teacher: "Нұрланова А.Б.", room: "202" },
  ];

  const lessonRows = plan.map((item) => {
    const slot = slotKey(item.shift, item.slot);
    const grp = groupByCode.get(item.group)!;
    const subj = subjectByCode.get(item.subject)!;
    const tchr = teacherByShort.get(item.teacher)!;
    const rm = roomByNum.get(item.room)!;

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

  const subLesson1 = insertedLessons[1];
  const subLesson2 = insertedLessons[10];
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
      action: options.force ? "DEMO_RESET" : "SEED_INIT",
      entityType: "SYSTEM",
      entityId: null,
      summary: options.force
        ? "Демо-база восстановлена до исходного состояния (12 преподавателей, 7 групп, 9 аудиторий, 70 пар)"
        : "Инициализирована демонстрационная база расписания (12 преподавателей, 7 групп, 9 аудиторий)",
      diffJson: null,
    },
  ]);

  return {
    skipped: false,
    teachers: insertedTeachers.length,
    groups: insertedGroups.length,
    rooms: insertedRooms.length,
    lessons: insertedLessons.length,
    adminUser,
  };
}
