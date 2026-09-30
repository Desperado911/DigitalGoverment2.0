"use client";

import { useState } from "react";
import { Button } from "@/shared/components/Button";
import { FetchState } from "@/shared/components/FetchState";
import { MonthCalendar } from "@/shared/components/MonthCalendar";
import { useTripsQuery } from "../queries";
import type { Trip } from "../schemas";
import { TripFormModal } from "./TripFormModal";

export function TripsScreen() {
  const currentDate = new Date();
  const [year, setYear] = useState(currentDate.getFullYear());
  const [month, setMonth] = useState(currentDate.getMonth() + 1);

  const monthStr = `${year}-${String(month).padStart(2, "0")}`;
  const tripsQuery = useTripsQuery(monthStr);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | undefined>(
    undefined,
  );
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);

  const handleOpenCreate = (dateStr?: string) => {
    setSelectedDate(
      dateStr || `${year}-${String(month).padStart(2, "0")}-01`,
    );
    setEditingTrip(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (trip: Trip) => {
    setEditingTrip(trip);
    setIsModalOpen(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">График выездов</h1>
          <p className="text-sm text-muted-foreground">
            Управление и просмотр расписания выездов
          </p>
        </div>
        <Button
          variant="secondary"
          className="px-4 py-2 text-sm font-medium"
          onClick={() => handleOpenCreate()}
        >
          + Добавить выезд
        </Button>
      </div>

      <FetchState isPending={tripsQuery.isPending} error={tripsQuery.error}>
        <MonthCalendar<Trip>
          year={year}
          month={month}
          onMonthChange={(y, m) => {
            setYear(y);
            setMonth(m);
          }}
          items={tripsQuery.data ?? []}
          getItemDate={(t) => t.date}
          getItemId={(t) => t.id}
          maxVisibleItemsPerDay={2}
          onDayClick={(dateStr) => handleOpenCreate(dateStr)}
          onItemClick={(trip) => handleOpenEdit(trip)}
          renderItem={(t) => (
            <div className="flex flex-col text-xs leading-tight overflow-hidden">
              <span className="font-medium text-foreground truncate">
                {t.destination}
              </span>
              <span className="text-muted-foreground truncate">
                {t.participants}
              </span>
            </div>
          )}
        />
      </FetchState>

      <TripFormModal
        isOpen={isModalOpen}
        initialDate={selectedDate}
        trip={editingTrip}
        onClose={() => setIsModalOpen(false)}
      />
    </div>
  );
}
