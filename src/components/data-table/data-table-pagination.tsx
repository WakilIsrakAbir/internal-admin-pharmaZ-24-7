"use client";

import { ChevronLeftIcon, ChevronRightIcon, ChevronsLeftIcon, ChevronsRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatNumber } from "@/lib/format";
import { PAGE_SIZE_OPTIONS } from "@/stores/preferences-store";
import type { Page } from "@/types/api";

export function DataTablePagination<T>({
  page,
  onPageChange,
  onSizeChange,
}: {
  page: Page<T>;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
}) {
  const { total, totalPages, size, items } = page;
  const current = page.page;
  const hasPrev = current > 1;
  const hasNext = totalPages !== null ? current < totalPages : items.length >= size;
  const from = items.length ? (current - 1) * size + 1 : 0;
  const to = (current - 1) * size + items.length;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2.5 text-xs text-muted-foreground">
      <p className="tabular-nums">
        {total !== null ? (
          <>
            Showing <span className="font-medium text-foreground">{formatNumber(from)}</span>–
            <span className="font-medium text-foreground">{formatNumber(to)}</span> of{" "}
            <span className="font-medium text-foreground">{formatNumber(total)}</span>
          </>
        ) : (
          <>Page {current}</>
        )}
      </p>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span>Rows</span>
          <Select value={String(size)} onValueChange={(value) => onSizeChange(Number(value))}>
            <SelectTrigger size="sm" className="w-18" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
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
            <Button variant="ghost" size="icon-sm" aria-label="First page" disabled={!hasPrev} onClick={() => onPageChange(1)}>
              <ChevronsLeftIcon />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Previous page"
            disabled={!hasPrev}
            onClick={() => onPageChange(current - 1)}
          >
            <ChevronLeftIcon />
          </Button>
          <span className="min-w-20 text-center tabular-nums">
            {totalPages !== null ? `${current} / ${totalPages}` : current}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Next page"
            disabled={!hasNext}
            onClick={() => onPageChange(current + 1)}
          >
            <ChevronRightIcon />
          </Button>
          {totalPages !== null && (
            <Button
              variant="ghost"
              size="icon-sm"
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
