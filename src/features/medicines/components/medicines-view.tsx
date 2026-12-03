"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRightIcon, FilterXIcon, PencilIcon, RotateCcwIcon, TabletsIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataTable, type DataTableColumn } from "@/components/data-table/data-table";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { SearchInput } from "@/components/data-table/search-input";
import { StatusFilter } from "@/components/data-table/status-filter";
import { EmptyState } from "@/components/feedback/empty-state";
import { ActiveBadge, StatusBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useFitRows } from "@/hooks/use-fit-rows";
import { formatDate, pluralize } from "@/lib/format";
import { useMedicines } from "../hooks";
import {
  formatBdt,
  formatCategoryLabel,
  MEDICINE_SORTS,
  type Medicine,
  type MedicineSort,
} from "../schemas";
import { useMedicineFilters } from "../use-medicine-filters";
import { MedicineEditSheet } from "./medicine-edit-sheet";

function DebouncedFilterInput({
  id,
  value,
  placeholder,
  onChange,
}: {
  id: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  const debounced = useDebouncedValue(text, 300);
  const lastEmitted = useRef(value);

  useEffect(() => {
    if (debounced !== lastEmitted.current) {
      lastEmitted.current = debounced;
      onChange(debounced);
    }
  }, [debounced, onChange]);

  return (
    <Input
      id={id}
      value={text}
      onChange={(e) => setText(e.target.value)}
      placeholder={placeholder}
      className="bg-background"
    />
  );
}

export function MedicinesView() {
  const router = useRouter();
  const [fitRows, tableRef] = useFitRows();
  const { filters, sizeMode, setFilters, setPage, setSize, clearAll, activeCount } = useMedicineFilters(fitRows);
  const [resetKey, setResetKey] = useState(0);
  const [editing, setEditing] = useState<Medicine | null>(null);

  const medicines = useMedicines(filters);
  const data = medicines.data;

  function handleClear() {
    clearAll();
    setResetKey((k) => k + 1);
  }

  const columns: DataTableColumn<Medicine>[] = [
    {
      id: "medicine",
      header: "Medicine",
      className: "pr-4",
      cell: (m) => (
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-medium text-foreground">{m.productName}</span>
            {m.controlled && (
              <StatusBadge tone="danger" dot={false} className="h-4 px-1.5 text-[10px] font-semibold">
                CD
              </StatusBadge>
            )}
          </div>
          <span className="truncate text-xs text-muted-foreground">
            {[m.genericName, m.strength].filter(Boolean).join(" · ") || "—"}
          </span>
        </div>
      ),
    },
    {
      id: "form",
      header: "Form & Pack",
      className: "hidden w-[16%] pr-4 md:table-cell",
      cell: (m) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-foreground">
            {[m.dosageForm, m.packSize].filter(Boolean).join(" · ") || "—"}
          </span>
          <span className="truncate text-xs text-muted-foreground">{formatCategoryLabel(m.category)}</span>
        </div>
      ),
    },
    {
      id: "manufacturer",
      header: "Manufacturer",
      className: "hidden w-[21%] pr-4 lg:table-cell",
      cell: (m) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-foreground">{m.manufacturer || "—"}</span>
          {(m.darNo || m.barcode) && (
            <span className="truncate font-mono text-[11px] text-muted-foreground">
              {[m.darNo ? `DAR ${m.darNo}` : null, m.barcode].filter(Boolean).join(" · ")}
            </span>
          )}
        </div>
      ),
    },
    {
      id: "pricing",
      header: "Ref. Pricing",
      className: "hidden w-[14%] pr-4 sm:table-cell",
      cell: (m) => (
        <div className="flex min-w-0 flex-col font-mono text-xs tabular-nums">
          <span className="font-medium text-foreground">{`MRP ${formatBdt(m.maximumRetailPrice)}`}</span>
          <span className="truncate text-[11px] text-muted-foreground">
            {`Strip ${formatBdt(m.stripPrice)} · Pack ${formatBdt(m.packPrice)}`}
          </span>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      className: "w-[11%] pr-3",
      cell: (m) => (
        <div className="flex flex-col items-start gap-1">
          <ActiveBadge active={m.active} />
          {m.updatedAt && (
            <span className="hidden text-[11px] text-muted-foreground xl:inline">{formatDate(m.updatedAt)}</span>
          )}
        </div>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      className: "w-44 whitespace-nowrap text-right",
      cell: (m) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => setEditing(m)}
            aria-label={`Edit ${m.productName}`}
          >
            <PencilIcon data-icon="inline-start" />
            Edit
          </Button>
          <Button asChild variant="ghost" size="xs" aria-label={`Details for ${m.productName}`}>
            <Link href={`/medicines/detail?id=${encodeURIComponent(m.id)}`}>
              Details
              <ArrowUpRightIcon data-icon="inline-end" />
            </Link>
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Medicine"
        description="Browse the national medicine master catalogue, edit entries inline on this page, or open full details."
        meta={data?.total != null && <span className="tabular-nums">{pluralize(data.total, "medicine", "medicines")}</span>}
        actions={
          <Button variant="outline" onClick={() => void medicines.refetch()} disabled={medicines.isFetching}>
            <RotateCcwIcon data-icon="inline-start" className={medicines.isFetching ? "animate-spin" : undefined} />
            Refresh
          </Button>
        }
        toolbar={
          <Card className="gap-0 py-0">
            <CardContent className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-6">
              <div className="flex flex-col gap-1 lg:col-span-2">
                <Label htmlFor="medicine-search" className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  Brand or generic
                </Label>
                <SearchInput
                  key={`q-${resetKey}`}
                  value={filters.search ?? ""}
                  onChange={(search) => setFilters({ search })}
                  placeholder="Search Napa, Paracetamol…"
                  className="max-w-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="medicine-dosage" className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  Dosage form
                </Label>
                <DebouncedFilterInput
                  key={`dosage-${resetKey}`}
                  id="medicine-dosage"
                  value={filters.dosageForm ?? ""}
                  onChange={(dosageForm) => setFilters({ dosageForm })}
                  placeholder="e.g. Tablet"
                />
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="medicine-mfr" className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  Manufacturer
                </Label>
                <DebouncedFilterInput
                  key={`mfr-${resetKey}`}
                  id="medicine-mfr"
                  value={filters.manufacturer ?? ""}
                  onChange={(manufacturer) => setFilters({ manufacturer })}
                  placeholder="e.g. Beximco"
                />
              </div>

              <div className="flex flex-col gap-1">
                <Label className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">Status</Label>
                <StatusFilter value={filters.status} onChange={(status) => setFilters({ status })} />
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="medicine-sort" className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  Sort order
                </Label>
                <div className="flex gap-2">
                  <Select value={filters.sort} onValueChange={(next) => setFilters({ sort: next as MedicineSort })}>
                    <SelectTrigger id="medicine-sort" className="w-full bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MEDICINE_SORTS.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {activeCount > 0 && (
                    <Button variant="ghost" size="icon" aria-label="Clear filters" title="Clear filters" onClick={handleClear}>
                      <FilterXIcon />
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div ref={tableRef} className="flex min-h-0 flex-1 flex-col">
          <DataTable
            columns={columns}
            rows={data?.items}
            getRowId={(m) => m.id}
            tableClassName="table-fixed"
            isLoading={medicines.isLoading}
            isFetching={medicines.isFetching && !medicines.isLoading}
            error={medicines.error}
            onRetry={() => void medicines.refetch()}
            onRowClick={(m) => router.push(`/medicines/detail?id=${encodeURIComponent(m.id)}`)}
            empty={
              <EmptyState
                icon={TabletsIcon}
                title={activeCount > 0 ? "No medicines match these filters" : "No medicines in catalogue"}
                description={
                  activeCount > 0
                    ? "Try a different brand, generic name, dosage form, or manufacturer."
                    : "Medicines returned by the platform catalogue endpoint will appear here."
                }
                action={
                  activeCount > 0 ? (
                    <Button variant="outline" size="sm" onClick={handleClear}>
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

      <MedicineEditSheet
        medicineId={editing?.id ?? null}
        previewName={editing?.productName}
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      />
    </>
  );
}
