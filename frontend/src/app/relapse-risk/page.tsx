"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useMe } from "@/features/auth";
import { RelapseRiskPlaceholder } from "@/features/relapse-risk";

export default function RelapseRiskPage() {
  const me = useMe();
  const router = useRouter();
  const allowed = Boolean(me.data?.is_consultant_or_above);

  useEffect(() => {
    if (me.isSuccess && !allowed) {
      router.replace("/");
    }
  }, [allowed, me.isSuccess, router]);

  if (!allowed) {
    return <p className="text-sm text-muted-foreground">Нет доступа к разделу.</p>;
  }

  return <RelapseRiskPlaceholder />;
}
