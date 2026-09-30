import { apiRequest } from "@/shared/api/client";
import { parseList } from "@/shared/api/parse-list";
import { tripSchema, type Trip } from "../schemas";

export async function listTrips(month?: string): Promise<Trip[]> {
  const query = month ? `?month=${encodeURIComponent(month)}` : "";
  const payload = await apiRequest(`/trips/${query}`);
  return parseList(tripSchema, payload);
}

export async function createTrip(data: {
  date: string;
  destination: string;
  participants: string;
  note?: string;
}): Promise<Trip> {
  const payload = await apiRequest("/trips/", {
    method: "POST",
    body: data,
  });
  return tripSchema.parse(payload);
}

export async function updateTrip(
  id: number,
  data: Partial<{
    date: string;
    destination: string;
    participants: string;
    note: string;
  }>,
): Promise<Trip> {
  const payload = await apiRequest(`/trips/${id}/`, {
    method: "PATCH",
    body: data,
  });
  return tripSchema.parse(payload);
}

export async function deleteTrip(id: number): Promise<void> {
  await apiRequest(`/trips/${id}/`, {
    method: "DELETE",
  });
}
