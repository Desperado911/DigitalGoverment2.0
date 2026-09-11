import { useQuery } from "@tanstack/react-query";

import { useTokens } from "@/shared/api/token-store";

import { authQueries } from "../queries";

export function useMe() {
  const tokens = useTokens();

  return useQuery({
    ...authQueries.me(),
    enabled: Boolean(tokens.access),
  });
}
