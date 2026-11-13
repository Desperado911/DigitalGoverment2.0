"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/shared/components/Button";
import { FieldLabel } from "@/shared/components/FieldLabel";
import { TextField } from "@/shared/components/TextField";
import type { Trip } from "../schemas";
import {
  useCreateTripMutation,
  useDeleteTripMutation,
  useUpdateTripMutation,
} from "../queries";

export interface TripFormModalProps {
  isOpen: boolean;
  initialDate?: string;
  trip?: Trip | null;
  onClose: () => void;
}

export function TripFormModal({
  isOpen,
  initialDate,
  trip,
  onClose,
}: TripFormModalProps) {
  const createMutation = useCreateTripMutation();
  const updateMutation = useUpdateTripMutation();
  const deleteMutation = useDeleteTripMutation();

  const [date, setDate] = useState("");
  const [destination, setDestination] = useState("");
  const [participants, setParticipants] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (trip) {
        setDate(trip.date);
        setDestination(trip.destination);
        setParticipants(trip.participants);
        setNote(trip.note || "");
      } else {
        setDate(initialDate || new Date().toISOString().split("T")[0]);
        setDestination("");
        setParticipants("");
        setNote("");
      }
      setError(null);
      setConfirmDelete(false);
    }
  }, [isOpen, trip, initialDate]);

  if (!isOpen) return null;

  const isPending =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!destination.trim()) {
      setError("Укажите цель/место выезда.");
      return;
    }
    if (!participants.trim()) {
      setError("Укажите участников или ответственного.");
      return;
    }
    if (!date) {
      setError("Укажите дату выезда.");
      return;
    }

    setError(null);

    if (trip) {
      updateMutation.mutate(
        {
          id: trip.id,
          data: {
            date,
            destination: destination.trim(),
            participants: participants.trim(),
            note: note.trim(),
          },
        },
        {
          onSuccess: () => onClose(),
          onError: (err) => setError(err.message),
        },
      );
    } else {
      createMutation.mutate(
        {
          date,
          destination: destination.trim(),
          participants: participants.trim(),
          note: note.trim(),
        },
        {
          onSuccess: () => onClose(),
          onError: (err) => setError(err.message),
        },
      );
    }
  };

  const handleDelete = () => {
    if (!trip) return;
    deleteMutation.mutate(trip.id, {
      onSuccess: () => onClose(),
      onError: (err) => setError(err.message),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-border bg-panel max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <h3 className="text-lg font-semibold">
            {trip ? "Редактирование выезда" : "Новый выезд"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-sm font-semibold"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-4">
          {error ? (
            <p className="text-sm text-risk" role="alert">
              {error}
            </p>
          ) : null}

          <div>
            <FieldLabel htmlFor="trip_date">Дата выезда</FieldLabel>
            <TextField
              id="trip_date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div>
            <FieldLabel htmlFor="destination">
              Куда (место / цель) <span className="text-risk">*</span>
            </FieldLabel>
            <TextField
              id="destination"
              placeholder="Больница №1 / Паспортный стол"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div>
            <FieldLabel htmlFor="participants">
              Кто едет / ответственный <span className="text-risk">*</span>
            </FieldLabel>
            <TextField
              id="participants"
              placeholder="Иванов И., Соколов В."
              value={participants}
              onChange={(e) => setParticipants(e.target.value)}
              required
            />
          </div>

          <div>
            <FieldLabel htmlFor="note">Комментарий (необязательно)</FieldLabel>
            <textarea
              id="note"
              rows={3}
              className="w-full border border-border bg-panel px-3 py-2 text-sm text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded"
              placeholder="Детали выезда, время, документы…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-border mt-2">
            <div>
              {trip ? (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-risk font-medium">
                      Удалить?
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      className="px-2 py-1 text-xs text-risk hover:bg-risk/10"
                      disabled={isPending}
                      onClick={handleDelete}
                    >
                      Да
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="px-2 py-1 text-xs"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Нет
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    className="px-2.5 py-1 text-xs text-risk hover:bg-risk/10"
                    disabled={isPending}
                    onClick={() => setConfirmDelete(true)}
                  >
                    Удалить
                  </Button>
                )
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                className="px-3 py-1.5 text-xs"
                onClick={onClose}
                disabled={isPending}
              >
                Отмена
              </Button>
              <Button
                type="submit"
                variant="secondary"
                className="px-3 py-1.5 text-xs font-medium"
                disabled={isPending}
              >
                {isPending ? "Сохранение…" : "Сохранить"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
