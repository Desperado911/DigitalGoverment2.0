import { apiRequest } from "@/shared/api/client";
import { taskSchema, type Task } from "../schemas";

export async function updateTaskStatus(
  taskId: number,
  status: string,
  reviewComment?: string,
): Promise<Task> {
  const payload = await apiRequest(`/tasks/${taskId}/`, {
    method: "PATCH",
    body: { status, ...(reviewComment ? { review_comment: reviewComment } : {}) },
  });
  return taskSchema.parse(payload);
}
