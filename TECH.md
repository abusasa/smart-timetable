# TECH.md - Техническая архитектура Smart Timetable

## 1. Стек

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Lucide Icons
- **Backend и БД:** Next.js Route Handlers, Neon Serverless PostgreSQL, Drizzle ORM, Zod
- **Экспорт и PWA:** `xlsx`, `jspdf` (Unicode canvas rendering для кириллицы и казахских символов), `qrcode.react`, `manifest.ts`
- **ИИ-ассистент:** `@google/genai` (`gemini-2.5-flash`) + локальный детерминированный парсер-фоллбэк

---

## 2. Серверное ядро бизнес-логики (`src/lib/engine/`)

1. **`conflicts.ts` (`checkLessonConflicts`):**
   - Проверяет 4 жёстких конфликта (блокируют сохранение с `409 Conflict`):
     - `TEACHER_CONFLICT` - преподаватель уже занят в этот день и слот.
     - `GROUP_CONFLICT` - у группы уже стоит другая пара.
     - `ROOM_CONFLICT` - аудитория занята другой группой.
     - `CAPACITY_CONFLICT` - `room.capacity < group.studentCount`.
     - `SHIFT_MISMATCH` - слот принадлежит другой смене обучения.
   - Проверяет предупреждение `ROOM_TYPE_MISMATCH` (несовпадение типа аудитории `LECTURE` / `COMPUTER_LAB` / `LAB` / `SEMINAR`).

2. **`workload.ts` (`calculateTeacherWorkloads`):**
   - Считает недельную нагрузку преподавателей (количество пар, часов и разбивку по дням недели Пн-Пт).

3. **`quality.ts` (`calculateScheduleQuality`):**
   - Вычисляет Индекс качества расписания от `0` до `100` по 4 прозрачным критериям:
     - Конфликты (до 40 баллов)
     - Соответствие типа и вместимости аудиторий (до 25 баллов)
     - Окна у групп (до 20 баллов)
     - Баланс нагрузки по дням (до 15 баллов)

4. **`smart-substitute.ts` (`suggestSubstitutes`):**
   - За 1 запрос находит всех свободных преподавателей в нужный слот, фильтрует доступные аудитории с учётом численности группы и сортирует кандидатов по совпадению кафедры и наименьшей текущей нагрузке.

5. **`generator.ts` (`planGapOptimizations`):**
   - Находит «окна» в расписании групп и строит план переноса поздних пар в пустые ранние слоты только при отсутствии жёстких конфликтов и несоответствий аудиторий.

6. **`audit.ts` + `/api/admin/restore`:**
   - Все изменения и удаления фиксируются в таблице `audit_logs` с JSON-снимком (`diff_json`), что позволяет в 1 клик восстановить случайно удалённую пару или отменённую замену.

---

## 3. Безопасность (RBAC)

- Пароли хранятся в виде `salt:scryptHash` (`crypto.scryptSync`, сравнение через `timingSafeEqual`).
- Сессия подписывается `HMAC-SHA256` и сохраняется в `httpOnly` cookie (`SameSite=Lax`, `Secure` в production).
- `/api/auth/login` защищён rate-limiter (максимум 10 попыток за 15 минут с одного IP).
- Каждый маршрут `/api/teacher/*` и `/api/admin/*` проверяется серверными гардами `requireTeacher()` и `requireAdmin()`.
- В публичном интерфейсе (`/`) ссылки на `/admin` отсутствуют.

---

## 4. Стоимость инфраструктуры (0 ₸/мес)

- **Vercel Hobby:** 0 ₸/мес (Next.js App Router + Route Handlers).
- **Neon PostgreSQL (Free Tier):** 0 ₸/мес (serverless PostgreSQL).
- **GitHub:** 0 ₸/мес (исходный код и автодеплой).
- **ИИ-слой:** Gemini API Free Tier / OpenRouter Free Models + встроенный локальный фоллбэк (0 ₸/мес).
- Единственная опциональная трата для колледжа - доменное имя (по желанию).
