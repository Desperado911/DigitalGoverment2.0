import { apiRequest } from "@/shared/api/client";
import { parseList } from "@/shared/api/parse-list";

import {
  taskStatusHistorySchema,
  type TaskStatusHistoryRecord,
} from "../schemas";

export async function listTaskStatusHistory(
  taskId: number,
): Promise<TaskStatusHistoryRecord[]> {
  const payload = await apiRequest(`/task-status-history/?task=${taskId}`);
  return parseList(taskStatusHistorySchema, payload);
}
