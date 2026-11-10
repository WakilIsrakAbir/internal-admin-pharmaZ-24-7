"use client";

import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { pluralize } from "@/lib/format";
import { useSetCompanyStatus } from "../hooks";

export interface CompanyStatusTarget {
  ids: string[];
  /** Display names, same order as ids. */
  names: string[];
  /** The status to apply. */
  active: boolean;
}

/** Confirms activating / deactivating one or many companies (PATCH /companies/status). */
export function CompanyStatusDialog({
  target,
  onOpenChange,
  onDone,
}: {
  target: CompanyStatusTarget | null;
  onOpenChange: (open: boolean) => void;
  onDone?: () => void;
}) {
  const mutation = useSetCompanyStatus();
  const count = target?.ids.length ?? 0;
  const single = count === 1;
  const subject = single ? (target?.names[0] ?? "this company") : pluralize(count, "company", "companies");
  const deactivating = target ? !target.active : false;

  return (
    <ConfirmDialog
      open={Boolean(target)}
      onOpenChange={onOpenChange}
      tone={deactivating ? "destructive" : "default"}
      title={`${deactivating ? "Deactivate" : "Activate"} ${subject}?`}
      description={
        deactivating ? (
          <p>
            Users of {single ? <strong className="text-foreground">{subject}</strong> : "these companies"} will lose
            access to PharmaZ247 until {single ? "it is" : "they are"} activated again. Their data is kept.
          </p>
        ) : (
          <p>
            {single ? <strong className="text-foreground">{subject}</strong> : "These companies"} will regain access to
            PharmaZ247 with {single ? "its" : "their"} current modules.
          </p>
        )
      }
      confirmText={deactivating ? (single ? target?.names[0] : "DEACTIVATE") : undefined}
      confirmLabel={deactivating ? "Deactivate" : "Activate"}
      isPending={mutation.isPending}
      onConfirm={async () => {
        if (!target) return;
        await mutation.mutateAsync({ ids: target.ids, active: target.active, label: subject });
        onDone?.();
      }}
    />
  );
}
