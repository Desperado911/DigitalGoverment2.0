import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

interface Column<T> {
  key: string;
  header: string;
  className?: string;
  cell: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  getRowId: (row: T) => string | number;
  empty: string;
  mobileSummary?: (row: T) => ReactNode;
  onRowClick?: (row: T) => void;
}

export function DataTable<T>({
  columns,
  rows,
  getRowId,
  empty,
  mobileSummary,
  onRowClick,
}: DataTableProps<T>) {
  return (
    <>
      {mobileSummary && (
        <div className="divide-y divide-border md:hidden">
          {rows.length === 0 && <p className="py-5 text-sm text-muted-foreground">{empty}</p>}
          {rows.map((row) => (
            <details name="dashboard-resident" key={getRowId(row)} className="group">
              <summary className="resident-summary cursor-pointer list-none focus-visible:outline-primary">
                {mobileSummary(row)}
                <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90">
                  <path d="m8 5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              </summary>
              <dl className="resident-detail">
                {columns.map((column) => (
                  <div key={column.key}>
                    <dt>{column.header || "Действия"}</dt>
                    <dd>{column.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            </details>
          ))}
        </div>
      )}
      <div className={cn("overflow-x-auto border border-border", mobileSummary && "hidden md:block")}>
      <table className="mobile-records w-full border-collapse text-left text-sm">
        <thead className="bg-muted/70">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className={cn(
                  "border-b border-border px-3 py-2 font-medium text-muted-foreground",
                  column.className,
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                className="px-3 py-6 text-muted-foreground"
                colSpan={columns.length}
              >
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={getRowId(row)}
                className={cn(
                  "border-b border-border last:border-b-0",
                  onRowClick && "cursor-pointer hover:bg-muted/50",
                )}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    data-label={column.header}
                    className={cn("px-3 py-2 text-foreground", column.className)}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
      </div>
    </>
  );
}
