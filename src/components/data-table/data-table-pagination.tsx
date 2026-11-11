"use client";

import { ChevronLeftIcon, ChevronRightIcon, ChevronsLeftIcon, ChevronsRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatNumber } from "@/lib/format";
import { PAGE_SIZE_OPTIONS, type PageSizeMode } from "@/stores/preferences-store";
import type { Page } from "@/types/api";

/**
 * Pager under a DataTable. `sizeMode` "auto" (the default) means the page size is fitted to the
 * screen (useFitRows); a number is a fixed size the user picked.
 */
export function DataTablePagination<T>({
  page,
  sizeMode,
  onPageChange,
  onSizeChange,
}: {
  page: Page<T>;
  sizeMode: PageSizeMode;
  onPageChange: (page: number) => void;
  onSizeChange: (size: PageSizeMode) => void;
}) {
  const { total, totalPages, size, items } = page;
  const current = page.page;
  const hasPrev = current > 1;
  const hasNext = totalPages !== null ? current < totalPages : items.length >= size;
  const from = items.length ? (current - 1) * size + 1 : 0;
  const to = (current - 1) * size + items.length;

  return (
    <div
      data-slot="pagination"
      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t px-3 py-2.5 text-xs text-muted-foreground sm:px-4"
    >
      <p className="tabular-nums">
        {total !== null ? (
          <>
            <span className="hidden sm:inline">Showing </span>
            <span className="font-medium text-foreground">{formatNumber(from)}</span>–
            <span className="font-medium text-foreground">{formatNumber(to)}</span> of{" "}
            <span className="font-medium text-foreground">{formatNumber(total)}</span>
          </>
        ) : (
          <>Page {current}</>
        )}
      </p>

      <div className="flex items-center gap-2 sm:gap-4">
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline">Rows</span>
          <Select value={String(sizeMode)} onValueChange={(value) => onSizeChange(value === "auto" ? "auto" : Number(value))}>
            <SelectTrigger size="sm" className="w-auto min-w-18" aria-label="Rows per page">
              <SelectValue>{sizeMode === "auto" ? `Auto (${size})` : size}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">Auto · fit screen</SelectItem>
              {PAGE_SIZE_OPTIONS.map((option) => (
                <SelectItem key={option} value={String(option)}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-1">
          {totalPages !== null && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="hidden sm:inline-flex"
              aria-label="First page"
              disabled={!hasPrev}
              onClick={() => onPageChange(1)}
            >
              <ChevronsLeftIcon />
            </Button>
          )}
          <Button variant="ghost" size="icon-sm" aria-label="Previous page" disabled={!hasPrev} onClick={() => onPageChange(current - 1)}>
            <ChevronLeftIcon />
          </Button>
          <span className="min-w-14 text-center tabular-nums sm:min-w-20">
            {totalPages !== null ? `${current} / ${totalPages}` : current}
          </span>
          <Button variant="ghost" size="icon-sm" aria-label="Next page" disabled={!hasNext} onClick={() => onPageChange(current + 1)}>
            <ChevronRightIcon />
          </Button>
          {totalPages !== null && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="hidden sm:inline-flex"
              aria-label="Last page"
              disabled={!hasNext}
              onClick={() => onPageChange(totalPages)}
            >
              <ChevronsRightIcon />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
