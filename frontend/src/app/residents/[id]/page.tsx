"use client";

import { use } from "react";

import { ResidentDetailScreen } from "@/features/residents";

import { AppShell } from "../../AppShell";

export default function ResidentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const residentId = Number(id);

  return (
    <AppShell>
      {Number.isFinite(residentId) ? (
        <ResidentDetailScreen
          residentId={residentId}
        />
      ) : (
        <p className="text-sm text-risk">Некорректный идентификатор.</p>
      )}
    </AppShell>
  );
}
