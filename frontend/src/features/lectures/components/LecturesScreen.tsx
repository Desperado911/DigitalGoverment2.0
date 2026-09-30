"use client";

import { useState } from "react";
import { Button } from "@/shared/components/Button";
import { FetchState } from "@/shared/components/FetchState";
import { MonthCalendar } from "@/shared/components/MonthCalendar";
import { useLecturesQuery } from "../queries";
import type { Lecture } from "../schemas";
import { LectureFormModal } from "./LectureFormModal";

export function LecturesScreen() {
  const currentDate = new Date();
  const [year, setYear] = useState(currentDate.getFullYear());
  const [month, setMonth] = useState(currentDate.getMonth() + 1);

  const monthStr = `${year}-${String(month).padStart(2, "0")}`;
  const lecturesQuery = useLecturesQuery(monthStr);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | undefined>(
    undefined,
  );
  const [editingLecture, setEditingLecture] = useState<Lecture | null>(null);

  const handleOpenCreate = (dateStr?: string) => {
    setSelectedDate(
      dateStr || `${year}-${String(month).padStart(2, "0")}-01`,
    );
    setEditingLecture(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (lecture: Lecture) => {
    setEditingLecture(lecture);
    setIsModalOpen(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">График лекций</h1>
          <p className="text-sm text-muted-foreground">
            Управление и просмотр расписания лекций
          </p>
        </div>
        <Button
          variant="secondary"
          className="px-4 py-2 text-sm font-medium"
          onClick={() => handleOpenCreate()}
        >
          + Добавить лекцию
        </Button>
      </div>

      <FetchState
        isPending={lecturesQuery.isPending}
        error={lecturesQuery.error}
      >
        <MonthCalendar<Lecture>
          year={year}
          month={month}
          onMonthChange={(y, m) => {
            setYear(y);
            setMonth(m);
          }}
          items={lecturesQuery.data ?? []}
          getItemDate={(l) => l.date}
          getItemId={(l) => l.id}
          maxVisibleItemsPerDay={2}
          onDayClick={(dateStr) => handleOpenCreate(dateStr)}
          onItemClick={(lecture) => handleOpenEdit(lecture)}
          renderItem={(l) => (
            <div className="flex flex-col text-xs leading-tight overflow-hidden">
              <span className="font-medium text-foreground truncate">
                {l.lecturer}
              </span>
              <span className="text-muted-foreground truncate">{l.topic}</span>
            </div>
          )}
        />
      </FetchState>

      <LectureFormModal
        isOpen={isModalOpen}
        initialDate={selectedDate}
        lecture={editingLecture}
        onClose={() => setIsModalOpen(false)}
      />
    </div>
  );
}
