import type { ReactNode } from "react";

interface FetchStateProps {
  isPending: boolean;
  error: Error | null;
  children: ReactNode;
  pendingContent?: ReactNode;
}

export function FetchState({
  isPending,
  error,
  children,
  pendingContent,
}: FetchStateProps) {
  if (isPending) {
    if (pendingContent) return pendingContent;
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
