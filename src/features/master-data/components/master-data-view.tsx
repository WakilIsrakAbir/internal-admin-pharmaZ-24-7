"use client";

import { useState } from "react";
import { EllipsisIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DataTable, type DataTableColumn } from "@/components/data-table/data-table";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { SearchInput } from "@/components/data-table/search-input";
import { StatusFilter } from "@/components/data-table/status-filter";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { useFitRows } from "@/hooks/use-fit-rows";
import { useListParams } from "@/hooks/use-list-params";
import { StatusBadge } from "@/components/feedback/status-badge";
import { humanizeKey } from "@/features/modules/schemas";
import { formatDate, formatNumber, pluralize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMasterList, useMasterMutations } from "../hooks";
import { masterResources, type MasterResourceKey } from "../registry";
import { displayName } from "../schemas";
import type { MasterItem } from "../types";
import { MasterItemSheet } from "./master-item-sheet";
import { MasterQuickFind } from "./master-quick-find";

/** Width from which each extra column (after the name) is shown; later columns appear later. */
const COLUMN_BREAKPOINTS = ["hidden sm:table-cell", "hidden md:table-cell", "hidden lg:table-cell", "hidden xl:table-cell"];

/** One screen for every master-data resource, driven by its MasterResource config. */
export function MasterDataView({ resourceKey }: { resourceKey: MasterResourceKey }) {
  const resource = masterResources[resourceKey];
  const [fitRows, tableRef] = useFitRows();
  const [params, setParams, sizeMode] = useListParams(fitRows);
  const list = useMasterList(resource, params);
  const { setStatus, remove } = useMasterMutations(resource);
  const [editing, setEditing] = useState<{ item: MasterItem | null } | null>(null);
  const [deleting, setDeleting] = useState<MasterItem | null>(null);

  const Icon = resource.icon;
  const page = list.data;
  const hasFilters = Boolean(params.search) || params.status !== "all";
  const nameField = resource.fields[0].name;

  const columns: DataTableColumn<MasterItem>[] = [
    {
      id: nameField,
      header: resource.fields[0].label,
      cell: (item) => (
        <span className="block truncate font-medium text-foreground" title={displayName(resource, item)}>
          {displayName(resource, item)}
        </span>
      ),
      // Takes the remaining width; long names truncate instead of widening the table.
      className: "w-full max-w-0",
    },
    ...resource.columns.map<DataTableColumn<MasterItem>>((column, index) => ({
      id: column.field,
      header: column.header,
      cell: (item) => {
        const value = item.values[column.field];
        if (column.format === "boolean") return value === true ? "Yes" : <span className="text-muted-foreground">No</span>;
        if (value === "" || value === undefined || value === false) return <span className="text-muted-foreground">—</span>;
        if (column.format === "number") return <span className="tabular-nums">{formatNumber(Number(value))}</span>;
        if (column.format === "badge") {
          return (
            <StatusBadge tone="neutral" dot={false}>
              {humanizeKey(String(value))}
            </StatusBadge>
          );
        }
        return <span className={cn("line-clamp-1", column.mono && "font-mono text-xs")}>{String(value)}</span>;
      },
      // Narrow screens drop the later columns first, so the table never needs sideways scrolling.
      className: cn("text-muted-foreground", COLUMN_BREAKPOINTS[Math.min(index, COLUMN_BREAKPOINTS.length - 1)], column.className),
    })),
    ...(resource.status
      ? [
          {
            id: "status",
            header: "Active",
            className: "w-24",
            cell: (item: MasterItem) => (
              <div onClick={(event) => event.stopPropagation()}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span>
                      <Switch
                        checked={item.active}
                        onCheckedChange={(active) => setStatus.mutate({ item, active })}
                        aria-label={`${item.active ? "Deactivate" : "Activate"} ${displayName(resource, item)}`}
                      />
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>{item.active ? "Active: click to deactivate" : "Inactive: click to activate"}</TooltipContent>
                </Tooltip>
              </div>
            ),
          },
        ]
      : []),
    ...(page?.items.some((item) => item.updatedAt)
      ? [
          {
            id: "updated",
            header: "Updated",
            className: "hidden w-32 text-muted-foreground tabular-nums lg:table-cell",
            cell: (item: MasterItem) => formatDate(item.updatedAt),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title={resource.title}
        description={resource.description}
        meta={page?.total != null && <span>{pluralize(page.total, resource.singular)}</span>}
        actions={
          <Button onClick={() => setEditing({ item: null })}>
            <PlusIcon data-icon="inline-start" />
            Add {resource.singular}
          </Button>
        }
        toolbar={
          <DataTableToolbar
            actions={
              resource.typeahead && (
                <MasterQuickFind
                  resource={resource}
                  onPick={(hit) =>
                    setEditing({
                      item: { id: hit.id, values: { [nameField]: hit.name }, active: true, raw: {} },
                    })
                  }
                />
              )
            }
          >
            <SearchInput
              value={params.search ?? ""}
              onChange={(search) => setParams({ search })}
              placeholder={resource.searchPlaceholder}
            />
            {resource.status && (
              <StatusFilter value={params.status ?? "all"} onChange={(status) => setParams({ status })} />
            )}
          </DataTableToolbar>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div ref={tableRef} className="flex min-h-0 flex-1 flex-col">
        <DataTable
          columns={columns}
          rows={page?.items}
          getRowId={(item) => item.id}
          isLoading={list.isLoading}
          isFetching={list.isFetching && !list.isLoading}
          error={list.error}
          onRetry={() => void list.refetch()}
          onRowClick={(item) => setEditing({ item })}
          rowActions={(item) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${displayName(resource, item)}`}>
                  <EllipsisIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem onSelect={() => setEditing({ item })}>
                  <PencilIcon /> Edit
                </DropdownMenuItem>
                {resource.supportsDelete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(item)}>
                      <Trash2Icon /> Delete
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          empty={
            <EmptyState
              icon={Icon}
              title={hasFilters ? `No ${resource.title.toLowerCase()} match` : `No ${resource.title.toLowerCase()} yet`}
              description={hasFilters ? "Try a different search or status." : `Add the first ${resource.singular}.`}
              action={
                hasFilters ? (
                  <Button variant="outline" size="sm" onClick={() => setParams({ search: "", status: "all" })}>
                    Clear filters
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => setEditing({ item: null })}>
                    <PlusIcon data-icon="inline-start" />
                    Add {resource.singular}
                  </Button>
                )
              }
            />
          }
          footer={
            page && (
              <DataTablePagination
                page={page}
                sizeMode={sizeMode}
                onPageChange={(p) => setParams({ page: p })}
                onSizeChange={(size) => setParams({ size })}
              />
            )
          }
        />
        </div>
      </div>

      <MasterItemSheet
        resource={resource}
        open={editing !== null}
        item={editing?.item ?? null}
        onOpenChange={(open) => !open && setEditing(null)}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        tone="destructive"
        title={`Delete this ${resource.singular}?`}
        description={
          <p>
            <strong className="text-foreground">{deleting && displayName(resource, deleting)}</strong> will be removed
            from master data. Records that already use it may be affected.
          </p>
        }
        confirmLabel="Delete"
        isPending={remove.isPending}
        onConfirm={() => deleting && remove.mutateAsync(deleting)}
      />
    </>
  );
}
