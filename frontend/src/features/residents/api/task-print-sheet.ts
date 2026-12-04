import { z } from "zod";
import { apiRequest } from "@/shared/api/client";
import { taskAcceptanceRecordSchema } from "../schemas";

const taskPrintSheetSchema = z.object({
  resident_name: z.string(),
  tasks: z.array(z.object({
    id: z.number(),
    title: z.string(),
    issue_date: z.string(),
    records: z.array(taskAcceptanceRecordSchema),
  })),
});

export type TaskPrintSheet = z.infer<typeof taskPrintSheetSchema>;

export async function getTaskPrintSheet(residentId: number): Promise<TaskPrintSheet> {
  return taskPrintSheetSchema.parse(await apiRequest(`/tasks/print-sheet/?resident=${residentId}`));
}
