import {
  createResidentFunction,
  deleteResidentFunction,
  listResidentFunctions,
  updateResidentFunction,
} from "@/features/residents/api/resident-functions";
import type { ResidentFunctionRecord } from "@/features/residents/schemas";
import { addDaysToDate, getTodayISO } from "../utils";
import type { AssignRolePayload } from "../schemas";

export async function fetchAllDutyAssignments(): Promise<ResidentFunctionRecord[]> {
  return listResidentFunctions();
}

/**
 * Назначить или переназначить резидента на функцию.
 */
export async function assignDutyRole(
  payload: AssignRolePayload,
): Promise<ResidentFunctionRecord> {
  // 1. Если был предыдущий держатель этой должности — завершаем его полномочия
  if (payload.currentAssignmentId) {
    try {
      await updateResidentFunction(payload.currentAssignmentId, {
        date_removed: payload.dateReceived,
      });
    } catch (e) {
      console.warn("Could not close previous duty assignment:", e);
    }
  }

  // 2. Если у выбранного резидента закрывается его предыдущая функция
  if (payload.closeResidentPreviousFunctionId) {
    try {
      await updateResidentFunction(payload.closeResidentPreviousFunctionId, {
        date_removed: payload.dateReceived,
      });
    } catch (e) {
      console.warn("Could not close resident's previous function:", e);
    }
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
  return deleteResidentFunction(assignmentId);
}

