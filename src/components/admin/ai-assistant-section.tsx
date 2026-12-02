"use client";

import React, { useRef, useState } from "react";
import {
  Bot,
  CheckCircle2,
  FileText,
  FileUp,
  Sparkles,
  X,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLocale } from "@/components/providers/locale-provider";

interface PlannedAction {
  type: "SUBSTITUTE" | "MOVE_ROOM" | "OPTIMIZE_GAPS";
  lessonId?: number;
  substituteTeacherId?: number;
  targetRoomId?: number;
  reason?: string;
  description: string;
  valid: boolean;
  conflictMessage?: string;
}

export function AiAssistantSection({
  onApplied,
}: {
  onApplied: () => Promise<void>;
}) {
  const { locale, t } = useLocale();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [command, setCommand] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [mode, setMode] = useState<"gemini" | "fallback" | null>(null);
  const [actions, setActions] = useState<PlannedAction[]>([]);
  const [appliedDone, setAppliedDone] = useState(false);

  const quickChips =
    locale === "kz"
      ? [
          "Жұма күні ИТ-24-1 тобында Ахметовты ауыстыр",
          "ПО-25-1 тобын 401 аудиторияға ауыстыр",
          "Топтардағы бос терезелерді оңтайландыр",
        ]
      : [
          "Замени Ахметова в пятницу у группы ИТ-24-1",
          "Перенеси группу ПО-25-1 в 401 аудиторию",
          "Оптимизируй окна у групп",
        ];

  const handleAnalyze = async () => {
    if (!command.trim() && !file) return;
    setLoading(true);
    setAppliedDone(false);
    try {
      const form = new FormData();
      if (command.trim()) form.append("command", command.trim());
      if (file) form.append("file", file);

      const res = await fetch("/api/admin/ai", {
        method: "POST",
        body: form,
      });
      if (res.ok) {
        const json = await res.json();
        setMode(json.mode);
        setActions(json.actions || []);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    const validActions = actions.filter((a) => a.valid);
    if (validActions.length === 0) return;
    setApplying(true);
    try {
      const res = await fetch("/api/admin/ai", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actions: validActions }),
      });
      if (res.ok) {
        setAppliedDone(true);
        setActions([]);
        await onApplied();
      }
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      {/* Left: Stylish Composer + Drag & Drop PDF Zone */}
      <section className="rounded-lg border border-border bg-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-3">
          <div className="flex items-center gap-2">
            <Bot className="size-4 text-muted-foreground" />
            <div>
              <h2 className="text-sm font-semibold">{t.aiTitle}</h2>
              <p className="text-xs text-muted-foreground">{t.aiDesc}</p>
            </div>
          </div>
          {mode && (
            <Badge variant="secondary">
              {mode === "gemini" ? t.aiGeminiBadge : t.aiFallbackBadge}
            </Badge>
          )}
        </div>

        <div className="p-4 space-y-4">
          {/* Quick Command Chips */}
          <div className="flex flex-wrap gap-1.5">
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setCommand(chip)}
                className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Unified Stylish Command Composer */}
          <div className="rounded-lg border border-input bg-background focus-within:ring-2 focus-within:ring-ring/30 transition-shadow">
            <textarea
              rows={3}
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder={t.aiCommandPlaceholder}
              className="w-full resize-none bg-transparent px-3.5 pt-3 pb-2 text-sm outline-none placeholder:text-muted-foreground"
            />
            <div className="flex items-center justify-between border-t border-border bg-muted/20 px-3 py-2">
              <span className="text-[11px] text-muted-foreground">
                RU / ҚАЗ
              </span>
              <Button
                type="button"
                size="sm"
                disabled={loading || (!command.trim() && !file)}
                onClick={handleAnalyze}
              >
                <Sparkles className="size-3.5" />
                {t.aiGeneratePlanBtn}
              </Button>
            </div>
          </div>

          {/* Custom Stylish Drag & Drop PDF Zone (no ugly native file input) */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const picked = e.target.files?.[0] || null;
              setFile(picked);
            }}
          />

          {!file ? (
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped && dropped.type === "application/pdf") {
                  setFile(dropped);
                }
              }}
              className={`rounded-lg border border-dashed p-5 text-center cursor-pointer transition-colors ${
                dragging
                  ? "border-foreground bg-muted/60"
                  : "border-border bg-muted/20 hover:bg-muted/40"
              }`}
            >
              <FileUp className="size-5 mx-auto mb-2 text-muted-foreground" />
              <div className="text-xs font-medium">{t.aiDropTitle}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                {t.aiDropHint}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate">{file.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {Math.max(1, Math.round(file.size / 1024))} KB
                  </div>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => {
                  setFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
              >
                <X className="size-3.5" />
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Right: Preview Diff Card */}
      <section className="rounded-lg border border-border bg-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold">{t.aiPlanTitle}</h2>
            <p className="text-xs text-muted-foreground">{t.aiPlanDesc}</p>
          </div>
          {actions.length > 0 && (
            <Badge variant="secondary">{actions.length}</Badge>
          )}
        </div>

        <div className="divide-y divide-border">
          {actions.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              {appliedDone ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCircle2 className="size-4" />
                  {t.assignedText}
                </span>
              ) : (
                t.aiPlanDesc
              )}
            </div>
          ) : (
            actions.map((act, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between gap-3 px-4 py-3 text-sm"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {act.type}
                    </Badge>
                    <span className="font-medium truncate">
                      {act.description}
                    </span>
                  </div>
                  {act.conflictMessage && (
                    <div className="text-xs text-destructive flex items-center gap-1">
                      <AlertCircle className="size-3.5 shrink-0" />
                      {act.conflictMessage}
                    </div>
                  )}
                </div>
                <Badge
                  variant="outline"
                  className={
                    act.valid
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 shrink-0"
                      : "border-destructive/40 bg-destructive/10 text-destructive shrink-0"
                  }
                >
                  {act.valid ? "OK" : "CONFLICT"}
                </Badge>
              </div>
            ))
          )}
        </div>

        {actions.some((a) => a.valid) && (
          <div className="flex justify-end border-t border-border bg-muted/20 px-4 py-3">
            <Button
              type="button"
              disabled={applying}
              onClick={handleApply}
            >
              <CheckCircle2 className="size-4" />
              {t.aiApplyBtn}
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
