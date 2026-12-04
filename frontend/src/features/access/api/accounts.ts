import { z } from "zod";
import { apiRequest } from "@/shared/api/client";
import { parseList } from "@/shared/api/parse-list";

export const accountRoles = [
  ["volunteer", "Волонтёр"], ["intern", "Интерн"], ["consultant", "Консультант"],
  ["senior_consultant", "Старший консультант"], ["chief", "Начальник"], ["admin", "Администратор"],
  ["director", "Директор"], ["program_lead", "Руководитель программы"],
] as const;
const roleSchema = z.enum(["volunteer", "intern", "consultant", "senior_consultant", "chief", "admin", "director", "program_lead"]);
const accountSchema = z.object({
  id: z.number(), username: z.string(), full_name: z.string(), role: roleSchema.nullable(),
  is_active: z.boolean(), can_accept_tasks: z.boolean(), is_superuser: z.boolean(), last_login: z.string().nullable(),
  can_manage_accounts: z.boolean(),
});
export type ManagedAccount = z.infer<typeof accountSchema>;
export type AccountInput = { username: string; full_name: string; role: z.infer<typeof roleSchema>; can_accept_tasks: boolean; can_manage_accounts: boolean; password?: string };

export async function listAccounts(): Promise<ManagedAccount[]> {
  return parseList(accountSchema, await apiRequest("/accounts/"));
}
export async function saveAccount(data: AccountInput, id?: number): Promise<ManagedAccount> {
  return accountSchema.parse(await apiRequest(id ? `/accounts/${id}/` : "/accounts/", { method: id ? "PATCH" : "POST", body: data }));
}
export async function setAccountActive(id: number, is_active: boolean): Promise<void> {
  await apiRequest(`/accounts/${id}/`, { method: "PATCH", body: { is_active } });
}
export async function revokeAccountSessions(id: number): Promise<void> {
  await apiRequest(`/accounts/${id}/revoke-sessions/`, { method: "POST" });
}
