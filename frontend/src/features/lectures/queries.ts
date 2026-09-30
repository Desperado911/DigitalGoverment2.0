import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createLecture,
  deleteLecture,
  listLectures,
  updateLecture,
} from "./api/lectures";

export const lectureKeys = {
  all: ["lectures"] as const,
  list: (month?: string) => ["lectures", { month }] as const,
};

export function useLecturesQuery(month?: string) {
  return useQuery({
    queryKey: lectureKeys.list(month),
    queryFn: () => listLectures(month),
  });
}

export function useCreateLectureMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createLecture,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: lectureKeys.all });
    },
  });
}

export function useUpdateLectureMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: number;
      data: Partial<{ date: string; lecturer: string; topic: string }>;
    }) => updateLecture(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: lectureKeys.all });
    },
  });
}

export function useDeleteLectureMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteLecture,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: lectureKeys.all });
    },
  });
}
