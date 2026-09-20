import { z } from "zod";

export const dashboardSummaryItemSchema = z.object({
  id: z.number(),
  full_name: z.string(),
  admission_date: z.string(),
  latest_task_title: z.string().nullable(),
  latest_task_date: z.string().nullable(),
  function: z.string().nullable(),
  function_period: z.string().nullable(),
  notes: z.string(),
});

export type DashboardSummaryItem = z.infer<typeof dashboardSummaryItemSchema>;

export const techNoteSchema = z.object({
  id: z.number(),
  date: z.string(),
  original_date: z.string().nullable(),
  text: z.string(),
  is_done: z.boolean(),
  created_by: z.number().nullable(),
  created_by_name: z.string().nullable(),
  created_at: z.string(),
});

export type TechNote = z.infer<typeof techNoteSchema>;

export interface CreateTechNotePayload {
  date: string;
  text: string;
}

export interface UpdateTechNotePayload {
  is_done?: boolean;
  text?: string;
  date?: string;
}
