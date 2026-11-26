"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BuildingIcon,
  CheckIcon,
  HistoryIcon,
  PlusIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  ShieldOffIcon,
  StethoscopeIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Copyable, DetailCard, Fact, Facts } from "@/components/data-display/detail-card";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { ActiveBadge, StatusBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { formatBdDateTimeLong, formatDate, formatNumber, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDoctorsStore, type TrackedDoctor } from "../doctors-store";
import { useDoctorById, useUnverifyDoctor, useVerifyDoctor } from "../hooks";
import { UUID_RE, type DoctorProfile } from "../schemas";

const BACK = { href: "/doctors", label: "Doctors" };

const mailLink = (address?: string) =>
  address ? (
    <a href={`mailto:${address}`} className="text-primary hover:underline">
      {address}
    </a>
  ) : undefined;

function mergeDoctorData(
  remote: DoctorProfile | null | undefined,
  local: TrackedDoctor | undefined,
): (TrackedDoctor & Partial<DoctorProfile>) | null {
  if (!remote && !local) return null;
  if (!remote) return local!;
  return {
    doctorId: remote.doctorId,
    accountId: remote.accountId ?? local?.accountId,
    displayCode: remote.displayCode ?? local?.displayCode,
    fullName: remote.fullName || local?.fullName || "Doctor",
    bmdcRegNo: remote.bmdcRegNo ?? local?.bmdcRegNo,
    primarySpeciality: remote.primarySpeciality ?? local?.primarySpeciality,
    additionalSpecialities:
      remote.additionalSpecialities.length > 0 ? remote.additionalSpecialities : (local?.additionalSpecialities ?? []),
    designation: remote.designation,
    formerPosition: remote.formerPosition,
    degrees: remote.degrees,
    qualifications: remote.qualifications,
    attachedHospital: remote.attachedHospital ?? local?.attachedHospital,
    phone: remote.phone ?? local?.phone,
    email: remote.email ?? local?.email,
    address: remote.address,
    notes: remote.notes,
    photoUrl: remote.photoUrl ?? local?.photoUrl,
    experienceYears: remote.experienceYears,
    feeFirstVisit: remote.feeFirstVisit,
    feeSecondVisit: remote.feeSecondVisit,
    feeReportView: remote.feeReportView,
    feeAfterOneMonth: remote.feeAfterOneMonth,
    verified: remote.verified,
    active: remote.active,
    chambers: local?.chambers.length ? local.chambers : remote.chambers,
    createdAt: remote.createdAt,
    updatedAt: remote.updatedAt ?? local?.updatedAt ?? new Date().toISOString(),
  };
}

export function DoctorDetailView() {
  const id = useSearchParams().get("id")?.trim() ?? "";
  const local = useDoctorsStore((state) => state.doctors.find((d) => d.doctorId === id));
  const remote = useDoctorById(id || null);
  const verifyDoctor = useVerifyDoctor();

  if (!id || !UUID_RE.test(id)) {
    return (
      <EmptyState
        icon={StethoscopeIcon}
        title="No doctor selected"
        description="Open a doctor from the list or onboard a new one."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/doctors">Go to doctors</Link>
          </Button>
        }
      />
    );
  }

  if (remote.isLoading && !local) {
    return (
      <>
        <PageHeader back={BACK} title={<Skeleton className="h-7 w-64" />} meta={<Skeleton className="h-4 w-72" />} />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
      </>
    );
  }

  if (remote.isError && !local) {
    return (
      <>
        <PageHeader back={BACK} title="Doctor" meta={<span className="font-mono">{id}</span>} />
        <Card>
          <ErrorState error={remote.error} onRetry={() => void remote.refetch()} />
        </Card>
      </>
    );
  }

  const merged = mergeDoctorData(remote.data, local);
  if (!merged) {
    return (
      <>
        <PageHeader back={BACK} title="Doctor" meta={<span className="font-mono">{id}</span>} />
        <EmptyState
          icon={StethoscopeIcon}
          title="Doctor not found in the platform list"
          description="Verify the UUID directly or return to the Doctors directory."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button size="sm" disabled={verifyDoctor.isPending} onClick={() => void verifyDoctor.mutateAsync(id).catch(() => {})}>
                {verifyDoctor.isPending ? <Spinner data-icon="inline-start" /> : <ShieldCheckIcon data-icon="inline-start" />}
                Verify BMDC
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href={`/doctors/chamber?id=${encodeURIComponent(id)}`}>
                  <BuildingIcon data-icon="inline-start" />
                  Create chamber
                </Link>
              </Button>
            </div>
          }
        />
      </>
    );
  }

  return <DoctorDetail doctor={merged} />;
}

function DoctorDetail({ doctor: d }: { doctor: TrackedDoctor & Partial<DoctorProfile> }) {
  const verifyDoctor = useVerifyDoctor();
  const unverifyDoctor = useUnverifyDoctor();
  const [confirmUnverify, setConfirmUnverify] = useState(false);

  const busy = verifyDoctor.isPending || unverifyDoctor.isPending;

  function onToggleVerify(next: boolean) {
    if (next) void verifyDoctor.mutateAsync(d.doctorId).catch(() => {});
    else setConfirmUnverify(true);
  }

  const timeline = [
    {
      title: "Doctor account created",
      detail: [d.displayCode, d.doctorId].filter(Boolean).join(" · "),
      done: true,
    },
    {
      title: "BMDC registration verified",
      detail: d.verified ? "Verified — eligible for chambers and bookings" : "Pending — click Verify BMDC to unlock chambers",
      done: d.verified,
    },
    {
      title: "Independent chambers",
      detail:
        d.chambers.length > 0
          ? `${d.chambers.length} chamber${d.chambers.length === 1 ? "" : "s"} created in this session/PC`
          : d.verified
            ? "Ready to create an independent chamber"
            : "Requires BMDC verification first",
      done: d.chambers.length > 0,
    },
  ];

  return (
    <>
      <PageHeader
        back={BACK}
        leading={
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-lg font-semibold text-primary-foreground">
            {initials(d.fullName)}
          </span>
        }
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {d.fullName}
            <StatusBadge tone={d.verified ? "success" : "warning"}>{d.verified ? "Verified" : "Unverified"}</StatusBadge>
            <ActiveBadge active={d.active} />
          </span>
        }
        meta={
          <>
            {d.bmdcRegNo && <span className="font-mono">BMDC {d.bmdcRegNo}</span>}
            {d.displayCode && (
              <>
                <span aria-hidden>·</span>
                <span className="font-mono">{d.displayCode}</span>
              </>
            )}
            {(d.createdAt || d.updatedAt) && (
              <>
                <span aria-hidden>·</span>
                <span>Updated {formatDate(d.updatedAt ?? d.createdAt)}</span>
              </>
            )}
          </>
        }
        actions={
          d.verified && d.active ? (
            <>
              <Button asChild>
                <Link href={`/doctors/chamber?id=${encodeURIComponent(d.doctorId)}`}>
                  <PlusIcon data-icon="inline-start" />
                  Add chamber
                </Link>
              </Button>
              <Button
                variant="outline"
                className="text-destructive hover:text-destructive"
                disabled={busy}
                onClick={() => setConfirmUnverify(true)}
              >
                <ShieldOffIcon data-icon="inline-start" />
                Withdraw verification
              </Button>
            </>
          ) : d.verified ? (
            <Button
              variant="outline"
              className="text-destructive hover:text-destructive"
              disabled={busy}
              onClick={() => setConfirmUnverify(true)}
            >
              <ShieldOffIcon data-icon="inline-start" />
              Withdraw verification
            </Button>
          ) : (
            <Button disabled={busy} onClick={() => void verifyDoctor.mutateAsync(d.doctorId).catch(() => {})}>
              {verifyDoctor.isPending ? <Spinner data-icon="inline-start" /> : <ShieldCheckIcon data-icon="inline-start" />}
              Verify BMDC
            </Button>
          )
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          <DetailCard icon={StethoscopeIcon} title="Doctor profile" description="Platform doctor registry details.">
            <Facts>
              <Fact label="Full name">{d.fullName}</Fact>
              <Fact label="BMDC reg. no.">{d.bmdcRegNo && <span className="font-mono text-[13px]">{d.bmdcRegNo}</span>}</Fact>
              <Fact label="Primary speciality">{d.primarySpeciality}</Fact>
              <Fact label="Attached hospital">{d.attachedHospital}</Fact>
              {d.designation && <Fact label="Designation">{d.designation}</Fact>}
              {d.degrees && <Fact label="Degrees">{d.degrees}</Fact>}
              {d.experienceYears !== undefined && (
                <Fact label="Experience">{`${formatNumber(d.experienceYears)} years`}</Fact>
              )}
              {d.formerPosition && <Fact label="Former position">{d.formerPosition}</Fact>}
              <Fact label="Mobile">{d.phone && <span className="tabular-nums">{d.phone}</span>}</Fact>
              <Fact label="Email">{mailLink(d.email)}</Fact>
              <Fact label="Additional specialities" wide>
                {d.additionalSpecialities.length > 0 ? d.additionalSpecialities.join(", ") : undefined}
              </Fact>
              {d.qualifications && d.qualifications.length > 0 && (
                <Fact label="Qualifications" wide>
                  {d.qualifications.join(", ")}
                </Fact>
              )}
              {d.address && (
                <Fact label="Address" wide>
                  {d.address}
                </Fact>
              )}
              {d.notes && (
                <Fact label="Notes" wide>
                  {d.notes}
                </Fact>
              )}
              <Fact label="Doctor ID" wide>
                <Copyable value={d.doctorId} label="doctor ID" />
              </Fact>
              {d.accountId && (
                <Fact label="Account ID" wide>
                  <Copyable value={d.accountId} label="account ID" />
                </Fact>
              )}
              {(d.createdAt || d.updatedAt) && (
                <Fact label="Registered / Updated" wide>
                  {[
                    d.createdAt ? `Created ${formatBdDateTimeLong(d.createdAt)}` : null,
                    d.updatedAt ? `Updated ${formatBdDateTimeLong(d.updatedAt)}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Fact>
              )}
            </Facts>
          </DetailCard>

          <DetailCard
            icon={BuildingIcon}
            title="Independent chambers"
            description="Create independent practice chambers for this doctor (server does not expose a chamber list endpoint yet)."
            action={
              d.verified && d.active && (
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/doctors/chamber?id=${encodeURIComponent(d.doctorId)}`}>
                    <PlusIcon data-icon="inline-start" />
                    Add chamber
                  </Link>
                </Button>
              )
            }
          >
            {!d.verified ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm">
                <span className="flex items-center gap-2">
                  <ShieldAlertIcon className="size-4 shrink-0 text-warning" />
                  Verify BMDC registration before creating an independent chamber.
                </span>
                <Button size="sm" disabled={busy} onClick={() => void verifyDoctor.mutateAsync(d.doctorId).catch(() => {})}>
                  <ShieldCheckIcon data-icon="inline-start" />
                  Verify BMDC
                </Button>
              </div>
            ) : !d.active ? (
              <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                This doctor account is inactive; independent chambers require an active verified doctor.
              </div>
            ) : d.chambers.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                <span>No chambers created on this PC yet.</span>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/doctors/chamber?id=${encodeURIComponent(d.doctorId)}`}>
                    <PlusIcon data-icon="inline-start" />
                    Create chamber
                  </Link>
                </Button>
              </div>
            ) : (
              <ul className="divide-y rounded-lg border">
                {d.chambers.map((c) => (
                  <li key={c.id} className="flex flex-col gap-1 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-foreground">{c.name}</span>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {c.consultationType && <StatusBadge tone="neutral" dot={false}>{c.consultationType}</StatusBadge>}
                        {c.practiceType && <StatusBadge tone="brand" dot={false}>{c.practiceType}</StatusBadge>}
                        {c.sessionCount !== undefined && (
                          <span className="tabular-nums">{formatNumber(c.sessionCount)} sessions</span>
                        )}
                      </div>
                    </div>
                    {(c.address || c.room || c.phone || c.feeFirstVisit !== undefined) && (
                      <p className="text-xs text-muted-foreground">
                        {[
                          c.address,
                          c.room ? `Room ${c.room}` : null,
                          c.phone,
                          c.feeFirstVisit !== undefined ? `First visit ৳${formatNumber(c.feeFirstVisit)}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </DetailCard>

          <DetailCard icon={HistoryIcon} title="Onboarding" description="Three-step platform doctor flow.">
            <ol className="flex flex-col gap-5">
              {timeline.map((step, index) => (
                <li key={step.title} className="relative flex gap-3">
                  {index < timeline.length - 1 && (
                    <span aria-hidden className="absolute top-6 -bottom-5 left-[11px] w-px bg-border" />
                  )}
                  <span
                    className={cn(
                      "z-10 flex size-6 shrink-0 items-center justify-center rounded-full border-2 bg-card",
                      step.done ? "border-success text-success" : "border-border text-muted-foreground",
                    )}
                  >
                    {step.done ? <CheckIcon className="size-3.5" strokeWidth={3} /> : <span className="size-1.5 rounded-full bg-current" />}
                  </span>
                  <span className="flex min-w-0 flex-col pt-0.5">
                    <span className="text-sm font-medium">{step.title}</span>
                    {step.detail && <span className="text-xs break-all text-muted-foreground">{step.detail}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </DetailCard>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <DetailCard
            icon={ShieldCheckIcon}
            title="BMDC verification"
            description="Unlocks independent chambers and booking eligibility."
          >
            <div className="flex flex-col gap-3">
              <label
                htmlFor="doctor-bmdc-verified"
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-4 rounded-lg px-4 py-3 ring-1 ring-inset",
                  d.verified ? "bg-success/10 ring-success/25" : "bg-muted ring-border",
                )}
              >
                <span className="flex items-center gap-2.5">
                  <span className={cn("size-2.5 rounded-full", d.verified ? "bg-success" : "bg-muted-foreground")} />
                  <span className={cn("text-base font-semibold", d.verified ? "text-success" : "text-muted-foreground")}>
                    {d.verified ? "Verified" : "Unverified"}
                  </span>
                </span>
                <Switch
                  id="doctor-bmdc-verified"
                  checked={d.verified}
                  disabled={busy}
                  onCheckedChange={onToggleVerify}
                />
              </label>
              <p className="text-xs text-muted-foreground">
                {d.verified
                  ? "Doctor is BMDC verified and can have independent chambers created."
                  : "Doctor cannot have independent chambers created until BMDC registration is verified."}
              </p>
            </div>
          </DetailCard>
        </div>
      </div>

      <ConfirmDialog
        open={confirmUnverify}
        onOpenChange={setConfirmUnverify}
        tone="destructive"
        title={`Withdraw BMDC verification for ${d.fullName}?`}
        description="The doctor will become unverified, hidden from booking eligibility, and blocked from new chamber creation until verified again."
        confirmLabel="Withdraw verification"
        isPending={unverifyDoctor.isPending}
        onConfirm={async () => {
          await unverifyDoctor.mutateAsync(d.doctorId);
        }}
      />
    </>
  );
}
