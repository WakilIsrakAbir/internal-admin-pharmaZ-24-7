"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BuildingIcon,
  EllipsisIcon,
  PlusIcon,
  ShieldCheckIcon,
  ShieldOffIcon,
  SquareArrowOutUpRightIcon,
  StethoscopeIcon,
  Trash2Icon,
} from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/data-table/data-table";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { SearchInput } from "@/components/data-table/search-input";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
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
import { useFitRows } from "@/hooks/use-fit-rows";
import { useListParams } from "@/hooks/use-list-params";
import { formatDate, formatNumber, pluralize } from "@/lib/format";
import type { Page } from "@/types/api";
import { useDoctorsStore, type TrackedDoctor } from "../doctors-store";
import { useUnverifyDoctor, useVerifyDoctor } from "../hooks";
import { UUID_RE } from "../schemas";

export function DoctorsView() {
  const router = useRouter();
  const [fitRows, tableRef] = useFitRows();
  const [params, setParams, sizeMode] = useListParams(fitRows);

  const doctors = useDoctorsStore((state) => state.doctors);
  const removeDoctor = useDoctorsStore((state) => state.remove);
  const verifyDoctor = useVerifyDoctor();
  const unverifyDoctor = useUnverifyDoctor();

  const [lookupOpen, setLookupOpen] = useState(false);
  const [manualId, setManualId] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);
  const [unverifyTarget, setUnverifyTarget] = useState<{ id: string; name: string } | null>(null);

  const term = (params.search ?? "").trim().toLowerCase();
  const status = params.status ?? "all";
  const filtered = doctors.filter((d) => {
    if (status === "active" && !d.verified) return false;
    if (status === "inactive" && d.verified) return false;
    if (!term) return true;
    return [d.fullName, d.bmdcRegNo, d.primarySpeciality, d.attachedHospital, d.phone, d.email, d.doctorId, d.displayCode]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(term));
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / params.size));
  const currentPage = Math.min(params.page, totalPages);
  const start = (currentPage - 1) * params.size;
  const page: Page<TrackedDoctor> = {
    items: filtered.slice(start, start + params.size),
    page: currentPage,
    size: params.size,
    total,
    totalPages,
    serverPaginated: false,
  };
  const hasFilters = Boolean(term) || status !== "all";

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
    const match = doctors.find((d) => d.doctorId === id);
    if (match && !match.verified) {
      setManualError("This doctor is unverified. Verify BMDC registration first.");
      return;
    }
    setLookupOpen(false);
    setManualId("");
    router.push(`/doctors/chamber?id=${encodeURIComponent(id)}`);
  }

  function handleLookupUnverify() {
    const id = validateManualId();
    if (!id) return;
    const match = doctors.find((d) => d.doctorId === id);
    setLookupOpen(false);
    setUnverifyTarget({ id, name: match?.fullName ?? id });
  }

  const columns: DataTableColumn<TrackedDoctor>[] = [
    {
      id: "name",
      header: "Doctor",
      cell: (d) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-foreground">{d.fullName}</span>
          <span className="truncate font-mono text-xs text-muted-foreground">
            {[d.bmdcRegNo ? `BMDC ${d.bmdcRegNo}` : null, d.displayCode ?? `${d.doctorId.slice(0, 8)}…`].filter(Boolean).join(" · ")}
          </span>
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
          {d.attachedHospital && <span className="truncate text-xs text-muted-foreground">{d.attachedHospital}</span>}
        </div>
      ),
      className: "hidden md:table-cell",
    },
    {
      id: "contact",
      header: "Contact",
      cell: (d) => (
        <div className="flex min-w-0 flex-col">
          <span className="text-foreground tabular-nums">{d.phone || "—"}</span>
          {d.email && <span className="truncate text-xs text-muted-foreground">{d.email}</span>}
        </div>
      ),
      className: "hidden lg:table-cell",
    },
    {
      id: "chambers",
      header: "Chambers",
      cell: (d) => formatNumber(d.chambers.length),
      className: "hidden w-24 tabular-nums xl:table-cell",
    },
    {
      id: "status",
      header: "BMDC",
      cell: (d) => (
        <StatusBadge tone={d.verified ? "success" : "warning"}>{d.verified ? "Verified" : "Unverified"}</StatusBadge>
      ),
      className: "w-32",
    },
    {
      id: "updated",
      header: "Updated",
      cell: (d) => formatDate(d.updatedAt),
      className: "hidden w-32 text-muted-foreground tabular-nums sm:table-cell",
    },
  ];

  return (
    <>
      <PageHeader
        title="Doctors"
        description="Doctors onboarded or verified on this PC: their BMDC verification, profile and chambers."
        meta={doctors.length > 0 && <span>{pluralize(page.total ?? 0, "doctor", "doctors")}</span>}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setLookupOpen(true)}>
              <ShieldCheckIcon data-icon="inline-start" />
              Act on Doctor ID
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
              placeholder="Search name, BMDC or code…"
            />
            <Select value={status} onValueChange={(next) => setParams({ status: next as typeof status })}>
              <SelectTrigger className="w-36 bg-background" aria-label="Filter by BMDC status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Verified</SelectItem>
                <SelectItem value="inactive">Unverified</SelectItem>
              </SelectContent>
            </Select>
          </DataTableToolbar>
        }
      />

      <div className="flex flex-col gap-3">
        <div ref={tableRef}>
          <DataTable
            columns={columns}
            rows={page.items}
            getRowId={(d) => d.doctorId}
            empty={
              <EmptyState
                icon={StethoscopeIcon}
                title={hasFilters ? "No doctors match" : "No doctors yet"}
                description={
                  hasFilters
                    ? "Try a different search or verification status."
                    : "Onboard the first doctor or act on an existing Doctor UUID."
                }
                action={
                  hasFilters ? (
                    <Button variant="outline" size="sm" onClick={() => setParams({ search: "", status: "all" })}>
                      Clear filters
                    </Button>
                  ) : (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <Button asChild size="sm">
                        <Link href="/doctors/new">
                          <PlusIcon data-icon="inline-start" />
                          Onboard doctor
                        </Link>
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setLookupOpen(true)}>
                        Act on Doctor ID
                      </Button>
                    </div>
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
                  {d.verified ? (
                    <DropdownMenuItem asChild>
                      <Link href={`/doctors/chamber?id=${encodeURIComponent(d.doctorId)}`}>
                        <BuildingIcon /> Add chamber
                      </Link>
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem onSelect={() => void verifyDoctor.mutateAsync(d.doctorId).catch(() => {})}>
                      <ShieldCheckIcon /> Verify BMDC
                    </DropdownMenuItem>
                  )}
                  {d.verified && (
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => setUnverifyTarget({ id: d.doctorId, name: d.fullName })}
                    >
                      <ShieldOffIcon /> Withdraw verification
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => removeDoctor(d.doctorId)}>
                    <Trash2Icon /> Remove from this PC
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            footer={
              doctors.length > 0 && (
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
              No server doctor-list API exists yet. Enter a Doctor UUID to verify BMDC, withdraw verification, or create an independent chamber.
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
        onConfirm={async () => {
          if (unverifyTarget) await unverifyDoctor.mutateAsync(unverifyTarget.id);
        }}
      />
    </>
  );
}
