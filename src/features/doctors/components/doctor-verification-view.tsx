"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheckIcon,
  BuildingIcon,
  ExternalLinkIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  ShieldOffIcon,
  StethoscopeIcon,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/data-table/data-table";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { SearchInput } from "@/components/data-table/search-input";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { ActiveBadge, StatusBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { Spinner } from "@/components/ui/spinner";
import { useFitRows } from "@/hooks/use-fit-rows";
import { useListParams } from "@/hooks/use-list-params";
import { formatDate, formatRelative, initials, pluralize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDoctors, useUnverifyDoctor, useVerifyDoctor } from "../hooks";
import type { DoctorProfile } from "../schemas";

type QueueTab = "unverified" | "verified" | "all";

const TABS: { value: QueueTab; label: string }[] = [
  { value: "unverified", label: "Pending verification" },
  { value: "verified", label: "Verified" },
  { value: "all", label: "All doctors" },
];

export function DoctorVerificationView() {
  const router = useRouter();
  const [fitRows, tableRef] = useFitRows();
  const [params, setParams, sizeMode] = useListParams(fitRows);
  const [tab, setTab] = useState<QueueTab>("unverified");
  const [unverifyTarget, setUnverifyTarget] = useState<{ id: string; name: string } | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const doctors = useDoctors({
    page: params.page,
    size: params.size,
    search: params.search,
    verified: tab,
    active: "all",
  });
  const verifyDoctor = useVerifyDoctor();
  const unverifyDoctor = useUnverifyDoctor();

  const data = doctors.data;
  const busy = verifyDoctor.isPending || unverifyDoctor.isPending;

  async function handleVerify(id: string) {
    setPendingId(id);
    try {
      await verifyDoctor.mutateAsync(id);
    } catch {
      // Toast handled by hook
    } finally {
      setPendingId(null);
    }
  }

  const columns: DataTableColumn<DoctorProfile>[] = [
    {
      id: "doctor",
      header: "Doctor",
      className: "w-full max-w-0",
      cell: (d) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-8 shrink-0">
            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
              {initials(d.fullName)}
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-foreground">{d.fullName}</span>
            <span className="truncate text-xs text-muted-foreground">
              {[d.degrees || d.designation || d.primarySpeciality, d.displayCode]
                .filter(Boolean)
                .join(" · ") || "—"}
            </span>
          </div>
        </div>
      ),
    },
    {
      id: "bmdc",
      header: "BMDC Reg. No.",
      className: "w-36 whitespace-nowrap",
      cell: (d) =>
        d.bmdcRegNo ? (
          <span className="inline-flex rounded-md border bg-muted/50 px-2 py-0.5 font-mono text-xs font-medium text-foreground">
            {d.bmdcRegNo}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "hospital",
      header: "Speciality & Hospital",
      className: "hidden md:table-cell",
      cell: (d) => (
        <div className="flex min-w-0 max-w-52 flex-col">
          <span className="truncate text-foreground">{d.primarySpeciality || "—"}</span>
          {d.attachedHospital && <span className="truncate text-xs text-muted-foreground">{d.attachedHospital}</span>}
        </div>
      ),
    },
    {
      id: "contact",
      header: "Contact",
      className: "hidden lg:table-cell",
      cell: (d) => (
        <div className="flex min-w-0 flex-col">
          <span className="tabular-nums text-foreground">{d.phone || "—"}</span>
          {d.email && <span className="truncate text-xs text-muted-foreground">{d.email}</span>}
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      className: "w-44 whitespace-nowrap",
      cell: (d) => (
        <div className="flex items-center gap-1.5">
          <StatusBadge tone={d.verified ? "success" : "warning"}>
            {d.verified ? "Verified" : "Pending"}
          </StatusBadge>
          {!d.active && <ActiveBadge active={false} />}
        </div>
      ),
    },
    {
      id: "registered",
      header: "Registered",
      className: "hidden w-32 text-muted-foreground tabular-nums xl:table-cell",
      cell: (d) => {
        const ts = d.createdAt ?? d.updatedAt;
        return <span title={formatDate(ts)}>{formatRelative(ts)}</span>;
      },
    },
  ];

  return (
    <>
      <PageHeader
        title="Doctor Verification"
        description="Review doctor BMDC registrations from the live platform registry and verify accounts for independent practice."
        meta={data?.total != null && <span>{pluralize(data.total, "doctor", "doctors")}</span>}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => void doctors.refetch()} disabled={doctors.isFetching}>
              <RotateCcwIcon data-icon="inline-start" className={doctors.isFetching ? "animate-spin" : undefined} />
              Refresh
            </Button>
            <Button asChild variant="outline">
              <Link href="/doctors">
                <StethoscopeIcon data-icon="inline-start" />
                All doctors
              </Link>
            </Button>
          </div>
        }
        toolbar={
          <DataTableToolbar>
            <div className="inline-flex rounded-lg border bg-muted/40 p-0.5" role="tablist" aria-label="Verification queue">
              {TABS.map((item) => {
                const selected = tab === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => {
                      setTab(item.value);
                      setParams({ page: 1 });
                    }}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                      selected ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <SearchInput
              value={params.search ?? ""}
              onChange={(search) => setParams({ search })}
              placeholder="Search name, BMDC reg. no. or hospital…"
            />
          </DataTableToolbar>
        }
      />

      <div className="flex flex-col gap-3">
        <div ref={tableRef}>
          <DataTable
            columns={columns}
            rows={data?.items}
            getRowId={(d) => d.doctorId}
            isLoading={doctors.isLoading}
            isFetching={doctors.isFetching && !doctors.isLoading}
            error={doctors.error}
            onRetry={() => void doctors.refetch()}
            onRowClick={(d) => router.push(`/doctors/detail?id=${encodeURIComponent(d.doctorId)}`)}
            rowActions={(d) => (
              <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                {!d.verified ? (
                  <Button
                    size="xs"
                    disabled={busy}
                    onClick={() => void handleVerify(d.doctorId)}
                  >
                    {verifyDoctor.isPending && pendingId === d.doctorId ? (
                      <Spinner data-icon="inline-start" />
                    ) : (
                      <ShieldCheckIcon data-icon="inline-start" />
                    )}
                    Verify BMDC
                  </Button>
                ) : (
                  <>
                    {d.active && (
                      <Button asChild size="xs" variant="outline">
                        <Link href={`/doctors/chamber?id=${encodeURIComponent(d.doctorId)}`}>
                          <BuildingIcon data-icon="inline-start" />
                          Chamber
                        </Link>
                      </Button>
                    )}
                    <Button
                      size="xs"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      disabled={busy}
                      onClick={() => setUnverifyTarget({ id: d.doctorId, name: d.fullName })}
                    >
                      <ShieldOffIcon data-icon="inline-start" />
                      Withdraw
                    </Button>
                  </>
                )}
                <Button asChild size="icon-xs" variant="ghost" aria-label={`Open ${d.fullName}`}>
                  <Link href={`/doctors/detail?id=${encodeURIComponent(d.doctorId)}`}>
                    <ExternalLinkIcon />
                  </Link>
                </Button>
              </div>
            )}
            empty={
              <EmptyState
                icon={BadgeCheckIcon}
                title={
                  params.search
                    ? "No doctors match"
                    : tab === "unverified"
                      ? "No pending verifications"
                      : "No doctors found"
                }
                description={
                  params.search
                    ? "Try a different doctor name, BMDC registration number, or hospital."
                    : tab === "unverified"
                      ? "Every doctor in the registry is currently BMDC verified."
                      : "Doctors appear here once onboarded."
                }
                action={
                  params.search ? (
                    <Button variant="outline" size="sm" onClick={() => setParams({ search: "" })}>
                      Clear search
                    </Button>
                  ) : undefined
                }
              />
            }
            footer={
              data && (
                <DataTablePagination
                  page={data}
                  sizeMode={sizeMode}
                  onPageChange={(p) => setParams({ page: p })}
                  onSizeChange={(size) => setParams({ size })}
                />
              )
            }
          />
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(unverifyTarget)}
        onOpenChange={(open) => !open && setUnverifyTarget(null)}
        tone="destructive"
        title={`Withdraw BMDC verification for ${unverifyTarget?.name ?? "this doctor"}?`}
        description="The doctor will become unverified, hidden from booking eligibility, and blocked from new chamber creation until verified again."
        confirmLabel="Withdraw verification"
        isPending={unverifyDoctor.isPending}
        onConfirm={async () => {
          if (unverifyTarget) await unverifyDoctor.mutateAsync(unverifyTarget.id);
        }}
      />
    </>
  );
}
