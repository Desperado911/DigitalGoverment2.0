import { z } from "zod";

export const residentSchema = z.object({
  id: z.number(),
  person: z.union([z.number(), z.record(z.string(), z.unknown())]),
  full_name: z.string(),
  current_status: z.string(),
  admission_date: z.string(),
  curator: z.number().nullable(),
  notes: z.string(),
  is_archived: z.boolean(),
  archived_at: z.string().nullable(),
});

export type Resident = z.infer<typeof residentSchema>;

export interface CreateResidentPayload {
  full_name: string;
  birth_date?: string;
  admission_date: string;
  phone?: string;
  iin?: string;
  id_number?: string;
  notes?: string;
}

export interface UpdateResidentPayload {
  full_name?: string;
  birth_date?: string;
  admission_date?: string;
  phone?: string;
  iin?: string;
  id_number?: string;
  notes?: string;
}

export const residentFunctionSchema = z.object({
  id: z.number(),
  resident: z.number(),
  resident_name: z.string(),
  name: z.string(),
  date_received: z.string(),
  date_removed: z.string().nullable(),
  comment: z.string(),
  created_at: z.string(),
});

export type ResidentFunctionRecord = z.infer<typeof residentFunctionSchema>;

export interface CreateResidentFunctionPayload {
  resident: number;
  name: string;
  date_received: string;
  date_removed?: string | null;
  comment?: string;
}

export interface UpdateResidentFunctionPayload {
  resident?: number;
  name?: string;
  date_received?: string;
  date_removed?: string | null;
  comment?: string;
}

export const taskStatusSchema = z.enum([
  "issued",
  "in_progress",
  "closed",
]);

export const taskSchema = z.object({
  id: z.number(),
  resident: z.number(),
  resident_name: z.string(),
  title: z.string(),
  issue_date: z.string(),
  due_date: z.string().nullable(),
  status: taskStatusSchema,
  status_display: z.string(),
  created_by: z.number().nullable(),
});

export type Task = z.infer<typeof taskSchema>;

export const acceptanceStatusSchema = z.enum([
  "pending",
  "accepted",
  "rejected",
]);

export type AcceptanceStatus = z.infer<typeof acceptanceStatusSchema>;

export const taskAcceptanceRecordSchema = z.object({
  id: z.number(),
  task: z.number(),
  sphere: z.string(),
  example_numbers: z.string(),
  accepted_by: z.string(),
  accepted_date: z.string().nullable(),
  status: acceptanceStatusSchema,
  status_display: z.string(),
  comment: z.string(),
  created_at: z.string(),
});

export type TaskAcceptanceRecord = z.infer<typeof taskAcceptanceRecordSchema>;

export interface CreateTaskAcceptanceRecordPayload {
  task: number;
  sphere?: string;
  example_numbers?: string;
  accepted_by?: string;
  accepted_date?: string | null;
  status?: AcceptanceStatus;
  comment?: string;
}

export interface UpdateTaskAcceptanceRecordPayload {
  sphere?: string;
  example_numbers?: string;
  accepted_by?: string;
  accepted_date?: string | null;
  status?: AcceptanceStatus;
  comment?: string;
}

export const taskStatusHistorySchema = z.object({
  id: z.number(),
  task: z.number(),
  from_status: taskStatusSchema.nullable(),
  from_status_display: z.string().nullable(),
  to_status: taskStatusSchema,
  to_status_display: z.string(),
  changed_by: z.number().nullable(),
  changed_by_name: z.string(),
  changed_at: z.string(),
  comment: z.string(),
});

export type TaskStatusHistoryRecord = z.infer<typeof taskStatusHistorySchema>;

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
