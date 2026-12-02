import { jsPDF } from "jspdf";
import type { EnrichedLessonDTO } from "@/types/schedule";
import type { Locale } from "@/lib/i18n/dictionaries";
import { dictionaries } from "@/lib/i18n/dictionaries";

/**
 * Renders the schedule onto a high-DPI HTML5 canvas using native Unicode system fonts
 * so Kazakh and Cyrillic glyphs (Ә, І, Ң, Ғ, Ү, Ұ, Қ, Ө, Һ) never render garbled in jsPDF.
 */
export function exportScheduleToPdf(
  title: string,
  lessons: EnrichedLessonDTO[],
  locale: Locale
) {
  const dict = dictionaries[locale];
  const dayMap = new Map<number, string>(dict.days.map((d) => [d.id, d.full]));

  const width = 1240;
  const rowHeight = 46;
  const headerHeight = 120;
  const tableHeaderHeight = 42;
  const padding = 48;
  const rows = lessons.length > 0 ? lessons : [];
  const totalHeight = Math.max(
    600,
    headerHeight + tableHeaderHeight + Math.max(1, rows.length) * rowHeight + 80
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = totalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // White background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, totalHeight);

  // Header
  ctx.fillStyle = "#09090b";
  ctx.font = "bold 28px 'Segoe UI', Inter, Arial, sans-serif";
  ctx.fillText(`Smart Timetable - ${title}`, padding, 58);

  ctx.fillStyle = "#71717a";
  ctx.font = "16px 'Segoe UI', Inter, Arial, sans-serif";
  const dateStr = new Date().toLocaleDateString(locale === "kz" ? "kk-KZ" : "ru-RU");
  ctx.fillText(
    `${dict.footerText} (${dateStr})`,
    padding,
    90
  );

  // Table header
  const colX = [padding, padding + 140, padding + 280, padding + 390, padding + 780, padding + 980];
  const tableTop = headerHeight;

  ctx.fillStyle = "#f4f4f5";
  ctx.fillRect(padding, tableTop, width - padding * 2, tableHeaderHeight);
  ctx.strokeStyle = "#e4e4e7";
  ctx.lineWidth = 1;
  ctx.strokeRect(padding, tableTop, width - padding * 2, tableHeaderHeight);

  ctx.fillStyle = "#52525b";
  ctx.font = "600 15px 'Segoe UI', Inter, Arial, sans-serif";
  const headers =
    locale === "kz"
      ? ["Күн", "Уақыт", "Топ", "Пән", "Оқытушы", "Ауд."]
      : ["День", "Время", "Группа", "Предмет", "Преподаватель", "Ауд."];
  headers.forEach((h, i) => {
    ctx.fillText(h, colX[i] + 10, tableTop + 26);
  });

  if (rows.length === 0) {
    ctx.fillStyle = "#71717a";
    ctx.font = "16px 'Segoe UI', Inter, Arial, sans-serif";
    ctx.fillText(dict.emptyDay, padding + 10, tableTop + tableHeaderHeight + 32);
  } else {
    rows.forEach((l, idx) => {
      const y = tableTop + tableHeaderHeight + idx * rowHeight;
      ctx.fillStyle = idx % 2 === 1 ? "#fafafa" : "#ffffff";
      ctx.fillRect(padding, y, width - padding * 2, rowHeight);

      ctx.strokeStyle = "#e4e4e7";
      ctx.beginPath();
      ctx.moveTo(padding, y + rowHeight);
      ctx.lineTo(width - padding, y + rowHeight);
      ctx.stroke();

      ctx.fillStyle = "#09090b";
      ctx.font = "15px 'Segoe UI', Inter, Arial, sans-serif";

      const dayText = dayMap.get(l.dayOfWeek) || "";
      const timeText = `${l.startTime}-${l.endTime}`;
      const subjRaw = locale === "kz" ? l.subjectKz : l.subjectRu;
      const subjText = l.hasSubstitution
        ? `[${dict.substitutionBadge}] ${subjRaw}`
        : subjRaw;
      const truncatedSubj =
        subjText.length > 36 ? subjText.slice(0, 34) + "..." : subjText;

      ctx.fillText(dayText, colX[0] + 10, y + 28);
      ctx.fillText(timeText, colX[1] + 10, y + 28);
      ctx.fillText(l.groupCode, colX[2] + 10, y + 28);
      ctx.fillText(truncatedSubj, colX[3] + 10, y + 28);
      ctx.fillText(l.teacherShort, colX[4] + 10, y + 28);
      ctx.fillText(l.roomNumber, colX[5] + 10, y + 28);
    });
  }

  const pdf = new jsPDF({
    orientation: "p",
    unit: "pt",
    format: "a4",
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const imgData = canvas.toDataURL("image/png");
  const imgProps = pdf.getImageProperties(imgData);
  const ratio = Math.min(pageW / imgProps.width, pageH / imgProps.height);
  const renderW = imgProps.width * ratio;
  const renderH = imgProps.height * ratio;

  pdf.addImage(imgData, "PNG", 0, 0, renderW, renderH);
  const safeName = title.replace(/[^a-zA-Z0-9а-яА-ЯәіңғүұқөһӘІҢҒҮҰҚӨҺ_-]/g, "_");
  pdf.save(`smart-timetable-${safeName}.pdf`);
}
