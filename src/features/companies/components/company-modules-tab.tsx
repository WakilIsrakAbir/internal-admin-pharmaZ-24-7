"use client";

import { useState } from "react";
import Link from "next/link";
import { BoxesIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { StatusBadge } from "@/components/feedback/status-badge";
import { useModuleCatalog } from "@/features/modules/hooks";
import { groupByCategory, humanizeKey } from "@/features/modules/schemas";
import { cn } from "@/lib/utils";
import { useCompanyModules, useUpdateCompanyModules } from "../hooks";
import type { Company } from "../schemas";

/**
 * Every catalog module with a switch. Edits stay local until "Save changes", which replaces
 * the company's subscriptions: PUT /companies/{id}/modules { modules: [key] }.
 */
export function CompanyModulesTab({ company }: { company: Company }) {
  const catalog = useModuleCatalog();
  const assigned = useCompanyModules(company.id);
  const save = useUpdateCompanyModules(company.id);
  const [draft, setDraft] = useState<Set<string> | null>(null);

  if (catalog.isLoading || assigned.isLoading) {
    return (
      <Card>
        <CardContent className="flex flex-col gap-3 py-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </CardContent>
      </Card>
    );
  }
  if (catalog.isError || assigned.isError) {
    return (
      <Card>
        <ErrorState
          error={catalog.error ?? assigned.error}
          onRetry={() => {
            void catalog.refetch();
            void assigned.refetch();
          }}
        />
      </Card>
    );
  }

  const modules = catalog.data ?? [];
  const granted = new Set(assigned.data?.granted ?? []);
  const paused = new Set(assigned.data?.inactive ?? []);
  const catalogKeys = new Set(modules.map((m) => m.key));
  // Subscriptions the catalog doesn't list are kept, so saving never drops them silently.
  const unknownKeys = [...granted].filter((key) => !catalogKeys.has(key));

  const selected = draft ?? granted;
  const added = [...selected].filter((key) => !granted.has(key));
  const removed = [...granted].filter((key) => !selected.has(key));
  const dirty = added.length + removed.length > 0;

  function toggle(key: string, on: boolean) {
    const next = new Set(selected);
    if (on) next.add(key);
    else next.delete(key);
    setDraft(next);
  }

  if (modules.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={BoxesIcon}
          title="The module catalog is empty"
          description="There are no modules to assign yet."
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/modules">Open module catalog</Link>
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-20">
      {!company.active && (
        <Alert>
          <TriangleAlertIcon />
          <AlertDescription>
            This company is inactive: its users can&apos;t sign in. Module changes are saved but apply only after it is activated.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Modules</CardTitle>
          <CardDescription>
            {[...selected].filter((k) => catalogKeys.has(k)).length} of {modules.length} catalog modules enabled for {company.name}.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6 px-0">
          {groupByCategory(modules).map(([category, items]) => (
            <section key={category}>
              <h3 className="px-6 pb-2 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                {humanizeKey(category)}
              </h3>
              <ul className="divide-y border-y">
                {items.map((module) => {
                  const on = selected.has(module.key);
                  const changed = on !== granted.has(module.key);
                  const switchId = `module-${module.key}`;
                  return (
                    <li
                      key={module.key}
                      className={cn("flex items-center justify-between gap-6 px-6 py-3.5", changed && "bg-primary/5")}
                    >
                      <label htmlFor={switchId} className="flex min-w-0 cursor-pointer flex-col gap-0.5">
                        <span className="flex flex-wrap items-center gap-2 font-medium">
                          {module.label}
                          <span className="font-mono text-xs font-normal text-muted-foreground">{module.key}</span>
                          {paused.has(module.key) && !changed && <StatusBadge tone="warning">Paused</StatusBadge>}
                          {changed && <StatusBadge tone="brand">{on ? "Will enable" : "Will remove"}</StatusBadge>}
                        </span>
                        <span className="truncate text-sm text-muted-foreground">{module.description ?? "No description"}</span>
                      </label>
                      <Switch
                        id={switchId}
                        checked={on}
                        onCheckedChange={(value) => toggle(module.key, value)}
                        disabled={save.isPending}
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {unknownKeys.length > 0 && (
            <p className="px-6 text-xs text-muted-foreground">
              Also subscribed but not in the catalog (kept unchanged): {unknownKeys.join(", ")}
            </p>
          )}
        </CardContent>
      </Card>

      <div
        className={cn(
          "sticky bottom-4 z-10 flex items-center justify-between gap-4 rounded-xl border bg-popover px-4 py-3 shadow-lg transition-all",
          dirty ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0",
        )}
        aria-hidden={!dirty}
      >
        <p className="text-sm">
          <span className="font-medium">Unsaved changes:</span>{" "}
          <span className="text-success">+{added.length} enabled</span>,{" "}
          <span className="text-destructive">−{removed.length} removed</span>
        </p>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setDraft(null)} disabled={save.isPending}>
            Discard
          </Button>
          <Button disabled={save.isPending} onClick={() => save.mutate([...selected], { onSuccess: () => setDraft(null) })}>
            {save.isPending && <Spinner data-icon="inline-start" />}
            Save changes
          </Button>
        </div>
      </div>
    </div>
  );
}
