import { queryOptions } from "@tanstack/react-query";

import { listPeople } from "./api/list-people";

export const peopleKeys = {
  all: ["people"] as const,
  list: () => [...peopleKeys.all, "list"] as const,
};

export const peopleQueries = {
  list: () =>
    queryOptions({
      queryKey: peopleKeys.list(),
      queryFn: listPeople,
    }),
};
