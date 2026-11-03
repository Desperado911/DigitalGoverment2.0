import {
  createResidentFunction,
  updateResidentFunction,
} from "@/features/residents/api/resident-functions";
import { apiRequest } from "@/shared/api/client";
import { residentFunctionSchema, type ResidentFunctionRecord } from "@/features/residents/schemas";
import { addDaysToDate, getTodayISO } from "../utils";
import type { AssignRolePayload } from "../schemas";

export async function fetchAllDutyAssignments(): Promise<ResidentFunctionRecord[]> {
  return residentFunctionSchema.array().parse(await apiRequest("/resident-functions/duties/"));
}

/**
 * Назначить или переназначить резидента на функцию.
 */
export async function assignDutyRole(
  payload: AssignRolePayload,
): Promise<ResidentFunctionRecord> {
  if (payload.editingPeriod && payload.currentAssignmentId) {
    return updateResidentFunction(payload.currentAssignmentId, {
      date_received: payload.dateReceived,
      date_removed: payload.dateRemoved,
      comment: payload.comment ?? "",
    });
  }

  for (const id of [payload.closeResidentPreviousFunctionId, payload.currentAssignmentId]) {
    if (id) await updateResidentFunction(id, { date_removed: payload.dateReceived });
  }

  // 3. Создаём новую запись назначения для выбранного резидента
  return createResidentFunction({
    resident: payload.residentId,
    name: payload.roleName,
    date_received: payload.dateReceived,
    date_removed: payload.dateRemoved,
    comment: payload.comment ?? "",
  });
}

/**
 * Продлить функцию на 7 дней (+1 неделю до следующего вторника).
 */
export async function extendDutyRoleByWeek(
  assignmentId: number,
  currentDateRemoved: string | null | undefined,
): Promise<ResidentFunctionRecord> {
  const baseDate = currentDateRemoved || getTodayISO();
  const nextTuesdayDate = addDaysToDate(baseDate, 7);

  return updateResidentFunction(assignmentId, {
    date_removed: nextTuesdayDate,
  });
}

/**
 * Снять резидента с функции (освободить позицию).
 */
export async function vacateDutyRole(assignmentId: number): Promise<void> {
  await apiRequest(`/resident-functions/${assignmentId}/vacate/`, { method: "POST" });
}

