"use client";

import { useState } from "react";
import { BoxesIcon, PackageIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { SearchInput } from "@/components/data-table/search-input";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { CardGridSkeleton } from "@/components/feedback/skeletons";
import { StatusBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { pluralize } from "@/lib/format";
import { useModuleCatalog } from "../hooks";
import { groupByCategory, humanizeKey } from "../schemas";

export function ModuleCatalogView() {
  const catalog = useModuleCatalog();
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const modules = (catalog.data ?? []).filter(
    (m) =>
      !term ||
      m.label.toLowerCase().includes(term) ||
      m.key.toLowerCase().includes(term) ||
      m.category.toLowerCase().includes(term) ||
      m.description?.toLowerCase().includes(term),
  );

  return (
    <>
      <PageHeader
        title="Module Catalog"
        description="Modules a company can subscribe to. Assign them from a company's Modules tab."
        meta={catalog.data && <span>{pluralize(catalog.data.length, "module")}</span>}
      />

      <div className="mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search modules…" />
      </div>

      {catalog.isLoading ? (
        <CardGridSkeleton count={8} />
      ) : catalog.isError ? (
        <Card>
          <ErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />
        </Card>
      ) : modules.length === 0 ? (
        <Card>
          <EmptyState
            icon={BoxesIcon}
            title={term ? "No matching modules" : "No modules yet"}
            description={term ? "Try a different search." : "The platform has no active modules."}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-8">
          {groupByCategory(modules).map(([category, items]) => (
            <section key={category} className="flex flex-col gap-3">
              <h2 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                {humanizeKey(category)} <span className="ml-1 tabular-nums">({items.length})</span>
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {items.map((module) => (
                  <Card key={module.key} className="gap-0 py-0">
                    <CardContent className="flex h-full flex-col gap-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <PackageIcon className="size-4.5" />
                        </span>
                        {!module.active && <StatusBadge tone="neutral">Inactive</StatusBadge>}
                      </div>
                      <div className="flex flex-col gap-1">
                        <h3 className="font-medium text-foreground">{module.label}</h3>
                        <p className="font-mono text-xs text-muted-foreground">{module.key}</p>
                      </div>
                      <p className="line-clamp-3 text-sm text-muted-foreground">
                        {module.description ?? "No description provided."}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
