import { apiRequest } from "@/shared/api/client";
import { taskSchema, type Task } from "../schemas";

export interface UpdateTaskPayload {
  status?: string;
  title?: string;
  due_date?: string | null;
}

export async function updateTask(
  taskId: number,
  data: UpdateTaskPayload,
): Promise<Task> {
  const payload = await apiRequest(`/tasks/${taskId}/`, {
    method: "PATCH",
    body: data,
  });
  return taskSchema.parse(payload);
}
