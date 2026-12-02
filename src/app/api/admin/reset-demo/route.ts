import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { setSessionCookie } from "@/lib/auth/session";
import { seedOrResetDemoData } from "@/db/reset-demo";

export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await requireAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;

  try {
    const result = await seedOrResetDemoData({ force: true });
    if (result.adminUser) {
      await setSessionCookie({
        userId: result.adminUser.id,
        username: result.adminUser.username,
        role: result.adminUser.role,
        teacherId: result.adminUser.teacherId,
        displayName: result.adminUser.displayName,
      });
    }
    return NextResponse.json({
      ok: true,
      teachers: result.teachers,
      groups: result.groups,
      rooms: result.rooms,
      lessons: result.lessons,
    });
  } catch (err) {
    console.error("Demo reset error:", err);
    return NextResponse.json(
      { error: "Failed to reset demo database" },
      { status: 500 }
    );
  }
}
