import { apiRequest } from "@/shared/api/client";
import { residentSchema, type Resident } from "../schemas";

export async function archiveResident(id: number): Promise<Resident> {
  const payload = await apiRequest(`/residents/${id}/archive/`, { method: "POST" });
  return residentSchema.parse(payload);
}

export async function unarchiveResident(id: number): Promise<Resident> {
  const payload = await apiRequest(`/residents/${id}/unarchive/`, { method: "POST" });
  return residentSchema.parse(payload);
}
