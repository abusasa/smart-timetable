"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  ChevronDown,
  Languages,
  Lock,
  Moon,
  Sun,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLocale } from "@/components/providers/locale-provider";

export default function LoginPage() {
  const router = useRouter();
  const { locale, setLocale, t } = useLocale();
  const { resolvedTheme, setTheme } = useTheme();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showDemo, setShowDemo] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (res.status === 429) {
        setError(t.loginErrorRate);
        return;
      }
      if (!res.ok) {
        setError(t.loginErrorInvalid);
        return;
      }
      const data = await res.json();
      if (data.user?.role === "ADMIN") {
        router.push("/admin");
      } else {
        router.push("/teacher");
      }
      router.refresh();
    } catch {
      setError(t.loginErrorInvalid);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="size-4" />
              {t.backToSchedule}
            </Button>
          </Link>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLocale(locale === "ru" ? "kz" : "ru")}
            >
              <Languages className="size-3.5" />
              {locale === "ru" ? "РУС" : "ҚАЗ"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
              aria-label={t.themeLabel}
            >
              {resolvedTheme === "dark" ? (
                <Sun className="size-4" />
              ) : (
                <Moon className="size-4" />
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-sm animate-in fade-in-0 slide-in-from-bottom-2 duration-200">
          <CardHeader>
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Lock className="size-4" />
              <span className="text-xs font-medium uppercase tracking-wider">
                {t.brand}
              </span>
            </div>
            <CardTitle>{t.loginTitle}</CardTitle>
            <CardDescription>{t.loginDesc}</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="username">{t.usernameLabel}</Label>
                <Input
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">{t.passwordLabel}</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? t.loggingIn : t.loginBtn}
              </Button>
            </form>

            <div className="pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setShowDemo((v) => !v)}
                className="w-full flex items-center justify-between text-xs text-muted-foreground hover:text-foreground py-1"
              >
                <span>{t.demoCredsTitle}</span>
                <ChevronDown
                  className={`size-3.5 transition-transform ${
                    showDemo ? "rotate-180" : ""
                  }`}
                />
              </button>

              {showDemo && (
                <div className="mt-2 space-y-2 rounded-md border border-border bg-muted/40 p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium">{t.demoTeacherLabel}</div>
                      <div className="font-mono text-muted-foreground">
                        akhmetov / teacher123
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setUsername("akhmetov");
                        setPassword("teacher123");
                      }}
                    >
                      {t.fillDemo}
                    </Button>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border">
                    <div>
                      <div className="font-medium">{t.demoAdminLabel}</div>
                      <div className="font-mono text-muted-foreground">
                        admin / admin123
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setUsername("admin");
                        setPassword("admin123");
                      }}
                    >
                      {t.fillDemo}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
