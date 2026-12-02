"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Clock, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLocale } from "@/components/providers/locale-provider";
import type { RoomType } from "@/types/schedule";

export type TimelineAxis = "groups" | "rooms" | "teachers";

export interface TimelineLessonItem {
  id: number;
  dayOfWeek: number;
  slotNumber: number;
  startTime: string;
  endTime: string;
  groupId: number;
  groupCode: string;
  teacherId: number;
  teacherShort: string;
  roomId: number;
  roomNumber: string;
  roomType?: RoomType;
  subjectRu: string;
  subjectKz: string;
  isCancelled?: boolean;
  hasSubstitution?: boolean;
  substitutionReason?: string;
}

interface TimelineViewProps {
  groups: Array<{ id: number; code: string; shift: number; studentCount: number }>;
  rooms: Array<{ id: number; number: string; type: RoomType; capacity: number }>;
  teachers: Array<{ id: number; shortName: string; department: string }>;
  lessons: TimelineLessonItem[];
  selectedDay: number;
  onChangeDay: (day: number) => void;
  interactive?: boolean;
  onLessonClick?: (lesson: TimelineLessonItem) => void;
  onEmptySlotClick?: (params: {
    dayOfWeek: number;
    axis: TimelineAxis;
    rowId: number;
    hour: number;
  }) => void;
}

const START_HOUR = 8;
const END_HOUR = 21;
const START_MIN = START_HOUR * 60; // 480
const TOTAL_MIN = (END_HOUR - START_HOUR) * 60; // 780
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

function toMins(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return START_MIN;
  return h * 60 + m;
}

const ROOM_ACCENT: Record<RoomType, string> = {
  COMPUTER_LAB: "border-l-sky-500",
  LAB: "border-l-emerald-500",
  LECTURE: "border-l-zinc-500",
  SEMINAR: "border-l-amber-500",
};

export function TimelineView({
  groups,
  rooms,
  teachers,
  lessons,
  selectedDay,
  onChangeDay,
  interactive = false,
  onLessonClick,
  onEmptySlotClick,
}: TimelineViewProps) {
  const { locale, t } = useLocale();
  const [axis, setAxis] = useState<TimelineAxis>("groups");
  const [demoTimeMode, setDemoTimeMode] = useState(false);
  const [nowMins, setNowMins] = useState<number>(10 * 60 + 45);
  const [nowLabel, setNowLabel] = useState("10:45");
  const [previewLesson, setPreviewLesson] = useState<TimelineLessonItem | null>(null);

  useEffect(() => {
    const updateClock = () => {
      const d = new Date();
      const mins = d.getHours() * 60 + d.getMinutes();
      if (mins < START_MIN || mins > START_MIN + TOTAL_MIN) {
        // Outside college hours: auto-enable demo clock 10:45 so red line is visible
        setNowMins(10 * 60 + 45);
        setNowLabel("10:45");
      } else {
        setNowMins(mins);
        setNowLabel(
          `${String(d.getHours()).padStart(2, "0")}:${String(
            d.getMinutes()
          ).padStart(2, "0")}`
        );
      }
    };

    if (demoTimeMode) {
      setNowMins(10 * 60 + 45);
      setNowLabel("10:45");
      return;
    }

    updateClock();
    const timer = setInterval(updateClock, 30_000);
    return () => clearInterval(timer);
  }, [demoTimeMode]);

  const effectiveNowMins = demoTimeMode ? 10 * 60 + 45 : nowMins;
  const effectiveNowLabel = demoTimeMode ? "10:45" : nowLabel;
  const nowPercent = Math.max(
    0,
    Math.min(100, ((effectiveNowMins - START_MIN) / TOTAL_MIN) * 100)
  );

  const dayLessons = useMemo(
    () => lessons.filter((l) => l.dayOfWeek === selectedDay && !l.isCancelled),
    [lessons, selectedDay]
  );

  const rows = useMemo(() => {
    if (axis === "groups") {
      return groups.map((g) => ({
        id: g.id,
        title: g.code,
        sub: `${g.studentCount} ${t.studentsCount}, ${g.shift} см.`,
        items: dayLessons.filter((l) => l.groupId === g.id),
      }));
    }
    if (axis === "rooms") {
      return rooms.map((r) => ({
        id: r.id,
        title: `${t.roomShort} ${r.number}`,
        sub: `${r.capacity} мест, ${t.roomTypes[r.type]}`,
        items: dayLessons.filter((l) => l.roomId === r.id),
      }));
    }
    return teachers.map((tc) => ({
      id: tc.id,
      title: tc.shortName,
      sub: tc.department,
      items: dayLessons.filter((l) => l.teacherId === tc.id),
    }));
  }, [axis, groups, rooms, teachers, dayLessons, t]);

  const handleTrackClick = (
    e: React.MouseEvent<HTMLDivElement>,
    rowId: number
  ) => {
    if (!interactive || !onEmptySlotClick) return;
    if ((e.target as HTMLElement).closest("[data-lesson-bar='true']")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const clickedMins = START_MIN + ratio * TOTAL_MIN;
    const clickedHour = Math.floor(clickedMins / 60);
    onEmptySlotClick({
      dayOfWeek: selectedDay,
      axis,
      rowId,
      hour: clickedHour,
    });
  };

  return (
    <>
      <section className="rounded-lg border border-border bg-card overflow-hidden">
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-muted/30 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Axis Switcher */}
            <div className="inline-flex items-center rounded-lg border border-border bg-muted p-0.5">
              {(
                [
                  ["groups", t.timelineByGroups],
                  ["rooms", t.timelineByRooms],
                  ["teachers", t.timelineByTeachers],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAxis(key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    axis === key
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Day Switcher */}
            <div className="inline-flex items-center gap-1">
              {t.days.map((d) => (
                <Button
                  key={d.id}
                  type="button"
                  size="xs"
                  variant={selectedDay === d.id ? "default" : "outline"}
                  onClick={() => onChangeDay(d.id)}
                >
                  {d.short}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="xs"
              variant={demoTimeMode ? "secondary" : "outline"}
              onClick={() => setDemoTimeMode((v) => !v)}
              className="gap-1.5"
            >
              <Clock className="size-3 text-red-500" />
              <span>{demoTimeMode ? t.timelineDemoTime : `${t.timelineNowLabel}: ${effectiveNowLabel}`}</span>
            </Button>
          </div>
        </div>

        {interactive && (
          <div className="border-b border-border bg-muted/15 px-4 py-1.5 text-[11px] text-muted-foreground flex items-center gap-1.5">
            <Plus className="size-3" />
            <span>{t.timelineClickHint}</span>
          </div>
        )}

        {/* Horizontal Scrollable Notion Timeline Grid */}
        <div className="overflow-x-auto">
          <div className="min-w-[960px]">
            {/* Timeline Time Header */}
            <div className="flex border-b border-border bg-muted/20">
              <div className="w-44 shrink-0 sticky left-0 z-20 border-r border-border bg-card px-3 py-2 text-xs font-medium text-muted-foreground">
                {axis === "groups"
                  ? t.selectGroup
                  : axis === "rooms"
                  ? t.selectRoom
                  : t.selectTeacher}
              </div>

              <div className="relative flex-1 h-9">
                <div
                  className="grid h-full"
                  style={{ gridTemplateColumns: `repeat(${HOURS.length}, minmax(0, 1fr))` }}
                >
                  {HOURS.map((h) => (
                    <div
                      key={h}
                      className="border-r border-border/60 px-1.5 py-2 font-mono text-[11px] text-muted-foreground"
                    >
                      {String(h).padStart(2, "0")}:00
                    </div>
                  ))}
                </div>

                {/* Red NOW Pill on Header */}
                <div
                  className="absolute top-1 -translate-x-1/2 z-20 pointer-events-none"
                  style={{ left: `${nowPercent}%` }}
                >
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-500 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white shadow-xs">
                    {effectiveNowLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* Timeline Rows */}
            <div className="relative divide-y divide-border">
              {rows.map((row) => (
                <div key={row.id} className="flex min-h-[58px]">
                  {/* Sticky Entity Label */}
                  <div className="w-44 shrink-0 sticky left-0 z-10 border-r border-border bg-card px-3 py-2 flex flex-col justify-center">
                    <div className="text-xs font-semibold truncate">
                      {row.title}
                    </div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      {row.sub}
                    </div>
                  </div>

                  {/* Interactive Track */}
                  <div
                    onClick={(e) => handleTrackClick(e, row.id)}
                    className={`relative flex-1 ${
                      interactive
                        ? "cursor-crosshair hover:bg-muted/15"
                        : ""
                    }`}
                  >
                    {/* Hourly Vertical Gridlines */}
                    <div
                      className="absolute inset-0 grid pointer-events-none"
                      style={{ gridTemplateColumns: `repeat(${HOURS.length}, minmax(0, 1fr))` }}
                    >
                      {HOURS.map((h) => (
                        <div
                          key={h}
                          className="border-r border-border/40 h-full"
                        />
                      ))}
                    </div>

                    {/* Red Vertical NOW Line */}
                    <div
                      className="absolute top-0 bottom-0 w-[1.5px] bg-red-500/80 z-10 pointer-events-none"
                      style={{ left: `${nowPercent}%` }}
                    />

                    {/* Lesson Bars */}
                    {row.items.map((l) => {
                      const sMin = Math.max(START_MIN, toMins(l.startTime));
                      const eMin = Math.min(
                        START_MIN + TOTAL_MIN,
                        toMins(l.endTime)
                      );
                      const leftPct = ((sMin - START_MIN) / TOTAL_MIN) * 100;
                      const widthPct = Math.max(
                        4,
                        ((eMin - sMin) / TOTAL_MIN) * 100
                      );
                      const isLiveNow =
                        effectiveNowMins >= sMin && effectiveNowMins <= eMin;
                      const subj = locale === "kz" ? l.subjectKz : l.subjectRu;
                      const accentClass = l.roomType
                        ? ROOM_ACCENT[l.roomType]
                        : "border-l-zinc-500";

                      return (
                        <button
                          key={l.id}
                          type="button"
                          data-lesson-bar="true"
                          onClick={() => {
                            if (onLessonClick) onLessonClick(l);
                            else setPreviewLesson(l);
                          }}
                          style={{
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                          }}
                          className={`absolute top-1.5 bottom-1.5 z-10 rounded-md border border-l-[3px] px-2 py-1 text-left transition-all hover:z-20 hover:shadow-sm cursor-pointer overflow-hidden flex flex-col justify-center ${
                            l.hasSubstitution
                              ? "border-amber-500/60 border-l-amber-500 bg-amber-500/10"
                              : isLiveNow
                              ? `border-red-500/50 ${accentClass} bg-primary/5 ring-1 ring-red-500/30`
                              : `border-border ${accentClass} bg-card hover:bg-accent`
                          }`}
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            {isLiveNow && (
                              <span className="size-1.5 rounded-full bg-red-500 shrink-0 animate-pulse" />
                            )}
                            <span className="text-[11px] font-semibold truncate">
                              {subj}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground truncate">
                            <span className="font-mono">
                              {l.startTime}-{l.endTime}
                            </span>
                            {axis !== "rooms" && (
                              <span>
                                {t.roomShort} {l.roomNumber}
                              </span>
                            )}
                            {axis !== "teachers" && (
                              <span className="truncate">{l.teacherShort}</span>
                            )}
                            {axis !== "groups" && <span>{l.groupCode}</span>}
                            {l.hasSubstitution && (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                {t.substitutionBadge}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Public Lesson Detail Dialog */}
      <Dialog
        open={Boolean(previewLesson)}
        onOpenChange={(open) => {
          if (!open) setPreviewLesson(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {previewLesson &&
                (locale === "kz"
                  ? previewLesson.subjectKz
                  : previewLesson.subjectRu)}
            </DialogTitle>
            <DialogDescription>
              {previewLesson &&
                `${previewLesson.startTime}-${previewLesson.endTime}`}
            </DialogDescription>
          </DialogHeader>
          {previewLesson && (
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{t.selectGroup}</span>
                <Badge variant="secondary">{previewLesson.groupCode}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{t.selectTeacher}</span>
                <span className="font-medium">{previewLesson.teacherShort}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{t.selectRoom}</span>
                <Badge variant="outline" className="font-mono">
                  {t.roomShort} {previewLesson.roomNumber}
                </Badge>
              </div>
              {previewLesson.hasSubstitution && (
                <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400">
                  {t.substitutionBadge}: {previewLesson.substitutionReason}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
