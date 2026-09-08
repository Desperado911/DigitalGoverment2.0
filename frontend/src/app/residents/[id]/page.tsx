"use client";

import { use } from "react";

import { useMe } from "@/features/auth";
import { ResidentDetailScreen } from "@/features/residents";

import { AppShell } from "../../AppShell";

export default function ResidentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const residentId = Number(id);
  const me = useMe();

  return (
    <AppShell>
      {Number.isFinite(residentId) ? (
        <ResidentDetailScreen
          residentId={residentId}
          canSeeDynamics={Boolean(me.data?.is_consultant_or_above)}
        />
      ) : (
        <p className="text-sm text-risk">Некорректный идентификатор.</p>
      )}
    </AppShell>
  );
}
