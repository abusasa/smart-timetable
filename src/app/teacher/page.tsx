import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/guards";
import { TeacherCabinet } from "@/components/teacher/teacher-cabinet";

export const dynamic = "force-dynamic";

export default async function TeacherPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role === "ADMIN") {
    redirect("/admin");
  }
  return <TeacherCabinet />;
}
