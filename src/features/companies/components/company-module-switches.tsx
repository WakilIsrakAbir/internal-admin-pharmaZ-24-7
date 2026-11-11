"use client";

import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { ErrorState } from "@/components/feedback/error-state";
import { useModuleCatalog } from "@/features/modules/hooks";
import { cn } from "@/lib/utils";
import { useCompanyModules, useSwitchCompanyModule } from "../hooks";
import { grantedKeyOf, nextModuleSet, resolveOnboardingModules, type ResolvedOnboardingModule } from "../onboarding-modules";
import type { Company } from "../schemas";

/**
 * The company's subscriptions to the 13 platform modules (the same list as onboarding). Turning a
 * module on applies at once; turning one off asks first, because the backend also removes it
 * from every branch and from users' permissions. Other keys the company holds are kept.
 */
export function CompanyModuleSwitches({ company }: { company: Company }) {
  const catalog = useModuleCatalog();
  const subscriptions = useCompanyModules(company.id);
  const mutation = useSwitchCompanyModule(company.id);
  const [confirmOff, setConfirmOff] = useState<ResolvedOnboardingModule | null>(null);

  if (catalog.isLoading || subscriptions.isLoading) {
    return (
      <div className="flex flex-col gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-11" />
        ))}
      </div>
    );
  }
  if (subscriptions.isError || catalog.isError) {
    return (
      <ErrorState
        error={subscriptions.error ?? catalog.error}
        onRetry={() => {
          void subscriptions.refetch();
          void catalog.refetch();
        }}
      />
    );
  }

  const granted = subscriptions.data?.granted ?? [];
  const paused = subscriptions.data?.inactive ?? [];
  const modules = resolveOnboardingModules(catalog.data);

  function apply(module: ResolvedOnboardingModule, on: boolean) {
    mutation.mutate({ modules: nextModuleSet(granted, module, on), label: module.label, on });
  }

  return (
    <>
      <ul className="-mx-1 flex flex-col divide-y">
        {modules.map((module) => {
          const heldKey = grantedKeyOf(module, granted);
          const on = Boolean(heldKey);
          const isPaused = on && paused.some((key) => key.toUpperCase() === heldKey!.toUpperCase());
          const offered = Boolean(module.serverKey) || on;
          const id = `company-module-${module.id}`;
          return (
            <li key={module.id} className={cn("flex items-center gap-3 px-1 py-3", !offered && "opacity-60")}>
              <span
                aria-hidden
                className={cn("size-2 shrink-0 rounded-full", !on ? "bg-border" : isPaused ? "bg-warning" : "bg-success")}
              />
              <label htmlFor={id} className={cn("flex min-w-0 flex-1 flex-col", offered && "cursor-pointer")}>
                <span className="flex items-center gap-2 text-sm font-medium">
                  {module.label}
                  {isPaused && <span className="text-xs font-normal text-warning">Paused by the company</span>}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {offered ? module.description : "Not offered by this server"}
                </span>
              </label>
              <Switch
                id={id}
                checked={on}
                disabled={!offered || mutation.isPending}
                onCheckedChange={(value) => (value ? apply(module, true) : setConfirmOff(module))}
              />
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={Boolean(confirmOff)}
        onOpenChange={(open) => !open && setConfirmOff(null)}
        tone="destructive"
        title={`Turn off ${confirmOff?.label ?? "this module"}?`}
        description={
          <p>
            Users of <strong className="text-foreground">{company.name}</strong> lose access to {confirmOff?.label} in every
            branch right away. Their data is kept, and you can turn it back on any time.
          </p>
        }
        confirmLabel="Turn off"
        onConfirm={() => {
          if (confirmOff) apply(confirmOff, false);
        }}
      />
    </>
  );
}

/** "6 of 13 on" for the card description. */
export function useModuleSummary(company: Company) {
  const catalog = useModuleCatalog();
  const subscriptions = useCompanyModules(company.id);
  if (!subscriptions.data) return null;
  const modules = resolveOnboardingModules(catalog.data);
  const on = modules.filter((m) => grantedKeyOf(m, subscriptions.data.granted)).length;
  return `${on} of ${modules.length} on`;
}
