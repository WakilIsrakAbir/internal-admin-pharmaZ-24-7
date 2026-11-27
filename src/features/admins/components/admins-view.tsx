"use client";

import { ShieldUserIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DataTable, type DataTableColumn } from "@/components/data-table/data-table";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { SearchInput } from "@/components/data-table/search-input";
import { StatusFilter } from "@/components/data-table/status-filter";
import { EmptyState } from "@/components/feedback/empty-state";
import { ActiveBadge, StatusBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { useSessionStore } from "@/features/auth/session-store";
import { useFitRows } from "@/hooks/use-fit-rows";
import { useListParams } from "@/hooks/use-list-params";
import { formatDate, formatRelative, initials, pluralize } from "@/lib/format";
import { useAdmins } from "../hooks";
import type { PlatformAdmin } from "../schemas";

export function AdminsView() {
  const [fitRows, tableRef] = useFitRows();
  const [params, setParams, sizeMode] = useListParams(fitRows);
  const admins = useAdmins(params);
  const me = useSessionStore((state) => state.profile);

  const page = admins.data;
  const hasFilters = Boolean(params.search) || params.status !== "all";
  const isMe = (admin: PlatformAdmin) =>
    Boolean(me) && ((me!.id && admin.id === me!.id) || (me!.email && admin.email.toLowerCase() === me!.email.toLowerCase()));

  const columns: DataTableColumn<PlatformAdmin>[] = [
    {
      id: "admin",
      header: "Admin",
      // Takes the remaining width and truncates long names/emails instead of widening the table.
      className: "w-full max-w-0",
      cell: (a) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-8 shrink-0">
            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">{initials(a.name)}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col">
            <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
              <span className="truncate">{a.name}</span>
              {isMe(a) && <StatusBadge tone="brand" dot={false}>You</StatusBadge>}
            </span>
            <span className="truncate text-xs text-muted-foreground">{a.email}</span>
          </div>
        </div>
      ),
    },
    { id: "status", header: "Status", className: "w-28", cell: (a) => <ActiveBadge active={a.active} /> },
    {
      id: "created",
      header: "Added",
      className: "hidden w-40 text-muted-foreground tabular-nums sm:table-cell",
      cell: (a) => <span title={formatDate(a.createdAt)}>{formatRelative(a.createdAt)}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Platform Admins"
        description="Startup-seeded platform administrators authorized to sign in to this console (read-only)."
        meta={page?.total != null && <span>{pluralize(page.total, "admin")}</span>}
        toolbar={
          <DataTableToolbar>
            <SearchInput value={params.search ?? ""} onChange={(search) => setParams({ search })} placeholder="Search name or email…" />
            <StatusFilter value={params.status ?? "all"} onChange={(status) => setParams({ status })} />
          </DataTableToolbar>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div ref={tableRef} className="flex min-h-0 flex-1 flex-col">
          <DataTable
            columns={columns}
            rows={page?.items}
            getRowId={(a) => a.id || a.email}
            isLoading={admins.isLoading}
            isFetching={admins.isFetching && !admins.isLoading}
            error={admins.error}
            onRetry={() => void admins.refetch()}
            empty={
              <EmptyState
                icon={ShieldUserIcon}
                title={hasFilters ? "No admins match" : "No admins"}
                description={hasFilters ? "Try a different search or status." : "Startup-seeded platform admins will appear here."}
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
    </>
  );
}
