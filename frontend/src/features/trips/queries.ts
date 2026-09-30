import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createTrip,
  deleteTrip,
  listTrips,
  updateTrip,
} from "./api/trips";

export const tripKeys = {
  all: ["trips"] as const,
  list: (month?: string) => ["trips", { month }] as const,
};

export function useTripsQuery(month?: string) {
  return useQuery({
    queryKey: tripKeys.list(month),
    queryFn: () => listTrips(month),
  });
}

export function useCreateTripMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createTrip,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tripKeys.all });
    },
  });
}

export function useUpdateTripMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: number;
      data: Partial<{
        date: string;
        destination: string;
        participants: string;
        note: string;
      }>;
    }) => updateTrip(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tripKeys.all });
    },
  });
}

export function useDeleteTripMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteTrip,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tripKeys.all });
    },
  });
}
