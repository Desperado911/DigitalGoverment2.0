import type { LabelHTMLAttributes } from "react";

import { cn } from "@/shared/lib/cn";

export function FieldLabel({
  className,
  ...props
}: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("mb-1 block text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}
