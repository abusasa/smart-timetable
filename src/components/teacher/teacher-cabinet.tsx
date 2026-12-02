"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  Clock,
  Languages,
  LogOut,
  Menu,
  Moon,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

interface TeacherLesson {
  id: number;
  dayOfWeek: number;
  slotNumber: number;
  startTime: string;
  endTime: string;
  groupCode: string;
  subjectRu: string;
  subjectKz: string;
  roomNumber: string;
  hasSubstitution: boolean;
  substituteTeacherShort?: string;
}

interface TeacherRequest {
  id: number;
  lessonId: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  groupCode: string;
  subjectRu: string;
  subjectKz: string;
  date: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  adminNote?: string | null;
}

interface DashboardData {
  teacher: {
    id: number;
    shortName: string;
    fullName: string;
    department: string;
  };
  workload: {
    lessonsPerWeek: number;
    hoursPerWeek: number;
    byDay: Record<number, number>;
  };
  lessons: TeacherLesson[];
  requests: TeacherRequest[];
}

export function TeacherCabinet() {
  const router = useRouter();
  const { locale, setLocale, t } = useLocale();
  const { resolvedTheme, setTheme } = useTheme();

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [activeLesson, setActiveLesson] = useState<TeacherLesson | null>(null);
  const [activeExistingReq, setActiveExistingReq] =
    useState<TeacherRequest | null>(null);
  const [formDate, setFormDate] = useState("2026-12-07");
  const [formReason, setFormReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/teacher/dashboard", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        router.push("/login");
        return;
      }
      if (!res.ok) return;
      const json: DashboardData = await res.json();
      setData(json);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const pendingByLesson = useMemo(() => {
    const map = new Map<number, TeacherRequest>();
    if (!data) return map;
    for (const r of data.requests) {
      if (r.status === "PENDING") {
        map.set(r.lessonId, r);
      }
    }
    return map;
  }, [data]);

  const dayShortMap = useMemo(
    () => new Map<number, string>(t.days.map((d) => [d.id, d.short])),
    [t.days]
  );

  const openModalForLesson = (lesson: TeacherLesson) => {
    const existing = pendingByLesson.get(lesson.id) || null;
    setActiveLesson(lesson);
    setActiveExistingReq(existing);
    if (existing) {
      setFormDate(existing.date);
      setFormReason(existing.reason);
    } else {
      setFormDate(new Date().toISOString().slice(0, 10));
      setFormReason("");
    }
    setModalOpen(true);
  };

  const isModified = useMemo(() => {
    if (!activeExistingReq) return false;
    return (
      formDate !== activeExistingReq.date ||
      formReason.trim() !== activeExistingReq.reason
    );
  }, [activeExistingReq, formDate, formReason]);

  const handleSendNew = async () => {
    if (!activeLesson) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/teacher/substitution-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId: activeLesson.id,
          date: formDate,
          reason: formReason.trim() || "Уважительная причина",
        }),
      });
      if (res.ok) {
        setModalOpen(false);
        await loadDashboard();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateExisting = async () => {
    if (!activeExistingReq) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/teacher/substitution-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: activeExistingReq.id,
          date: formDate,
          reason: formReason.trim() || activeExistingReq.reason,
        }),
      });
      if (res.ok) {
        setModalOpen(false);
        await loadDashboard();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdrawExisting = async () => {
    if (!activeExistingReq) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/teacher/substitution-requests", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: activeExistingReq.id }),
      });
      if (res.ok) {
        setModalOpen(false);
        await loadDashboard();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const byDaySummary = useMemo(() => {
    if (!data) return "";
    return t.days
      .map((d) => ({ short: d.short, count: data.workload.byDay[d.id] || 0 }))
      .filter((x) => x.count > 0)
      .map((x) => `${x.short}: ${x.count}`)
      .join(", ");
  }, [data, t.days]);

  const nearestLesson = data?.lessons[0] ?? null;
  const pendingCount = data
    ? data.requests.filter((r) => r.status === "PENDING").length
    : 0;

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Topbar matching / */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Badge variant="outline" className="shrink-0 font-semibold">
              {data?.teacher.shortName || t.teacherCabinet}
            </Badge>
            {nearestLesson && (
              <div className="hidden sm:inline-flex items-center gap-2 rounded-md border border-border bg-muted px-2.5 py-1 text-xs truncate">
                <Clock className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">
                  {t.nearestLessonLabel}: {dayShortMap.get(nearestLesson.dayOfWeek)}{" "}
                  {nearestLesson.startTime} -{" "}
                  {locale === "kz"
                    ? nearestLesson.subjectKz
                    : nearestLesson.subjectRu}
                </span>
              </div>
            )}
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
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-8 w-64" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
            </div>
            <Skeleton className="h-72" />
          </div>
        ) : (
          data && (
            <div className="space-y-5 animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
              <div>
                <h1 className="text-xl font-semibold tracking-tight">
                  {t.teacherCabinet}
                </h1>
                <p className="text-xs text-muted-foreground">
                  {data.teacher.department} - {t.teacherSubtitle}
                </p>
              </div>

              {/* 3 Stat Cards - NO limits */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="rounded-lg border border-border bg-card p-4 space-y-1">
                  <div className="text-xs font-medium text-muted-foreground">
                    {t.workloadLabel}
                  </div>
                  <div className="text-2xl font-semibold tracking-tight">
                    {data.workload.hoursPerWeek} {t.hoursPerWeekUnit}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    «{data.workload.lessonsPerWeek} {t.pairsPerWeekPrefix}
                    {byDaySummary ? ` (${byDaySummary})` : ""}»
                  </div>
                </div>

                <div className="rounded-lg border border-border bg-card p-4 space-y-1">
                  <div className="text-xs font-medium text-muted-foreground">
                    {t.nearestLessonLabel}
                  </div>
                  <div className="text-base font-semibold leading-snug pt-1">
                    {nearestLesson
                      ? locale === "kz"
                        ? nearestLesson.subjectKz
                        : nearestLesson.subjectRu
                      : t.emptyDay}
                  </div>
                  {nearestLesson && (
                    <div className="text-xs text-muted-foreground">
                      {dayShortMap.get(nearestLesson.dayOfWeek)},{" "}
                      {nearestLesson.startTime}-{nearestLesson.endTime} -{" "}
                      {nearestLesson.groupCode} - {t.roomShort}{" "}
                      {nearestLesson.roomNumber}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-border bg-card p-4 space-y-1">
                  <div className="text-xs font-medium text-muted-foreground">
                    {t.myRequestsLabel}
                  </div>
                  <div className="text-2xl font-semibold tracking-tight">
                    {pendingCount}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {t.activeRequestsDesc}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                {/* Weekly Lessons */}
                <section className="rounded-lg border border-border bg-card overflow-hidden">
                  <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-3">
                    <div>
                      <h2 className="text-sm font-semibold">{t.myLessonsTitle}</h2>
                      <p className="text-xs text-muted-foreground">
                        {t.myLessonsDesc}
                      </p>
                    </div>
                    <Badge variant="secondary">{data.lessons.length}</Badge>
                  </div>

                  <div className="divide-y divide-border">
                    {data.lessons.map((l) => {
                      const hasPending = pendingByLesson.has(l.id);
                      const subj =
                        locale === "kz" ? l.subjectKz : l.subjectRu;
                      return (
                        <div
                          key={l.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 hover:bg-muted/30 transition-colors"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-medium">
                                {dayShortMap.get(l.dayOfWeek)} {l.startTime}-
                                {l.endTime}
                              </span>
                              <Badge variant="secondary" className="text-[11px]">
                                {l.groupCode}
                              </Badge>
                              <Badge
                                variant="outline"
                                className="font-mono text-[11px]"
                              >
                                {t.roomShort} {l.roomNumber}
                              </Badge>
                              {l.hasSubstitution && (
                                <Badge
                                  variant="outline"
                                  className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[10px]"
                                >
                                  {t.substitutionBadge}:{" "}
                                  {l.substituteTeacherShort}
                                </Badge>
                              )}
                            </div>
                            <div className="text-sm font-medium leading-snug">
                              {subj}
                            </div>
                          </div>

                          <Button
                            type="button"
                            size="sm"
                            variant={hasPending ? "secondary" : "outline"}
                            onClick={() => openModalForLesson(l)}
                            className="w-full sm:w-auto shrink-0"
                          >
                            {hasPending && (
                              <span className="size-1.5 rounded-full bg-amber-500" />
                            )}
                            {hasPending ? t.editRequestBtn : t.requestSubBtn}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Requests List */}
                <section className="rounded-lg border border-border bg-card overflow-hidden">
                  <div className="border-b border-border bg-muted/30 px-4 py-3">
                    <h2 className="text-sm font-semibold">{t.myRequestsTitle}</h2>
                    <p className="text-xs text-muted-foreground">
                      {t.myRequestsDesc}
                    </p>
                  </div>

                  <div className="divide-y divide-border">
                    {data.requests.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                        {t.noRequestsEmpty}
                      </div>
                    ) : (
                      data.requests.map((r) => {
                        const subj =
                          locale === "kz" ? r.subjectKz : r.subjectRu;
                        const linkedLesson = data.lessons.find(
                          (l) => l.id === r.lessonId
                        );
                        return (
                          <div
                            key={r.id}
                            className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/30 transition-colors"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-sm font-medium truncate">
                                {dayShortMap.get(r.dayOfWeek)} {r.startTime} -{" "}
                                {subj} ({r.groupCode})
                              </div>
                              <div className="text-xs text-muted-foreground truncate">
                                {r.date} - {r.reason}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Badge
                                variant="outline"
                                className={
                                  r.status === "APPROVED"
                                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                    : r.status === "REJECTED"
                                    ? "border-destructive/40 bg-destructive/10 text-destructive"
                                    : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                                }
                              >
                                {r.status === "APPROVED"
                                  ? t.statusApproved
                                  : r.status === "REJECTED"
                                  ? t.statusRejected
                                  : t.statusPending}
                              </Badge>
                              {r.status === "PENDING" && linkedLesson && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => openModalForLesson(linkedLesson)}
                                >
                                  {t.openRequestBtn}
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              </div>
            </div>
          )
        )}
      </main>

      {/* Burger Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="right" className="w-full sm:max-w-sm p-0">
          <SheetHeader className="border-b border-border px-5 py-4">
            <SheetTitle>{t.menuTitle}</SheetTitle>
            <SheetDescription>
              {data?.teacher.fullName || t.teacherCabinet}
            </SheetDescription>
          </SheetHeader>

          <div className="p-5 space-y-5">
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

      {/* Substitution Request Modal (State Machine) */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {activeExistingReq ? t.modalEditSubTitle : t.modalNewSubTitle}
            </DialogTitle>
            <DialogDescription>
              {activeLesson &&
                `${dayShortMap.get(activeLesson.dayOfWeek)} ${
                  activeLesson.startTime
                }-${activeLesson.endTime} - ${
                  locale === "kz"
                    ? activeLesson.subjectKz
                    : activeLesson.subjectRu
                } (${activeLesson.groupCode}, ${t.roomShort} ${
                  activeLesson.roomNumber
                })`}
            </DialogDescription>
          </DialogHeader>

          {activeExistingReq && (
            <Alert className="border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300">
              <AlertTitle>{t.modalAlreadySentTitle}</AlertTitle>
              <AlertDescription>{t.modalAlreadySentDesc}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="sub-date">{t.modalDateLabel}</Label>
              <Input
                id="sub-date"
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sub-reason">{t.modalReasonLabel}</Label>
              <Textarea
                id="sub-reason"
                value={formReason}
                onChange={(e) => setFormReason(e.target.value)}
                placeholder={t.modalReasonPlaceholder}
              />
            </div>
          </div>

          <DialogFooter>
            {!activeExistingReq ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  {t.cancelBtn}
                </Button>
                <Button
                  type="button"
                  disabled={submitting}
                  onClick={handleSendNew}
                >
                  {t.sendRequestBtn}
                </Button>
              </>
            ) : isModified ? (
              <>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={submitting}
                  onClick={handleWithdrawExisting}
                  className="sm:mr-auto"
                >
                  {t.withdrawShortBtn}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  {t.cancelBtn}
                </Button>
                <Button
                  type="button"
                  disabled={submitting}
                  onClick={handleUpdateExisting}
                >
                  {t.editRequestBtn}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  {t.closeBtn}
                </Button>
                <Button
                  type="button"
                  disabled={submitting}
                  onClick={handleWithdrawExisting}
                  className="bg-red-600 text-white hover:bg-red-700"
                >
                  {t.withdrawRequestBtn}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
