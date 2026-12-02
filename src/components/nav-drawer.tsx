"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { QRCodeSVG } from "qrcode.react";
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Languages,
  Moon,
  Printer,
  QrCode,
  Search,
  Smartphone,
  Sun,
  Users,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useLocale } from "@/components/providers/locale-provider";
import type {
  GroupDTO,
  RoomDTO,
  TeacherDTO,
  ViewMode,
} from "@/types/schedule";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface NavDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  selectedId: number | null;
  onChangeSelectedId: (id: number) => void;
  groups: GroupDTO[];
  teachers: TeacherDTO[];
  rooms: RoomDTO[];
  search: string;
  onChangeSearch: (q: string) => void;
  hideEmpty: boolean;
  onChangeHideEmpty: (val: boolean) => void;
  layoutMode: "list" | "grid" | "timeline";
  onChangeLayoutMode: (mode: "list" | "grid" | "timeline") => void;
  onOpenOnboarding: () => void;
  onCopyDay: () => void;
  copied: boolean;
  onExportExcel: () => void;
  onExportPdf: () => void;
  onPrint: () => void;
}

export function NavDrawer({
  open,
  onOpenChange,
  viewMode,
  onChangeViewMode,
  selectedId,
  onChangeSelectedId,
  groups,
  teachers,
  rooms,
  search,
  onChangeSearch,
  hideEmpty,
  onChangeHideEmpty,
  layoutMode,
  onChangeLayoutMode,
  onOpenOnboarding,
  onCopyDay,
  copied,
  onExportExcel,
  onExportPdf,
  onPrint,
}: NavDrawerProps) {
  const { locale, setLocale, t } = useLocale();
  const { resolvedTheme, setTheme } = useTheme();
  const [qrOpen, setQrOpen] = useState(false);
  const [currentUrl, setCurrentUrl] = useState("");
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    setCurrentUrl(window.location.origin);
    const ua = window.navigator.userAgent.toLowerCase();
    setIsIos(/iphone|ipad|ipod/.test(ua));
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;
    setIsStandalone(standalone);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-sm overflow-y-auto p-0"
        >
          <SheetHeader className="border-b border-border px-5 py-4">
            <SheetTitle>{t.menuTitle}</SheetTitle>
            <SheetDescription>{t.menuDesc}</SheetDescription>
          </SheetHeader>

          <div className="p-5 space-y-5">
            {/* 3 View Modes */}
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                {t.viewMode}
              </Label>
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-muted p-1">
                <button
                  type="button"
                  onClick={() => onChangeViewMode("group")}
                  className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                    viewMode === "group"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.modeGroup}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeViewMode("teacher")}
                  className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                    viewMode === "teacher"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.modeTeacher}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeViewMode("room")}
                  className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                    viewMode === "room"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.modeRoom}
                </button>
              </div>

              <div className="pt-1">
                <select
                  value={selectedId ?? ""}
                  onChange={(e) => onChangeSelectedId(Number(e.target.value))}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={t.viewMode}
                >
                  {viewMode === "group" &&
                    groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.code} ({g.shift === 1 ? "1 смена" : "2 смена"})
                      </option>
                    ))}
                  {viewMode === "teacher" &&
                    teachers.map((tc) => (
                      <option key={tc.id} value={tc.id}>
                        {tc.shortName}
                      </option>
                    ))}
                  {viewMode === "room" &&
                    rooms.map((rm) => (
                      <option key={rm.id} value={rm.id}>
                        {rm.number} ({rm.capacity} мест)
                      </option>
                    ))}
                </select>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={() => {
                  onOpenChange(false);
                  onOpenOnboarding();
                }}
              >
                <Users className="size-4" />
                {t.changeGroupBtn}
              </Button>
            </div>

            <Separator />

            {/* Search & Filters */}
            <div className="space-y-3">
              <Label htmlFor="drawer-search" className="text-xs text-muted-foreground">
                {t.searchLabel}
              </Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                <Input
                  id="drawer-search"
                  value={search}
                  onChange={(e) => onChangeSearch(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="pl-8"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <Label htmlFor="hide-empty-switch" className="text-sm font-normal">
                  {t.hideEmpty}
                </Label>
                <Switch
                  id="hide-empty-switch"
                  checked={hideEmpty}
                  onCheckedChange={onChangeHideEmpty}
                />
              </div>

              {/* Mobile-only Layout Mode Switcher (Cards vs Rows vs Timeline) */}
              <div className="md:hidden flex items-center justify-between pt-1">
                <span className="text-sm font-normal">{t.viewMode}</span>
                <div className="flex items-center gap-1 rounded-md border border-border bg-muted p-0.5">
                  <button
                    type="button"
                    onClick={() => onChangeLayoutMode("grid")}
                    className={`rounded px-2 py-1 text-xs font-medium ${
                      layoutMode === "grid"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground"
                    }`}
                  >
                    {t.layoutGrid}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLayoutMode("list")}
                    className={`rounded px-2 py-1 text-xs font-medium ${
                      layoutMode === "list"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground"
                    }`}
                  >
                    {t.layoutList}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLayoutMode("timeline")}
                    className={`rounded px-2 py-1 text-xs font-medium ${
                      layoutMode === "timeline"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground"
                    }`}
                  >
                    {t.layoutTimeline}
                  </button>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={onCopyDay}
              >
                {copied ? (
                  <Check className="size-4 text-emerald-600" />
                ) : (
                  <Copy className="size-4" />
                )}
                {copied ? t.copiedDay : t.copyDay}
              </Button>
            </div>

            <Separator />

            {/* Theme & Language */}
            <div className="space-y-3">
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
            </div>

            <Separator />

            {/* Export & QR */}
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                {t.exportTitle}
              </Label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onExportExcel}
                >
                  <FileSpreadsheet className="size-4" />
                  {t.exportExcel}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onExportPdf}
                >
                  <FileText className="size-4" />
                  {t.exportPdf}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onPrint}
                >
                  <Printer className="size-4" />
                  {t.exportPrint}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setQrOpen(true)}
                >
                  <QrCode className="size-4" />
                  {t.qrBtn}
                </Button>
              </div>
            </div>

            {/* PWA Install */}
            {!isStandalone && (deferredPrompt || isIos) && (
              <>
                <Separator />
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">
                    {t.pwaTitle}
                  </Label>
                  {deferredPrompt ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="w-full justify-start"
                      onClick={handleInstallPwa}
                    >
                      <Download className="size-4" />
                      {t.pwaInstallBtn}
                    </Button>
                  ) : (
                    <div className="flex items-start gap-2 rounded-md border border-border bg-muted/50 p-2.5 text-xs text-muted-foreground">
                      <Smartphone className="size-4 shrink-0 mt-0.5" />
                      <span>{t.pwaIosHint}</span>
                    </div>
                  )}
                </div>
              </>
            )}

            <Separator />

            {/* Only Teacher Cabinet link in public drawer; Admin stays hidden */}
            <Link
              href="/teacher"
              onClick={() => onOpenChange(false)}
              className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm font-medium transition-colors hover:bg-accent"
            >
              <span className="flex items-center gap-2">
                <GraduationCap className="size-4 text-muted-foreground" />
                {t.teacherCabinet}
              </span>
            </Link>
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="sm:max-w-xs text-center">
          <DialogHeader>
            <DialogTitle>{t.qrTitle}</DialogTitle>
            <DialogDescription>{t.qrDesc}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center justify-center gap-3 py-2">
            <div className="rounded-lg border border-border bg-white p-3">
              <QRCodeSVG value={currentUrl || "https://smart-timetable.local"} size={180} />
            </div>
            <p className="text-xs text-muted-foreground break-all">
              {currentUrl}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
