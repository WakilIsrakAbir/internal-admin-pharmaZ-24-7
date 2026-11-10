import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { cn } from "@/lib/utils";
import { MAX_RETRIES } from "../schemas";

const STATUS_TONE: Record<string, StatusTone> = {
  PENDING: "neutral",
  RESERVED: "info",
  SYNCING: "brand",
  SYNCED: "success",
  FAILED: "danger",
};

export function EventStatusBadge({ status }: { status: string }) {
  return <StatusBadge tone={STATUS_TONE[status] ?? "neutral"}>{status || "—"}</StatusBadge>;
}

export function EventTypeLabel({ type }: { type: string }) {
  return <span className="font-mono text-xs">{type || "—"}</span>;
}

/** "2/5": amber from the 3rd attempt, red when exhausted. */
export function RetryCount({ count }: { count: number }) {
  return (
    <span
      className={cn(
        "font-mono text-xs tabular-nums",
        count >= MAX_RETRIES ? "font-semibold text-destructive" : count >= 3 ? "text-warning" : "text-muted-foreground",
      )}
    >
      {count}/{MAX_RETRIES}
    </span>
  );
}
