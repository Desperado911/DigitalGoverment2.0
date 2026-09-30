import { queryOptions } from "@tanstack/react-query";

import { listDynamics } from "./api/list-dynamics";
import { listArchivedResidents, getResident, listResidents } from "./api/residents";
import { listTasks } from "./api/list-tasks";

export const residentKeys = {
  all: ["residents"] as const,
  list: () => [...residentKeys.all, "list"] as const,
  archivedList: () => [...residentKeys.all, "archived-list"] as const,
  detail: (id: number) => [...residentKeys.all, "detail", id] as const,
  tasks: () => [...residentKeys.all, "tasks"] as const,
  dynamics: () => [...residentKeys.all, "dynamics"] as const,
};

export const residentQueries = {
  list: () =>
    queryOptions({
      queryKey: residentKeys.list(),
      queryFn: listResidents,
    }),
  archivedList: () =>
    queryOptions({
      queryKey: residentKeys.archivedList(),
      queryFn: listArchivedResidents,
    }),
  detail: (id: number) =>
    queryOptions({
      queryKey: residentKeys.detail(id),
      queryFn: () => getResident(id),
    }),
  tasks: () =>
    queryOptions({
      queryKey: residentKeys.tasks(),
      queryFn: listTasks,
    }),
  dynamics: () =>
    queryOptions({
      queryKey: residentKeys.dynamics(),
      queryFn: listDynamics,
    }),
};
