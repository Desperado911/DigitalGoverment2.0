"use client";

import { AppShell } from "./AppShell";
import { DashboardScreen } from "@/features/dashboard";
import { useResidentList, useTaskList } from "@/features/residents";

export default function DashboardPage() {
  const residents = useResidentList();
  const tasks = useTaskList();
  const submittedCount = (tasks.data ?? []).filter(
    (task) => task.status === "submitted",
  ).length;

  return (
    <AppShell>
      <header className="mb-6">
        <h1 className="font-serif text-2xl font-semibold">Дашборд</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Сводка по резидентам и заданиям, ожидающим приёмки.
        </p>
      </header>
      <DashboardScreen
        residentCount={residents.data?.length ?? 0}
        submittedCount={submittedCount}
        isPending={residents.isPending || tasks.isPending}
        error={residents.error ?? tasks.error}
      />
    </AppShell>
  );
}
