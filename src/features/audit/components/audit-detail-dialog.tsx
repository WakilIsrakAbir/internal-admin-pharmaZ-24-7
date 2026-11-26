"use client";

import Link from "next/link";
import { ArrowRightIcon, ExternalLinkIcon } from "lucide-react";
import { DescriptionList } from "@/components/data-display/description-list";
import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatBdDateTimeLong } from "@/lib/format";
import type { AuditLogEntry } from "../schemas";

export function auditActionTone(actionType: string): StatusTone {
  switch (actionType) {
    case "COMPANY_CREATED":
      return "brand";
    case "COMPANY_ACTIVATED":
      return "success";
    case "COMPANY_DEACTIVATED":
      return "danger";
    case "COMPANY_UPDATED":
    case "MODULES_UPDATED":
      return "warning";
    default:
      return "neutral";
  }
}

export function AuditDetailDialog({
  entry,
  onOpenChange,
}: {
  entry: AuditLogEntry | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={entry !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            <span>{entry?.actionLabel ?? "Audit entry"}</span>
            {entry && (
              <StatusBadge tone={auditActionTone(entry.actionType)} dot={false}>
                {entry.actionType}
              </StatusBadge>
            )}
          </DialogTitle>
          <DialogDescription>
            {entry?.companyName ? `${entry.companyName} · ${formatBdDateTimeLong(entry.createdAt)}` : formatBdDateTimeLong(entry?.createdAt)}
          </DialogDescription>
        </DialogHeader>

        {entry && (
          <div className="flex flex-col gap-5">
            <DescriptionList
              className="sm:grid-cols-2"
              items={[
                {
                  label: "Company",
                  value: entry.companyId ? (
                    <Link
                      href={`/companies/detail?id=${encodeURIComponent(entry.companyId)}`}
                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                    >
                      {entry.companyName || entry.companyId}
                      <ExternalLinkIcon className="size-3" />
                    </Link>
                  ) : (
                    entry.companyName || "—"
                  ),
                },
                { label: "Timestamp (BD)", value: formatBdDateTimeLong(entry.createdAt) },
                {
                  label: "Source IP",
                  value: entry.ipAddress ? <span className="font-mono text-xs">{entry.ipAddress}</span> : "—",
                },
                { label: "Audit ID", value: <span className="font-mono text-xs break-all">{entry.id}</span> },
                { label: "Summary", value: entry.detail || "—", wide: true },
              ]}
            />

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Recorded field changes</h3>
                {entry.companyId && (
                  <Button asChild variant="outline" size="xs">
                    <Link href={`/companies/detail?id=${encodeURIComponent(entry.companyId)}`}>
                      Open company
                      <ExternalLinkIcon data-icon="inline-end" />
                    </Link>
                  </Button>
                )}
              </div>

              {entry.changes.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                  No granular field diff recorded for this event.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b bg-muted/40 text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-medium">Field</th>
                        <th className="px-3 py-2 font-medium">Before</th>
                        <th className="w-6 px-1 py-2" />
                        <th className="px-3 py-2 font-medium">After</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {entry.changes.map((c, idx) => (
                        <tr key={`${c.field}-${idx}`}>
                          <td className="px-3 py-2 font-mono font-medium text-foreground">{c.field}</td>
                          <td className="px-3 py-2 break-words text-muted-foreground">
                            {c.before ?? <span className="italic opacity-60">empty</span>}
                          </td>
                          <td className="px-1 py-2 text-muted-foreground">
                            <ArrowRightIcon className="size-3" />
                          </td>
                          <td className="px-3 py-2 break-words font-medium text-foreground">
                            {c.after ?? <span className="italic opacity-60">empty</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
