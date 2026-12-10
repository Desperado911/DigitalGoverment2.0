import { LoadingIndicator } from "@/shared/components/LoadingIndicator";

export default function ResidentLoading() {
  return (
    <div className="flex min-h-48 items-center justify-center gap-3 text-sm text-muted-foreground" role="status">
      <LoadingIndicator className="size-7" />
      <span>Открываем карточку…</span>
    </div>
  );
}
