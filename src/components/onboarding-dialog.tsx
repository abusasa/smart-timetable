"use client";

import React, { useState } from "react";
import { ArrowLeft, ChevronRight, Sun, Sunset, Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLocale } from "@/components/providers/locale-provider";
import type { GroupDTO } from "@/types/schedule";

interface OnboardingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: GroupDTO[];
  onSelectGroup: (groupId: number) => void;
  canClose?: boolean;
}

export function OnboardingDialog({
  open,
  onOpenChange,
  groups,
  onSelectGroup,
  canClose = true,
}: OnboardingDialogProps) {
  const { t } = useLocale();
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedShift, setSelectedShift] = useState<1 | 2>(1);

  const shiftGroups = groups.filter((g) => g.shift === selectedShift);

  const handleChooseShift = (shift: 1 | 2) => {
    setSelectedShift(shift);
    setStep(2);
  };

  const handleChooseGroup = (groupId: number) => {
    onSelectGroup(groupId);
    onOpenChange(false);
    setTimeout(() => setStep(1), 200);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !canClose) return;
        onOpenChange(next);
        if (!next) setTimeout(() => setStep(1), 200);
      }}
    >
      <DialogContent
        showCloseButton={canClose}
        className="sm:max-w-md overflow-hidden"
      >
        <DialogHeader>
          <DialogTitle>{t.onboardingTitle}</DialogTitle>
          <DialogDescription>{t.onboardingSubtitle}</DialogDescription>
        </DialogHeader>

        {step === 1 ? (
          <div className="space-y-3 animate-in fade-in-0 slide-in-from-left-2 duration-200">
            <p className="text-xs font-medium text-muted-foreground">
              {t.onboardingStep1}
            </p>

            <button
              type="button"
              onClick={() => handleChooseShift(1)}
              className="w-full flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-md border border-border bg-muted text-foreground">
                  <Sun className="size-4" />
                </div>
                <div>
                  <div className="text-sm font-medium">{t.shift1}</div>
                  <div className="text-xs text-muted-foreground">
                    {t.shift1Time}
                  </div>
                </div>
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </button>

            <button
              type="button"
              onClick={() => handleChooseShift(2)}
              className="w-full flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-md border border-border bg-muted text-foreground">
                  <Sunset className="size-4" />
                </div>
                <div>
                  <div className="text-sm font-medium">{t.shift2}</div>
                  <div className="text-xs text-muted-foreground">
                    {t.shift2Time}
                  </div>
                </div>
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </button>
          </div>
        ) : (
          <div className="space-y-3 animate-in fade-in-0 slide-in-from-right-2 duration-200">
            <div className="flex items-center justify-between">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setStep(1)}
                className="-ml-2"
              >
                <ArrowLeft className="size-3.5" />
                {t.back}
              </Button>
              <Badge variant="secondary">
                {selectedShift === 1 ? t.shift1 : t.shift2}
              </Badge>
            </div>

            <p className="text-xs font-medium text-muted-foreground">
              {t.onboardingStep2}
            </p>

            <div className="grid gap-2 max-h-72 overflow-y-auto pr-1">
              {shiftGroups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleChooseGroup(g.id)}
                  className="w-full flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div>
                    <div className="text-sm font-semibold">{g.code}</div>
                    <div className="text-xs text-muted-foreground">
                      {g.specialty}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Users className="size-3.5" />
                    <span>
                      {g.studentCount} {t.studentsCount}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
