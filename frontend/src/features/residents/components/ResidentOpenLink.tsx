"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { LoadingIndicator } from "@/shared/components/LoadingIndicator";

export function ResidentOpenLink({ residentId }: { residentId: number }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const href = `/residents/${residentId}`;

  return (
    <Link
      href={href}
      className="resident-open-button"
      aria-busy={isPending}
      aria-disabled={isPending}
      onNavigate={(event) => {
        event.preventDefault();
        if (!isPending) startTransition(() => router.push(href));
      }}
    >
      {isPending && <LoadingIndicator className="size-3.5" />}
      <span aria-live="polite">{isPending ? "Открываем…" : "Открыть"}</span>
    </Link>
  );
}
