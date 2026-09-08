import { apiRequest } from "@/shared/api/client";
import { parseList } from "@/shared/api/parse-list";

import { taskSchema, type Task } from "../schemas";

export async function listTasks(): Promise<Task[]> {
  const payload = await apiRequest("/tasks/");
  return parseList(taskSchema, payload);
}
