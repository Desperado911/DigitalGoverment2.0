import { apiRequest } from "@/shared/api/client";
import { taskSchema, type Task } from "../schemas";

interface CreateTaskPayload {
  resident: number;
  title: string;
  due_date?: string;
}

export async function createTask(data: CreateTaskPayload): Promise<Task> {
  const payload = await apiRequest("/tasks/", {
    method: "POST",
    body: data,
  });
  return taskSchema.parse(payload);
}
