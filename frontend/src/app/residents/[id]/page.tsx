"use client";

import { use } from "react";
import { ResidentDetailScreen } from "@/features/residents";

export default function ResidentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const residentId = Number(id);
  if (!Number.isSafeInteger(residentId) || residentId < 1) {
    return <p className="text-sm text-risk">Некорректный идентификатор.</p>;
  }
  return <ResidentDetailScreen residentId={residentId} />;
}
