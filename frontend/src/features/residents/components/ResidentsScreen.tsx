"use client";

import Link from "next/link";

import { DataTable } from "@/shared/components/DataTable";
import { FetchState } from "@/shared/components/FetchState";
import { Panel, PanelTitle } from "@/shared/components/Panel";
import { formatDate } from "@/shared/utils/format-date";

import {
  DynamicsStatusMark,
  latestDynamicsByResident,
} from "./DynamicsStatusMark";
import { useDynamicsList, useResidentList } from "../hooks/useResidentQueries";
import type { Resident } from "../schemas";
import { personStatusLabel } from "../status-labels";

interface ResidentsScreenProps {
  canSeeDynamics: boolean;
}

export function ResidentsScreen({ canSeeDynamics }: ResidentsScreenProps) {
  const residents = useResidentList();
  const dynamics = useDynamicsList(canSeeDynamics);
  const latest = latestDynamicsByResident(dynamics.data ?? []);

  return (
    <Panel>
      <PanelTitle>Резиденты</PanelTitle>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        Период пребывания и текущее состояние по карточке человека.
      </p>
      <FetchState isPending={residents.isPending} error={residents.error}>
        <DataTable<Resident>
          columns={[
            {
              key: "full_name",
              header: "ФИО",
              cell: (row) => (
                <Link
                  href={`/residents/${row.id}`}
                  className="text-primary underline-offset-2 hover:underline"
                >
                  {row.full_name}
                </Link>
              ),
            },
            {
              key: "admission",
              header: "Поступление",
              cell: (row) => formatDate(row.admission_date),
            },
            {
              key: "status",
              header: "Статус",
              cell: (row) => personStatusLabel(row.current_status),
            },
            ...(canSeeDynamics
              ? [
                  {
                    key: "dynamics",
                    header: "Динамика",
                    cell: (row: Resident) => {
                      const record = latest.get(row.id);
                      if (!record) {
                        return "—";
                      }
                      return (
                        <DynamicsStatusMark
                          status={record.dynamics_status}
                          label={record.dynamics_status_display}
                        />
                      );
                    },
                  },
                ]
              : []),
          ]}
          rows={residents.data ?? []}
          getRowId={(row) => row.id}
          empty="Резидентов пока нет."
        />
      </FetchState>
    </Panel>
  );
}
