import { apiRequest } from "@/shared/api/client";
import { parseList } from "@/shared/api/parse-list";

import { personSchema, type Person } from "../schemas";

export async function listPeople(): Promise<Person[]> {
  const payload = await apiRequest("/persons/");
  return parseList(personSchema, payload);
}
