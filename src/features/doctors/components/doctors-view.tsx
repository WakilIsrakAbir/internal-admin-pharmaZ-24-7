"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheckIcon,
  BuildingIcon,
  EllipsisIcon,
  PlusIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  ShieldOffIcon,
  SquareArrowOutUpRightIcon,
  StethoscopeIcon,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { DataTable, type DataTableColumn } from "@/components/data-table/data-table";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { SearchInput } from "@/components/data-table/search-input";
import { StatusFilter } from "@/components/data-table/status-filter";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { ActiveBadge, StatusBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { useFitRows } from "@/hooks/use-fit-rows";
import { useListParams } from "@/hooks/use-list-params";
import { formatDate, initials, pluralize } from "@/lib/format";
import { useDoctors, useUnverifyDoctor, useVerifyDoctor } from "../hooks";
import { UUID_RE, type DoctorProfile } from "../schemas";

type VerifiedFilter = "all" | "verified" | "unverified";

export function DoctorsView() {
  const router = useRouter();
  const [fitRows, tableRef] = useFitRows();
  const [params, setParams, sizeMode] = useListParams(fitRows);
  const [verifiedFilter, setVerifiedFilter] = useState<VerifiedFilter>("all");

  const doctors = useDoctors({
    page: params.page,
    size: params.size,
    search: params.search,
    verified: verifiedFilter,
    active: params.status ?? "all",
  });
  const verifyDoctor = useVerifyDoctor();
  const unverifyDoctor = useUnverifyDoctor();

  const [lookupOpen, setLookupOpen] = useState(false);
  const [manualId, setManualId] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);
  const [unverifyTarget, setUnverifyTarget] = useState<{ id: string; name: string } | null>(null);

  const page = doctors.data;
  const hasFilters =
    Boolean(params.search?.trim()) || verifiedFilter !== "all" || (params.status ?? "all") !== "all";

  function validateManualId(): string | null {
    const id = manualId.trim();
    if (!id) {
      setManualError("Enter a Doctor UUID.");
      return null;
    }
    if (!UUID_RE.test(id)) {
      setManualError("Enter a valid UUID (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).");
      return null;
    }
    setManualError(null);
    return id;
  }

  async function handleLookupVerify() {
    const id = validateManualId();
    if (!id) return;
    try {
      await verifyDoctor.mutateAsync(id);
      setLookupOpen(false);
      setManualId("");
      router.push(`/doctors/detail?id=${encodeURIComponent(id)}`);
    } catch {
      // Toast handled by hook
    }
  }

  function handleLookupChamber() {
    const id = validateManualId();
    if (!id) return;
    const match = page?.items.find((d) => d.doctorId === id);
    if (match && !match.verified) {
      setManualError("This doctor is unverified. Verify BMDC registration first.");
      return;
    }
    if (match && !match.active) {
      setManualError("This doctor account is inactive.");
      return;
    }
    setLookupOpen(false);
    setManualId("");
    router.push(`/doctors/chamber?id=${encodeURIComponent(id)}`);
  }

  function handleLookupUnverify() {
    const id = validateManualId();
    if (!id) return;
    const match = page?.items.find((d) => d.doctorId === id);
    setLookupOpen(false);
    setUnverifyTarget({ id, name: match?.fullName ?? id });
  }

  const columns: DataTableColumn<DoctorProfile>[] = [
    {
      id: "name",
      header: "Doctor",
      cell: (d) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-8 shrink-0">
            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
              {initials(d.fullName)}
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-foreground">{d.fullName}</span>
            <span className="truncate font-mono text-xs text-muted-foreground">
              {[d.bmdcRegNo ? `BMDC ${d.bmdcRegNo}` : null, d.displayCode ?? `${d.doctorId.slice(0, 8)}…`]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
        </div>
      ),
      className: "w-full max-w-0",
    },
    {
      id: "speciality",
      header: "Speciality",
      cell: (d) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-foreground">{d.primarySpeciality || "—"}</span>
          {d.attachedHospital && (
            <span className="truncate text-xs text-muted-foreground">{d.attachedHospital}</span>
          )}
        </div>
      ),
      className: "hidden md:table-cell",
    },
    {
      id: "contact",
      header: "Contact",
      cell: (d) => (
        <div className="flex min-w-0 flex-col">
          <span className="tabular-nums text-foreground">{d.phone || "—"}</span>
          {d.email && <span className="truncate text-xs text-muted-foreground">{d.email}</span>}
        </div>
      ),
      className: "hidden lg:table-cell",
    },
    {
      id: "verified",
      header: "BMDC",
      cell: (d) => (
        <StatusBadge tone={d.verified ? "success" : "warning"}>
          {d.verified ? "Verified" : "Unverified"}
        </StatusBadge>
      ),
      className: "w-32",
    },
    {
      id: "active",
      header: "Account",
      cell: (d) => <ActiveBadge active={d.active} />,
      className: "hidden w-28 sm:table-cell",
    },
    {
      id: "created",
      header: "Registered",
      cell: (d) => formatDate(d.createdAt ?? d.updatedAt),
      className: "hidden w-32 text-muted-foreground tabular-nums xl:table-cell",
    },
  ];

  return (
    <>
      <PageHeader
        title="Doctors"
        description="Doctors registered on the PharmaZ247 platform: onboarding, BMDC verification and independent chambers."
        meta={page?.total != null && <span>{pluralize(page.total, "doctor", "doctors")}</span>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => void doctors.refetch()} disabled={doctors.isFetching}>
              <RotateCcwIcon data-icon="inline-start" className={doctors.isFetching ? "animate-spin" : undefined} />
              Refresh
            </Button>
            <Button variant="outline" asChild>
              <Link href="/doctor-verification">
                <BadgeCheckIcon data-icon="inline-start" />
                Verification queue
              </Link>
            </Button>
            <Button variant="outline" onClick={() => setLookupOpen(true)}>
              <ShieldCheckIcon data-icon="inline-start" />
              Act on UUID
            </Button>
            <Button asChild>
              <Link href="/doctors/new">
                <PlusIcon data-icon="inline-start" />
                Onboard doctor
              </Link>
            </Button>
          </div>
        }
        toolbar={
          <DataTableToolbar>
            <SearchInput
              value={params.search ?? ""}
              onChange={(search) => setParams({ search })}
              placeholder="Search name, BMDC reg. no. or hospital…"
            />
            <Select
              value={verifiedFilter}
              onValueChange={(next) => {
                setVerifiedFilter(next as VerifiedFilter);
                setParams({ page: 1 });
              }}
            >
              <SelectTrigger className="w-40 bg-background" aria-label="Filter by BMDC verification">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All verification</SelectItem>
                <SelectItem value="verified">BMDC Verified</SelectItem>
                <SelectItem value="unverified">Unverified</SelectItem>
              </SelectContent>
            </Select>
            <StatusFilter value={params.status ?? "all"} onChange={(status) => setParams({ status })} />
          </DataTableToolbar>
        }
      />

      <div className="flex flex-col gap-3">
        <div ref={tableRef}>
          <DataTable
            columns={columns}
            rows={page?.items}
            getRowId={(d) => d.doctorId}
            isLoading={doctors.isLoading}
            isFetching={doctors.isFetching && !doctors.isLoading}
            error={doctors.error}
            onRetry={() => void doctors.refetch()}
            empty={
              <EmptyState
                icon={StethoscopeIcon}
                title={hasFilters ? "No doctors match" : "No doctors yet"}
                description={
                  hasFilters
                    ? "Try a different search, verification status, or account status."
                    : "Onboard the first doctor on the platform."
                }
                action={
                  hasFilters ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setVerifiedFilter("all");
                        setParams({ search: "", status: "all", page: 1 });
                      }}
                    >
                      Clear filters
                    </Button>
                  ) : (
                    <Button asChild size="sm">
                      <Link href="/doctors/new">
                        <PlusIcon data-icon="inline-start" />
                        Onboard doctor
                      </Link>
                    </Button>
                  )
                }
              />
            }
            onRowClick={(d) => router.push(`/doctors/detail?id=${encodeURIComponent(d.doctorId)}`)}
            rowActions={(d) => (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${d.fullName}`}>
                    <EllipsisIcon />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem asChild>
                    <Link href={`/doctors/detail?id=${encodeURIComponent(d.doctorId)}`}>
                      <SquareArrowOutUpRightIcon /> Open
                    </Link>
                  </DropdownMenuItem>
                  {d.verified && d.active && (
                    <DropdownMenuItem asChild>
                      <Link href={`/doctors/chamber?id=${encodeURIComponent(d.doctorId)}`}>
                        <BuildingIcon /> Add chamber
                      </Link>
                    </DropdownMenuItem>
                  )}
                  {!d.verified ? (
                    <DropdownMenuItem onSelect={() => void verifyDoctor.mutateAsync(d.doctorId).catch(() => {})}>
                      <ShieldCheckIcon /> Verify BMDC
                    </DropdownMenuItem>
                  ) : (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => setUnverifyTarget({ id: d.doctorId, name: d.fullName })}
                      >
                        <ShieldOffIcon /> Withdraw verification
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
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

      <Dialog open={lookupOpen} onOpenChange={setLookupOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Act on a Doctor UUID</DialogTitle>
            <DialogDescription>
              Enter a Doctor UUID directly to verify BMDC registration, withdraw verification, or create an independent chamber.
            </DialogDescription>
          </DialogHeader>
          <Field data-invalid={Boolean(manualError)}>
            <FieldLabel htmlFor="lookup-doctor-uuid">Doctor UUID</FieldLabel>
            <Input
              id="lookup-doctor-uuid"
              value={manualId}
              onChange={(e) => {
                setManualId(e.target.value);
                if (manualError) setManualError(null);
              }}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              className="font-mono text-xs"
              aria-invalid={Boolean(manualError)}
            />
            <FieldDescription>Independent chambers can only be created for verified, active doctors.</FieldDescription>
            {manualError && <FieldError errors={[{ message: manualError }]} />}
          </Field>
          <DialogFooter className="flex-wrap gap-2 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              className="text-destructive"
              disabled={verifyDoctor.isPending || unverifyDoctor.isPending}
              onClick={handleLookupUnverify}
            >
              <ShieldOffIcon data-icon="inline-start" />
              Unverify
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={handleLookupChamber}>
                <BuildingIcon data-icon="inline-start" />
                Create chamber
              </Button>
              <Button type="button" disabled={verifyDoctor.isPending} onClick={() => void handleLookupVerify()}>
                {verifyDoctor.isPending ? <Spinner data-icon="inline-start" /> : <ShieldCheckIcon data-icon="inline-start" />}
                Verify BMDC
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
