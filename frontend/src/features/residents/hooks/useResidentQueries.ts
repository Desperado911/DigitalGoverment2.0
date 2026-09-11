import { useQuery } from "@tanstack/react-query";

import { residentQueries } from "../queries";

export function useResidentList() {
  return useQuery(residentQueries.list());
}

export function useResident(id: number) {
  return useQuery(residentQueries.detail(id));
}

export function useTaskList() {
  return useQuery(residentQueries.tasks());
}

export function useDynamicsList(enabled: boolean) {
  return useQuery({
    ...residentQueries.dynamics(),
    enabled,
  });
}
