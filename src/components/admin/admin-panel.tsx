"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  Bot,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  Database,
  Gauge,
  History,
  Languages,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  Rows3,
  Sparkles,
  Sun,
  Table2,
  Terminal,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useLocale } from "@/components/providers/locale-provider";
import { AiAssistantSection } from "@/components/admin/ai-assistant-section";
import {
  TimelineView,
  type TimelineAxis,
  type TimelineLessonItem,
} from "@/components/timeline-view";
import type { ConflictCheckResult } from "@/lib/engine/conflicts";
import type { QualityReportDTO } from "@/lib/engine/quality";
import type { SubstituteCandidateDTO } from "@/lib/engine/smart-substitute";
import type { OptimizationPlanDTO } from "@/lib/engine/generator";
import type { TeacherWorkloadDTO } from "@/lib/engine/workload";
import type { RoomType } from "@/types/schedule";

type AdminTab =
  | "timeline"
  | "editor"
  | "lessons"
  | "subs"
  | "generator"
  | "dicts"
  | "ai"
  | "audit";

interface AdminOverviewResponse {
  teachers: Array<{
    id: number;
    fullName: string;
    shortName: string;
    department: string;
    email: string;
  }>;
  groups: Array<{
    id: number;
    code: string;
    shift: number;
    studentCount: number;
    specialty: string;
  }>;
  subjects: Array<{
    id: number;
    code: string;
    nameRu: string;
    nameKz: string;
    requiredRoomType: RoomType;
    weeklyHours: number;
  }>;
  rooms: Array<{
    id: number;
    number: string;
    name: string;
    type: RoomType;
    capacity: number;
    building: string;
  }>;
  timeSlots: Array<{
    id: number;
    shift: number;
    slotNumber: number;
    startTime: string;
    endTime: string;
  }>;
  lessons: Array<{
    id: number;
    dayOfWeek: number;
    timeSlotId: number;
    groupId: number;
    subjectId: number;
    teacherId: number;
    roomId: number;
    groupCode: string;
    teacherShort: string;
    roomNumber: string;
    roomType: RoomType;
    subjectRu: string;
    subjectKz: string;
    slotNumber: number;
    startTime: string;
    endTime: string;
    shift: number;
    hasSubstitution?: boolean;
    substitutionReason?: string;
  }>;
  substitutions: Array<{
    id: number;
    lessonId: number;
    date: string;
    reason: string;
    status: string;
    groupCode: string;
    subjectRu: string;
    subjectKz: string;
    dayOfWeek: number;
    startTime: string;
    originalTeacherShort: string;
    substituteTeacherShort: string;
    substituteRoomNumber: string;
  }>;
  substitutionRequests: Array<{
    id: number;
    lessonId: number;
    teacherId: number;
    date: string;
    reason: string;
    status: string;
    teacherShort: string;
    groupCode: string;
    subjectRu: string;
    subjectKz: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
  }>;
  workloads: TeacherWorkloadDTO[];
  quality: QualityReportDTO;
  auditLogs: Array<{
    id: number;
    actorName: string;
    actorRole: string;
    action: string;
    entityType: string;
    summary: string;
    diffJson?: string | null;
    createdAt: string;
  }>;
}

export function AdminPanel() {
  const router = useRouter();
  const { locale, setLocale, t } = useLocale();
  const { resolvedTheme, setTheme } = useTheme();

  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>("timeline");
  const [timelineDay, setTimelineDay] = useState<number>(() => {
    const d = new Date().getDay();
    return d >= 1 && d <= 5 ? d : 1;
  });
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [inspectLesson, setInspectLesson] = useState<TimelineLessonItem | null>(
    null
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lessonsGroupFilter, setLessonsGroupFilter] = useState<number>(0);
  const [lessonsViewMode, setLessonsViewMode] = useState<"list" | "grid" | "table">("list");
  const [resettingDemo, setResettingDemo] = useState(false);
  const [auditTrashOnly, setAuditTrashOnly] = useState(false);
  const [restoringLogId, setRestoringLogId] = useState<number | null>(null);
  const [restoreFeedback, setRestoreFeedback] = useState<string | null>(null);

  // Editor state
  const [formDay, setFormDay] = useState(1);
  const [formGroupId, setFormGroupId] = useState<number>(0);
  const [formSlotId, setFormSlotId] = useState<number>(0);
  const [formSubjectId, setFormSubjectId] = useState<number>(0);
  const [formTeacherId, setFormTeacherId] = useState<number>(0);
  const [formRoomId, setFormRoomId] = useState<number>(0);
  const [conflictCheck, setConflictCheck] =
    useState<ConflictCheckResult | null>(null);
  const [savingLesson, setSavingLesson] = useState(false);

  // Smart Substitute state
  const [selectedReqId, setSelectedReqId] = useState<number | null>(null);
  const [selectedLessonForSub, setSelectedLessonForSub] = useState<number | null>(
    null
  );
  const [candidates, setCandidates] = useState<SubstituteCandidateDTO[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);

  // Generator state
  const [genPlan, setGenPlan] = useState<OptimizationPlanDTO | null>(null);
  const [applyingGen, setApplyingGen] = useState(false);

  // Dictionaries sub-tab
  const [dictSubTab, setDictSubTab] = useState<
    "teachers" | "groups" | "rooms" | "subjects"
  >("teachers");
  const [newTeacherFull, setNewTeacherFull] = useState("");
  const [newTeacherShort, setNewTeacherShort] = useState("");
  const [newTeacherDept, setNewTeacherDept] = useState("");
  const [newGroupCode, setNewGroupCode] = useState("");
  const [newGroupShift, setNewGroupShift] = useState(1);
  const [newGroupCount, setNewGroupCount] = useState(25);
  const [newRoomNum, setNewRoomNum] = useState("");
  const [newRoomType, setNewRoomType] = useState<RoomType>("COMPUTER_LAB");
  const [newRoomCap, setNewRoomCap] = useState(25);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        router.push("/login");
        return;
      }
      if (!res.ok) return;
      const json: AdminOverviewResponse = await res.json();
      setData(json);

      // Initialize editor defaults once
      setFormGroupId((prev) => prev || json.groups[0]?.id || 0);
      setFormSlotId((prev) => prev || json.timeSlots[0]?.id || 0);
      setFormSubjectId((prev) => prev || json.subjects[0]?.id || 0);
      setFormTeacherId((prev) => prev || json.teachers[0]?.id || 0);
      setFormRoomId((prev) => prev || json.rooms[0]?.id || 0);
    } finally {
      setLoading(false);
    }
  }, [router]);

  const loadGeneratorPlan = useCallback(async () => {
    const res = await fetch("/api/admin/generate", { cache: "no-store" });
    if (res.ok) {
      setGenPlan(await res.json());
    }
  }, []);

  useEffect(() => {
    loadOverview();
    loadGeneratorPlan();
  }, [loadOverview, loadGeneratorPlan]);

  // Live dry-run conflict check whenever editor fields change
  useEffect(() => {
    if (
      !formGroupId ||
      !formSlotId ||
      !formSubjectId ||
      !formTeacherId ||
      !formRoomId
    ) {
      return;
    }
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/admin/lessons?dryRun=1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dayOfWeek: formDay,
          timeSlotId: formSlotId,
          groupId: formGroupId,
          subjectId: formSubjectId,
          teacherId: formTeacherId,
          roomId: formRoomId,
        }),
      });
      if (!cancelled && res.ok) {
        setConflictCheck(await res.json());
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [formDay, formSlotId, formGroupId, formSubjectId, formTeacherId, formRoomId]);

  const handleSaveLesson = async () => {
    setSavingLesson(true);
    try {
      const res = await fetch("/api/admin/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dayOfWeek: formDay,
          timeSlotId: formSlotId,
          groupId: formGroupId,
          subjectId: formSubjectId,
          teacherId: formTeacherId,
          roomId: formRoomId,
        }),
      });
      if (res.status === 409) {
        setConflictCheck(await res.json());
        return;
      }
      if (res.ok) {
        await loadOverview();
        await loadGeneratorPlan();
      }
    } finally {
      setSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (id: number) => {
    const res = await fetch(`/api/admin/lessons/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadOverview();
      await loadGeneratorPlan();
    }
  };

  const handleSuggestSub = async (lessonId: number, requestId?: number) => {
    setSelectedLessonForSub(lessonId);
    setSelectedReqId(requestId ?? null);
    setLoadingCandidates(true);
    try {
      const res = await fetch(
        `/api/admin/substitutions/suggest?lessonId=${lessonId}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const json = await res.json();
        setCandidates(json.candidates || []);
      }
    } finally {
      setLoadingCandidates(false);
    }
  };

  const handleAssignSub = async (candidate: SubstituteCandidateDTO) => {
    if (!selectedLessonForSub) return;
    const reqObj = data?.substitutionRequests.find(
      (r) => r.id === selectedReqId
    );
    const res = await fetch("/api/admin/substitutions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lessonId: selectedLessonForSub,
        substituteTeacherId: candidate.teacherId,
        substituteRoomId: candidate.recommendedRoomId,
        date: reqObj?.date || new Date().toISOString().slice(0, 10),
        reason: reqObj?.reason || "Замена назначена администратором",
        requestId: selectedReqId ?? undefined,
      }),
    });
    if (res.ok) {
      setCandidates([]);
      setSelectedLessonForSub(null);
      setSelectedReqId(null);
      await loadOverview();
    }
  };

  const handleCancelSub = async (substitutionId: number) => {
    const res = await fetch("/api/admin/substitutions", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ substitutionId }),
    });
    if (res.ok) {
      await loadOverview();
    }
  };

  const handleOptimizeGaps = async () => {
    setApplyingGen(true);
    try {
      const res = await fetch("/api/admin/generate", { method: "POST" });
      if (res.ok) {
        await loadOverview();
        await loadGeneratorPlan();
      }
    } finally {
      setApplyingGen(false);
    }
  };

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeacherFull.trim() || !newTeacherShort.trim()) return;
    const res = await fetch("/api/admin/dictionaries/teachers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: newTeacherFull.trim(),
        shortName: newTeacherShort.trim(),
        department: newTeacherDept.trim() || "Информационные технологии",
        email: `${Date.now()}@demo.edu.kz`,
      }),
    });
    if (res.ok) {
      setNewTeacherFull("");
      setNewTeacherShort("");
      setNewTeacherDept("");
      await loadOverview();
    }
  };

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupCode.trim()) return;
    const res = await fetch("/api/admin/dictionaries/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: newGroupCode.trim(),
        shift: newGroupShift,
        studentCount: newGroupCount,
        specialty: "Информационные системы",
      }),
    });
    if (res.ok) {
      setNewGroupCode("");
      await loadOverview();
    }
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomNum.trim()) return;
    const res = await fetch("/api/admin/dictionaries/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        number: newRoomNum.trim(),
        name: `Аудитория ${newRoomNum.trim()}`,
        type: newRoomType,
        capacity: newRoomCap,
        building: "Корпус А",
      }),
    });
    if (res.ok) {
      setNewRoomNum("");
      await loadOverview();
    }
  };

  const handleDeleteDict = async (
    entity: "teachers" | "groups" | "rooms" | "subjects",
    id: number
  ) => {
    const res = await fetch(`/api/admin/dictionaries/${entity}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      await loadOverview();
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const handleRestoreLog = async (auditLogId: number) => {
    setRestoringLogId(auditLogId);
    setRestoreFeedback(null);
    try {
      const res = await fetch("/api/admin/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ auditLogId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setRestoreFeedback(json.error || "Conflict on restore");
        return;
      }
      setRestoreFeedback(t.restoredText);
      await loadOverview();
      await loadGeneratorPlan();
    } finally {
      setRestoringLogId(null);
    }
  };

  const handleResetDemo = async () => {
    if (!window.confirm(t.resetDemoConfirm)) return;
    setResettingDemo(true);
    try {
      const res = await fetch("/api/admin/reset-demo", { method: "POST" });
      if (res.ok) {
        await loadOverview();
        await loadGeneratorPlan();
        setDrawerOpen(false);
      }
    } finally {
      setResettingDemo(false);
    }
  };

  const dayShortMap = useMemo(
    () => new Map<number, string>(t.days.map((d) => [d.id, d.short])),
    [t.days]
  );

  const pendingReqCount = data
    ? data.substitutionRequests.filter((r) => r.status === "PENDING").length
    : 0;

  const workloadByTeacher = useMemo(() => {
    const map = new Map<number, TeacherWorkloadDTO>();
    if (!data) return map;
    for (const w of data.workloads) map.set(w.teacherId, w);
    return map;
  }, [data]);

  const tabItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
  }> = [
    { id: "timeline", label: t.adminTabs.timeline, icon: CalendarRange },
    { id: "editor", label: t.adminTabs.editor, icon: CalendarClock },
    { id: "lessons", label: t.adminTabs.lessons, icon: Database },
    {
      id: "subs",
      label: t.adminTabs.subs,
      icon: ArrowLeftRight,
      badge: pendingReqCount > 0 ? pendingReqCount : undefined,
    },
    { id: "generator", label: t.adminTabs.generator, icon: Gauge },
    { id: "dicts", label: t.adminTabs.dicts, icon: BookOpen },
    { id: "ai", label: t.adminTabs.ai, icon: Bot },
    { id: "audit", label: t.adminTabs.audit, icon: History },
  ];

  const qualityScore = data?.quality.score ?? 100;
  const ringCircumference = 238.76;
  const ringOffset = ringCircumference * (1 - qualityScore / 100);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Topbar matching / */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Badge variant="default" className="shrink-0 font-semibold">
              ADMIN
            </Badge>
            <button
              type="button"
              onClick={() => setActiveTab("generator")}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-muted px-2.5 py-1 text-xs hover:bg-accent transition-colors"
            >
              <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>
                {t.adminQualityLabel}: <strong>{qualityScore}</strong>/100
              </span>
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setDrawerOpen(true)}
            aria-label={t.menuTitle}
          >
            <Menu className="size-4" />
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 space-y-5">
        {/* Browser-Tab Expanding Icon Switcher */}
        <div
          className="flex flex-wrap items-center gap-1.5 border-b border-border pb-3"
          role="tablist"
        >
          {tabItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                title={item.label}
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-2 h-8 rounded-lg border px-2.5 text-xs font-medium transition-all duration-200 cursor-pointer ${
                  isActive
                    ? "border-border bg-primary text-primary-foreground shadow-xs"
                    : "border-transparent bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="size-3.5 shrink-0" />
                {isActive && (
                  <span className="animate-in fade-in-0 slide-in-from-left-1 duration-150 whitespace-nowrap">
                    {item.label}
                  </span>
                )}
                {item.badge !== undefined && (
                  <span
                    className={`inline-flex items-center justify-center rounded-full px-1.5 text-[10px] font-semibold ${
                      isActive
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-amber-500/20 text-amber-700 dark:text-amber-400"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {loading || !data ? (
          <div className="space-y-3">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : (
          <div
            key={activeTab}
            className="animate-in fade-in-0 slide-in-from-bottom-1 duration-200"
          >
            {/* TAB 0: INTERACTIVE NOTION TIMELINE DISPATCHER */}
            {activeTab === "timeline" && (
              <div className="space-y-4">
                <TimelineView
                  groups={data.groups}
                  rooms={data.rooms}
                  teachers={data.teachers}
                  lessons={data.lessons}
                  selectedDay={timelineDay}
                  onChangeDay={setTimelineDay}
                  interactive
                  onLessonClick={(lesson) => {
                    setInspectLesson(lesson);
                    handleSuggestSub(lesson.id);
                  }}
                  onEmptySlotClick={({
                    dayOfWeek,
                    axis,
                    rowId,
                    hour,
                  }: {
                    dayOfWeek: number;
                    axis: TimelineAxis;
                    rowId: number;
                    hour: number;
                  }) => {
                    setFormDay(dayOfWeek);
                    let targetShift = 1;
                    if (axis === "groups") {
                      setFormGroupId(rowId);
                      targetShift =
                        data.groups.find((g) => g.id === rowId)?.shift ?? 1;
                    } else if (axis === "rooms") {
                      setFormRoomId(rowId);
                      targetShift = hour >= 13 ? 2 : 1;
                    } else {
                      setFormTeacherId(rowId);
                      targetShift = hour >= 13 ? 2 : 1;
                    }

                    const shiftSlots = data.timeSlots.filter(
                      (s) => s.shift === targetShift
                    );
                    const matchedSlot =
                      shiftSlots.find(
                        (s) => Number(s.startTime.split(":")[0]) >= hour
                      ) || shiftSlots[0];
                    if (matchedSlot) setFormSlotId(matchedSlot.id);
                    setQuickAddOpen(true);
                  }}
                />
              </div>
            )}

            {/* TAB 1: EDITOR & CONFLICTS */}
            {activeTab === "editor" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <section className="rounded-lg border border-border bg-card overflow-hidden">
                  <div className="border-b border-border bg-muted/30 px-4 py-3">
                    <h2 className="text-sm font-semibold">
                      {t.editorFormTitle}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {t.editorFormDesc}
                    </p>
                  </div>

                  <div className="p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">{t.dayLabel}</Label>
                        <select
                          value={formDay}
                          onChange={(e) => setFormDay(Number(e.target.value))}
                          className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                        >
                          {t.days.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.full}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs">{t.selectGroup}</Label>
                        <select
                          value={formGroupId}
                          onChange={(e) =>
                            setFormGroupId(Number(e.target.value))
                          }
                          className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                        >
                          {data.groups.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.code} ({g.studentCount} {t.studentsCount},{" "}
                              {g.shift} см.)
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs">{t.slotLabel}</Label>
                        <select
                          value={formSlotId}
                          onChange={(e) => setFormSlotId(Number(e.target.value))}
                          className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                        >
                          {data.timeSlots.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.shift} см. {s.slotNumber} п. ({s.startTime}-
                              {s.endTime})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs">{t.subjectLabel}</Label>
                        <select
                          value={formSubjectId}
                          onChange={(e) =>
                            setFormSubjectId(Number(e.target.value))
                          }
                          className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                        >
                          {data.subjects.map((sb) => (
                            <option key={sb.id} value={sb.id}>
                              {locale === "kz" ? sb.nameKz : sb.nameRu}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs">{t.selectTeacher}</Label>
                        <select
                          value={formTeacherId}
                          onChange={(e) =>
                            setFormTeacherId(Number(e.target.value))
                          }
                          className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                        >
                          {data.teachers.map((tc) => (
                            <option key={tc.id} value={tc.id}>
                              {tc.shortName}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs">{t.selectRoom}</Label>
                        <select
                          value={formRoomId}
                          onChange={(e) => setFormRoomId(Number(e.target.value))}
                          className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                        >
                          {data.rooms.map((rm) => (
                            <option key={rm.id} value={rm.id}>
                              {rm.number} ({rm.capacity} мест,{" "}
                              {t.roomTypes[rm.type]})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {conflictCheck && conflictCheck.hasHardConflict && (
                      <Alert variant="destructive">
                        <AlertTitle>{t.conflictsDetectedTitle}</AlertTitle>
                        <AlertDescription className="space-y-1">
                          {conflictCheck.conflicts.map((c, idx) => (
                            <div key={idx}>
                              {idx + 1}.{" "}
                              {locale === "kz" ? c.messageKz : c.messageRu}
                            </div>
                          ))}
                        </AlertDescription>
                      </Alert>
                    )}

                    {conflictCheck &&
                      !conflictCheck.hasHardConflict &&
                      conflictCheck.warnings.length > 0 && (
                        <Alert className="border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300">
                          <AlertTitle>{t.warningsDetectedTitle}</AlertTitle>
                          <AlertDescription>
                            {conflictCheck.warnings.map((w, idx) => (
                              <div key={idx}>
                                {locale === "kz" ? w.messageKz : w.messageRu}
                              </div>
                            ))}
                          </AlertDescription>
                        </Alert>
                      )}

                    {conflictCheck &&
                      !conflictCheck.hasHardConflict &&
                      conflictCheck.warnings.length === 0 && (
                        <Alert className="border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300">
                          <AlertTitle className="flex items-center gap-1.5">
                            <CheckCircle2 className="size-3.5" />
                            {t.noConflictsTitle}
                          </AlertTitle>
                          <AlertDescription>{t.noConflictsDesc}</AlertDescription>
                        </Alert>
                      )}

                    <div className="flex justify-end">
                      <Button
                        type="button"
                        disabled={
                          savingLesson || Boolean(conflictCheck?.hasHardConflict)
                        }
                        onClick={handleSaveLesson}
                      >
                        <Plus className="size-4" />
                        {t.saveLessonBtn}
                      </Button>
                    </div>
                  </div>
                </section>

                <section className="rounded-lg border border-border bg-card overflow-hidden">
                  <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-3">
                    <div>
                      <h2 className="text-sm font-semibold">{t.adminTabs.lessons}</h2>
                      <p className="text-xs text-muted-foreground">
                        {data.groups.length} {t.dictsGroups.toLowerCase()} /{" "}
                        {data.teachers.length} {t.dictsTeachers.toLowerCase()} /{" "}
                        {data.rooms.length} {t.dictsRooms.toLowerCase()}
                      </p>
                    </div>
                    <Badge variant="secondary">{data.lessons.length}</Badge>
                  </div>
                  <div className="p-4 space-y-3 text-xs">
                    <div className="divide-y divide-border rounded-md border border-border">
                      {data.lessons.slice(0, 6).map((l) => (
                        <div
                          key={l.id}
                          className="flex items-center justify-between gap-2 px-3 py-2"
                        >
                          <span className="font-mono text-muted-foreground">
                            {dayShortMap.get(l.dayOfWeek)} {l.startTime}
                          </span>
                          <span className="font-medium truncate flex-1">
                            {l.groupCode} - {locale === "kz" ? l.subjectKz : l.subjectRu}
                          </span>
                          <Badge variant="outline" className="font-mono">
                            {l.roomNumber}
                          </Badge>
                        </div>
                      ))}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => setActiveTab("lessons")}
                    >
                      <Database className="size-3.5" />
                      {t.allLessonsTitle} ({data.lessons.length})
                    </Button>
                  </div>
                </section>
              </div>
            )}

            {/* TAB 2: LESSONS DATABASE (3 VIEW MODES) */}
            {activeTab === "lessons" && (() => {
              const visibleLessons = data.lessons.filter((l) =>
                lessonsGroupFilter === 0 ? true : l.groupId === lessonsGroupFilter
              );
              return (
                <section className="rounded-lg border border-border bg-card overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Database className="size-4 text-muted-foreground" />
                      <h2 className="text-sm font-semibold">{t.allLessonsTitle}</h2>
                      <Badge variant="secondary">{visibleLessons.length}</Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center rounded-lg border border-border bg-muted p-0.5">
                        <button
                          type="button"
                          onClick={() => setLessonsViewMode("list")}
                          title={t.layoutList}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${
                            lessonsViewMode === "list"
                              ? "bg-background text-foreground shadow-xs"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <Rows3 className="size-3.5" />
                          <span className="hidden sm:inline">{t.layoutList}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setLessonsViewMode("grid")}
                          title={t.layoutGrid}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${
                            lessonsViewMode === "grid"
                              ? "bg-background text-foreground shadow-xs"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <LayoutGrid className="size-3.5" />
                          <span className="hidden sm:inline">{t.layoutGrid}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setLessonsViewMode("table")}
                          title={t.layoutTable}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${
                            lessonsViewMode === "table"
                              ? "bg-background text-foreground shadow-xs"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <Table2 className="size-3.5" />
                          <span className="hidden sm:inline">{t.layoutTable}</span>
                        </button>
                      </div>

                      <select
                        value={lessonsGroupFilter}
                        onChange={(e) => setLessonsGroupFilter(Number(e.target.value))}
                        className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
                      >
                        <option value={0}>{t.selectGroup}: *</option>
                        {data.groups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.code}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {lessonsViewMode === "list" && (
                    <div className="divide-y divide-border">
                      {visibleLessons.map((l) => (
                        <div
                          key={l.id}
                          className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs hover:bg-muted/30"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono font-medium">
                                {dayShortMap.get(l.dayOfWeek)} {l.startTime}-{l.endTime}
                              </span>
                              <Badge variant="secondary">{l.groupCode}</Badge>
                              <Badge variant="outline" className="font-mono">
                                {t.roomShort} {l.roomNumber}
                              </Badge>
                            </div>
                            <div className="font-medium mt-0.5">
                              {locale === "kz" ? l.subjectKz : l.subjectRu} -{" "}
                              <span className="text-muted-foreground">
                                {l.teacherShort}
                              </span>
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleDeleteLesson(l.id)}
                            title={t.deleteBtn}
                          >
                            <Trash2 className="size-3.5 text-muted-foreground" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  {lessonsViewMode === "grid" && (
                    <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {visibleLessons.map((l) => (
                        <div
                          key={l.id}
                          className="rounded-lg border border-border bg-background p-3 space-y-2 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-medium text-muted-foreground">
                              {dayShortMap.get(l.dayOfWeek)} {l.startTime}
                            </span>
                            <div className="flex items-center gap-1">
                              <Badge variant="secondary">{l.groupCode}</Badge>
                              <Badge variant="outline" className="font-mono">
                                {l.roomNumber}
                              </Badge>
                            </div>
                          </div>
                          <div className="font-medium text-sm leading-snug">
                            {locale === "kz" ? l.subjectKz : l.subjectRu}
                          </div>
                          <div className="flex items-center justify-between pt-1 border-t border-border">
                            <span className="text-muted-foreground">{l.teacherShort}</span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => handleDeleteLesson(l.id)}
                              title={t.deleteBtn}
                            >
                              <Trash2 className="size-3.5 text-muted-foreground" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {lessonsViewMode === "table" && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                            <th className="py-2.5 px-3 text-left font-medium">{t.dayLabel}</th>
                            <th className="py-2.5 px-3 text-left font-medium">{t.slotLabel}</th>
                            <th className="py-2.5 px-3 text-left font-medium">{t.selectGroup}</th>
                            <th className="py-2.5 px-3 text-left font-medium">{t.subjectLabel}</th>
                            <th className="py-2.5 px-3 text-left font-medium">{t.selectTeacher}</th>
                            <th className="py-2.5 px-3 text-left font-medium">{t.selectRoom}</th>
                            <th className="py-2.5 px-3 text-right font-medium"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {visibleLessons.map((l) => (
                            <tr key={l.id} className="hover:bg-muted/30">
                              <td className="py-2 px-3 font-medium">
                                {dayShortMap.get(l.dayOfWeek)}
                              </td>
                              <td className="py-2 px-3 font-mono">
                                {l.startTime}-{l.endTime}
                              </td>
                              <td className="py-2 px-3">
                                <Badge variant="secondary">{l.groupCode}</Badge>
                              </td>
                              <td className="py-2 px-3 font-medium">
                                {locale === "kz" ? l.subjectKz : l.subjectRu}
                              </td>
                              <td className="py-2 px-3 text-muted-foreground">
                                {l.teacherShort}
                              </td>
                              <td className="py-2 px-3 font-mono">{l.roomNumber}</td>
                              <td className="py-2 px-3 text-right">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => handleDeleteLesson(l.id)}
                                  title={t.deleteBtn}
                                >
                                  <Trash2 className="size-3.5 text-muted-foreground" />
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            })()}

            {/* TAB 2: SMART SUBSTITUTIONS */}
            {activeTab === "subs" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                  <section className="rounded-lg border border-border bg-card overflow-hidden">
                    <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-3">
                      <div>
                        <h2 className="text-sm font-semibold">
                          {t.subsIncomingTitle}
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          {t.subsIncomingDesc}
                        </p>
                      </div>
                      <Badge variant="secondary">{pendingReqCount}</Badge>
                    </div>
                    <div className="divide-y divide-border">
                      {data.substitutionRequests.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">
                              {r.teacherShort} -{" "}
                              {locale === "kz" ? r.subjectKz : r.subjectRu} (
                              {r.groupCode})
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {dayShortMap.get(r.dayOfWeek)} {r.startTime} (
                              {r.date}) - {r.reason}
                            </div>
                          </div>
                          {r.status === "PENDING" ? (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleSuggestSub(r.lessonId, r.id)}
                            >
                              {t.findSubBtn}
                            </Button>
                          ) : (
                            <Badge variant="secondary">{r.status}</Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-lg border border-border bg-card overflow-hidden">
                    <div className="border-b border-border bg-muted/30 px-4 py-3">
                      <h2 className="text-sm font-semibold">
                        {t.subsCandidatesTitle}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {t.subsCandidatesDesc}
                      </p>
                    </div>

                    {loadingCandidates ? (
                      <div className="p-4 space-y-2">
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                      </div>
                    ) : candidates.length === 0 ? (
                      <div className="p-6 text-center text-xs text-muted-foreground">
                        {t.subsIncomingDesc}
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {candidates.slice(0, 6).map((c) => (
                          <div
                            key={c.teacherId}
                            className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                          >
                            <div>
                              <div className="font-medium flex items-center gap-2">
                                {c.shortName}
                                {c.sameDepartment && (
                                  <Badge
                                    variant="secondary"
                                    className="text-[10px]"
                                  >
                                    {c.department}
                                  </Badge>
                                )}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {c.hoursPerWeek} {t.hoursPerWeekUnit} -{" "}
                                {t.roomShort} {c.recommendedRoomNumber} (
                                {c.recommendedRoomCapacity})
                              </div>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleAssignSub(c)}
                            >
                              {t.assignSubBtn}
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>

                {/* Active substitutions */}
                <section className="rounded-lg border border-border bg-card overflow-hidden">
                  <div className="border-b border-border bg-muted/30 px-4 py-3">
                    <h2 className="text-sm font-semibold">{t.activeSubsTitle}</h2>
                  </div>
                  <div className="divide-y divide-border">
                    {data.substitutions
                      .filter((s) => s.status === "ACTIVE")
                      .map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                        >
                          <div>
                            <div className="font-medium">
                              {s.groupCode} ({dayShortMap.get(s.dayOfWeek)}{" "}
                              {s.startTime}, {s.date}):{" "}
                              {s.originalTeacherShort} -&gt;{" "}
                              {s.substituteTeacherShort} ({t.roomShort}{" "}
                              {s.substituteRoomNumber})
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {locale === "kz" ? s.subjectKz : s.subjectRu} -{" "}
                              {s.reason}
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleCancelSub(s.id)}
                          >
                            {t.cancelSubBtn}
                          </Button>
                        </div>
                      ))}
                  </div>
                </section>
              </div>
            )}

            {/* TAB 3: QUALITY INDEX & AUTO-GENERATOR */}
            {activeTab === "generator" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <section className="rounded-lg border border-border bg-card overflow-hidden">
                  <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-3">
                    <div>
                      <h2 className="text-sm font-semibold">{t.qualityTitle}</h2>
                      <p className="text-xs text-muted-foreground">
                        {t.qualityDesc}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    >
                      {qualityScore}/100
                    </Badge>
                  </div>

                  <div className="p-4 flex flex-col sm:flex-row items-center gap-5">
                    <div className="relative size-24 shrink-0">
                      <svg viewBox="0 0 92 92" className="size-24 -rotate-90">
                        <circle
                          cx="46"
                          cy="46"
                          r="38"
                          fill="none"
                          stroke="var(--muted)"
                          strokeWidth="8"
                        />
                        <circle
                          cx="46"
                          cy="46"
                          r="38"
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="8"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                          className="transition-all duration-500"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-xl font-bold">{qualityScore}</span>
                        <span className="text-[10px] text-muted-foreground">
                          / 100
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 w-full divide-y divide-border text-xs">
                      <div className="flex items-center justify-between py-2">
                        <span>{t.qualityCriteria.conflicts}</span>
                        <Badge variant="secondary" className="font-mono">
                          {data.quality.conflictScore} / 40
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <span>{t.qualityCriteria.rooms}</span>
                        <Badge variant="secondary" className="font-mono">
                          {data.quality.roomScore} / 25
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <span>{t.qualityCriteria.gaps}</span>
                        <Badge variant="secondary" className="font-mono">
                          {data.quality.gapScore} / 20 ({data.quality.gapCount})
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <span>{t.qualityCriteria.balance}</span>
                        <Badge variant="secondary" className="font-mono">
                          {data.quality.balanceScore} / 15
                        </Badge>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="rounded-lg border border-border bg-card overflow-hidden">
                  <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-3">
                    <div>
                      <h2 className="text-sm font-semibold">{t.optimizeTitle}</h2>
                      <p className="text-xs text-muted-foreground">
                        {t.optimizeDesc}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        applyingGen || !genPlan || genPlan.moves.length === 0
                      }
                      onClick={handleOptimizeGaps}
                    >
                      <Sparkles className="size-3.5" />
                      {t.optimizeBtn}
                    </Button>
                  </div>

                  <div className="p-4">
                    {!genPlan || genPlan.moves.length === 0 ? (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        {t.noGapsText}
                      </div>
                    ) : (
                      <div className="divide-y divide-border text-xs">
                        {genPlan.moves.map((m, i) => (
                          <div key={i} className="py-2.5 space-y-0.5">
                            <div className="font-medium">
                              {m.groupCode} -{" "}
                              {locale === "kz" ? m.subjectKz : m.subjectRu}
                            </div>
                            <div className="text-muted-foreground">
                              {dayShortMap.get(m.dayOfWeek)}: {m.fromSlotNumber}{" "}
                              {t.pairLabel} -&gt; {m.toSlotNumber} {t.pairLabel}{" "}
                              ({t.roomShort} {m.roomNumber})
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* TAB 4: DICTIONARIES & WORKLOAD */}
            {activeTab === "dicts" && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["teachers", t.dictsTeachers],
                      ["groups", t.dictsGroups],
                      ["rooms", t.dictsRooms],
                      ["subjects", t.dictsSubjects],
                    ] as const
                  ).map(([key, label]) => (
                    <Button
                      key={key}
                      type="button"
                      size="sm"
                      variant={dictSubTab === key ? "default" : "outline"}
                      onClick={() => setDictSubTab(key)}
                    >
                      {label}
                    </Button>
                  ))}
                </div>

                {dictSubTab === "teachers" && (
                  <section className="rounded-lg border border-border bg-card overflow-hidden">
                    <form
                      onSubmit={handleAddTeacher}
                      className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-4 border-b border-border bg-muted/20"
                    >
                      <Input
                        placeholder="ФИО полностью"
                        value={newTeacherFull}
                        onChange={(e) => setNewTeacherFull(e.target.value)}
                      />
                      <Input
                        placeholder="Кратко (Иванов И.И.)"
                        value={newTeacherShort}
                        onChange={(e) => setNewTeacherShort(e.target.value)}
                      />
                      <Input
                        placeholder="Кафедра"
                        value={newTeacherDept}
                        onChange={(e) => setNewTeacherDept(e.target.value)}
                      />
                      <Button type="submit" size="sm">
                        <Plus className="size-4" />
                        {t.addBtn}
                      </Button>
                    </form>
                    <div className="divide-y divide-border">
                      {data.teachers.map((tc) => {
                        const wl = workloadByTeacher.get(tc.id);
                        return (
                          <div
                            key={tc.id}
                            className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                          >
                            <div>
                              <div className="font-medium">{tc.shortName}</div>
                              <div className="text-xs text-muted-foreground">
                                {tc.department} - {wl?.lessonsPerWeek ?? 0}{" "}
                                {t.pairsPerWeekPrefix} ({wl?.hoursPerWeek ?? 0}{" "}
                                {t.hoursPerWeekUnit})
                              </div>
                            </div>
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              onClick={() =>
                                handleDeleteDict("teachers", tc.id)
                              }
                            >
                              <Trash2 className="size-3.5 text-muted-foreground" />
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {dictSubTab === "groups" && (
                  <section className="rounded-lg border border-border bg-card overflow-hidden">
                    <form
                      onSubmit={handleAddGroup}
                      className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-4 border-b border-border bg-muted/20"
                    >
                      <Input
                        placeholder="Код (ИТ-26-1)"
                        value={newGroupCode}
                        onChange={(e) => setNewGroupCode(e.target.value)}
                      />
                      <select
                        value={newGroupShift}
                        onChange={(e) =>
                          setNewGroupShift(Number(e.target.value))
                        }
                        className="h-8 rounded-md border border-input bg-background px-2 text-sm"
                      >
                        <option value={1}>{t.shift1}</option>
                        <option value={2}>{t.shift2}</option>
                      </select>
                      <Input
                        type="number"
                        value={newGroupCount}
                        onChange={(e) =>
                          setNewGroupCount(Number(e.target.value))
                        }
                      />
                      <Button type="submit" size="sm">
                        <Plus className="size-4" />
                        {t.addBtn}
                      </Button>
                    </form>
                    <div className="divide-y divide-border">
                      {data.groups.map((g) => (
                        <div
                          key={g.id}
                          className="flex items-center justify-between px-4 py-2.5 text-sm"
                        >
                          <div>
                            <span className="font-medium">{g.code}</span>{" "}
                            <span className="text-xs text-muted-foreground">
                              - {g.shift} см., {g.studentCount}{" "}
                              {t.studentsCount} ({g.specialty})
                            </span>
                          </div>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => handleDeleteDict("groups", g.id)}
                          >
                            <Trash2 className="size-3.5 text-muted-foreground" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {dictSubTab === "rooms" && (
                  <section className="rounded-lg border border-border bg-card overflow-hidden">
                    <form
                      onSubmit={handleAddRoom}
                      className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-4 border-b border-border bg-muted/20"
                    >
                      <Input
                        placeholder="Номер (402)"
                        value={newRoomNum}
                        onChange={(e) => setNewRoomNum(e.target.value)}
                      />
                      <select
                        value={newRoomType}
                        onChange={(e) =>
                          setNewRoomType(e.target.value as RoomType)
                        }
                        className="h-8 rounded-md border border-input bg-background px-2 text-sm"
                      >
                        <option value="COMPUTER_LAB">
                          {t.roomTypes.COMPUTER_LAB}
                        </option>
                        <option value="LECTURE">{t.roomTypes.LECTURE}</option>
                        <option value="LAB">{t.roomTypes.LAB}</option>
                        <option value="SEMINAR">{t.roomTypes.SEMINAR}</option>
                      </select>
                      <Input
                        type="number"
                        value={newRoomCap}
                        onChange={(e) => setNewRoomCap(Number(e.target.value))}
                      />
                      <Button type="submit" size="sm">
                        <Plus className="size-4" />
                        {t.addBtn}
                      </Button>
                    </form>
                    <div className="divide-y divide-border">
                      {data.rooms.map((rm) => (
                        <div
                          key={rm.id}
                          className="flex items-center justify-between px-4 py-2.5 text-sm"
                        >
                          <div>
                            <span className="font-medium font-mono">
                              {rm.number}
                            </span>{" "}
                            <span className="text-xs text-muted-foreground">
                              - {t.roomTypes[rm.type]}, {rm.capacity} мест (
                              {rm.building})
                            </span>
                          </div>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => handleDeleteDict("rooms", rm.id)}
                          >
                            <Trash2 className="size-3.5 text-muted-foreground" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {dictSubTab === "subjects" && (
                  <section className="rounded-lg border border-border bg-card divide-y divide-border">
                    {data.subjects.map((sb) => (
                      <div
                        key={sb.id}
                        className="flex items-center justify-between px-4 py-2.5 text-sm"
                      >
                        <div>
                          <div className="font-medium">
                            {locale === "kz" ? sb.nameKz : sb.nameRu}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {sb.code} - {t.roomTypes[sb.requiredRoomType]}
                          </div>
                        </div>
                      </div>
                    ))}
                  </section>
                )}
              </div>
            )}

            {/* TAB 5: GEMINI AI */}
            {activeTab === "ai" && (
              <AiAssistantSection
                onApplied={async () => {
                  await loadOverview();
                  await loadGeneratorPlan();
                }}
              />
            )}

            {/* TAB 7: AUDIT LOG (TERMINAL + UNDO TRASH BIN) */}
            {activeTab === "audit" && (
              <section className="rounded-lg border border-border bg-card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Terminal className="size-4 text-muted-foreground" />
                    <div>
                      <h2 className="text-sm font-semibold">{t.auditTitle}</h2>
                      <p className="text-xs text-muted-foreground">
                        {t.auditDesc}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 rounded-md border border-border bg-muted p-0.5">
                    <button
                      type="button"
                      onClick={() => setAuditTrashOnly(false)}
                      className={`rounded px-2.5 py-1 text-xs font-medium ${
                        !auditTrashOnly
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground"
                      }`}
                    >
                      {t.auditFilterAll}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuditTrashOnly(true)}
                      className={`rounded px-2.5 py-1 text-xs font-medium ${
                        auditTrashOnly
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground"
                      }`}
                    >
                      {t.auditFilterTrash}
                    </button>
                  </div>
                </div>

                {restoreFeedback && (
                  <div className="border-b border-border bg-muted/40 px-4 py-2 text-xs font-medium">
                    {restoreFeedback}
                  </div>
                )}

                <div className="bg-zinc-950 text-zinc-100 font-mono text-xs p-4 space-y-2 max-h-[520px] overflow-y-auto">
                  {data.auditLogs
                    .filter((log) =>
                      auditTrashOnly
                        ? (log.action === "LESSON_DELETE" ||
                            log.action === "SUBSTITUTION_CANCEL") &&
                          Boolean(log.diffJson)
                        : true
                    )
                    .map((log) => {
                      const canRestore =
                        (log.action === "LESSON_DELETE" ||
                          log.action === "SUBSTITUTION_CANCEL") &&
                        Boolean(log.diffJson);
                      const timeStr = new Date(log.createdAt).toLocaleTimeString(
                        locale === "kz" ? "kk-KZ" : "ru-RU"
                      );
                      return (
                        <div
                          key={log.id}
                          className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/70 pb-1.5 last:border-b-0"
                        >
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="text-zinc-500">[{timeStr}]</span>
                            <span className="text-emerald-400">
                              {log.actorName}
                            </span>
                            <span
                              className={
                                canRestore
                                  ? "text-amber-400"
                                  : "text-sky-400"
                              }
                            >
                              {log.action}
                            </span>
                            <span className="text-zinc-200 break-words">
                              {log.summary}
                            </span>
                          </div>
                          {canRestore && (
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={restoringLogId === log.id}
                              onClick={() => handleRestoreLog(log.id)}
                              className="border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800 shrink-0"
                            >
                              <RotateCcw className="size-3" />
                              {t.restoreBtn}
                            </Button>
                          )}
                        </div>
                      );
                    })}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      {/* Quick-Add Lesson Dialog from Timeline Empty Cell */}
      <Dialog open={quickAddOpen} onOpenChange={setQuickAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.editorFormTitle}</DialogTitle>
            <DialogDescription>{t.editorFormDesc}</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <Label className="text-xs">{t.dayLabel}</Label>
              <select
                value={formDay}
                onChange={(e) => setFormDay(Number(e.target.value))}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
              >
                {t.days.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.full}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t.selectGroup}</Label>
              <select
                value={formGroupId}
                onChange={(e) => setFormGroupId(Number(e.target.value))}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
              >
                {data?.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.code} ({g.studentCount} {t.studentsCount})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t.slotLabel}</Label>
              <select
                value={formSlotId}
                onChange={(e) => setFormSlotId(Number(e.target.value))}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
              >
                {data?.timeSlots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shift} см. {s.startTime}-{s.endTime}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t.subjectLabel}</Label>
              <select
                value={formSubjectId}
                onChange={(e) => setFormSubjectId(Number(e.target.value))}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
              >
                {data?.subjects.map((sb) => (
                  <option key={sb.id} value={sb.id}>
                    {locale === "kz" ? sb.nameKz : sb.nameRu}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t.selectTeacher}</Label>
              <select
                value={formTeacherId}
                onChange={(e) => setFormTeacherId(Number(e.target.value))}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
              >
                {data?.teachers.map((tc) => (
                  <option key={tc.id} value={tc.id}>
                    {tc.shortName}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t.selectRoom}</Label>
              <select
                value={formRoomId}
                onChange={(e) => setFormRoomId(Number(e.target.value))}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
              >
                {data?.rooms.map((rm) => (
                  <option key={rm.id} value={rm.id}>
                    {rm.number} ({rm.capacity} мест)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {conflictCheck?.hasHardConflict && (
            <Alert variant="destructive">
              <AlertTitle>{t.conflictsDetectedTitle}</AlertTitle>
              <AlertDescription className="space-y-1">
                {conflictCheck.conflicts.map((c, idx) => (
                  <div key={idx}>
                    {locale === "kz" ? c.messageKz : c.messageRu}
                  </div>
                ))}
              </AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setQuickAddOpen(false)}
            >
              {t.cancelBtn}
            </Button>
            <Button
              type="button"
              disabled={savingLesson || Boolean(conflictCheck?.hasHardConflict)}
              onClick={async () => {
                await handleSaveLesson();
                setQuickAddOpen(false);
              }}
            >
              <Plus className="size-4" />
              {t.saveLessonBtn}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick Lesson Dispatcher Dialog (Smart Substitute + Delete from Timeline) */}
      <Dialog
        open={Boolean(inspectLesson)}
        onOpenChange={(open) => {
          if (!open) setInspectLesson(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {inspectLesson &&
                (locale === "kz"
                  ? inspectLesson.subjectKz
                  : inspectLesson.subjectRu)}
            </DialogTitle>
            <DialogDescription>
              {inspectLesson &&
                `${dayShortMap.get(inspectLesson.dayOfWeek)} ${
                  inspectLesson.startTime
                }-${inspectLesson.endTime} - ${inspectLesson.groupCode} - ${
                  t.roomShort
                } ${inspectLesson.roomNumber}`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="text-xs font-medium text-muted-foreground">
              {t.subsCandidatesTitle}
            </div>
            {loadingCandidates ? (
              <Skeleton className="h-20 w-full" />
            ) : candidates.length === 0 ? (
              <div className="text-xs text-muted-foreground">
                {t.noConflictsDesc}
              </div>
            ) : (
              <div className="divide-y divide-border rounded-md border border-border max-h-48 overflow-y-auto">
                {candidates.slice(0, 4).map((c) => (
                  <div
                    key={c.teacherId}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-medium">{c.shortName}</div>
                      <div className="text-muted-foreground">
                        {c.hoursPerWeek} {t.hoursPerWeekUnit} - {t.roomShort}{" "}
                        {c.recommendedRoomNumber}
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      onClick={async () => {
                        await handleAssignSub(c);
                        setInspectLesson(null);
                      }}
                    >
                      {t.assignSubBtn}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            {inspectLesson && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="sm:mr-auto"
                onClick={async () => {
                  const id = inspectLesson.id;
                  setInspectLesson(null);
                  await handleDeleteLesson(id);
                }}
              >
                <Trash2 className="size-3.5" />
                {t.deleteBtn}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => setInspectLesson(null)}
            >
              {t.closeBtn}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Burger Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-sm overflow-y-auto p-0"
        >
          <SheetHeader className="border-b border-border px-5 py-4">
            <SheetTitle>{t.adminTitle}</SheetTitle>
            <SheetDescription>{t.menuDesc}</SheetDescription>
          </SheetHeader>

          <div className="p-5 space-y-5">
            <div className="space-y-1">
              {tabItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setDrawerOpen(false);
                    }}
                    className={`w-full flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="size-4" />
                      {item.label}
                    </span>
                    {item.badge !== undefined && (
                      <Badge variant="secondary">{item.badge}</Badge>
                    )}
                  </button>
                );
              })}
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm">
                {resolvedTheme === "dark" ? (
                  <Moon className="size-4 text-muted-foreground" />
                ) : (
                  <Sun className="size-4 text-muted-foreground" />
                )}
                <span>{t.themeLabel}</span>
              </div>
              <div className="flex items-center gap-1 rounded-md border border-border bg-muted p-0.5">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  className={`rounded px-2 py-1 text-xs font-medium ${
                    resolvedTheme !== "dark"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground"
                  }`}
                >
                  {t.themeLight}
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  className={`rounded px-2 py-1 text-xs font-medium ${
                    resolvedTheme === "dark"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground"
                  }`}
                >
                  {t.themeDark}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm">
                <Languages className="size-4 text-muted-foreground" />
                <span>{t.langLabel}</span>
              </div>
              <div className="flex items-center gap-1 rounded-md border border-border bg-muted p-0.5">
                <button
                  type="button"
                  onClick={() => setLocale("ru")}
                  className={`rounded px-2 py-1 text-xs font-medium ${
                    locale === "ru"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground"
                  }`}
                >
                  РУС
                </button>
                <button
                  type="button"
                  onClick={() => setLocale("kz")}
                  className={`rounded px-2 py-1 text-xs font-medium ${
                    locale === "kz"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground"
                  }`}
                >
                  ҚАЗ
                </button>
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <Button
                type="button"
                variant="outline"
                className="w-full justify-start"
                disabled={resettingDemo}
                onClick={handleResetDemo}
              >
                <RotateCcw className="size-4" />
                {resettingDemo ? t.resettingDemo : t.resetDemoBtn}
              </Button>
              <Link href="/" onClick={() => setDrawerOpen(false)} className="block">
                <Button variant="outline" className="w-full justify-start">
                  <ArrowLeft className="size-4" />
                  {t.backToSchedule}
                </Button>
              </Link>
              <Button
                type="button"
                variant="ghost"
                className="w-full justify-start text-muted-foreground"
                onClick={handleLogout}
              >
                <LogOut className="size-4" />
                {t.logout}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
