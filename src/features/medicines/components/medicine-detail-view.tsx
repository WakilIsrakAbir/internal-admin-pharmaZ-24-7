"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRightIcon,
  BarcodeIcon,
  BanknoteIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HistoryIcon,
  PencilIcon,
  RotateCcwIcon,
  ShieldAlertIcon,
  TabletsIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Copyable, DetailCard, Fact, Facts } from "@/components/data-display/detail-card";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { ActiveBadge, StatusBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { formatBdDateTime, formatBdDateTimeLong, formatNumber, formatRelative } from "@/lib/format";
import { useMedicine, useMedicineHistory } from "../hooks";
import { formatBdt, formatCategoryLabel, type Medicine, type MedicineChangeEntry } from "../schemas";
import { MedicineEditSheet } from "./medicine-edit-sheet";
import { MedicineHistoryDetailDialog } from "./medicine-history-detail-dialog";

const BACK = { href: "/medicines", label: "Medicine" };

export function MedicineDetailView() {
  const id = useSearchParams().get("id")?.trim() ?? "";
  const medicineQuery = useMedicine(id || null);

  if (!id) {
    return (
      <EmptyState
        icon={TabletsIcon}
        title="No medicine selected"
        description="Choose a medicine from the catalogue to inspect its full details or edit it."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/medicines">Go to Medicine</Link>
          </Button>
        }
      />
    );
  }

  if (medicineQuery.isLoading) {
    return (
      <>
        <PageHeader back={BACK} title={<Skeleton className="h-7 w-64" />} meta={<Skeleton className="h-4 w-80" />} />
        <div className="flex flex-col gap-6">
          <Skeleton className="h-56 rounded-xl" />
          <Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
      </>
    );
  }

  if (medicineQuery.isError || !medicineQuery.data) {
    return (
      <>
        <PageHeader back={BACK} title="Medicine" meta={<span className="font-mono">{id}</span>} />
        <Card>
          <ErrorState
            error={medicineQuery.error ?? new Error("Medicine not found.")}
            onRetry={() => void medicineQuery.refetch()}
          />
        </Card>
      </>
    );
  }

  return <MedicineDetailContent medicine={medicineQuery.data} />;
}

function MedicineDetailContent({ medicine: m }: { medicine: Medicine }) {
  const [editOpen, setEditOpen] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);
  const [selectedHistory, setSelectedHistory] = useState<MedicineChangeEntry | null>(null);
  const history = useMedicineHistory(m.id, historyPage, 10);
  const historyData = history.data;
  const totalHistory = historyData?.total ?? null;
  const totalPages = historyData?.totalPages ?? null;
  const hasPrev = historyPage > 1;
  const hasNext =
    totalPages !== null ? historyPage < totalPages : (historyData?.items.length ?? 0) >= 10;

  return (
    <>
      <PageHeader
        back={BACK}
        leading={
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
            <TabletsIcon className="size-6" />
          </span>
        }
        title={
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span>{m.productName}</span>
            <ActiveBadge active={m.active} />
            {m.controlled && (
              <StatusBadge tone="danger" dot={false}>
                CD · Controlled
              </StatusBadge>
            )}
            <StatusBadge tone={m.category ? "info" : "neutral"} dot={false}>
              {formatCategoryLabel(m.category)}
            </StatusBadge>
          </span>
        }
        meta={
          <>
            <span>{m.genericName}</span>
            {m.strength && (
              <>
                <span aria-hidden>·</span>
                <span>{m.strength}</span>
              </>
            )}
            {m.dosageForm && (
              <>
                <span aria-hidden>·</span>
                <span>{m.dosageForm}</span>
              </>
            )}
            {m.updatedAt && (
              <>
                <span aria-hidden>·</span>
                <span>{`Updated ${formatBdDateTimeLong(m.updatedAt)}`}</span>
              </>
            )}
          </>
        }
        actions={
          <Button onClick={() => setEditOpen(true)}>
            <PencilIcon data-icon="inline-start" />
            Edit medicine
          </Button>
        }
      />

      <div className="flex flex-col gap-6">
        <DetailCard
          icon={TabletsIcon}
          title="Catalogue identity & formulation"
          description="Shared master fields read live by pharmacy locations."
        >
          <Facts>
            <Fact label="Brand / trade name">{m.productName}</Fact>
            <Fact label="Generic / INN name">{m.genericName}</Fact>
            <Fact label="Manufacturer">{m.manufacturer}</Fact>
            <Fact label="Category">{formatCategoryLabel(m.category)}</Fact>
            <Fact label="Dosage form">{m.dosageForm}</Fact>
            <Fact label="Strength">{m.strength}</Fact>
            <Fact label="Pack size">{m.packSize}</Fact>
            <Fact label="Controlled substance">
              {m.controlled ? (
                <span className="inline-flex items-center gap-1 font-medium text-destructive">
                  <ShieldAlertIcon className="size-3.5" /> Yes (DGDA CD)
                </span>
              ) : (
                "No"
              )}
            </Fact>
          </Facts>
        </DetailCard>

        <DetailCard
          icon={BanknoteIcon}
          title="Reference pricing (BDT)"
          description="Updating Reference MRP moves linked company products whose own MRP is empty or matches the previous reference value."
        >
          <Facts>
            <Fact label="Reference MRP">
              <span className="font-mono font-medium tabular-nums">{formatBdt(m.maximumRetailPrice)}</span>
            </Fact>
            <Fact label="Strip price">
              <span className="font-mono tabular-nums">{formatBdt(m.stripPrice)}</span>
            </Fact>
            <Fact label="Pack price">
              <span className="font-mono tabular-nums">{formatBdt(m.packPrice)}</span>
            </Fact>
          </Facts>
        </DetailCard>

        <DetailCard
          icon={BarcodeIcon}
          title="Regulatory & audit metadata"
          description="DGDA registration codes, EAN-13 barcode and catalogue timestamps."
        >
          <Facts>
            <Fact label="DGDA DAR no.">{m.darNo ? <Copyable value={m.darNo} label="DAR number" /> : undefined}</Fact>
            <Fact label="EAN-13 barcode">{m.barcode ? <Copyable value={m.barcode} label="barcode" /> : undefined}</Fact>
            <Fact label="Cold chain flag">
              {m.coldChainRequired === null ? "Not applicable (platform context)" : m.coldChainRequired ? "Required (Fridge)" : "Not required"}
            </Fact>
            <Fact label="Medicine UUID" className="@md:col-span-2">
              <Copyable value={m.id} label="medicine ID" />
            </Fact>
            <Fact label="Imported / Updated" wide>
              {[
                m.createdAt ? `Created ${formatBdDateTimeLong(m.createdAt)}` : null,
                m.updatedAt ? `Updated ${formatBdDateTimeLong(m.updatedAt)}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Fact>
          </Facts>
        </DetailCard>

        <DetailCard
          icon={HistoryIcon}
          title="Change history"
          description="Chronological log of platform admin edits for this medicine (who modified each field and when in BD time)."
          action={
            <div className="flex items-center gap-2">
              {totalHistory !== null && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {`${formatNumber(totalHistory)} revision${totalHistory === 1 ? "" : "s"}`}
                </span>
              )}
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => void history.refetch()}
                disabled={history.isFetching}
              >
                <RotateCcwIcon data-icon="inline-start" className={history.isFetching ? "animate-spin" : undefined} />
                Refresh
              </Button>
            </div>
          }
        >
          {history.isLoading ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : history.isError ? (
            <ErrorState error={history.error} onRetry={() => void history.refetch()} />
          ) : !historyData || historyData.items.length === 0 ? (
            <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
              No edits have been logged for this medicine yet.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="divide-y rounded-lg border">
                {historyData.items.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedHistory(entry)}
                    className="flex w-full flex-col gap-2 px-4 py-3 text-left transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-medium text-foreground">{entry.changedByName || "Unknown admin"}</span>
                        {entry.changedBy && (
                          <span className="font-mono text-[11px] text-muted-foreground">{entry.changedBy.slice(0, 8)}</span>
                        )}
                        <span className="text-muted-foreground">·</span>
                        <span className="font-mono text-muted-foreground">{formatBdDateTime(entry.changedAt)}</span>
                        <span className="text-muted-foreground">{`(${formatRelative(entry.changedAt)})`}</span>
                        {entry.productsRepriced > 0 && (
                          <StatusBadge tone="warning" dot={false} className="h-4 px-1.5 text-[10px]">
                            {`${formatNumber(entry.productsRepriced)} re-priced`}
                          </StatusBadge>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {entry.changes.slice(0, 4).map((c, idx) => (
                          <span
                            key={`${c.field}-${idx}`}
                            className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                          >
                            <span className="font-medium text-foreground">{c.label}:</span>
                            <span>{c.before ?? "empty"}</span>
                            <ArrowRightIcon className="size-2.5" />
                            <span className="font-medium text-foreground">{c.after ?? "cleared"}</span>
                          </span>
                        ))}
                        {entry.changes.length > 4 && (
                          <span className="text-[11px] text-muted-foreground">{`+${entry.changes.length - 4} more`}</span>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-primary">Inspect diff</span>
                  </button>
                ))}
              </div>

              {(hasPrev || hasNext) && (
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="tabular-nums">
                    {totalPages !== null ? `Page ${historyPage} of ${totalPages}` : `Page ${historyPage}`}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={!hasPrev || history.isFetching}
                      onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeftIcon data-icon="inline-start" />
                      Previous
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={!hasNext || history.isFetching}
                      onClick={() => setHistoryPage((p) => p + 1)}
                    >
                      Next
                      <ChevronRightIcon data-icon="inline-end" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </DetailCard>
      </div>

      <MedicineEditSheet medicineId={m.id} previewName={m.productName} open={editOpen} onOpenChange={setEditOpen} />
      <MedicineHistoryDetailDialog
        entry={selectedHistory}
        medicine={m}
        onOpenChange={(open) => {
          if (!open) setSelectedHistory(null);
        }}
      />
    </>
  );
}
