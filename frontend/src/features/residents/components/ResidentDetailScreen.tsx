"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/shared/components/Button";
import { DataTable } from "@/shared/components/DataTable";
import { FetchState } from "@/shared/components/FetchState";
import { Panel, PanelTitle } from "@/shared/components/Panel";
import { TextField } from "@/shared/components/TextField";
import { formatDate } from "@/shared/utils/format-date";

import { EditResidentForm } from "./EditResidentForm";
import { DynamicsChart } from "./DynamicsChart";
import { DynamicsStatusMark } from "./DynamicsStatusMark";
import { TaskItemRow } from "./TaskItemRow";
import { createTask } from "../api/create-task";
import { archiveResident, unarchiveResident } from "../api/archive-resident";
import {
  createResidentFunction,
  deleteResidentFunction,
  listResidentFunctions,
  updateResidentFunction,
} from "../api/resident-functions";
import {
  useDynamicsList,
  useResident,
  useTaskList,
} from "../hooks/useResidentQueries";
import { residentKeys } from "../queries";
import type { ResidentFunctionRecord, Task } from "../schemas";
import { personStatusLabel } from "../status-labels";

interface ResidentDetailScreenProps {
  residentId: number;
  canSeeDynamics: boolean;
}

export function ResidentDetailScreen({
  residentId,
  canSeeDynamics,
}: ResidentDetailScreenProps) {
  const queryClient = useQueryClient();
  const resident = useResident(residentId);
  const tasks = useTaskList();
  const dynamics = useDynamicsList(canSeeDynamics);

  const residentFunctions = useQuery({
    queryKey: ["resident-functions", residentId],
    queryFn: () => listResidentFunctions(residentId),
  });

  const [activeTab, setActiveTab] = useState<"tasks" | "dynamics" | "functions" | null>("tasks");
  const [isEditing, setIsEditing] = useState(false);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [archiveLoading, setArchiveLoading] = useState(false);

  const [isCreatingTask, setIsCreatingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDueDate, setNewTaskDueDate] = useState("");

  const [isCreatingFunction, setIsCreatingFunction] = useState(false);
  const [newFuncName, setNewFuncName] = useState("");
  const [newFuncDateReceived, setNewFuncDateReceived] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [newFuncComment, setNewFuncComment] = useState("");

  const createFunctionMutation = useMutation({
    mutationFn: () =>
      createResidentFunction({
        resident: residentId,
        name: newFuncName.trim(),
        date_received: newFuncDateReceived,
        ...(newFuncComment.trim() ? { comment: newFuncComment.trim() } : {}),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["resident-functions", residentId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      setIsCreatingFunction(false);
      setNewFuncName("");
      setNewFuncComment("");
    },
  });

  const updateFunctionMutation = useMutation({
    mutationFn: ({ id, date_removed }: { id: number; date_removed: string | null }) =>
      updateResidentFunction(id, { date_removed }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["resident-functions", residentId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const deleteFunctionMutation = useMutation({
    mutationFn: (id: number) => deleteResidentFunction(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["resident-functions", residentId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: () =>
      createTask({
        resident: residentId,
        title: newTaskTitle,
        ...(newTaskDueDate ? { due_date: newTaskDueDate } : {}),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: residentKeys.tasks() });
      setIsCreatingTask(false);
      setNewTaskTitle("");
      setNewTaskDueDate("");
    },
  });

  const residentTasks = (tasks.data ?? []).filter(
    (task) => task.resident === residentId,
  );
  const residentDynamics = (dynamics.data ?? [])
    .filter((record) => record.resident === residentId)
    .sort((a, b) => a.assessment_date.localeCompare(b.assessment_date));
  const latest = residentDynamics.at(-1);

  const personObj =
    resident.data && typeof resident.data.person === "object" && resident.data.person !== null
      ? (resident.data.person as Record<string, unknown>)
      : {};

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        <Link href="/residents" className="text-primary underline-offset-2 hover:underline">
          Резиденты
        </Link>
        <span className="text-muted-foreground"> / карточка</span>
      </p>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PanelTitle>Карточка резидента</PanelTitle>
            {resident.data?.is_archived ? (
              <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                В архиве
              </span>
            ) : null}
          </div>
          {resident.data && !isEditing ? (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                className="px-3 py-1.5 text-xs font-medium"
                onClick={() => setIsEditing(true)}
              >
                Редактировать
              </Button>
              {resident.data.is_archived ? (
                <Button
                  variant="ghost"
                  className="px-3 py-1.5 text-xs font-medium text-primary"
                  disabled={archiveLoading}
                  onClick={async () => {
                    setArchiveLoading(true);
                    try {
                      await unarchiveResident(residentId);
                      queryClient.invalidateQueries({ queryKey: residentKeys.detail(residentId) });
                      queryClient.invalidateQueries({ queryKey: residentKeys.archivedList() });
                      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
                    } finally {
                      setArchiveLoading(false);
                    }
                  }}
                >
                  {archiveLoading ? "…" : "Вернуть из архива"}
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  className="px-3 py-1.5 text-xs font-medium text-amber-600 hover:text-amber-700"
                  onClick={() => setShowArchiveModal(true)}
                >
                  В архив
                </Button>
              )}
            </div>
          ) : null}
        </div>

        {/* Archive confirmation modal */}
        {showArchiveModal && resident.data ? (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => setShowArchiveModal(false)}
          >
            <div
              className="mx-4 w-full max-w-md rounded-xl border border-border bg-panel max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="mb-3 text-base font-semibold text-foreground">Отправить в архив</h3>
              <p className="mb-5 text-sm text-muted-foreground">
                Отправить резидента{" "}
                <span className="font-semibold text-foreground">«{resident.data.full_name}»</span>{" "}
                в архив? Он пропадёт из списка резидентов, но все данные сохранятся,
                его можно вернуть из архива.
              </p>
              <div className="flex justify-end gap-2">
                <Button
                  variant="ghost"
                  className="px-4 py-2 text-sm"
                  onClick={() => setShowArchiveModal(false)}
                  disabled={archiveLoading}
                >
                  Отмена
                </Button>
                <Button
                  variant="secondary"
                  className="px-4 py-2 text-sm bg-amber-600 text-white hover:bg-amber-700"
                  disabled={archiveLoading}
                  onClick={async () => {
                    setArchiveLoading(true);
                    try {
                      await archiveResident(residentId);
                      queryClient.invalidateQueries({ queryKey: residentKeys.detail(residentId) });
                      queryClient.invalidateQueries({ queryKey: residentKeys.archivedList() });
                      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
                      setShowArchiveModal(false);
                    } finally {
                      setArchiveLoading(false);
                    }
                  }}
                >
                  {archiveLoading ? "Архивирование…" : "В архив"}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
        <FetchState isPending={resident.isPending} error={resident.error}>
          {resident.data ? (
            isEditing ? (
              <div className="mt-4">
                <EditResidentForm
                  resident={resident.data}
                  onSuccess={() => setIsEditing(false)}
                  onCancel={() => setIsEditing(false)}
                />
              </div>
            ) : (
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">ФИО</dt>
                  <dd>{resident.data.full_name}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Статус</dt>
                  <dd>{personStatusLabel(resident.data.current_status)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Телефон</dt>
                  <dd>{(personObj.phone as string) || "—"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Дата рождения</dt>
                  <dd>
                    {personObj.birth_date
                      ? formatDate(personObj.birth_date as string)
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">ИИН</dt>
                  <dd>{(personObj.iin as string) || "—"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Номер удостоверения</dt>
                  <dd>{(personObj.id_number as string) || "—"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Дата поступления</dt>
                  <dd>{formatDate(resident.data.admission_date)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Заметки</dt>
                  <dd className="whitespace-pre-wrap">
                    {resident.data.notes || "—"}
                  </dd>
                </div>
              </dl>
            )
          ) : null}
        </FetchState>
      </Panel>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setActiveTab(activeTab === "tasks" ? null : "tasks")}
          className={`flex flex-col gap-1.5 rounded-lg border p-4 text-left transition-all hover:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            activeTab === "tasks"
              ? "border-primary bg-primary/5 shadow-sm"
              : "border-border bg-panel hover:bg-muted/50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-base font-semibold text-foreground">Задания</span>
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
              {tasks.isPending ? "..." : residentTasks.length}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Управление заданиями резидента и история статусов
          </p>
        </button>

        {canSeeDynamics ? (
          <button
            type="button"
            onClick={() => setActiveTab(activeTab === "dynamics" ? null : "dynamics")}
            className={`flex flex-col gap-1.5 rounded-lg border p-4 text-left transition-all hover:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              activeTab === "dynamics"
                ? "border-primary bg-primary/5 shadow-sm"
                : "border-border bg-panel hover:bg-muted/50"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold text-foreground">Динамика</span>
              {latest ? (
                <DynamicsStatusMark
                  status={latest.dynamics_status}
                  label={latest.dynamics_status_display}
                />
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">
              График динамики развития и рекомендации AI
            </p>
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => setActiveTab(activeTab === "functions" ? null : "functions")}
          className={`flex flex-col gap-1.5 rounded-lg border p-4 text-left transition-all hover:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            activeTab === "functions"
              ? "border-primary bg-primary/5 shadow-sm"
              : "border-border bg-panel hover:bg-muted/50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-base font-semibold text-foreground">Функции</span>
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
              {residentFunctions.isPending ? "..." : residentFunctions.data?.length ?? 0}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Закреплённые функции резидента и периоды выполнения
          </p>
        </button>
      </div>

      {activeTab === "tasks" ? (
        <Panel>
          <PanelTitle>Задания</PanelTitle>
          <div className="mt-4">
            <div className="mb-4">
              {isCreatingTask ? (
                <div className="flex flex-col gap-2 rounded border border-border p-3">
                  <TextField
                    placeholder="Название задания"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                  />
                  <TextField
                    type="date"
                    placeholder="Срок (необязательно)"
                    value={newTaskDueDate}
                    onChange={(e) => setNewTaskDueDate(e.target.value)}
                  />
                  {createTaskMutation.error ? (
                    <p className="text-sm text-risk" role="alert">
                      {createTaskMutation.error.message}
                    </p>
                  ) : null}
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      className="px-2 py-1 text-xs"
                      disabled={createTaskMutation.isPending || !newTaskTitle.trim()}
                      onClick={() => createTaskMutation.mutate()}
                    >
                      Создать
                    </Button>
                    <Button
                      variant="ghost"
                      className="px-2 py-1 text-xs"
                      onClick={() => setIsCreatingTask(false)}
                    >
                      Отмена
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="secondary"
                  className="px-2 py-1 text-xs"
                  onClick={() => setIsCreatingTask(true)}
                >
                  + Новое задание
                </Button>
              )}
            </div>
            <FetchState isPending={tasks.isPending} error={tasks.error}>
              {residentTasks.length === 0 ? (
                <p className="text-xs text-muted-foreground">Заданий у этого резидента нет.</p>
              ) : (
                <div className="flex flex-col">
                  {residentTasks.map((task) => (
                    <TaskItemRow key={task.id} task={task} />
                  ))}
                </div>
              )}
            </FetchState>
          </div>
        </Panel>
      ) : null}

      {activeTab === "dynamics" && canSeeDynamics ? (
        <Panel>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <PanelTitle>Динамика</PanelTitle>
            {latest ? (
              <DynamicsStatusMark
                status={latest.dynamics_status}
                label={latest.dynamics_status_display}
              />
            ) : null}
          </div>
          <FetchState isPending={dynamics.isPending} error={dynamics.error}>
            <DynamicsChart records={residentDynamics} />
            {latest?.summary ? (
              <p className="mt-4 max-w-prose text-sm">{latest.summary}</p>
            ) : null}
            {latest?.recommendations ? (
              <p className="mt-2 max-w-prose text-sm text-muted-foreground">
                {latest.recommendations}
              </p>
            ) : null}
          </FetchState>
        </Panel>
      ) : null}

      {activeTab === "functions" ? (
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <PanelTitle>Функции резидента</PanelTitle>
            {!isCreatingFunction ? (
              <Button
                variant="secondary"
                className="px-3 py-1.5 text-xs font-medium"
                onClick={() => setIsCreatingFunction(true)}
              >
                + Назначить функцию
              </Button>
            ) : null}
          </div>

          {isCreatingFunction ? (
            <div className="mt-4 flex flex-col gap-3 rounded border border-border p-4 bg-muted/10">
              <h4 className="text-sm font-semibold">Новая функция</h4>
              {createFunctionMutation.error ? (
                <p className="text-xs text-risk" role="alert">
                  {createFunctionMutation.error.message}
                </p>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-muted-foreground">
                    Название функции <span className="text-risk">*</span>
                  </label>
                  <TextField
                    placeholder="Например, Старший по кухне"
                    value={newFuncName}
                    onChange={(e) => setNewFuncName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted-foreground">
                    Дата получения <span className="text-risk">*</span>
                  </label>
                  <TextField
                    type="date"
                    value={newFuncDateReceived}
                    onChange={(e) => setNewFuncDateReceived(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">
                  Примечание (необязательно)
                </label>
                <TextField
                  placeholder="Дополнительные примечания…"
                  value={newFuncComment}
                  onChange={(e) => setNewFuncComment(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <Button
                  variant="ghost"
                  className="px-3 py-1.5 text-xs"
                  onClick={() => setIsCreatingFunction(false)}
                >
                  Отмена
                </Button>
                <Button
                  variant="secondary"
                  className="px-3 py-1.5 text-xs font-medium"
                  disabled={createFunctionMutation.isPending || !newFuncName.trim()}
                  onClick={() => createFunctionMutation.mutate()}
                >
                  {createFunctionMutation.isPending ? "Сохранение…" : "Назначить"}
                </Button>
              </div>
            </div>
          ) : null}

          <div className="mt-4">
            <FetchState
              isPending={residentFunctions.isPending}
              error={residentFunctions.error}
            >
              <DataTable<ResidentFunctionRecord>
                columns={[
                  {
                    key: "name",
                    header: "Название",
                    cell: (row) => row.name,
                  },
                  {
                    key: "period",
                    header: "Дата получения — Дата снятия",
                    cell: (row) =>
                      `${formatDate(row.date_received)} — ${
                        row.date_removed ? formatDate(row.date_removed) : "н.в."
                      }`,
                  },
                  {
                    key: "comment",
                    header: "Примечание",
                    cell: (row) => row.comment || "—",
                  },
                  {
                    key: "actions",
                    header: "Действия",
                    cell: (row) => {
                      const todayStr = new Date().toISOString().split("T")[0];
                      return (
                        <div className="flex items-center gap-2">
                          {!row.date_removed ? (
                            <Button
                              variant="secondary"
                              className="px-2 py-1 text-xs"
                              disabled={updateFunctionMutation.isPending}
                              onClick={() =>
                                updateFunctionMutation.mutate({
                                  id: row.id,
                                  date_removed: todayStr,
                                })
                              }
                            >
                              Снять функцию
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            className="px-2 py-1 text-xs text-risk"
                            disabled={deleteFunctionMutation.isPending}
                            onClick={() => deleteFunctionMutation.mutate(row.id)}
                          >
                            Удалить
                          </Button>
                        </div>
                      );
                    },
                  },
                ]}
                rows={residentFunctions.data ?? []}
                getRowId={(row) => row.id}
                empty="Функции для этого резидента пока не назначены."
              />
            </FetchState>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
