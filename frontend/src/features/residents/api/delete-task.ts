import { apiRequest } from "@/shared/api/client";

export async function deleteTask(taskId: number): Promise<void> {
  await apiRequest(`/tasks/${taskId}/`, {
    method: "DELETE",
  });
}
