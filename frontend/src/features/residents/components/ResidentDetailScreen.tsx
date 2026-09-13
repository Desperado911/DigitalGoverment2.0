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

import { DynamicsChart } from "./DynamicsChart";
import { DynamicsStatusMark } from "./DynamicsStatusMark";
import { getAllowedTransitions } from "../allowed-transitions";
import { createTask } from "../api/create-task";
import { listTaskStatusHistory } from "../api/list-task-status-history";
import { updateTaskStatus } from "../api/update-task-status";
import {
  useDynamicsList,
  useResident,
  useTaskList,
} from "../hooks/useResidentQueries";
import { residentKeys } from "../queries";
import type { Task } from "../schemas";
import { personStatusLabel, taskStatusLabel } from "../status-labels";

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

  const [reviewingTaskId, setReviewingTaskId] = useState<number | null>(null);
  const [reviewComment, setReviewComment] = useState("");

  const [isCreatingTask, setIsCreatingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDueDate, setNewTaskDueDate] = useState("");

  const [historyTaskId, setHistoryTaskId] = useState<number | null>(null);

  const taskHistory = useQuery({
    queryKey: ["task-status-history", historyTaskId],
    queryFn: () => listTaskStatusHistory(historyTaskId as number),
    enabled: historyTaskId !== null,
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

  const updateStatusMutation = useMutation({
    mutationFn: ({
      taskId,
      status,
      reviewComment,
    }: {
      taskId: number;
      status: string;
      reviewComment?: string;
    }) => updateTaskStatus(taskId, status, reviewComment),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: residentKeys.tasks() });
      queryClient.invalidateQueries({ queryKey: ["task-status-history"] });
    },
  });

  const residentTasks = (tasks.data ?? []).filter(
    (task) => task.resident === residentId,
  );
  const residentDynamics = (dynamics.data ?? [])
    .filter((record) => record.resident === residentId)
    .sort((a, b) => a.assessment_date.localeCompare(b.assessment_date));
  const latest = residentDynamics.at(-1);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        <Link href="/residents" className="text-primary underline-offset-2 hover:underline">
          Резиденты
        </Link>
        <span className="text-muted-foreground"> / карточка</span>
      </p>

      <Panel>
        <PanelTitle>Карточка резидента</PanelTitle>
        <FetchState isPending={resident.isPending} error={resident.error}>
          {resident.data ? (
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
          ) : null}
        </FetchState>
      </Panel>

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
          {updateStatusMutation.error ? (
            <p className="mb-3 text-sm text-risk" role="alert">
              {updateStatusMutation.error.message}
            </p>
          ) : null}
          <FetchState isPending={tasks.isPending} error={tasks.error}>
            <DataTable<Task>
              columns={[
                {
                  key: "title",
                  header: "Название",
                  cell: (row) => row.title,
                },
                {
                  key: "issue_date",
                  header: "Выдано",
                  cell: (row) => formatDate(row.issue_date),
                },
                {
                  key: "status",
                  header: "Статус",
                  cell: (row) => row.status_display,
                },
                {
                  key: "actions",
                  header: "Действия",
                  cell: (row) => {
                    const transitions = getAllowedTransitions(row.status);

                    const historyButton = (
                      <Button
                        variant="ghost"
                        className="px-2 py-1 text-xs"
                        onClick={() =>
                          setHistoryTaskId(historyTaskId === row.id ? null : row.id)
                        }
                      >
                        {historyTaskId === row.id ? "Скрыть историю" : "История"}
                      </Button>
                    );

                    if (reviewingTaskId === row.id) {
                      return (
                        <div className="flex flex-col gap-2">
                          <TextField
                            placeholder="Комментарий (необязательно)"
                            value={reviewComment}
                            onChange={(e) => setReviewComment(e.target.value)}
                            className="text-xs"
                          />
                          <div className="flex flex-wrap gap-2">
                            {transitions
                              .filter((s) => s === "accepted" || s === "rejected")
                              .map((nextStatus) => (
                                <Button
                                  key={nextStatus}
                                  variant="secondary"
                                  className="px-2 py-1 text-xs"
                                  disabled={updateStatusMutation.isPending}
                                  onClick={() => {
                                    updateStatusMutation.mutate({
                                      taskId: row.id,
                                      status: nextStatus,
                                      reviewComment: reviewComment || undefined,
                                    });
                                    setReviewingTaskId(null);
                                    setReviewComment("");
                                  }}
                                >
                                  {taskStatusLabel(nextStatus)}
                                </Button>
                              ))}
                            <Button
                              variant="ghost"
                              className="px-2 py-1 text-xs"
                              onClick={() => {
                                setReviewingTaskId(null);
                                setReviewComment("");
                              }}
                            >
                              Отмена
                            </Button>
                            {historyButton}
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div className="flex flex-wrap gap-2">
                        {transitions.map((nextStatus) => {
                          const needsReview =
                            nextStatus === "accepted" || nextStatus === "rejected";
                          return (
                            <Button
                              key={nextStatus}
                              variant="secondary"
                              className="px-2 py-1 text-xs"
                              disabled={updateStatusMutation.isPending}
                              onClick={() => {
                                if (needsReview) {
                                  setReviewingTaskId(row.id);
                                  setReviewComment("");
                                } else {
                                  updateStatusMutation.mutate({
                                    taskId: row.id,
                                    status: nextStatus,
                                  });
                                }
                              }}
                            >
                              {taskStatusLabel(nextStatus)}
                            </Button>
                          );
                        })}
                        {historyButton}
                      </div>
                    );
                  },
                },
              ]}
              rows={residentTasks}
              getRowId={(row) => row.id}
              empty="Заданий у этого резидента нет."
            />
            {historyTaskId !== null ? (
              <div className="mt-4 rounded border border-border p-3">
                <p className="mb-2 text-sm font-medium">История статуса</p>
                {taskHistory.isPending ? (
                  <p className="text-xs text-muted-foreground">Загрузка…</p>
                ) : taskHistory.data && taskHistory.data.length > 0 ? (
                  <ul className="flex flex-col gap-2 text-xs">
                    {taskHistory.data.map((entry) => (
                      <li
                        key={entry.id}
                        className="border-b border-border pb-2 last:border-0"
                      >
                        <span className="font-medium">
                          {entry.from_status_display ?? "—"} → {entry.to_status_display}
                        </span>
                        {" · "}
                        {new Date(entry.changed_at).toLocaleString("ru-RU")}
                        {entry.changed_by_name ? ` · ${entry.changed_by_name}` : ""}
                        {entry.comment ? (
                          <p className="mt-1 text-muted-foreground">{entry.comment}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">История пуста.</p>
                )}
              </div>
            ) : null}
          </FetchState>
        </div>
      </Panel>

      {canSeeDynamics ? (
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
    </div>
  );
}
