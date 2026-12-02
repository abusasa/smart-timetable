import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users, auditLogs } from "@/db/schema";
import { verifyPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import {
  checkLoginRateLimit,
  resetLoginRateLimit,
} from "@/lib/auth/rate-limit";

const loginSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
});

export async function POST(req: Request) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rate = checkLoginRateLimit(ip);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait 15 minutes." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid username or password format" },
        { status: 400 }
      );
    }

    const { username, password } = parsed.data;
    const [foundUser] = await db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    if (!foundUser || !verifyPassword(password, foundUser.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    resetLoginRateLimit(ip);

    const sessionPayload = {
      userId: foundUser.id,
      username: foundUser.username,
      role: foundUser.role,
      teacherId: foundUser.teacherId,
      displayName: foundUser.displayName,
    };

    await setSessionCookie(sessionPayload);

    await db.insert(auditLogs).values({
      actorUserId: foundUser.id,
      actorName: foundUser.displayName,
      actorRole: foundUser.role,
      action: "AUTH_LOGIN",
      entityType: "USER",
      entityId: foundUser.id,
      summary: `Вход в систему (${foundUser.username})`,
      diffJson: null,
    });

    return NextResponse.json({ user: sessionPayload });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Authentication service error" },
      { status: 500 }
    );
  }
}
