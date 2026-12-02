"use client";

import React from "react";
import { Bot } from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";

export function AiAssistantSection({
  onApplied,
}: {
  onApplied: () => Promise<void>;
}) {
  const { t } = useLocale();
  void onApplied;
  return (
    <div className="rounded-lg border border-border bg-card p-6 text-center space-y-2">
      <Bot className="size-6 mx-auto text-muted-foreground" />
      <div className="text-sm font-semibold">{t.aiTitle}</div>
      <p className="text-xs text-muted-foreground">{t.aiDesc}</p>
    </div>
  );
}
