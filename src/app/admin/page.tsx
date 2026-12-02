import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/guards";
import { AdminPanel } from "@/components/admin/admin-panel";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "ADMIN") {
    redirect("/teacher");
  }
  return <AdminPanel />;
}
