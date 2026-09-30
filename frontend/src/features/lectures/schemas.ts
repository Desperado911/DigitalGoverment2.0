import { z } from "zod";

export const lectureSchema = z.object({
  id: z.number(),
  date: z.string(),
  lecturer: z.string(),
  topic: z.string(),
  created_at: z.string().optional(),
});

export type Lecture = z.infer<typeof lectureSchema>;
