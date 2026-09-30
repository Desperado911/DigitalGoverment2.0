"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/shared/components/Button";
import { DataTable } from "@/shared/components/DataTable";
import { FetchState } from "@/shared/components/FetchState";
import { Panel, PanelTitle } from "@/shared/components/Panel";
import { TextField } from "@/shared/components/TextField";
import { formatDate } from "@/shared/utils/format-date";

import { CreateResidentForm } from "./CreateResidentForm";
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
  const [isCreating, setIsCreating] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const residents = useResidentList();
  const dynamics = useDynamicsList(canSeeDynamics);
  const latest = latestDynamicsByResident(dynamics.data ?? []);

  const filteredResidents = (residents.data ?? []).filter((r) =>
    r.full_name.toLowerCase().includes(searchQuery.trim().toLowerCase()),
  );

  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <PanelTitle>Резиденты</PanelTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Период пребывания и текущее состояние по карточке человека.
          </p>
        </div>
        {!isCreating ? (
          <Button
            variant="secondary"
            className="px-3 py-1.5 text-xs font-medium"
            onClick={() => setIsCreating(true)}
          >
            + Добавить резидента
          </Button>
        ) : null}
      </div>

      {isCreating ? (
        <div className="mt-4">
          <CreateResidentForm
            onSuccess={() => setIsCreating(false)}
            onCancel={() => setIsCreating(false)}
          />
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <TextField
          placeholder="Поиск резидента по ФИО..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="max-w-xs text-xs"
        />
      </div>

      <div className="mt-4">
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
            rows={filteredResidents}
            getRowId={(row) => row.id}
            empty="Резидентов не найдено."
          />
        </FetchState>
      </div>
    </Panel>
  );
}
