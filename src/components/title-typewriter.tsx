"use client";

import { useEffect } from "react";
import { useLocale } from "@/components/providers/locale-provider";

export function TitleTypewriter() {
  const { t } = useLocale();

  useEffect(() => {
    const words = t.titleWords;
    let wordIdx = 0;
    let charIdx = 1;
    let deleting = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let active = true;

    function tick() {
      if (!active) return;
      const word = words[wordIdx] || "РАСПИСАНИЕ";
      document.title = (word.slice(0, charIdx) || word[0]).toUpperCase();

      if (!deleting) {
        if (charIdx < word.length) {
          charIdx += 1;
          timerId = setTimeout(tick, 190);
        } else {
          deleting = true;
          timerId = setTimeout(tick, 1100);
        }
      } else {
        if (charIdx > 1) {
          charIdx -= 1;
          timerId = setTimeout(tick, 120);
        } else {
          deleting = false;
          wordIdx = (wordIdx + 1) % words.length;
          timerId = setTimeout(tick, 320);
        }
      }
    }

    tick();

    return () => {
      active = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [t.titleWords]);

  return null;
}
