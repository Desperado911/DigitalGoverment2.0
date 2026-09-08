"use client";

import { useMe } from "@/features/auth";
import { ResidentsScreen } from "@/features/residents";

import { AppShell } from "../AppShell";

export default function ResidentsPage() {
  const me = useMe();

  return (
    <AppShell>
      <ResidentsScreen
        canSeeDynamics={Boolean(me.data?.is_consultant_or_above)}
      />
    </AppShell>
  );
}
