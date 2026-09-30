import { apiRequest } from "@/shared/api/client";

import {
  residentFunctionSchema,
  type CreateResidentFunctionPayload,
  type ResidentFunctionRecord,
  type UpdateResidentFunctionPayload,
} from "../schemas";

export async function listResidentFunctions(
  residentId?: number,
): Promise<ResidentFunctionRecord[]> {
  const query = residentId ? `?resident=${residentId}` : "";
  const data = await apiRequest(`/resident-functions/${query}`, {
    method: "GET",
  });
  return residentFunctionSchema.array().parse(data);
}

export async function createResidentFunction(
  payload: CreateResidentFunctionPayload,
): Promise<ResidentFunctionRecord> {
  const data = await apiRequest("/resident-functions/", {
    method: "POST",
    body: payload,
  });
  return residentFunctionSchema.parse(data);
}

export async function updateResidentFunction(
  id: number,
  payload: UpdateResidentFunctionPayload,
): Promise<ResidentFunctionRecord> {
  const data = await apiRequest(`/resident-functions/${id}/`, {
    method: "PATCH",
    body: payload,
  });
  return residentFunctionSchema.parse(data);
}

export async function deleteResidentFunction(id: number): Promise<void> {
  await apiRequest(`/resident-functions/${id}/`, {
    method: "DELETE",
  });
}
