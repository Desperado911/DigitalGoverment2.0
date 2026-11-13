import { z } from "zod";
import { apiRequest } from "@/shared/api/client";
import { parseList } from "@/shared/api/parse-list";

const memberSchema = z.object({
  id: z.number(), full_name: z.string(), role: z.string(), shift: z.number(), start_date: z.string(), end_date: z.string().nullable(),
});
const scheduleSchema = z.object({
  month: z.string(), members: z.array(memberSchema),
  days: z.array(z.object({ date: z.string(), shift: z.number().nullable(), saved: z.boolean() })),
  exceptions: z.array(z.object({ date: z.string(), member_id: z.number(), on_duty: z.boolean() })),
});
export type ShiftMember = z.infer<typeof memberSchema>;
export type Schedule = z.infer<typeof scheduleSchema>;
export type MemberInput = Pick<ShiftMember, "full_name" | "role" | "shift" | "start_date">;

export async function getSchedule(month: string): Promise<Schedule> {
  return scheduleSchema.parse(await apiRequest(`/shift-schedule/?month=${encodeURIComponent(month)}`));
}
export async function saveMonth(month: string): Promise<void> {
  await apiRequest("/shift-schedule/", { method: "POST", body: { month } });
}
export async function listMembers(): Promise<ShiftMember[]> {
  return parseList(memberSchema, await apiRequest("/shift-members/"));
}
export async function saveMember(data: MemberInput, id?: number): Promise<ShiftMember> {
  return memberSchema.parse(await apiRequest(id ? `/shift-members/${id}/revise/` : "/shift-members/", {
    method: "POST", body: id ? { full_name: data.full_name, role: data.role, shift: data.shift, effective_date: data.start_date } : data,
  }));
}
export async function leaveMember(id: number, effective_date: string): Promise<void> {
  await apiRequest(`/shift-members/${id}/leave/`, { method: "POST", body: { effective_date } });
}
export async function setDuty(date: string, shift: number | null): Promise<void> {
  await apiRequest("/shift-duty/", { method: "PUT", body: { date, shift } });
}
export async function setException(date: string, member: number, on_duty: boolean | null): Promise<void> {
  await apiRequest("/shift-exception/", { method: "PUT", body: { date, member, on_duty } });
}
