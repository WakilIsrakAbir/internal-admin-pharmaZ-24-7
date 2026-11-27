"use client";

import { useState } from "react";
import { ActivityIcon, BracesIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/data-table/data-table";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { useFitRows } from "@/hooks/use-fit-rows";
import { formatBdDateTime, formatNumber } from "@/lib/format";
import { usePosEvents } from "../hooks";
import type { PosEvent } from "../schemas";
import { useEventFilters } from "../use-event-filters";
import { EventStatusBadge, EventTypeLabel, RetryCount } from "./event-badges";
import { EventDetailDialog } from "./event-detail-dialog";
import { EventFiltersCard } from "./event-filters";

const muted = (value?: string) => value || <span className="text-muted-foreground">—</span>;

export function PosEventsView() {
  const [fitRows, tableRef] = useFitRows();
  const { filters, page, size, sizeMode, setFilters, setPage, setSize, clearAll, activeCount } = useEventFilters(fitRows);
  const events = usePosEvents(filters, page, size);
  const [selected, setSelected] = useState<PosEvent | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const data = events.data;

  // 7 columns so the table fits the default window; related values share a cell.
  const columns: DataTableColumn<PosEvent>[] = [
    {
      id: "created",
      header: "Created / processed",
      className: "w-40 whitespace-nowrap",
      cell: (e) => (
        <div className="flex flex-col font-mono text-xs tabular-nums">
          <span className="text-foreground">{formatBdDateTime(e.createdAt)}</span>
          <span className="text-muted-foreground">{e.processedAt ? `✓ ${formatBdDateTime(e.processedAt)}` : "not processed"}</span>
        </div>
      ),
    },
    {
      id: "type",
      header: "Type / status",
      className: "w-40",
      cell: (e) => (
        <div className="flex flex-col items-start gap-1">
          <EventTypeLabel type={e.eventType} />
          <span className="flex items-center gap-2">
            <EventStatusBadge status={e.status} />
            <RetryCount count={e.retryCount} />
          </span>
        </div>
      ),
    },
    {
      id: "branch",
      header: "Branch / device",
      className: "hidden max-w-48 md:table-cell",
      cell: (e) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate">{muted(e.branchName)}</span>
          <span className="truncate font-mono text-[11px] text-muted-foreground">{e.deviceName ?? e.deviceId ?? "—"}</span>
        </div>
      ),
    },
    {
      id: "cashier",
      header: "Cashier",
      className: "hidden max-w-40 xl:table-cell",
      cell: (e) => <span className="line-clamp-2">{muted(e.userName)}</span>,
    },
    {
      id: "failure",
      header: "Failure reason",
      className: "hidden max-w-52 lg:table-cell",
      cell: (e) =>
        e.failureReason ? (
          <span className="line-clamp-2 text-xs text-destructive" title={e.failureReason}>
            {e.failureReason}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "payload",
      header: "Payload",
      className: "hidden w-64 sm:table-cell",
      cell: (e) => (
        <div className="flex flex-col items-start gap-1">
          <span className="line-clamp-2 text-xs whitespace-normal text-muted-foreground">{e.payloadSummary ?? "No summary"}</span>
          <Button
            variant="outline"
            size="xs"
            onClick={(event) => {
              event.stopPropagation();
              setSelected(e);
            }}
          >
            <BracesIcon data-icon="inline-start" />
            Show JSON
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="POS Events"
        description="Offline events POS terminals uploaded (register open/close, sales, refunds) and how their sync went."
        meta={data?.total != null && <span className="tabular-nums">{`${formatNumber(data.total)} ${data.total === 1 ? "event" : "events"}`}</span>}
        actions={
          <Button variant="outline" onClick={() => void events.refetch()} disabled={events.isFetching}>
            <RotateCcwIcon data-icon="inline-start" className={events.isFetching ? "animate-spin" : undefined} />
            Refresh
          </Button>
        }
        toolbar={
          <EventFiltersCard
            key={resetKey}
            filters={filters}
            options={data?.filterOptions ?? null}
            activeCount={activeCount}
            onChange={setFilters}
            onClear={() => {
              clearAll();
              setResetKey((k) => k + 1);
            }}
          />
        }
      />

      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div ref={tableRef} className="flex min-h-0 flex-1 flex-col">
          <DataTable
            columns={columns}
            rows={data?.items}
            getRowId={(e) => e.id}
            isLoading={events.isLoading}
            isFetching={events.isFetching && !events.isLoading}
            error={events.error}
            onRetry={() => void events.refetch()}
            onRowClick={setSelected}
            empty={
              <EmptyState
                icon={ActivityIcon}
                title={activeCount ? "No events match these filters" : "No POS events yet"}
                description={activeCount ? "Try a wider date range or fewer filters." : "Events appear here once POS terminals upload them."}
                action={
                  activeCount ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        clearAll();
                        setResetKey((k) => k + 1);
                      }}
                    >
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            }
            footer={data && <DataTablePagination page={data} sizeMode={sizeMode} onPageChange={setPage} onSizeChange={setSize} />}
          />
          </div>
        </div>
      </div>

      <EventDetailDialog event={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </>
  );
}
