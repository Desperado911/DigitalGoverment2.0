import { apiRequest } from "@/shared/api/client";
import { parseList } from "@/shared/api/parse-list";

import { dynamicsSchema, type DynamicsRecord } from "../schemas";

export async function listDynamics(): Promise<DynamicsRecord[]> {
  const payload = await apiRequest("/ai-dynamics/");
  return parseList(dynamicsSchema, payload);
}
