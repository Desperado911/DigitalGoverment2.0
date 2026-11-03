import { z } from "zod";
import type { ResidentFunctionRecord } from "@/features/residents/schemas";
import type { DutyRoleConfig } from "./constants";

export type RoleDutyStatus =
  | "unassigned" // Никто не назначен
  | "active"     // Назначен, срок более 7 дней
  | "due_soon"   // Осталась 1 неделя (до 7 дней)
  | "due_today"  // Смена сегодня (вторник / срок подошёл)
  | "overdue";   // Срок истёк

export interface DutyRoleViewItem {
  config: DutyRoleConfig;
  assignment: ResidentFunctionRecord | null;
  status: RoleDutyStatus;
  daysLeft: number | null;
  formattedPeriod: string;
}

export interface AssignRolePayload {
  residentId: number;
  roleName: string;
  dateReceived: string; // YYYY-MM-DD
  dateRemoved: string;  // YYYY-MM-DD
  comment?: string;
  editingPeriod: boolean;
  currentAssignmentId?: number; // Предыдущий держатель этой должности (для закрытия срока)
  closeResidentPreviousFunctionId?: number; // Предыдущая должность выбранного резидента (если заменяем)
}

