import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Введите имя пользователя"),
  password: z.string().min(1, "Введите пароль"),
});

export type LoginValues = z.infer<typeof loginSchema>;

export const tokenPairSchema = z.object({
  access: z.string().min(1),
  refresh: z.string().min(1),
});

export const meSchema = z.object({
  id: z.number(),
  username: z.string(),
  full_name: z.string().nullable(),
  current_status: z.string().nullable(),
  current_status_display: z.string().nullable(),
  can_accept_tasks: z.boolean(),
  is_superuser: z.boolean(),
  is_staff_level: z.boolean(),
  is_consultant_or_above: z.boolean(),
  is_admin_or_chief: z.boolean(),
  can_manage_users: z.boolean().default(false),
});

export type Me = z.infer<typeof meSchema>;
