"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/shared/components/Button";
import { TextField } from "@/shared/components/TextField";
import { formatDate } from "@/shared/utils/format-date";

import { deleteTask } from "../api/delete-task";
import {
  createTaskAcceptanceRecord,
  deleteTaskAcceptanceRecord,
  listTaskAcceptanceRecords,
  updateTaskAcceptanceRecord,
} from "../api/task-acceptance-records";
import { updateTask } from "../api/update-task";
import { residentKeys } from "../queries";
import type { Task, TaskAcceptanceRecord } from "../schemas";

interface TaskItemRowProps {
  task: Task;
}

export function TaskItemRow({ task }: TaskItemRowProps) {
  const queryClient = useQueryClient();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  // Task level status
  const [taskStatus, setTaskStatus] = useState<Task["status"]>(task.status);

  // Form state for creating/editing an acceptance record
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<number | null>(null);

  const [sphere, setSphere] = useState("");
  const [exampleNumbers, setExampleNumbers] = useState("");
  const [acceptedBy, setAcceptedBy] = useState("");
  const [acceptedDate, setAcceptedDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [comment, setComment] = useState("");

  const recordsQuery = useQuery({
    queryKey: ["task-acceptance-records", task.id],
    queryFn: () => listTaskAcceptanceRecords(task.id),
    enabled: isExpanded,
  });

  const deleteTaskMutation = useMutation({
    mutationFn: () => deleteTask(task.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: residentKeys.tasks() });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      setIsConfirmingDelete(false);
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: (newStatus: string) => updateTask(task.id, { status: newStatus }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: residentKeys.tasks() });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const createRecordMutation = useMutation({
    mutationFn: () =>
      createTaskAcceptanceRecord({
        task: task.id,
        sphere: sphere.trim(),
        example_numbers: exampleNumbers.trim(),
        accepted_by: acceptedBy.trim(),
        accepted_date: acceptedDate || null,
        comment: comment.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["task-acceptance-records", task.id],
      });
      resetRecordForm();
    },
  });

  const updateRecordMutation = useMutation({
    mutationFn: (id: number) =>
      updateTaskAcceptanceRecord(id, {
        sphere: sphere.trim(),
        example_numbers: exampleNumbers.trim(),
        accepted_by: acceptedBy.trim(),
        accepted_date: acceptedDate || null,
        comment: comment.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["task-acceptance-records", task.id],
      });
      resetRecordForm();
    },
  });

  const deleteRecordMutation = useMutation({
    mutationFn: (id: number) => deleteTaskAcceptanceRecord(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["task-acceptance-records", task.id],
      });
    },
  });

  const resetRecordForm = () => {
    setIsFormOpen(false);
    setEditingRecordId(null);
    setSphere("");
    setExampleNumbers("");
    setAcceptedBy("");
    setAcceptedDate(new Date().toISOString().split("T")[0]);
    setComment("");
  };

  const openNewRecordForm = () => {
    resetRecordForm();
    setIsFormOpen(true);
  };

  const openEditRecordForm = (record: TaskAcceptanceRecord) => {
    setEditingRecordId(record.id);
    setSphere(record.sphere || "");
    setExampleNumbers(record.example_numbers || "");
    setAcceptedBy(record.accepted_by || "");
    setAcceptedDate(record.accepted_date || new Date().toISOString().split("T")[0]);
    setComment(record.comment || "");
    setIsFormOpen(true);
  };

  const handleTaskStatusChange = (newStatus: Task["status"]) => {
    setTaskStatus(newStatus);
    updateTaskMutation.mutate(newStatus);
  };

  const handleRecordFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingRecordId !== null) {
      updateRecordMutation.mutate(editingRecordId);
    } else {
      createRecordMutation.mutate();
    }
  };

  return (
    <div className="border-b border-border py-3 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{task.title}</span>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span>Выдано: {formatDate(task.issue_date)}</span>
            {task.due_date ? <span>Срок: {formatDate(task.due_date)}</span> : null}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <select
            className="flex h-8 rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            value={taskStatus}
            onChange={(e) => handleTaskStatusChange(e.target.value as Task["status"])}
          >
            <option value="issued">Выдано</option>
            <option value="in_progress">В процессе</option>
            <option value="closed">Закрыто</option>
          </select>

          <Button
            variant="ghost"
            className="px-2.5 py-1 text-xs"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? "Скрыть" : "Открыть"}
          </Button>

          <Button
            variant="ghost"
            className="px-2.5 py-1 text-xs text-risk/80 hover:text-risk"
            onClick={() => setIsConfirmingDelete(true)}
          >
            Удалить
          </Button>
        </div>
      </div>

      {isConfirmingDelete ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-panel max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-6 shadow-lg">
            <h3 className="text-base font-semibold text-foreground">
              Подтверждение удаления
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Удалить задание «{task.title}»? Вместе с ним удалится журнал принятия и история статусов. Это нельзя отменить.
            </p>
            {deleteTaskMutation.error ? (
              <p className="mt-2 text-xs text-risk" role="alert">
                {deleteTaskMutation.error.message}
              </p>
            ) : null}
            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="ghost"
                className="px-3 py-1.5 text-xs"
                onClick={() => setIsConfirmingDelete(false)}
                disabled={deleteTaskMutation.isPending}
              >
                Отмена
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="border-risk bg-risk text-white hover:bg-risk/90 px-3 py-1.5 text-xs font-medium"
                onClick={() => deleteTaskMutation.mutate()}
                disabled={deleteTaskMutation.isPending}
              >
                {deleteTaskMutation.isPending ? "Удаление…" : "Удалить"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {isExpanded ? (
        <div className="mt-3 rounded-md border border-border bg-muted/20 p-4 text-sm">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Журнал принятия
            </h4>
            {!isFormOpen ? (
              <Button
                variant="secondary"
                className="px-2.5 py-1 text-xs"
                onClick={openNewRecordForm}
              >
                + Добавить запись
              </Button>
            ) : null}
          </div>

          {isFormOpen ? (
            <form
              onSubmit={handleRecordFormSubmit}
              className="mb-4 rounded-md border border-border bg-background p-3 shadow-sm"
            >
              <h5 className="mb-2 text-xs font-medium text-foreground">
                {editingRecordId !== null
                  ? "Редактировать запись принятия"
                  : "Новая запись принятия"}
              </h5>
              <div className="grid gap-3 sm:grid-cols-2">

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Сфера
                  </label>
                  <TextField
                    value={sphere}
                    onChange={(e) => setSphere(e.target.value)}
                    placeholder="Сфера (например, интеллектуализация)"
                    className="text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Номера примеров
                  </label>
                  <TextField
                    value={exampleNumbers}
                    onChange={(e) => setExampleNumbers(e.target.value)}
                    placeholder="Номера примеров"
                    className="text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Кто принял
                  </label>
                  <TextField
                    value={acceptedBy}
                    onChange={(e) => setAcceptedBy(e.target.value)}
                    placeholder="ФИО сотрудника"
                    className="text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Дата принятия
                  </label>
                  <TextField
                    type="date"
                    value={acceptedDate}
                    onChange={(e) => setAcceptedDate(e.target.value)}
                    className="text-xs"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Комментарий
                  </label>
                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Комментарий к проверке"
                    rows={2}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
              </div>

              {createRecordMutation.error || updateRecordMutation.error ? (
                <p className="mt-2 text-xs text-risk" role="alert">
                  {(createRecordMutation.error || updateRecordMutation.error)?.message}
                </p>
              ) : null}

              <div className="mt-3 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  className="px-2.5 py-1 text-xs"
                  onClick={resetRecordForm}
                >
                  Отмена
                </Button>
                <Button
                  type="submit"
                  variant="secondary"
                  className="px-2.5 py-1 text-xs"
                  disabled={
                    createRecordMutation.isPending || updateRecordMutation.isPending
                  }
                >
                  {createRecordMutation.isPending || updateRecordMutation.isPending
                    ? "Сохранение…"
                    : "Сохранить"}
                </Button>
              </div>
            </form>
          ) : null}

          {recordsQuery.isPending ? (
            <p className="text-xs text-muted-foreground">Загрузка журнала…</p>
          ) : recordsQuery.error ? (
            <p className="text-xs text-risk">{recordsQuery.error.message}</p>
          ) : recordsQuery.data && recordsQuery.data.length > 0 ? (
            <div className="flex flex-col gap-2">
              {recordsQuery.data.map((record) => (
                <div
                  key={record.id}
                  className="flex flex-col gap-1.5 rounded-md border border-border bg-background p-3 text-xs"
                >
                  <div className="flex items-center justify-end gap-2">
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        className="h-auto p-0 text-xs text-muted-foreground hover:text-foreground"
                        onClick={() => openEditRecordForm(record)}
                      >
                        Изменить
                      </Button>
                      <Button
                        variant="ghost"
                        className="h-auto p-0 text-xs text-risk/80 hover:text-risk"
                        disabled={deleteRecordMutation.isPending}
                        onClick={() => deleteRecordMutation.mutate(record.id)}
                      >
                        Удалить
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2 text-muted-foreground">
                    {record.sphere ? (
                      <div>
                        <span className="font-medium text-foreground">Сфера:</span>{" "}
                        {record.sphere}
                      </div>
                    ) : null}
                    {record.example_numbers ? (
                      <div>
                        <span className="font-medium text-foreground">Примеры:</span>{" "}
                        {record.example_numbers}
                      </div>
                    ) : null}
                    {record.accepted_by ? (
                      <div>
                        <span className="font-medium text-foreground">Принял:</span>{" "}
                        {record.accepted_by}
                      </div>
                    ) : null}
                    {record.accepted_date ? (
                      <div>
                        <span className="font-medium text-foreground">Дата:</span>{" "}
                        {formatDate(record.accepted_date)}
                      </div>
                    ) : null}
                  </div>

                  {record.comment ? (
                    <p className="mt-1 border-t border-border/50 pt-1 text-muted-foreground">
                      <span className="font-medium text-foreground">Комментарий:</span>{" "}
                      {record.comment}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Записи в журнале принятия отсутствуют.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
