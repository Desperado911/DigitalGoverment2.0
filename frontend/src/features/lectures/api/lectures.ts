import { apiRequest } from "@/shared/api/client";
import { parseList } from "@/shared/api/parse-list";
import { lectureSchema, type Lecture } from "../schemas";

export async function listLectures(month?: string): Promise<Lecture[]> {
  const query = month ? `?month=${encodeURIComponent(month)}` : "";
  const payload = await apiRequest(`/lectures/${query}`);
  return parseList(lectureSchema, payload);
}

export async function createLecture(data: {
  date: string;
  lecturer: string;
  topic: string;
}): Promise<Lecture> {
  const payload = await apiRequest("/lectures/", {
    method: "POST",
    body: data,
  });
  return lectureSchema.parse(payload);
}

export async function updateLecture(
  id: number,
  data: Partial<{ date: string; lecturer: string; topic: string }>,
): Promise<Lecture> {
  const payload = await apiRequest(`/lectures/${id}/`, {
    method: "PATCH",
    body: data,
  });
  return lectureSchema.parse(payload);
}

export async function deleteLecture(id: number): Promise<void> {
  await apiRequest(`/lectures/${id}/`, {
    method: "DELETE",
  });
}
