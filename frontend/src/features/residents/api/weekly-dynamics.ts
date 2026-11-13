import { z } from "zod";
import { apiRequest } from "@/shared/api/client";
import { parseList } from "@/shared/api/parse-list";

const weeklySchema = z.object({
  id: z.number(), resident: z.number(), week_start: z.string(), week_end: z.string(),
  condition: z.string(), call_report: z.string(), note: z.string(), updated_at: z.string(),
});
export type WeeklyRecord = z.infer<typeof weeklySchema>;
export type WeeklyInput = Pick<WeeklyRecord, "resident" | "week_start" | "condition" | "call_report" | "note">;

export async function listWeekly(resident: number): Promise<WeeklyRecord[]> {
  return parseList(weeklySchema, await apiRequest(`/weekly-dynamics/?resident=${resident}`));
}
export async function saveWeekly(data: WeeklyInput, id?: number): Promise<WeeklyRecord> {
  return weeklySchema.parse(await apiRequest(id ? `/weekly-dynamics/${id}/` : "/weekly-dynamics/", {
    method: id ? "PATCH" : "POST", body: data,
  }));
}
export async function deleteWeekly(id: number): Promise<void> {
  await apiRequest(`/weekly-dynamics/${id}/`, { method: "DELETE" });
}
