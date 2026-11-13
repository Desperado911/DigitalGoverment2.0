"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/shared/components/Button";
import { FieldLabel } from "@/shared/components/FieldLabel";
import { TextField } from "@/shared/components/TextField";
import { formatDate } from "@/shared/utils/format-date";
import type { Lecture } from "../schemas";
import {
  useCreateLectureMutation,
  useDeleteLectureMutation,
  useUpdateLectureMutation,
} from "../queries";

export interface LectureFormModalProps {
  isOpen: boolean;
  initialDate?: string;
  lecture?: Lecture | null;
  onClose: () => void;
}

export function LectureFormModal({
  isOpen,
  initialDate,
  lecture,
  onClose,
}: LectureFormModalProps) {
  const createMutation = useCreateLectureMutation();
  const updateMutation = useUpdateLectureMutation();
  const deleteMutation = useDeleteLectureMutation();

  const [date, setDate] = useState("");
  const [lecturer, setLecturer] = useState("");
  const [topic, setTopic] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (lecture) {
        setDate(lecture.date);
        setLecturer(lecture.lecturer);
        setTopic(lecture.topic);
      } else {
        setDate(initialDate || new Date().toISOString().split("T")[0]);
        setLecturer("");
        setTopic("");
      }
      setError(null);
      setConfirmDelete(false);
    }
  }, [isOpen, lecture, initialDate]);

  if (!isOpen) return null;

  const isPending =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!lecturer.trim()) {
      setError("Укажите имя лектора.");
      return;
    }
    if (!topic.trim()) {
      setError("Укажите тему лекции.");
      return;
    }
    if (!date) {
      setError("Укажите дату лекции.");
      return;
    }

    setError(null);

    if (lecture) {
      updateMutation.mutate(
        {
          id: lecture.id,
          data: { date, lecturer: lecturer.trim(), topic: topic.trim() },
        },
        {
          onSuccess: () => onClose(),
          onError: (err) => setError(err.message),
        },
      );
    } else {
      createMutation.mutate(
        { date, lecturer: lecturer.trim(), topic: topic.trim() },
        {
          onSuccess: () => onClose(),
          onError: (err) => setError(err.message),
        },
      );
    }
  };

  const handleDelete = () => {
    if (!lecture) return;
    deleteMutation.mutate(lecture.id, {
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
            {lecture ? "Редактирование лекции" : "Новая лекция"}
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
            <FieldLabel htmlFor="lecture_date">Дата лекции</FieldLabel>
            <TextField
              id="lecture_date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div>
            <FieldLabel htmlFor="lecturer">
              Имя / ФИО лектора <span className="text-risk">*</span>
            </FieldLabel>
            <TextField
              id="lecturer"
              placeholder="Иванов И.И."
              value={lecturer}
              onChange={(e) => setLecturer(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div>
            <FieldLabel htmlFor="topic">
              Тема лекции <span className="text-risk">*</span>
            </FieldLabel>
            <TextField
              id="topic"
              placeholder="Профилактика срыва"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              required
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-border mt-2">
            <div>
              {lecture ? (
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
