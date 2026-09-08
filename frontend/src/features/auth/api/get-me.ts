import { apiRequest } from "@/shared/api/client";

import { meSchema, type Me } from "../schemas";

export async function getMe(): Promise<Me> {
  const payload = await apiRequest("/me/");
  return meSchema.parse(payload);
}
