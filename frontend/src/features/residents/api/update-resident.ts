import { apiRequest } from "@/shared/api/client";

import {
  residentSchema,
  type Resident,
  type UpdateResidentPayload,
} from "../schemas";

export async function updateResident(
  id: number,
  payload: UpdateResidentPayload,
): Promise<Resident> {
  const data = await apiRequest(`/residents/${id}/`, {
    method: "PATCH",
    body: payload,
  });
  return residentSchema.parse(data);
}
