import { z } from "zod";

export const residentSchema = z.object({
  id: z.number(),
  person: z.number(),
  full_name: z.string(),
  current_status: z.string(),
  admission_date: z.string(),
  curator: z.number().nullable(),
  notes: z.string(),
});

export type Resident = z.infer<typeof residentSchema>;

export const taskStatusSchema = z.enum([
  "issued",
  "in_progress",
  "submitted",
  "accepted",
  "rejected",
]);

export const taskSchema = z.object({
  id: z.number(),
  resident: z.number(),
  resident_name: z.string(),
  title: z.string(),
  issue_date: z.string(),
  status: taskStatusSchema,
  status_display: z.string(),
  created_by: z.number().nullable(),
});

export type Task = z.infer<typeof taskSchema>;

export const dynamicsStatusSchema = z.enum([
  "stable",
  "needs_attention",
  "at_risk",
]);

export type DynamicsStatus = z.infer<typeof dynamicsStatusSchema>;

export const dynamicsSchema = z.object({
  id: z.number(),
  resident: z.number(),
  resident_name: z.string(),
  assessment_date: z.string(),
  dynamics_score: z
    .union([z.number(), z.string(), z.null()])
    .transform((value): number | null => {
      if (value === null) {
        return null;
      }
      const numeric = typeof value === "number" ? value : Number(value);
      return Number.isFinite(numeric) ? numeric : null;
    }),
  dynamics_status: dynamicsStatusSchema,
  dynamics_status_display: z.string(),
  summary: z.string(),
  recommendations: z.string(),
  created_at: z.string(),
});

export type DynamicsRecord = z.infer<typeof dynamicsSchema>;
