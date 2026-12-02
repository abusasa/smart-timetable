"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { dictionaries, type Locale } from "@/lib/i18n/dictionaries";

interface LocaleContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  t: (typeof dictionaries)[Locale];
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

const STORAGE_KEY = "st_locale";

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ru");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "ru" || saved === "kz") {
      setLocaleState(saved);
      document.documentElement.lang = saved === "kz" ? "kk" : "ru";
      return;
    }
    const navLang = (window.navigator.language || "").toLowerCase();
    const detected: Locale =
      navLang.startsWith("kk") || navLang.startsWith("kz") ? "kz" : "ru";
    setLocaleState(detected);
    window.localStorage.setItem(STORAGE_KEY, detected);
    document.documentElement.lang = detected === "kz" ? "kk" : "ru";
  }, []);

  const setLocale = (loc: Locale) => {
    setLocaleState(loc);
    window.localStorage.setItem(STORAGE_KEY, loc);
    document.documentElement.lang = loc === "kz" ? "kk" : "ru";
  };

  return (
    <LocaleContext.Provider
      value={{
        locale,
        setLocale,
        t: dictionaries[locale],
      }}
    >
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useLocale must be used inside LocaleProvider");
  }
  return ctx;
}
