"use client";

import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import type { EnrichedLessonDTO } from "@/types/schedule";

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function LiveLessonBanner({
  lessons,
}: {
  lessons: EnrichedLessonDTO[];
}) {
  const { locale, t } = useLocale();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  if (!now) {
    return (
      <div className="inline-flex items-center gap-2 rounded-md border border-border bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground">
        <Clock className="size-3.5" />
        <span>...</span>
      </div>
    );
  }

  const jsDay = now.getDay(); // 0 Sun, 1 Mon .. 5 Fri
  const currentMins = now.getHours() * 60 + now.getMinutes();

  const todayLessons =
    jsDay >= 1 && jsDay <= 5
      ? lessons
          .filter((l) => l.dayOfWeek === jsDay && !l.isCancelled)
          .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
      : [];

  if (todayLessons.length === 0) {
    return (
      <div className="inline-flex items-center gap-2 rounded-md border border-border bg-muted/60 px-2.5 py-1.5 sm:py-1 text-xs text-muted-foreground max-w-full">
        <Clock className="size-3.5 shrink-0" />
        <span className="leading-snug">{t.liveNoMore}</span>
      </div>
    );
  }

  const ongoing = todayLessons.find(
    (l) =>
      currentMins >= toMinutes(l.startTime) &&
      currentMins <= toMinutes(l.endTime)
  );

  if (ongoing) {
    const subj = locale === "kz" ? ongoing.subjectKz : ongoing.subjectRu;
    return (
      <div className="inline-flex items-center gap-2 rounded-md border border-border bg-primary text-primary-foreground px-2.5 py-1.5 sm:py-1 text-xs font-medium max-w-full">
        <span className="size-1.5 rounded-full bg-emerald-400 shrink-0" />
        <span className="leading-snug">
          {t.liveNow}: {subj} ({t.roomShort} {ongoing.roomNumber})
        </span>
      </div>
    );
  }

  const upcoming = todayLessons.find(
    (l) => toMinutes(l.startTime) > currentMins
  );

  if (upcoming) {
    const diff = toMinutes(upcoming.startTime) - currentMins;
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    const waitStr =
      h > 0 ? `${h} ${t.hourShort} ${m} ${t.minShort}` : `${m} ${t.minShort}`;
    const subj = locale === "kz" ? upcoming.subjectKz : upcoming.subjectRu;
    return (
      <div className="inline-flex items-center gap-2 rounded-md border border-border bg-muted px-2.5 py-1.5 sm:py-1 text-xs text-foreground max-w-full">
        <Clock className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="leading-snug">
          {t.liveNext} ({upcoming.startTime}, {t.liveStartsIn} {waitStr}):{" "}
          <strong>{subj}</strong>
        </span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2 rounded-md border border-border bg-muted/60 px-2.5 py-1.5 sm:py-1 text-xs text-muted-foreground max-w-full">
      <Clock className="size-3.5 shrink-0" />
      <span className="leading-snug">{t.liveTodayDone}</span>
    </div>
  );
}
