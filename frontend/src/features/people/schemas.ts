import { z } from "zod";

export const personSchema = z.object({
  id: z.number(),
  full_name: z.string(),
  phone: z.string(),
  email: z.string(),
  birth_date: z.string().nullable(),
  current_status: z.string(),
  current_status_display: z.string(),
  created_at: z.string(),
});

export type Person = z.infer<typeof personSchema>;
