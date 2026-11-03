"use client";

import React, { useMemo } from "react";
import { Button } from "./Button";
import { cn } from "@/shared/lib/cn";

export const MONTH_NAMES_RU = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
];

export const WEEKDAY_NAMES_RU = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export interface MonthCalendarProps<T> {
  year: number;
  month: number; // 1-12
  onMonthChange: (year: number, month: number) => void;
  items: T[];
  getItemDate: (item: T) => string; // Формат "YYYY-MM-DD"
  getItemId: (item: T) => string | number;
  renderItem: (item: T) => React.ReactNode;
  onDayClick?: (dateStr: string) => void;
  onItemClick?: (item: T, e: React.MouseEvent) => void;
  maxVisibleItemsPerDay?: number;
  headerActions?: React.ReactNode;
}

interface CalendarCell<T> {
  dateStr: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  items: T[];
}

export function MonthCalendar<T>({
  year,
  month,
  onMonthChange,
  items,
  getItemDate,
  getItemId,
  renderItem,
  onDayClick,
  onItemClick,
  maxVisibleItemsPerDay = 2,
  headerActions,
}: MonthCalendarProps<T>) {
  // Вычисляем сегодняшнюю дату в формате "YYYY-MM-DD"
  const todayStr = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }, []);

  // Группировка элементов по датам
  const itemsByDate = useMemo(() => {
    const map = new Map<string, T[]>();
    for (const item of items) {
      const d = getItemDate(item);
      if (!map.has(d)) {
        map.set(d, []);
      }
      map.get(d)!.push(item);
    }
    return map;
  }, [items, getItemDate]);

  // Генерация ячеек сетки календаря
  const cells = useMemo(() => {
    const list: CalendarCell<T>[] = [];

    const firstDay = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    // День недели (0 = Пн, 6 = Вс)
    const startWeekday = (firstDay.getDay() + 6) % 7;

    // Дни предыдущего месяца
    const prevMonthDays = new Date(year, month - 1, 0).getDate();
    const prevYear = month === 1 ? year - 1 : year;
    const prevMonthNum = month === 1 ? 12 : month - 1;

    for (let i = startWeekday - 1; i >= 0; i--) {
      const dayNum = prevMonthDays - i;
      const dateStr = `${prevYear}-${String(prevMonthNum).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      list.push({
        dateStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        items: itemsByDate.get(dateStr) || [],
      });
    }

    // Дни текущего месяца
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      list.push({
        dateStr,
        dayNumber: dayNum,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        items: itemsByDate.get(dateStr) || [],
      });
    }

    // Дни следующего месяца для дополнения сетки до кратного 7 (5 или 6 недель)
    const totalSoFar = list.length;
    const totalCells = Math.ceil(totalSoFar / 7) * 7;
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonthNum = month === 12 ? 1 : month + 1;

    for (let dayNum = 1; dayNum <= totalCells - totalSoFar; dayNum++) {
      const dateStr = `${nextYear}-${String(nextMonthNum).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      list.push({
        dateStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        items: itemsByDate.get(dateStr) || [],
      });
    }

    return list;
  }, [year, month, todayStr, itemsByDate]);

  const handlePrevMonth = () => {
    if (month === 1) {
      onMonthChange(year - 1, 12);
    } else {
      onMonthChange(year, month - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      onMonthChange(year + 1, 1);
    } else {
      onMonthChange(year, month + 1);
    }
  };

  const handleToday = () => {
    const d = new Date();
    onMonthChange(d.getFullYear(), d.getMonth() + 1);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Шапка календаря с навигацией по месяцам */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-border bg-panel px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-bold tracking-tight">
            {MONTH_NAMES_RU[month - 1]} {year}
          </h2>
          <Button
            type="button"
            variant="ghost"
            className="px-2.5 py-1 text-xs font-medium"
            onClick={handleToday}
          >
            Сегодня
          </Button>
        </div>
        <div className="flex items-center gap-2">
          {headerActions}
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="secondary"
              className="px-3 py-1.5 text-sm font-semibold"
              onClick={handlePrevMonth}
              title="Предыдущий месяц"
            >
              ←
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="px-3 py-1.5 text-sm font-semibold"
              onClick={handleNextMonth}
              title="Следующий месяц"
            >
              →
            </Button>
          </div>
        </div>
      </div>

      {/* Сетка календаря */}
      <div className="rounded border border-border bg-panel overflow-hidden shadow-sm">
        {/* Заголовки дней недели */}
        <div className="hidden sm:grid grid-cols-7 border-b border-border bg-muted/50 text-center py-2 text-xs font-semibold text-muted-foreground">
          {WEEKDAY_NAMES_RU.map((dayName) => (
            <div key={dayName}>{dayName}</div>
          ))}
        </div>

        {/* Клетки с днями */}
        <div className="grid sm:grid-cols-7 sm:divide-x divide-y divide-border border-t-0">
          {cells.map((cell) => {
            const visibleItems = cell.items.slice(0, maxVisibleItemsPerDay);
            const hiddenCount = cell.items.length - maxVisibleItemsPerDay;

            return (
              <div
                key={cell.dateStr}
                onClick={() => onDayClick?.(cell.dateStr)}
                className={cn(
                  "group relative flex flex-col sm:min-h-[120px] p-2 transition-colors cursor-pointer hover:bg-muted/30 select-none",
                  !cell.isCurrentMonth && "hidden sm:flex bg-muted/10 opacity-50",
                )}
              >
                {/* Номер дня */}
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className={cn(
                      "text-xs font-medium inline-flex items-center justify-center rounded-full transition-colors",
                      cell.isToday
                        ? "h-6 w-6 bg-primary text-primary-foreground font-bold shadow-xs"
                        : cell.isCurrentMonth
                        ? "text-foreground group-hover:text-primary"
                        : "text-muted-foreground",
                    )}
                  >
                    {cell.dayNumber}
                  </span>
                  <span className="text-xs sm:hidden">{new Date(cell.dateStr + "T12:00:00").toLocaleDateString("ru-RU", { weekday: "long" })}</span>
                </div>

                {/* Элементы дня */}
                <div className="flex flex-col gap-1 overflow-hidden">
                  {visibleItems.map((item) => (
                    <div
                      key={getItemId(item)}
                      onClick={(e) => {
                        e.stopPropagation();
                        onItemClick?.(item, e);
                      }}
                      className="rounded border border-border bg-background hover:bg-muted p-1.5 text-xs shadow-2xs transition-colors cursor-pointer"
                    >
                      {renderItem(item)}
                    </div>
                  ))}

                  {/* Бедж "+ ещё N" */}
                  {hiddenCount > 0 ? (
                    <span className="mt-0.5 text-[11px] font-medium text-primary hover:underline">
                      + ещё {hiddenCount}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
