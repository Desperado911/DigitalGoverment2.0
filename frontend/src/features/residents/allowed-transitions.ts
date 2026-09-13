import type { Task } from "./schemas";

export const ALLOWED_TRANSITIONS: Record<Task["status"], Task["status"][]> = {
  issued: ["in_progress"],
  in_progress: ["submitted"],
  submitted: ["accepted", "rejected"],
  rejected: ["in_progress"],
  accepted: [],
};

export function getAllowedTransitions(currentStatus: Task["status"]): Task["status"][] {
  return ALLOWED_TRANSITIONS[currentStatus] ?? [];
}
