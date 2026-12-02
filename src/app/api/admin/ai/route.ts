import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { GoogleGenAI } from "@google/genai";
import { db } from "@/db";
import {
  groups,
  lessons,
  rooms,
  subjects,
  substitutions,
  teachers,
  timeSlots,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth/guards";
import { checkLessonConflicts } from "@/lib/engine/conflicts";
import { suggestSubstitutes } from "@/lib/engine/smart-substitute";
import { planGapOptimizations } from "@/lib/engine/generator";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export interface PlannedAiAction {
  type: "SUBSTITUTE" | "MOVE_ROOM" | "OPTIMIZE_GAPS";
  lessonId?: number;
  substituteTeacherId?: number;
  targetRoomId?: number;
  reason?: string;
  description: string;
  valid: boolean;
  conflictMessage?: string;
}

const DAY_KEYWORDS: Array<{ day: number; patterns: string[] }> = [
  { day: 1, patterns: ["понедельник", "пн", "дүйсенбі", "дс"] },
  { day: 2, patterns: ["вторник", "вт", "сейсенбі", "сс"] },
  { day: 3, patterns: ["среда", "среду", "ср", "сәрсенбі"] },
  { day: 4, patterns: ["четверг", "чт", "бейсенбі", "бс"] },
  { day: 5, patterns: ["пятниц", "пт", "жұма", "жм"] },
];

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  try {
    let command = "";
    let pdfBytes: Buffer | null = null;
    let pdfName = "";

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      command = String(form.get("command") || "").trim();
      const file = form.get("file");
      if (file instanceof File && file.size > 0) {
        pdfName = file.name;
        pdfBytes = Buffer.from(await file.arrayBuffer());
      }
    } else {
      const body = (await req.json()) as { command?: string };
      command = String(body.command || "").trim();
    }

    if (!command && !pdfBytes) {
      return NextResponse.json(
        { error: "Provide a command or a PDF file" },
        { status: 400 }
      );
    }

    const [allLessons, allGroups, allRooms, allSubjects, allTeachers, allSlots] =
      await Promise.all([
        db.select().from(lessons),
        db.select().from(groups),
        db.select().from(rooms),
        db.select().from(subjects),
        db.select().from(teachers),
        db.select().from(timeSlots),
      ]);

    const slotMap = new Map(allSlots.map((s) => [s.id, s]));
    const groupMap = new Map(allGroups.map((g) => [g.id, g]));
    const teacherMap = new Map(allTeachers.map((t) => [t.id, t]));
    const roomMap = new Map(allRooms.map((r) => [r.id, r]));

    let mode: "gemini" | "fallback" = "fallback";
    const planned: PlannedAiAction[] = [];

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const contextText = JSON.stringify({
          teachers: allTeachers.map((t) => ({ id: t.id, shortName: t.shortName })),
          groups: allGroups.map((g) => ({ id: g.id, code: g.code, shift: g.shift })),
          rooms: allRooms.map((r) => ({ id: r.id, number: r.number, capacity: r.capacity })),
          lessons: allLessons.slice(0, 60).map((l) => ({
            id: l.id,
            dayOfWeek: l.dayOfWeek,
            slotNumber: slotMap.get(l.timeSlotId)?.slotNumber,
            group: groupMap.get(l.groupId)?.code,
            teacher: teacherMap.get(l.teacherId)?.shortName,
            room: roomMap.get(l.roomId)?.number,
          })),
        });

        const parts: Array<
          | { text: string }
          | { inlineData: { mimeType: string; data: string } }
        > = [
          {
            text:
              "You are a college timetable assistant. Return ONLY valid JSON with shape " +
              '{"actions":[{"type":"SUBSTITUTE"|"MOVE_ROOM"|"OPTIMIZE_GAPS","lessonId":number,"substituteTeacherId":number,"targetRoomId":number,"reason":string}]}. ' +
              `Context: ${contextText}. User request: ${command || "Extract substitutions or room changes from attached PDF."}`,
          },
        ];

        if (pdfBytes) {
          parts.push({
            inlineData: {
              mimeType: "application/pdf",
              data: pdfBytes.toString("base64"),
            },
          });
        }

        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: [{ role: "user", parts }],
          config: { responseMimeType: "application/json" },
        });

        const rawText = response.text || "{}";
        const parsedJson = JSON.parse(rawText) as {
          actions?: Array<{
            type: "SUBSTITUTE" | "MOVE_ROOM" | "OPTIMIZE_GAPS";
            lessonId?: number;
            substituteTeacherId?: number;
            targetRoomId?: number;
            reason?: string;
          }>;
        };

        if (Array.isArray(parsedJson.actions) && parsedJson.actions.length > 0) {
          mode = "gemini";
          for (const act of parsedJson.actions) {
            if (act.type === "OPTIMIZE_GAPS") {
              const opt = planGapOptimizations(
                allLessons,
                allGroups,
                allRooms,
                allSubjects,
                allTeachers,
                allSlots
              );
              planned.push({
                type: "OPTIMIZE_GAPS",
                description: `Оптимизировать окна (перемещений: ${opt.moves.length}, индекс: ${opt.currentQuality.score} -> ${opt.projectedQuality.score})`,
                valid: opt.moves.length > 0,
                conflictMessage:
                  opt.moves.length === 0 ? "Окон для оптимизации нет" : undefined,
              });
            } else if (act.type === "MOVE_ROOM" && act.lessonId && act.targetRoomId) {
              const target = allLessons.find((l) => l.id === act.lessonId);
              const rm = roomMap.get(act.targetRoomId);
              if (target && rm) {
                const check = checkLessonConflicts(
                  { ...target, roomId: rm.id },
                  allLessons,
                  allGroups,
                  allRooms,
                  allSubjects,
                  allTeachers,
                  allSlots,
                  target.id
                );
                planned.push({
                  type: "MOVE_ROOM",
                  lessonId: target.id,
                  targetRoomId: rm.id,
                  description: `${groupMap.get(target.groupId)?.code || ""} -> ауд. ${rm.number}`,
                  valid: !check.hasHardConflict,
                  conflictMessage: check.conflicts[0]?.messageRu,
                });
              }
            } else if (act.type === "SUBSTITUTE" && act.lessonId) {
              const target = allLessons.find((l) => l.id === act.lessonId);
              if (target) {
                const suggestions = suggestSubstitutes(
                  target.id,
                  allLessons,
                  allTeachers,
                  allRooms,
                  allGroups,
                  allSubjects
                );
                const subId =
                  act.substituteTeacherId || suggestions[0]?.teacherId;
                const subTeacher = subId ? teacherMap.get(subId) : undefined;
                planned.push({
                  type: "SUBSTITUTE",
                  lessonId: target.id,
                  substituteTeacherId: subId,
                  targetRoomId: target.roomId,
                  reason: act.reason || "Замена через Gemini AI",
                  description: `${groupMap.get(target.groupId)?.code || ""}: ${
                    teacherMap.get(target.teacherId)?.shortName || ""
                  } -> ${subTeacher?.shortName || "нет свободных"}`,
                  valid: Boolean(subTeacher),
                  conflictMessage: subTeacher
                    ? undefined
                    : "Нет свободного преподавателя",
                });
              }
            }
          }
        }
      } catch (err) {
        console.warn("Gemini API fallback engaged:", err);
      }
    }

    // Deterministic offline fallback parser (works 100% without internet or API key)
    if (planned.length === 0) {
      mode = "fallback";
      const lower = `${command} ${pdfName}`.toLowerCase();

      if (
        lower.includes("окн") ||
        lower.includes("терезе") ||
        lower.includes("оптим")
      ) {
        const opt = planGapOptimizations(
          allLessons,
          allGroups,
          allRooms,
          allSubjects,
          allTeachers,
          allSlots
        );
        planned.push({
          type: "OPTIMIZE_GAPS",
          description: `Оптимизация окон (переносов: ${opt.moves.length}, индекс: ${opt.currentQuality.score} -> ${opt.projectedQuality.score})`,
          valid: opt.moves.length > 0,
          conflictMessage:
            opt.moves.length === 0 ? "Окон у групп не найдено" : undefined,
        });
      }

      // Match optional group, day, teacher, room from command
      const matchedGroup = allGroups.find((g) =>
        lower.includes(g.code.toLowerCase())
      );
      const matchedTeacher = allTeachers.find((t) => {
        const lastName = t.shortName.split(" ")[0].toLowerCase();
        return lower.includes(lastName.slice(0, Math.max(4, lastName.length - 1)));
      });
      const matchedDay = DAY_KEYWORDS.find((d) =>
        d.patterns.some((p) => lower.includes(p))
      )?.day;
      const roomMatch = lower.match(/\b(\d{3})\b/);
      const matchedRoom = roomMatch
        ? allRooms.find((r) => r.number === roomMatch[1])
        : undefined;

      const candidateLessons = allLessons.filter((l) => {
        if (matchedGroup && l.groupId !== matchedGroup.id) return false;
        if (matchedTeacher && l.teacherId !== matchedTeacher.id) return false;
        if (matchedDay && l.dayOfWeek !== matchedDay) return false;
        return true;
      });

      const targetLesson = candidateLessons[0] || allLessons[0];

      if (
        (lower.includes("перенес") ||
          lower.includes("ауд") ||
          lower.includes("кабинет")) &&
        matchedRoom &&
        targetLesson
      ) {
        const check = checkLessonConflicts(
          { ...targetLesson, roomId: matchedRoom.id },
          allLessons,
          allGroups,
          allRooms,
          allSubjects,
          allTeachers,
          allSlots,
          targetLesson.id
        );
        const grp = groupMap.get(targetLesson.groupId);
        const slot = slotMap.get(targetLesson.timeSlotId);
        planned.push({
          type: "MOVE_ROOM",
          lessonId: targetLesson.id,
          targetRoomId: matchedRoom.id,
          description: `Перенос аудитории: ${grp?.code || ""} (${slot?.startTime || ""}) -> ауд. ${matchedRoom.number}`,
          valid: !check.hasHardConflict,
          conflictMessage: check.conflicts[0]?.messageRu,
        });
      } else if (
        (lower.includes("замен") ||
          lower.includes("ауыстыр") ||
          Boolean(pdfBytes)) &&
        targetLesson
      ) {
        const suggestions = suggestSubstitutes(
          targetLesson.id,
          allLessons,
          allTeachers,
          allRooms,
          allGroups,
          allSubjects
        );
        const best = suggestions[0];
        const grp = groupMap.get(targetLesson.groupId);
        const origT = teacherMap.get(targetLesson.teacherId);
        const slot = slotMap.get(targetLesson.timeSlotId);
        planned.push({
          type: "SUBSTITUTE",
          lessonId: targetLesson.id,
          substituteTeacherId: best?.teacherId,
          targetRoomId: best?.recommendedRoomId || targetLesson.roomId,
          reason: pdfBytes
            ? `Импорт из PDF (${pdfName})`
            : "Замена по команде в ИИ-ассистенте",
          description: `Замена ${grp?.code || ""} (${slot?.startTime || ""}): ${
            origT?.shortName || ""
          } -> ${best?.shortName || "нет свободных"}`,
          valid: Boolean(best),
          conflictMessage: best ? undefined : "Нет свободных преподавателей",
        });
      }

      if (planned.length === 0 && targetLesson) {
        const suggestions = suggestSubstitutes(
          targetLesson.id,
          allLessons,
          allTeachers,
          allRooms,
          allGroups,
          allSubjects
        );
        const best = suggestions[0];
        planned.push({
          type: "SUBSTITUTE",
          lessonId: targetLesson.id,
          substituteTeacherId: best?.teacherId,
          targetRoomId: best?.recommendedRoomId || targetLesson.roomId,
          reason: command || "Замена из ИИ-ассистента",
          description: `Предложенная замена: ${
            groupMap.get(targetLesson.groupId)?.code || ""
          } -> ${best?.shortName || ""}`,
          valid: Boolean(best),
        });
      }
    }

    return NextResponse.json({
      mode,
      actions: planned,
    });
  } catch (err) {
    console.error("AI route error:", err);
    return NextResponse.json(
      { error: "Failed to process AI request" },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  try {
    const body = (await req.json()) as { actions?: PlannedAiAction[] };
    const actions = Array.isArray(body.actions)
      ? body.actions.filter((a) => a.valid)
      : [];

    let appliedCount = 0;

    for (const act of actions) {
      if (act.type === "MOVE_ROOM" && act.lessonId && act.targetRoomId) {
        await db
          .update(lessons)
          .set({ roomId: act.targetRoomId, updatedAt: new Date() })
          .where(eq(lessons.id, act.lessonId));
        appliedCount += 1;
      } else if (
        act.type === "SUBSTITUTE" &&
        act.lessonId &&
        act.substituteTeacherId
      ) {
        const [target] = await db
          .select()
          .from(lessons)
          .where(eq(lessons.id, act.lessonId))
          .limit(1);
        if (target) {
          await db
            .update(substitutions)
            .set({ status: "CANCELLED" })
            .where(eq(substitutions.lessonId, target.id));

          await db.insert(substitutions).values({
            lessonId: target.id,
            date: new Date().toISOString().slice(0, 10),
            originalTeacherId: target.teacherId,
            substituteTeacherId: act.substituteTeacherId,
            originalRoomId: target.roomId,
            substituteRoomId: act.targetRoomId || target.roomId,
            reason: act.reason || "Применено через ИИ-ассистент",
            status: "ACTIVE",
            createdByUserId: auth.user.userId,
          });
          appliedCount += 1;
        }
      } else if (act.type === "OPTIMIZE_GAPS") {
        const [allLessons, allGroups, allRooms, allSubjects, allTeachers, allSlots] =
          await Promise.all([
            db.select().from(lessons),
            db.select().from(groups),
            db.select().from(rooms),
            db.select().from(subjects),
            db.select().from(teachers),
            db.select().from(timeSlots),
          ]);
        const plan = planGapOptimizations(
          allLessons,
          allGroups,
          allRooms,
          allSubjects,
          allTeachers,
          allSlots
        );
        for (const m of plan.moves) {
          await db
            .update(lessons)
            .set({ timeSlotId: m.toSlotId, roomId: m.roomId, updatedAt: new Date() })
            .where(eq(lessons.id, m.lessonId));
        }
        appliedCount += plan.moves.length;
      }
    }

    await logAudit({
      actorUserId: auth.user.userId,
      actorName: auth.user.displayName,
      actorRole: auth.user.role,
      action: "AI_APPLY",
      entityType: "SYSTEM",
      summary: `ИИ-ассистент применил операций: ${appliedCount}`,
      diff: actions,
    });

    return NextResponse.json({ appliedCount });
  } catch (err) {
    console.error("AI apply error:", err);
    return NextResponse.json(
      { error: "Failed to apply AI plan" },
      { status: 500 }
    );
  }
}
