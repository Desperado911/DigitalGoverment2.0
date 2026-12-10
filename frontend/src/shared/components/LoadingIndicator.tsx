import { cn } from "@/shared/lib/cn";

export function LoadingIndicator({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("loading-orbit size-5", className)}>
      <span className="loading-orbit-outer" />
      <span className="loading-orbit-inner" />
    </span>
  );
}
