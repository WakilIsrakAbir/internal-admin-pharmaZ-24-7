"use client";

import { useState } from "react";
import Link from "next/link";
import { FilterXIcon, HistoryIcon, RotateCcwIcon } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/data-table/data-table";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CompanySelect } from "@/features/companies/components/company-select";
import { useFitRows } from "@/hooks/use-fit-rows";
import { formatBdDateTime, formatNumber, formatRelative } from "@/lib/format";
import { useAuditActionTypes, useAuditLogs } from "../hooks";
import { AUDIT_SORTS, type AuditLogEntry, type AuditSort } from "../schemas";
import { useAuditFilters } from "../use-audit-filters";
import { AuditDetailDialog, auditActionTone } from "./audit-detail-dialog";

const ALL = "__all__";

export function AuditLogView() {
  const [fitRows, tableRef] = useFitRows();
  const { filters, page, size, sizeMode, setFilters, setPage, setSize, clearAll, activeCount } = useAuditFilters(fitRows);
  const logs = useAuditLogs(filters, page, size);
  const actionTypes = useAuditActionTypes();
  const [selected, setSelected] = useState<AuditLogEntry | null>(null);

  const data = logs.data;
  const dateOrderInvalid = Boolean(filters.from && filters.to && filters.from > filters.to);

  const columns: DataTableColumn<AuditLogEntry>[] = [
    {
      id: "when",
      header: "Time (BD)",
      className: "w-44 whitespace-nowrap",
      cell: (e) => (
        <div className="flex flex-col font-mono text-xs tabular-nums">
          <span className="text-foreground">{formatBdDateTime(e.createdAt)}</span>
          <span className="font-sans text-[11px] text-muted-foreground">{formatRelative(e.createdAt)}</span>
        </div>
      ),
    },
    {
      id: "company",
      header: "Company",
      className: "max-w-56",
      cell: (e) =>
        e.companyId ? (
          <Link
            href={`/companies/detail?id=${encodeURIComponent(e.companyId)}`}
            onClick={(event) => event.stopPropagation()}
            className="truncate font-medium text-primary hover:underline"
          >
            {e.companyName || e.companyId}
          </Link>
        ) : (
          <span className="text-muted-foreground">{e.companyName || "—"}</span>
        ),
    },
    {
      id: "action",
      header: "Action",
      className: "w-44 whitespace-nowrap",
      cell: (e) => (
        <StatusBadge tone={auditActionTone(e.actionType)} dot={false}>
          {e.actionLabel}
        </StatusBadge>
      ),
    },
    {
      id: "detail",
      header: "Detail",
      className: "w-full max-w-0",
      cell: (e) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-foreground">{e.detail || "—"}</span>
          {e.changes.length > 0 && (
            <span className="text-[11px] text-muted-foreground">
              {`${formatNumber(e.changes.length)} field change${e.changes.length === 1 ? "" : "s"}`}
            </span>
          )}
        </div>
      ),
    },
    {
      id: "ip",
      header: "IP address",
      className: "hidden w-36 font-mono text-xs text-muted-foreground tabular-nums lg:table-cell",
      cell: (e) => e.ipAddress || "—",
    },
  ];

  return (
    <>
      <PageHeader
        title="Audit Log"
        description="Immutable log of platform admin actions across tenant companies (onboarding, edits, status toggles and modules)."
        meta={data?.total != null && <span className="tabular-nums">{`${formatNumber(data.total)} events`}</span>}
        actions={
          <Button variant="outline" onClick={() => void logs.refetch()} disabled={logs.isFetching}>
            <RotateCcwIcon data-icon="inline-start" className={logs.isFetching ? "animate-spin" : undefined} />
            Refresh
          </Button>
        }
        toolbar={
          <Card className="gap-0 py-0">
            <CardContent className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="flex flex-col gap-1">
                <Label htmlFor="audit-company" className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  Company
                </Label>
                <CompanySelect
                  id="audit-company"
                  value={filters.companyId}
                  label={filters.companyName}
                  onChange={(company) => setFilters({ companyId: company?.id, companyName: company?.name })}
                />
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="audit-action-type" className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  Action type
                </Label>
                <Select
                  value={filters.actionType ?? ALL}
                  onValueChange={(val) => setFilters({ actionType: val === ALL ? undefined : val })}
                >
                  <SelectTrigger id="audit-action-type" className="w-full bg-background">
                    <SelectValue placeholder="All actions" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>All actions</SelectItem>
                    {(actionTypes.data ?? []).map((t) => (
                      <SelectItem key={t.code} value={t.code}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="audit-from" className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  From (BD date)
                </Label>
                <Input
                  id="audit-from"
                  type="date"
                  value={filters.from ?? ""}
                  onChange={(e) => setFilters({ from: e.target.value || undefined })}
                  aria-invalid={dateOrderInvalid || undefined}
                  className="bg-background"
                />
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="audit-to" className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  To (BD date)
                </Label>
                <Input
                  id="audit-to"
                  type="date"
                  value={filters.to ?? ""}
                  onChange={(e) => setFilters({ to: e.target.value || undefined })}
                  aria-invalid={dateOrderInvalid || undefined}
                  className="bg-background"
                />
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="audit-sort" className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  Sort order
                </Label>
                <div className="flex gap-2">
                  <Select value={filters.sort} onValueChange={(val) => setFilters({ sort: val as AuditSort })}>
                    <SelectTrigger id="audit-sort" className="w-full bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {AUDIT_SORTS.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {activeCount > 0 && (
                    <Button variant="ghost" size="icon" aria-label="Clear filters" title="Clear filters" onClick={clearAll}>
                      <FilterXIcon />
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
            {dateOrderInvalid && (
              <p className="border-t px-3 py-2 text-xs text-destructive">
                From date cannot be later than To date.
              </p>
            )}
          </Card>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div ref={tableRef} className="flex min-h-0 flex-1 flex-col">
          <DataTable
            columns={columns}
            rows={data?.items}
            getRowId={(e) => e.id}
            isLoading={logs.isLoading}
            isFetching={logs.isFetching && !logs.isLoading}
            error={logs.error}
            onRetry={() => void logs.refetch()}
            onRowClick={setSelected}
            empty={
              <EmptyState
                icon={HistoryIcon}
                title={activeCount > 0 ? "No audit events match these filters" : "No audit events yet"}
                description={
                  activeCount > 0
                    ? "Try a wider date range or fewer filters."
                    : "Admin actions across tenant companies will appear here automatically."
                }
                action={
                  activeCount > 0 ? (
                    <Button variant="outline" size="sm" onClick={clearAll}>
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            }
            footer={
              data && (
                <DataTablePagination
                  page={data}
                  sizeMode={sizeMode}
                  onPageChange={setPage}
                  onSizeChange={setSize}
                />
              )
            }
          />
        </div>
      </div>

      <AuditDetailDialog entry={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </>
  );
}
