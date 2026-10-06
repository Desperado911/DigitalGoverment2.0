"use client";

import { TripsScreen } from "@/features/trips/components/TripsScreen";

import { AppShell } from "../AppShell";

// Страница оборачивает контент в AppShell — все отступы задаются там
export default function TripsPage() {
  return (
    <AppShell>
      <TripsScreen />
    </AppShell>
  );
}
