"use client";

import { ArrowRightIcon } from "lucide-react";
import { DescriptionList } from "@/components/data-display/description-list";
import { StatusBadge } from "@/components/feedback/status-badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatBdDateTimeLong, formatNumber } from "@/lib/format";
import { formatBdt, type Medicine, type MedicineChangeEntry } from "../schemas";

export function MedicineHistoryDetailDialog({
  entry,
  medicine,
  onOpenChange,
}: {
  entry: MedicineChangeEntry | null;
  medicine?: Medicine | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={entry !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            <span>{medicine?.productName ?? "Medicine update"}</span>
            {entry && entry.productsRepriced > 0 && (
              <StatusBadge tone="warning" dot={false}>
                {`${formatNumber(entry.productsRepriced)} pharmacy product${entry.productsRepriced === 1 ? "" : "s"} re-priced`}
              </StatusBadge>
            )}
          </DialogTitle>
          <DialogDescription>
            {entry
              ? `Edited by ${entry.changedByName ?? "Unknown admin"} · ${formatBdDateTimeLong(entry.changedAt)}`
              : ""}
          </DialogDescription>
        </DialogHeader>

        {entry && (
          <div className="flex flex-col gap-5">
            <DescriptionList
              className="sm:grid-cols-2"
              items={[
                {
                  label: "Medicine",
                  value: medicine ? (
                    <div className="flex flex-col">
                      <span className="font-medium text-foreground">
                        {[medicine.productName, medicine.strength, medicine.dosageForm].filter(Boolean).join(" · ")}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {[medicine.genericName, medicine.manufacturer].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                  ) : (
                    "—"
                  ),
                },
                {
                  label: "Current reference prices",
                  value: medicine
                    ? `MRP ${formatBdt(medicine.maximumRetailPrice)} · Strip ${formatBdt(medicine.stripPrice)} · Pack ${formatBdt(medicine.packPrice)}`
                    : "—",
                },
                {
                  label: "Changed by",
                  value: (
                    <div className="flex flex-col">
                      <span className="font-medium text-foreground">{entry.changedByName || "Removed admin account"}</span>
                      {entry.changedBy && <span className="font-mono text-xs text-muted-foreground">{entry.changedBy}</span>}
                    </div>
                  ),
                },
                { label: "Changed at (BD)", value: formatBdDateTimeLong(entry.changedAt) },
                {
                  label: "Products re-priced",
                  value:
                    entry.productsRepriced > 0
                      ? `${formatNumber(entry.productsRepriced)} company products updated to new MRP`
                      : "None (0)",
                },
                {
                  label: "History entry ID",
                  value: <span className="font-mono text-xs break-all">{entry.id || "—"}</span>,
                },
              ]}
            />

            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-medium">Recorded field changes</h3>

              {entry.changes.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                  No field diff rows were returned for this change.
                </p>
              ) : (
                <div className="max-h-72 overflow-auto rounded-lg border">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 border-b bg-muted/60 text-muted-foreground backdrop-blur">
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
                          <td className="px-3 py-2">
                            <div className="font-medium text-foreground">{c.label}</div>
                            {c.label !== c.field && (
                              <div className="font-mono text-[10px] text-muted-foreground">{c.field}</div>
                            )}
                          </td>
                          <td className="px-3 py-2 break-words text-muted-foreground">
                            {c.before ?? <span className="italic opacity-60">empty</span>}
                          </td>
                          <td className="px-1 py-2 text-muted-foreground">
                            <ArrowRightIcon className="size-3" />
                          </td>
                          <td className="px-3 py-2 break-words font-medium text-foreground">
                            {c.after ?? <span className="italic opacity-60">cleared</span>}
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
