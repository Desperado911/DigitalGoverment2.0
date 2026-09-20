import { apiRequest } from "@/shared/api/client";

import {
  residentSchema,
  type CreateResidentPayload,
  type Resident,
} from "../schemas";

export async function createResident(
  payload: CreateResidentPayload,
): Promise<Resident> {
  const data = await apiRequest("/residents/", {
    method: "POST",
    body: payload,
  });
  return residentSchema.parse(data);
}
