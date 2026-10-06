"use client";

import { LecturesScreen } from "@/features/lectures/components/LecturesScreen";

import { AppShell } from "../AppShell";

// Страница оборачивает контент в AppShell — все отступы задаются там
export default function LecturesPage() {
  return (
    <AppShell>
      <LecturesScreen />
    </AppShell>
  );
}
