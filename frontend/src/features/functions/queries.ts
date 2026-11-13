"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listResidents } from "@/features/residents";
import { formatDate } from "@/shared/utils/format-date";

import {
  assignDutyRole,
  extendDutyRoleByWeek,
  fetchAllDutyAssignments,
  vacateDutyRole,
} from "./api/functions";
import { DUTY_ROLES } from "./constants";
import type { AssignRolePayload, DutyRoleViewItem } from "./schemas";
import { computeDutyStatus, getTodayISO } from "./utils";

export const dutyRoleKeys = {
  all: ["duty-roles"] as const,
  list: () => [...dutyRoleKeys.all, "list"] as const,
};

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
  const rawFunctions = functionsQuery.data ?? [];
  const todayStr = getTodayISO();

  // Сопоставляем каждый из 21 предопределённых постов с текущим назначением
  const items: DutyRoleViewItem[] = DUTY_ROLES.map((config) => {
    const assignment = rawFunctions.find((record) => record.name === config.name) ?? null;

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

    const formattedPeriod = `${formatDate(assignment.date_received)} — ${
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

