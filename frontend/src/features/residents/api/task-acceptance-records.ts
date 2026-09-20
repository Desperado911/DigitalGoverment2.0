import { apiRequest } from "@/shared/api/client";
import {
  taskAcceptanceRecordSchema,
  type CreateTaskAcceptanceRecordPayload,
  type TaskAcceptanceRecord,
  type UpdateTaskAcceptanceRecordPayload,
} from "../schemas";
import { z } from "zod";

export async function listTaskAcceptanceRecords(
  taskId: number,
): Promise<TaskAcceptanceRecord[]> {
  const payload = await apiRequest(`/task-acceptance-records/?task=${taskId}`);
  return z.array(taskAcceptanceRecordSchema).parse(payload);
}

export async function createTaskAcceptanceRecord(
  data: CreateTaskAcceptanceRecordPayload,
): Promise<TaskAcceptanceRecord> {
  const payload = await apiRequest("/task-acceptance-records/", {
    method: "POST",
    body: data,
  });
  return taskAcceptanceRecordSchema.parse(payload);
}

export async function updateTaskAcceptanceRecord(
  id: number,
  data: UpdateTaskAcceptanceRecordPayload,
): Promise<TaskAcceptanceRecord> {
  const payload = await apiRequest(`/task-acceptance-records/${id}/`, {
    method: "PATCH",
    body: data,
  });
  return taskAcceptanceRecordSchema.parse(payload);
}

export async function deleteTaskAcceptanceRecord(id: number): Promise<void> {
  await apiRequest(`/task-acceptance-records/${id}/`, {
    method: "DELETE",
  });
}
