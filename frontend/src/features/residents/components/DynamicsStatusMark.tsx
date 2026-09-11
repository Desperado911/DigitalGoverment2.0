import { cn } from "@/shared/lib/cn";

import type { DynamicsRecord, DynamicsStatus } from "../schemas";

const statusClassName: Record<DynamicsStatus, string> = {
  stable: "border-stable/40 bg-stable/10 text-stable",
  needs_attention: "border-attention/40 bg-attention/10 text-attention",
  at_risk: "border-risk/40 bg-risk/10 text-risk",
};

export function latestDynamicsByResident(
  records: DynamicsRecord[],
): Map<number, DynamicsRecord> {
  const latest = new Map<number, DynamicsRecord>();

  for (const record of records) {
    const current = latest.get(record.resident);
    if (!current || record.assessment_date > current.assessment_date) {
      latest.set(record.resident, record);
    }
  }

  return latest;
}

export function DynamicsStatusMark({
  status,
  label,
}: {
  status: DynamicsStatus;
  label: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center border px-2 py-0.5 text-xs",
        statusClassName[status],
      )}
    >
      {label}
    </span>
  );
}
