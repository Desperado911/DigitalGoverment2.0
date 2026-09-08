"use client";

import { DataTable } from "@/shared/components/DataTable";
import { FetchState } from "@/shared/components/FetchState";
import { Panel, PanelTitle } from "@/shared/components/Panel";

import { usePeopleList } from "../hooks/usePeopleList";
import type { Person } from "../schemas";

export function PeopleScreen() {
  const people = usePeopleList();

  return (
    <Panel>
      <PanelTitle>Люди</PanelTitle>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        Карточки людей, доступные вашей роли.
      </p>
      <FetchState isPending={people.isPending} error={people.error}>
        <DataTable<Person>
          columns={[
            {
              key: "full_name",
              header: "ФИО",
              cell: (row) => row.full_name,
            },
            {
              key: "status",
              header: "Статус",
              cell: (row) => row.current_status_display,
            },
            {
              key: "phone",
              header: "Телефон",
              cell: (row) => row.phone || "—",
            },
          ]}
          rows={people.data ?? []}
          getRowId={(row) => row.id}
          empty="Пока нет карточек, которые можно показать."
        />
      </FetchState>
    </Panel>
  );
}
