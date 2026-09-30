import { apiRequest } from "@/shared/api/client";
import {
  techNoteSchema,
  type CreateTechNotePayload,
  type TechNote,
  type UpdateTechNotePayload,
} from "../schemas";

export async function listTechNotes(): Promise<TechNote[]> {
  const data = await apiRequest("/tech-notes/", {
    method: "GET",
  });
  return techNoteSchema.array().parse(data);
}

export async function createTechNote(
  payload: CreateTechNotePayload,
): Promise<TechNote> {
  const data = await apiRequest("/tech-notes/", {
    method: "POST",
    body: payload,
  });
  return techNoteSchema.parse(data);
}

export async function updateTechNote(
  id: number,
  payload: UpdateTechNotePayload,
): Promise<TechNote> {
  const data = await apiRequest(`/tech-notes/${id}/`, {
    method: "PATCH",
    body: payload,
  });
  return techNoteSchema.parse(data);
}

export async function deleteTechNote(id: number): Promise<void> {
  await apiRequest(`/tech-notes/${id}/`, {
    method: "DELETE",
  });
}
