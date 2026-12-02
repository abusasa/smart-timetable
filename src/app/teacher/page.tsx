import Link from "next/link";
import { ArrowLeft, GraduationCap } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function TeacherPlaceholderPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <GraduationCap className="size-4" />
            <span className="text-xs font-medium uppercase tracking-wider">
              Teacher Portal
            </span>
          </div>
          <CardTitle>Кабинет преподавателя</CardTitle>
          <CardDescription>
            Авторизация, личное расписание, подсчёт недельной нагрузки и отправка
            заявок на замену подключаются на следующем этапе после утверждения
            дизайна.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/">
            <Button variant="outline" className="w-full">
              <ArrowLeft className="size-4" />
              Вернуться к расписанию
            </Button>
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
