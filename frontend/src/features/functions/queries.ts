import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listResidents } from "@/features/residents/api/residents";
import type { Resident } from "@/features/residents/schemas";
import { formatDate } from "@/shared/utils/format-date";

import {
  assignDutyRole,
  extendDutyRoleByWeek,
  fetchAllDutyAssignments,
  vacateDutyRole,
} from "./api/functions";
import { DUTY_ROLES, type DutyRoleConfig } from "./constants";
import type { AssignRolePayload, DutyRoleViewItem } from "./schemas";
import { computeDutyStatus, getTodayISO } from "./utils";

export const dutyRoleKeys = {
  all: ["duty-roles"] as const,
  list: () => [...dutyRoleKeys.all, "list"] as const,
};

function normalizeName(str: string): string {
  return str.toLowerCase().replace(/[\s\.\-_]/g, "");
}

function matchesRole(recordName: string, config: DutyRoleConfig): boolean {
  const normRecord = normalizeName(recordName);
  if (normRecord === normalizeName(config.name)) return true;

  if (config.aliases) {
    return config.aliases.some((alias) => normalizeName(alias) === normRecord);
  }
  return false;
}

export function useDutyRolesQuery() {
  const residentsQuery = useQuery({
    queryKey: ["residents", "active"],
    queryFn: () => listResidents(),
  });

  const functionsQuery = useQuery({
    queryKey: dutyRoleKeys.list(),
    queryFn: () => fetchAllDutyAssignments(),
  });

  const activeResidents = residentsQuery.data ?? [];
  const activeResidentIds = new Set(activeResidents.map((r: Resident) => r.id));
  const rawFunctions = functionsQuery.data ?? [];
  const todayStr = getTodayISO();

  // Сопоставляем каждый из 21 предопределённых постов с текущим назначением
  const items: DutyRoleViewItem[] = DUTY_ROLES.map((config) => {
    // Ищем записи, относящиеся к этой функции
    const matchingRecords = rawFunctions.filter(
      (f) => matchesRole(f.name, config) && activeResidentIds.has(f.resident)
        && (!f.date_removed || f.date_removed >= f.date_received),
    );

    // Сортируем: сначала активные (срок не истёк или без срока), затем по дате
    matchingRecords.sort((a, b) => {
      const isCurrent = (record: typeof a) =>
        record.date_received <= todayStr && (!record.date_removed || record.date_removed >= todayStr);
      return (
        Number(isCurrent(b)) - Number(isCurrent(a)) ||
        new Date(b.date_received).getTime() - new Date(a.date_received).getTime() ||
        b.id - a.id
      );
    });

    const assignment = matchingRecords[0] ?? null;

    if (!assignment) {
      return {
        config,
        assignment: null,
        status: "unassigned",
        daysLeft: null,
        formattedPeriod: "Не назначен",
      };
    }

    const { status, daysLeft } = computeDutyStatus(assignment.date_removed, todayStr);

    let formattedPeriod = `${formatDate(assignment.date_received)} — ${
      assignment.date_removed ? formatDate(assignment.date_removed) : "н.в."
    }`;

    return {
      config,
      assignment,
      status,
      daysLeft,
      formattedPeriod,
    };
  });

  return {
    items,
    activeResidents,
    isPending: functionsQuery.isPending || residentsQuery.isPending,
    error: functionsQuery.error || residentsQuery.error,
    refetch: async () => {
      await Promise.all([functionsQuery.refetch(), residentsQuery.refetch()]);
    },
  };
}

export function useDutyRoleMutations() {
  const queryClient = useQueryClient();

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: dutyRoleKeys.all });
    queryClient.invalidateQueries({ queryKey: ["resident-functions"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
  };

  const assignMutation = useMutation({
    mutationFn: (payload: AssignRolePayload) => assignDutyRole(payload),
    onSuccess: invalidateAll,
  });

  const extendMutation = useMutation({
    mutationFn: ({
      assignmentId,
      currentDateRemoved,
    }: {
      assignmentId: number;
      currentDateRemoved: string | null | undefined;
    }) => extendDutyRoleByWeek(assignmentId, currentDateRemoved),
    onSuccess: invalidateAll,
  });

  const vacateMutation = useMutation({
    mutationFn: (assignmentId: number) => vacateDutyRole(assignmentId),
    onSuccess: invalidateAll,
  });

  return {
    assign: assignMutation,
    extend: extendMutation,
    vacate: vacateMutation,
  };
}

