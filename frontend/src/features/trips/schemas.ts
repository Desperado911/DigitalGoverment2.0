import { z } from "zod";

export const tripSchema = z.object({
  id: z.number(),
  date: z.string(),
  destination: z.string(),
  participants: z.string(),
  note: z.string().optional().default(""),
  created_at: z.string().optional(),
});

export type Trip = z.infer<typeof tripSchema>;
