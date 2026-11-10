"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { DescriptionList } from "@/components/data-display/description-list";
import { ErrorState } from "@/components/feedback/error-state";
import { formatBdDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";
import { usePosEvent } from "../hooks";
import { formatPayload, type PosEvent } from "../schemas";
import { EventStatusBadge, EventTypeLabel, RetryCount } from "./event-badges";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch (error) {
          notify.error(error, "Couldn't copy");
        }
      }}
    >
      {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
      {copied ? "Copied" : label}
    </Button>
  );
}

const mono = (value?: string) => value && <span className="font-mono text-xs break-all">{value}</span>;

function EventDetail({ summary }: { summary: PosEvent }) {
  const detail = usePosEvent(summary.id, summary.companyId);
  const event = detail.data ?? summary;
  const payload = formatPayload(detail.data?.payload);

  return (
    <div className="flex min-h-0 flex-col gap-5">
      {event.failureReason && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertDescription>{event.failureReason}</AlertDescription>
        </Alert>
      )}

      <DescriptionList
        className="sm:grid-cols-3"
        items={[
          { label: "Status", value: <EventStatusBadge status={event.status} /> },
          { label: "Type", value: <EventTypeLabel type={event.eventType} /> },
          { label: "Retries", value: <RetryCount count={event.retryCount} /> },
          { label: "Created (BD)", value: formatBdDateTime(event.createdAt) },
          { label: "Processed (BD)", value: formatBdDateTime(event.processedAt, "Not yet") },
          { label: "Updated (BD)", value: formatBdDateTime(event.updatedAt) },
          { label: "Branch", value: event.branchName },
          { label: "Device", value: event.deviceName ?? mono(event.deviceId) },
          { label: "Cashier", value: event.userName },
          { label: "Event ID", value: mono(event.eventId), wide: true },
          { label: "Row ID", value: mono(event.id) },
        ]}
      />

      <div className="flex min-h-0 flex-col gap-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium">Payload</h3>
          {payload.text && <CopyButton text={payload.text} label="Copy JSON" />}
        </div>
        {detail.isLoading ? (
          <Skeleton className="h-64" />
        ) : detail.isError ? (
          <ErrorState error={detail.error} onRetry={() => void detail.refetch()} className="py-6" />
        ) : payload.text ? (
          <pre className="max-h-[45vh] overflow-auto rounded-lg border bg-muted/40 p-4 font-mono text-xs leading-relaxed">
            {payload.text}
          </pre>
        ) : (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            This event has no payload.
          </p>
        )}
        {payload.text && !payload.isJson && (
          <p className="text-xs text-muted-foreground">The payload isn&apos;t valid JSON; showing it as uploaded.</p>
        )}
      </div>
    </div>
  );
}

export function EventDetailDialog({ event, onOpenChange }: { event: PosEvent | null; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={event !== null} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-3xl">
        {event && (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2">
                {event.eventType || "POS event"}
                <EventStatusBadge status={event.status} />
              </DialogTitle>
              <DialogDescription>{event.payloadSummary ?? "Offline event uploaded by a POS terminal."}</DialogDescription>
            </DialogHeader>
            <div className="-mx-4 min-h-0 overflow-y-auto px-4">
              <EventDetail summary={event} />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
