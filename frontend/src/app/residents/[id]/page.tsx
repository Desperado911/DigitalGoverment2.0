"use client";

import { use } from "react";

import { useMe } from "@/features/auth";
import { ResidentDetailScreen } from "@/features/residents";

export default function ResidentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const residentId = Number(id);
  const me = useMe();

  if (!Number.isFinite(residentId)) {
    return <p className="text-sm text-risk">Некорректный идентификатор.</p>;
  }

  return (
    <ResidentDetailScreen
      residentId={residentId}
      canSeeDynamics={Boolean(me.data?.is_consultant_or_above)}
    />
  );
}
