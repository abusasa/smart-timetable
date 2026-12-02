"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarRange,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  LayoutGrid,
  LogIn,
  Menu,
  RefreshCw,
  Rows3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale } from "@/components/providers/locale-provider";
import { OnboardingDialog } from "@/components/onboarding-dialog";
import { LiveLessonBanner } from "@/components/live-lesson-banner";
import { NavDrawer } from "@/components/nav-drawer";
import { TimelineView } from "@/components/timeline-view";
import { exportScheduleToExcel } from "@/lib/export/excel";
import { exportScheduleToPdf } from "@/lib/export/pdf";
import type {
  EnrichedLessonDTO,
  ScheduleApiResponse,
  ViewMode,
} from "@/types/schedule";

const GROUP_STORAGE_KEY = "st_selected_group_id";
const LAYOUT_STORAGE_KEY = "st_layout_mode";
const POLL_INTERVAL_MS = 15_000;

export function ScheduleView() {
  const { locale, t } = useLocale();
  const [data, setData] = useState<ScheduleApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [hasSavedGroup, setHasSavedGroup] = useState(true);

  const [viewMode, setViewMode] = useState<ViewMode>("group");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null); // null = all week
  const [layoutMode, setLayoutMode] = useState<"list" | "grid" | "timeline">("list");
  const [collapsedDays, setCollapsedDays] = useState<Record<number, boolean>>({});
  const [search, setSearch] = useState("");
  const [hideEmpty, setHideEmpty] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const savedLayout = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (
      savedLayout === "list" ||
      savedLayout === "grid" ||
      savedLayout === "timeline"
    ) {
      setLayoutMode(savedLayout);
    } else if (window.innerWidth < 768) {
      setLayoutMode("grid");
    }
  }, []);

  const handleChangeLayoutMode = (mode: "list" | "grid" | "timeline") => {
    setLayoutMode(mode);
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, mode);
    if (mode === "timeline" && selectedDay === null) {
      const jsDay = new Date().getDay();
      setSelectedDay(jsDay >= 1 && jsDay <= 5 ? jsDay : 1);
    }
  };

  const fetchSchedule = useCallback(async () => {
    try {
      const res = await fetch("/api/schedule", { cache: "no-store" });
      if (!res.ok) return;
      const json: ScheduleApiResponse = await res.json();
      setData(json);
    } catch (err) {
      console.error("Schedule polling error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSchedule();
    const timer = setInterval(fetchSchedule, POLL_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        fetchSchedule();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [fetchSchedule]);

  // Initialize selected group from localStorage or trigger onboarding
  useEffect(() => {
    if (!data || data.groups.length === 0) return;
    if (viewMode === "group" && selectedId === null) {
      const stored = window.localStorage.getItem(GROUP_STORAGE_KEY);
      const parsedId = stored ? Number(stored) : NaN;
      const valid = data.groups.find((g) => g.id === parsedId);
      if (valid) {
        setSelectedId(valid.id);
        setHasSavedGroup(true);
      } else {
        setSelectedId(data.groups[0].id);
        setHasSavedGroup(false);
        setOnboardingOpen(true);
      }
    }
  }, [data, viewMode, selectedId]);

  const handleSelectGroupFromOnboarding = (groupId: number) => {
    window.localStorage.setItem(GROUP_STORAGE_KEY, String(groupId));
    setViewMode("group");
    setSelectedId(groupId);
    setHasSavedGroup(true);
  };

  const handleChangeViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    if (!data) return;
    if (mode === "group") {
      const stored = Number(window.localStorage.getItem(GROUP_STORAGE_KEY));
      const found = data.groups.find((g) => g.id === stored) || data.groups[0];
      setSelectedId(found ? found.id : null);
    } else if (mode === "teacher") {
      setSelectedId(data.teachers[0]?.id ?? null);
    } else if (mode === "room") {
      setSelectedId(data.rooms[0]?.id ?? null);
    }
  };

  const handleChangeSelectedId = (id: number) => {
    setSelectedId(id);
    if (viewMode === "group") {
      window.localStorage.setItem(GROUP_STORAGE_KEY, String(id));
      setHasSavedGroup(true);
    }
  };

  // Current entity label
  const currentTitle = useMemo(() => {
    if (!data || selectedId === null) return t.brand;
    if (viewMode === "group") {
      return data.groups.find((g) => g.id === selectedId)?.code || t.brand;
    }
    if (viewMode === "teacher") {
      return data.teachers.find((tc) => tc.id === selectedId)?.shortName || t.brand;
    }
    const rm = data.rooms.find((r) => r.id === selectedId);
    return rm ? `${t.roomShort} ${rm.number}` : t.brand;
  }, [data, viewMode, selectedId, t]);

  // Lessons for active entity (used by LiveLessonBanner and main grid)
  const entityLessons = useMemo(() => {
    if (!data || selectedId === null) return [];
    return data.lessons.filter((l) => {
      if (viewMode === "group") return l.groupId === selectedId;
      if (viewMode === "teacher") return l.teacherId === selectedId;
      return l.roomId === selectedId;
    });
  }, [data, viewMode, selectedId]);

  // Apply search query filter
  const filteredLessons = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return entityLessons;
    return entityLessons.filter(
      (l) =>
        l.subjectRu.toLowerCase().includes(q) ||
        l.subjectKz.toLowerCase().includes(q) ||
        l.teacherShort.toLowerCase().includes(q) ||
        l.teacherFull.toLowerCase().includes(q) ||
        l.groupCode.toLowerCase().includes(q) ||
        l.roomNumber.toLowerCase().includes(q)
    );
  }, [entityLessons, search]);

  const activeDays = useMemo(() => {
    if (selectedDay !== null) {
      return t.days.filter((d) => d.id === selectedDay);
    }
    return t.days;
  }, [selectedDay, t.days]);

  const allCollapsed = activeDays.every((d) => Boolean(collapsedDays[d.id]));

  const toggleDayCollapse = (dayId: number) => {
    setCollapsedDays((prev) => ({ ...prev, [dayId]: !prev[dayId] }));
  };

  const toggleCollapseAll = () => {
    const nextState = !allCollapsed;
    const next: Record<number, boolean> = {};
    for (const d of t.days) {
      next[d.id] = nextState;
    }
    setCollapsedDays(next);
  };

  const handleCopyDay = async () => {
    const jsDay = new Date().getDay();
    const targetDayId =
      selectedDay ?? (jsDay >= 1 && jsDay <= 5 ? jsDay : 1);
    const dayObj = t.days.find((d) => d.id === targetDayId) || t.days[0];
    const dayLessons = filteredLessons.filter((l) => l.dayOfWeek === dayObj.id);

    const lines = [
      `${currentTitle} - ${dayObj.full}`,
      ...dayLessons.map((l) => {
        const subj = locale === "kz" ? l.subjectKz : l.subjectRu;
        const subMark = l.hasSubstitution ? ` [${t.substitutionBadge}]` : "";
        return `${l.startTime}-${l.endTime} | ${subj}${subMark} | ${l.teacherShort} | ${t.roomShort} ${l.roomNumber}`;
      }),
    ];
    if (dayLessons.length === 0) lines.push(t.emptyDay);

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  // Determine expected slots for current shift when hideEmpty is false
  const currentShiftSlots = useMemo(() => {
    if (!data) return [];
    if (viewMode === "group" && selectedId !== null) {
      const grp = data.groups.find((g) => g.id === selectedId);
      const shift = grp?.shift ?? 1;
      return data.timeSlots.filter((s) => s.shift === shift);
    }
    return data.timeSlots.filter((s) => s.shift === 1);
  }, [data, viewMode, selectedId]);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Minimal Sticky Header */}
      <header className="no-print sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="mx-auto max-w-5xl px-4 py-2.5 sm:py-3 space-y-2 sm:space-y-0">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Badge variant="outline" className="shrink-0 font-semibold h-7 px-2.5 text-xs">
                {currentTitle}
              </Badge>
              <div className="hidden sm:block min-w-0">
                <LiveLessonBanner lessons={entityLessons} />
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Link href="/login">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 sm:h-8 gap-1.5 px-2.5 text-xs"
                >
                  <LogIn className="size-3.5" />
                  <span>{t.loginHeaderBtn}</span>
                </Button>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={fetchSchedule}
                aria-label="Refresh"
                title={t.autoUpdated}
                className="size-9 sm:size-8"
              >
                <RefreshCw className="size-4 text-muted-foreground" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setDrawerOpen(true)}
                aria-label={t.menuTitle}
                className="size-9 sm:size-8"
              >
                <Menu className="size-4" />
              </Button>
            </div>
          </div>

          <div className="sm:hidden">
            <LiveLessonBanner lessons={entityLessons} />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-4 sm:py-5 space-y-4">
        {/* Print title */}
        <div className="hidden print:block pb-2 border-b border-border">
          <h1 className="text-lg font-semibold">
            Smart Timetable - {currentTitle}
          </h1>
        </div>

        {/* Day Filter Bar + Layout Switcher + Collapse All */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            <Button
              type="button"
              size="sm"
              variant={
                selectedDay === null && layoutMode !== "timeline"
                  ? "default"
                  : "outline"
              }
              onClick={() => {
                if (layoutMode === "timeline") {
                  handleChangeLayoutMode(
                    window.innerWidth < 768 ? "grid" : "list"
                  );
                }
                setSelectedDay(null);
              }}
              className="h-9 px-3 text-sm sm:h-8 sm:px-2.5 sm:text-xs active:scale-[0.98] transition-all"
            >
              {t.allWeek}
            </Button>
            {t.days.map((d) => (
              <Button
                key={d.id}
                type="button"
                size="sm"
                variant={selectedDay === d.id ? "default" : "outline"}
                onClick={() => {
                  if (layoutMode === "timeline") {
                    setSelectedDay(d.id);
                  } else {
                    setSelectedDay((prev) => (prev === d.id ? null : d.id));
                  }
                }}
                className="h-9 px-3 text-sm sm:h-8 sm:px-2.5 sm:text-xs active:scale-[0.98] transition-all"
              >
                {d.short}
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {/* Mobile quick Timeline toggle */}
            <Button
              type="button"
              size="sm"
              variant={layoutMode === "timeline" ? "default" : "outline"}
              onClick={() =>
                handleChangeLayoutMode(
                  layoutMode === "timeline" ? "grid" : "timeline"
                )
              }
              className="md:hidden h-9 px-3 text-xs gap-1.5"
            >
              <CalendarRange className="size-3.5" />
              <span>{t.layoutTimeline}</span>
            </Button>

            {/* Desktop 3-mode switcher: List | Grid | Timeline */}
            <div
              className="hidden md:inline-flex items-center rounded-lg border border-border bg-muted p-0.5"
              role="group"
              aria-label={t.viewMode}
            >
              <button
                type="button"
                onClick={() => handleChangeLayoutMode("list")}
                title={t.layoutList}
                aria-label={t.layoutList}
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-all active:scale-[0.98] ${
                  layoutMode === "list"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Rows3 className="size-3.5" />
                <span>{t.layoutList}</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeLayoutMode("grid")}
                title={t.layoutGrid}
                aria-label={t.layoutGrid}
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-all active:scale-[0.98] ${
                  layoutMode === "grid"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="size-3.5" />
                <span>{t.layoutGrid}</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeLayoutMode("timeline")}
                title={t.layoutTimeline}
                aria-label={t.layoutTimeline}
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-all active:scale-[0.98] ${
                  layoutMode === "timeline"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <CalendarRange className="size-3.5" />
                <span>{t.layoutTimeline}</span>
              </button>
            </div>

            {selectedDay === null && layoutMode !== "timeline" && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={toggleCollapseAll}
                className="text-xs text-muted-foreground active:scale-[0.98] transition-all"
              >
                {allCollapsed ? (
                  <>
                    <ChevronsUpDown className="size-3.5" />
                    {t.expandAll}
                  </>
                ) : (
                  <>
                    <ChevronsDownUp className="size-3.5" />
                    {t.collapseAll}
                  </>
                )}
              </Button>
            )}
          </div>
        </div>

        {/* Loading Skeleton */}
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-lg border border-border bg-card p-4 space-y-3"
              >
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ))}
          </div>
        )}

        {/* Notion Timeline View */}
        {!loading && data && layoutMode === "timeline" && (
          <div className="animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
            <TimelineView
              groups={data.groups}
              rooms={data.rooms}
              teachers={data.teachers}
              lessons={data.lessons}
              selectedDay={selectedDay ?? 1}
              onChangeDay={(d) => setSelectedDay(d)}
            />
          </div>
        )}

        {/* Schedule Days (List / Grid) */}
        {!loading && data && layoutMode !== "timeline" && (
          <div
            key={`${selectedDay ?? "all"}-${layoutMode}-${viewMode}-${selectedId ?? "none"}`}
            className={`animate-in fade-in-0 slide-in-from-bottom-1 duration-200 ${
              layoutMode === "grid" && selectedDay === null
                ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 items-start"
                : "space-y-3"
            }`}
          >
            {activeDays.map((day) => {
              const dayLessons = filteredLessons.filter(
                (l) => l.dayOfWeek === day.id
              );
              const isCollapsed =
                selectedDay === null ? Boolean(collapsedDays[day.id]) : false;
              const isGrid = layoutMode === "grid" && selectedDay === null;

              const rowsToShow: Array<{
                key: string;
                slotLabel: string;
                timeRange: string;
                lesson?: EnrichedLessonDTO;
              }> = hideEmpty
                ? dayLessons.map((l) => ({
                    key: `l-${l.id}`,
                    slotLabel: `${l.slotNumber} ${t.pairLabel}`,
                    timeRange: `${l.startTime}-${l.endTime}`,
                    lesson: l,
                  }))
                : currentShiftSlots.map((slot) => {
                    const found = dayLessons.find(
                      (l) => l.slotNumber === slot.slotNumber
                    );
                    return {
                      key: `s-${day.id}-${slot.id}`,
                      slotLabel: `${slot.slotNumber} ${t.pairLabel}`,
                      timeRange: `${slot.startTime}-${slot.endTime}`,
                      lesson: found,
                    };
                  });

              return (
                <section
                  key={day.id}
                  className="rounded-lg border border-border bg-card overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedDay === null) toggleDayCollapse(day.id);
                    }}
                    className={`w-full flex items-center justify-between px-4 py-3 text-left border-b transition-colors ${
                      isCollapsed
                        ? "border-transparent"
                        : "border-border bg-muted/30"
                    } ${selectedDay === null ? "hover:bg-muted/50 cursor-pointer" : "cursor-default"}`}
                  >
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-sm font-semibold tracking-tight">
                        {day.full}
                      </h2>
                      <Badge variant="secondary" className="text-[11px]">
                        {dayLessons.length}
                      </Badge>
                    </div>
                    {selectedDay === null && (
                      <span className="no-print text-muted-foreground">
                        <ChevronDown
                          className={`size-4 transition-transform duration-200 ${
                            isCollapsed ? "rotate-0" : "rotate-180"
                          }`}
                        />
                      </span>
                    )}
                  </button>

                  <div
                    className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                      isCollapsed
                        ? "grid-rows-[0fr] opacity-0"
                        : "grid-rows-[1fr] opacity-100"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="divide-y divide-border">
                        {rowsToShow.length === 0 ? (
                          <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                            {search.trim() ? (
                              <div className="space-y-2">
                                <p>{t.emptySearch}</p>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setSearch("")}
                                >
                                  {t.resetFilters}
                                </Button>
                              </div>
                            ) : (
                              t.emptyDay
                            )}
                          </div>
                        ) : (
                          rowsToShow.map((row) => {
                            const l = row.lesson;
                            if (!l) {
                              return (
                                <div
                                  key={row.key}
                                  className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs text-muted-foreground"
                                >
                                  <span className="font-mono">{row.timeRange}</span>
                                  <span>{t.emptyDay}</span>
                                </div>
                              );
                            }

                            const subjectName =
                              locale === "kz" ? l.subjectKz : l.subjectRu;

                            if (isGrid) {
                              return (
                                <div
                                  key={row.key}
                                  className={`px-4 py-3 space-y-1.5 transition-colors ${
                                    l.hasSubstitution
                                      ? "bg-amber-500/5"
                                      : l.isCancelled
                                      ? "bg-destructive/5 opacity-70"
                                      : "hover:bg-muted/30"
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-xs text-muted-foreground">
                                      {row.timeRange}
                                    </span>
                                    <Badge
                                      variant="secondary"
                                      className="font-mono text-[11px]"
                                    >
                                      {t.roomShort} {l.roomNumber}
                                    </Badge>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`text-sm font-medium leading-snug ${
                                        l.isCancelled ? "line-through" : ""
                                      }`}
                                    >
                                      {subjectName}
                                    </span>
                                    {l.hasSubstitution && (
                                      <Badge
                                        variant="outline"
                                        className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[10px]"
                                      >
                                        {t.substitutionBadge}
                                      </Badge>
                                    )}
                                    {l.isCancelled && (
                                      <Badge
                                        variant="destructive"
                                        className="text-[10px]"
                                      >
                                        {t.cancelledBadge}
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                                    {viewMode !== "teacher" && (
                                      <span>{l.teacherShort}</span>
                                    )}
                                    {viewMode !== "group" && (
                                      <span>{l.groupCode}</span>
                                    )}
                                  </div>
                                </div>
                              );
                            }

                            return (
                              <div
                                key={row.key}
                                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 transition-colors ${
                                  l.hasSubstitution
                                    ? "bg-amber-500/5"
                                    : l.isCancelled
                                    ? "bg-destructive/5 opacity-70"
                                    : "hover:bg-muted/30"
                                }`}
                              >
                                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                                  <div className="w-24 shrink-0">
                                    <div className="font-mono text-xs font-medium text-foreground">
                                      {row.timeRange}
                                    </div>
                                    <div className="text-[11px] text-muted-foreground">
                                      {row.slotLabel}
                                    </div>
                                  </div>

                                  <div className="min-w-0 space-y-0.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span
                                        className={`text-sm font-medium leading-snug ${
                                          l.isCancelled ? "line-through" : ""
                                        }`}
                                      >
                                        {subjectName}
                                      </span>
                                      {l.hasSubstitution && (
                                        <Badge
                                          variant="outline"
                                          className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[10px]"
                                        >
                                          {t.substitutionBadge}
                                        </Badge>
                                      )}
                                      {l.isCancelled && (
                                        <Badge
                                          variant="destructive"
                                          className="text-[10px]"
                                        >
                                          {t.cancelledBadge}
                                        </Badge>
                                      )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                                      {viewMode !== "teacher" && (
                                        <span>
                                          {l.teacherShort}
                                          {l.hasSubstitution &&
                                            l.originalTeacherShort &&
                                            l.originalTeacherShort !==
                                              l.teacherShort && (
                                              <span className="ml-1 line-through opacity-70">
                                                {l.originalTeacherShort}
                                              </span>
                                            )}
                                        </span>
                                      )}
                                      {viewMode !== "group" && (
                                        <span>{l.groupCode}</span>
                                      )}
                                      {l.hasSubstitution && l.substitutionReason && (
                                        <span className="text-amber-700 dark:text-amber-400">
                                          {l.substitutionReason}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 sm:shrink-0 pl-[110px] sm:pl-0">
                                  <Badge variant="secondary" className="font-mono text-xs">
                                    {t.roomShort} {l.roomNumber}
                                  </Badge>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>

      {/* Subtle Footer */}
      <footer className="no-print border-t border-border py-4">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-muted-foreground">
          <span>{t.footerText}</span>
          <span>{t.autoUpdated}</span>
        </div>
      </footer>

      {/* Burger Drawer */}
      <NavDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        viewMode={viewMode}
        onChangeViewMode={handleChangeViewMode}
        selectedId={selectedId}
        onChangeSelectedId={handleChangeSelectedId}
        groups={data?.groups ?? []}
        teachers={data?.teachers ?? []}
        rooms={data?.rooms ?? []}
        search={search}
        onChangeSearch={setSearch}
        hideEmpty={hideEmpty}
        onChangeHideEmpty={setHideEmpty}
        layoutMode={layoutMode}
        onChangeLayoutMode={handleChangeLayoutMode}
        onOpenOnboarding={() => setOnboardingOpen(true)}
        onCopyDay={handleCopyDay}
        copied={copied}
        onExportExcel={() =>
          exportScheduleToExcel(currentTitle, filteredLessons, locale)
        }
        onExportPdf={() =>
          exportScheduleToPdf(currentTitle, filteredLessons, locale)
        }
        onPrint={() => window.print()}
      />

      {/* 2-Step Shift -> Group Onboarding */}
      <OnboardingDialog
        open={onboardingOpen}
        onOpenChange={setOnboardingOpen}
        groups={data?.groups ?? []}
        onSelectGroup={handleSelectGroupFromOnboarding}
        canClose={hasSavedGroup}
      />
    </div>
  );
}
