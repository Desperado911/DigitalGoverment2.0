import type { HTMLAttributes } from "react";

import { cn } from "@/shared/lib/cn";

interface PanelProps extends HTMLAttributes<HTMLElement> {
  as?: "section" | "div" | "article";
}

export function Panel({
  as: Component = "section",
  className,
  ...props
}: PanelProps) {
  return (
    <Component
      className={cn("rounded-2xl border border-border bg-panel p-3 sm:p-5", className)}
      {...props}
    />
  );
}

export function PanelTitle({
  className,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn(
        "text-xl font-semibold tracking-tight text-foreground",
        className,
      )}
      {...props}
    />
  );
}
