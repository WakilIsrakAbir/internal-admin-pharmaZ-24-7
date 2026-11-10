"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2Icon, EllipsisIcon, PlusIcon, PowerIcon, PowerOffIcon, SquareArrowOutUpRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DataTable, type DataTableColumn } from "@/components/data-table/data-table";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { SearchInput } from "@/components/data-table/search-input";
import { StatusFilter } from "@/components/data-table/status-filter";
import { EmptyState } from "@/components/feedback/empty-state";
import { ActiveBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { useListParams } from "@/hooks/use-list-params";
import { formatDate, formatNumber, pluralize } from "@/lib/format";
import { useCompanies } from "../hooks";
import type { Company } from "../schemas";
import { CompanyStatusDialog, type CompanyStatusTarget } from "./company-status-dialog";
import { DgdaBadge } from "./dgda-badge";

export function CompaniesListView() {
  const router = useRouter();
  const [params, setParams] = useListParams();
  const companies = useCompanies(params);
  const [selected, setSelected] = useState<Map<string, string>>(new Map());
  const [statusTarget, setStatusTarget] = useState<CompanyStatusTarget | null>(null);

  const page = companies.data;
  const rows = page?.items;
  const hasFilters = Boolean(params.search) || params.status !== "all";

  function changeStatus(company: Company) {
    setStatusTarget({ ids: [company.id], names: [company.name], active: !company.active });
  }

  function bulkStatus(active: boolean) {
    setStatusTarget({ ids: [...selected.keys()], names: [...selected.values()], active });
  }

  const columns: DataTableColumn<Company>[] = [
    {
      id: "name",
      header: "Company",
      cell: (c) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-foreground">{c.name}</span>
          <span className="truncate font-mono text-xs text-muted-foreground">{c.tenantCode ?? "—"}</span>
        </div>
      ),
      className: "min-w-56",
    },
    {
      id: "superAdmin",
      header: "Super admin",
      cell: (c) =>
        c.superAdmin ? (
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-foreground">{c.superAdmin.name || "—"}</span>
            {c.superAdmin.phone && <span className="text-xs text-muted-foreground tabular-nums">{c.superAdmin.phone}</span>}
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    { id: "dgda", header: "DGDA licence", cell: (c) => <DgdaBadge license={c.dgda} />, className: "w-40" },
    {
      id: "modules",
      header: "Modules",
      cell: (c) => formatNumber(c.modules.length),
      className: "w-24 tabular-nums",
    },
    { id: "status", header: "Status", cell: (c) => <ActiveBadge active={c.active} />, className: "w-28" },
    {
      id: "created",
      header: "Onboarded",
      cell: (c) => formatDate(c.createdAt),
      className: "w-32 text-muted-foreground tabular-nums",
    },
  ];

  return (
    <>
      <PageHeader
        title="Companies"
        description="Tenant companies on the PharmaZ247 platform: their status, profile and modules."
        meta={page?.total != null && <span>{pluralize(page.total, "company", "companies")}</span>}
        actions={
          <Button asChild>
            <Link href="/companies/new">
              <PlusIcon data-icon="inline-start" />
              Onboard company
            </Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-3">
        <DataTableToolbar
          actions={
            selected.size > 0 && (
              <>
                <span className="text-xs text-muted-foreground">{selected.size} selected</span>
                <Button variant="outline" size="sm" onClick={() => bulkStatus(true)}>
                  <PowerIcon data-icon="inline-start" />
                  Activate
                </Button>
                <Button variant="outline" size="sm" className="text-destructive" onClick={() => bulkStatus(false)}>
                  <PowerOffIcon data-icon="inline-start" />
                  Deactivate
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setSelected(new Map())}>
                  Clear
                </Button>
              </>
            )
          }
        >
          <SearchInput
            value={params.search ?? ""}
            onChange={(search) => setParams({ search })}
            placeholder="Search name or tenant code…"
          />
          <StatusFilter value={params.status ?? "all"} onChange={(status) => setParams({ status })} />
        </DataTableToolbar>

        <DataTable
          columns={columns}
          rows={rows}
          getRowId={(c) => c.id}
          isLoading={companies.isLoading}
          isFetching={companies.isFetching && !companies.isLoading}
          error={companies.error}
          onRetry={() => void companies.refetch()}
          onRowClick={(c) => router.push(`/companies/detail?id=${encodeURIComponent(c.id)}`)}
          selection={{
            selected: new Set(selected.keys()),
            onChange: (ids) => {
              const next = new Map<string, string>();
              for (const id of ids) {
                next.set(id, selected.get(id) ?? rows?.find((r) => r.id === id)?.name ?? id);
              }
              setSelected(next);
            },
          }}
          rowActions={(c) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${c.name}`}>
                  <EllipsisIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem asChild>
                  <Link href={`/companies/detail?id=${encodeURIComponent(c.id)}`}>
                    <SquareArrowOutUpRightIcon /> Open
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={`/companies/detail?id=${encodeURIComponent(c.id)}&tab=modules`}>
                    <Building2Icon /> Manage modules
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant={c.active ? "destructive" : "default"} onSelect={() => changeStatus(c)}>
                  {c.active ? <PowerOffIcon /> : <PowerIcon />}
                  {c.active ? "Deactivate" : "Activate"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          empty={
            <EmptyState
              icon={Building2Icon}
              title={hasFilters ? "No companies match" : "No companies yet"}
              description={hasFilters ? "Try a different search or status." : "Onboard the first tenant company to get started."}
              action={
                hasFilters ? (
                  <Button variant="outline" size="sm" onClick={() => setParams({ search: "", status: "all" })}>
                    Clear filters
                  </Button>
                ) : (
                  <Button asChild size="sm">
                    <Link href="/companies/new">
                      <PlusIcon data-icon="inline-start" />
                      Onboard company
                    </Link>
                  </Button>
                )
              }
            />
          }
          footer={
            page && (
              <DataTablePagination
                page={page}
                onPageChange={(p) => setParams({ page: p })}
                onSizeChange={(size) => setParams({ size })}
              />
            )
          }
        />
      </div>

      <CompanyStatusDialog
        target={statusTarget}
        onOpenChange={(open) => !open && setStatusTarget(null)}
        onDone={() => setSelected(new Map())}
      />
    </>
  );
}
