import type { ReactNode } from "react";

interface FetchStateProps {
  isPending: boolean;
  error: Error | null;
  children: ReactNode;
}

export function FetchState({
  isPending,
  error,
  children,
}: FetchStateProps) {
  if (isPending) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Загрузка…
      </p>
    );
  }

  if (error) {
    return (
      <p className="text-sm text-risk" role="alert">
        {error.message}
      </p>
    );
  }

  return children;
}
