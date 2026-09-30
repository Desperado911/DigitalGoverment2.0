import { apiRequest } from "@/shared/api/client";
import { parseList } from "@/shared/api/parse-list";

import { residentSchema, type Resident } from "../schemas";

export async function listResidents(): Promise<Resident[]> {
  const payload = await apiRequest("/residents/");
  return parseList(residentSchema, payload);
}

export async function listArchivedResidents(): Promise<Resident[]> {
  const payload = await apiRequest("/residents/?archived=true");
  return parseList(residentSchema, payload);
}

export async function getResident(id: number): Promise<Resident> {
  const payload = await apiRequest(`/residents/${id}/`);
  return residentSchema.parse(payload);
}
