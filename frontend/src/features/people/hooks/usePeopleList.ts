import { useQuery } from "@tanstack/react-query";

import { peopleQueries } from "../queries";

export function usePeopleList() {
  return useQuery(peopleQueries.list());
}
