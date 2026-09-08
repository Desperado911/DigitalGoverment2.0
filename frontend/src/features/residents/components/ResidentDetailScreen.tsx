"use client";

import Link from "next/link";

import { DataTable } from "@/shared/components/DataTable";
import { FetchState } from "@/shared/components/FetchState";
import { Panel, PanelTitle } from "@/shared/components/Panel";
import { formatDate } from "@/shared/utils/format-date";

import { DynamicsChart } from "./DynamicsChart";
import { DynamicsStatusMark } from "./DynamicsStatusMark";
import {
  useDynamicsList,
  useResident,
  useTaskList,
} from "../hooks/useResidentQueries";
import type { Task } from "../schemas";
import { personStatusLabel } from "../status-labels";

interface ResidentDetailScreenProps {
  residentId: number;
  canSeeDynamics: boolean;
}

export function ResidentDetailScreen({
  residentId,
  canSeeDynamics,
}: ResidentDetailScreenProps) {
  const resident = useResident(residentId);
  const tasks = useTaskList();
  const dynamics = useDynamicsList(canSeeDynamics);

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
              ]}
              rows={residentTasks}
              getRowId={(row) => row.id}
              empty="Заданий у этого резидента нет."
            />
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
