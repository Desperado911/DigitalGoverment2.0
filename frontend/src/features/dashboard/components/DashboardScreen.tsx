import type { ReactNode } from "react";

import { FetchState } from "@/shared/components/FetchState";
import { Panel, PanelTitle } from "@/shared/components/Panel";

interface DashboardScreenProps {
  residentCount: number;
  submittedCount: number;
  isPending: boolean;
  error: Error | null;
}

export function DashboardScreen({
  residentCount,
  submittedCount,
  isPending,
  error,
}: DashboardScreenProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SummaryCard
        title="Резиденты"
        value={residentCount}
        hint="Записей в списке резидентов"
        isPending={isPending}
        error={error}
      />
      <SummaryCard
        title="Задания на проверке"
        value={submittedCount}
        hint="Со статусом «сдано на проверку»"
        isPending={isPending}
        error={error}
      />
    </div>
  );
}

function SummaryCard({
  title,
  value,
  hint,
  isPending,
  error,
}: {
  title: string;
  value: number;
  hint: string;
  isPending: boolean;
  error: Error | null;
}): ReactNode {
  return (
    <Panel>
      <PanelTitle>{title}</PanelTitle>
      <FetchState isPending={isPending} error={error}>
        <p className="mt-4 font-serif text-4xl tabular-nums">{value}</p>
        <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
      </FetchState>
    </Panel>
  );
}
