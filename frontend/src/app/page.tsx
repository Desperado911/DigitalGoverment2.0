"use client";

import { AppShell } from "./AppShell";
import { DashboardScreen } from "@/features/dashboard";

export default function DashboardPage() {
  return (
    <AppShell>
      <header className="mb-6">
        <h1 className="font-serif text-2xl font-semibold">Дашборд</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Оперативная сводка по резидентам и журнал передачи смен.
        </p>
      </header>
      <DashboardScreen />
    </AppShell>
  );
}
