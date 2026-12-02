import * as XLSX from "xlsx";
import type { EnrichedLessonDTO } from "@/types/schedule";
import type { Locale } from "@/lib/i18n/dictionaries";
import { dictionaries } from "@/lib/i18n/dictionaries";

export function exportScheduleToExcel(
  title: string,
  lessons: EnrichedLessonDTO[],
  locale: Locale
) {
  const dict = dictionaries[locale];
  const dayMap = new Map<number, string>(dict.days.map((d) => [d.id, d.full]));

  const rows = lessons.map((l) => ({
    [locale === "kz" ? "Күн" : "День"]: dayMap.get(l.dayOfWeek) || String(l.dayOfWeek),
    [locale === "kz" ? "Уақыт" : "Время"]: `${l.startTime}-${l.endTime}`,
    [locale === "kz" ? "Топ" : "Группа"]: l.groupCode,
    [locale === "kz" ? "Пән" : "Предмет"]: locale === "kz" ? l.subjectKz : l.subjectRu,
    [locale === "kz" ? "Оқытушы" : "Преподаватель"]: l.teacherShort,
    [locale === "kz" ? "Аудитория" : "Аудитория"]: l.roomNumber,
    [locale === "kz" ? "Ескертпе" : "Статус"]: l.isCancelled
      ? dict.cancelledBadge
      : l.hasSubstitution
      ? `${dict.substitutionBadge} (${l.substitutionReason || ""})`
      : "",
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet["!cols"] = [
    { wch: 15 },
    { wch: 14 },
    { wch: 12 },
    { wch: 36 },
    { wch: 22 },
    { wch: 12 },
    { wch: 28 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Schedule");
  const safeName = title.replace(/[^a-zA-Z0-9а-яА-ЯәіңғүұқөһӘІҢҒҮҰҚӨҺ_-]/g, "_");
  XLSX.writeFile(workbook, `smart-timetable-${safeName}.xlsx`);
}
