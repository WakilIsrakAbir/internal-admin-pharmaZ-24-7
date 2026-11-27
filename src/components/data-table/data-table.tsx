"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorState } from "@/components/feedback/error-state";
import { TableSkeleton } from "@/components/feedback/skeletons";
import { cn } from "@/lib/utils";

export interface DataTableColumn<T> {
  id: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  /** Classes for both header and cells (width, alignment, visibility). */
  className?: string;
}

export interface DataTableSelection<T> {
  selected: ReadonlySet<string>;
  onChange: (next: Set<string>) => void;
  isSelectable?: (row: T) => boolean;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[] | undefined;
  getRowId: (row: T) => string;
  isLoading?: boolean;
  /** Background refetch: shows a thin progress bar instead of a skeleton. */
  isFetching?: boolean;
  error?: unknown;
  onRetry?: () => void;
  /** Shown when there are no rows. */
  empty: React.ReactNode;
  onRowClick?: (row: T) => void;
  selection?: DataTableSelection<T>;
  /** Trailing cell per row (action menu). */
  rowActions?: (row: T) => React.ReactNode;
  footer?: React.ReactNode;
  tableClassName?: string;
  className?: string;
}

/**
 * Typed, server-driven table: the API does paging, search and filtering; this component
 * renders rows, selection, loading, empty and error states consistently.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowId,
  isLoading,
  isFetching,
  error,
  onRetry,
  empty,
  onRowClick,
  selection,
  rowActions,
  footer,
  tableClassName,
  className,
}: DataTableProps<T>) {
  const frame = cn("relative flex flex-1 flex-col overflow-hidden rounded-lg border bg-card", className);

  if (isLoading) return <TableSkeleton columns={Math.min(columns.length, 6)} />;
  if (error && !rows?.length) {
    return (
      <div className={cn(frame, "justify-center")}>
        <ErrorState error={error} onRetry={onRetry} />
      </div>
    );
  }
  if (!rows?.length) return <div className={cn(frame, "justify-center")}>{empty}</div>;

  const selectable = selection ? rows.filter((row) => selection.isSelectable?.(row) ?? true) : [];
  const selectedOnPage = selectable.filter((row) => selection?.selected.has(getRowId(row)));
  const allSelected = selectable.length > 0 && selectedOnPage.length === selectable.length;
  const someSelected = selectedOnPage.length > 0 && !allSelected;

  function toggleAll(checked: boolean) {
    if (!selection) return;
    const next = new Set(selection.selected);
    for (const row of selectable) {
      if (checked) next.add(getRowId(row));
      else next.delete(getRowId(row));
    }
    selection.onChange(next);
  }

  function toggleOne(row: T, checked: boolean) {
    if (!selection) return;
    const next = new Set(selection.selected);
    if (checked) next.add(getRowId(row));
    else next.delete(getRowId(row));
    selection.onChange(next);
  }

  return (
    <div className={frame}>
      {isFetching && (
        <div className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-primary/15">
          <div className="h-full w-1/3 animate-[progress_1.1s_ease-in-out_infinite] bg-primary" />
        </div>
      )}
      <div className="flex-1">
        <Table className={cn(footer && "border-b", tableClassName)}>
          <TableHeader className="bg-muted/40">
            <TableRow className="hover:bg-transparent">
              {selection && (
                <TableHead className="w-10 pl-4">
                  <Checkbox
                    aria-label="Select all rows on this page"
                    checked={allSelected ? true : someSelected ? "indeterminate" : false}
                    onCheckedChange={(checked) => toggleAll(checked === true)}
                    disabled={selectable.length === 0}
                  />
                </TableHead>
              )}
              {columns.map((column, index) => (
                <TableHead
                  key={column.id}
                  className={cn(
                    "h-9 text-xs font-medium tracking-wide text-muted-foreground uppercase",
                    index === 0 && !selection && "pl-4",
                    column.className,
                  )}
                >
                  {column.header}
                </TableHead>
              ))}
              {rowActions && <TableHead className="w-12 pr-4" aria-label="Actions" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const id = getRowId(row);
              const isSelected = selection?.selected.has(id) ?? false;
              return (
                <TableRow
                  key={id}
                  data-state={isSelected ? "selected" : undefined}
                  className={cn("group/row", onRowClick && "cursor-pointer", isSelected && "bg-primary/5")}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                >
                  {selection && (
                    <TableCell className="w-10 pl-4" onClick={(event) => event.stopPropagation()}>
                      <Checkbox
                        aria-label="Select row"
                        checked={isSelected}
                        disabled={!(selection.isSelectable?.(row) ?? true)}
                        onCheckedChange={(checked) => toggleOne(row, checked === true)}
                      />
                    </TableCell>
                  )}
                  {columns.map((column, index) => (
                    <TableCell
                      key={column.id}
                      className={cn("py-2.5", index === 0 && !selection && "pl-4", column.className)}
                    >
                      {column.cell(row)}
                    </TableCell>
                  ))}
                  {rowActions && (
                    <TableCell className="w-12 pr-4 text-right" onClick={(event) => event.stopPropagation()}>
                      {rowActions(row)}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {footer}
    </div>
  );
}
