import type { RoleDutyStatus } from "./schemas";

export function formatISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getTodayISO(): string {
  return formatISODate(new Date());
}

export function isTuesday(date: Date = new Date()): boolean {
  return date.getDay() === 2; // 2 = Tuesday in JS Date
}

/**
 * Возвращает вторник текущей недели (или сегодня, если сегодня вторник).
 */
export function getCurrentWeekTuesday(referenceDate: Date = new Date()): string {
  const d = new Date(referenceDate);
  const day = d.getDay(); // 0 is Sunday, 1 is Monday, 2 is Tuesday
  const diff = 2 - day;
  d.setDate(d.getDate() + diff);
  return formatISODate(d);
}

/**
 * Добавляет указанное количество недель к дате и возвращает YYYY-MM-DD.
 */
export function addWeeksToDate(dateStr: string, weeks: number): string {
  const d = parseISODate(dateStr);
  d.setDate(d.getDate() + weeks * 7);
  return formatISODate(d);
}

/**
 * Добавляет указанное количество дней к дате.
 */
export function addDaysToDate(dateStr: string, days: number): string {
  const d = parseISODate(dateStr);
  d.setDate(d.getDate() + days);
  return formatISODate(d);
}

/**
 * Вычисляет статус срока функции:
 * - unassigned: нет назначения
 * - due_today: срок заканчивается сегодня (или сегодня вторник и срок подошел)
 * - overdue: срок уже прошел
 * - due_soon: осталось 7 дней или меньше
 * - active: больше 7 дней
 */
export function computeDutyStatus(
  dateRemoved: string | null | undefined,
  todayStr: string = getTodayISO(),
): { status: RoleDutyStatus; daysLeft: number | null } {
  if (!dateRemoved) {
    return { status: "active", daysLeft: null };
  }

  const today = parseISODate(todayStr);
  const endDate = parseISODate(dateRemoved);
  const diffTime = endDate.getTime() - today.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { status: "overdue", daysLeft: diffDays };
  }
  if (diffDays === 0) {
    return { status: "due_today", daysLeft: 0 };
  }
  if (diffDays <= 7) {
    return { status: "due_soon", daysLeft: diffDays };
  }
  return { status: "active", daysLeft: diffDays };
}

