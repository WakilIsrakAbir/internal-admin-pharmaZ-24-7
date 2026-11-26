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
import { Copyable, DetailCard, Fact, Facts, mailLink } from "@/components/data-display/detail-card";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { formatBdDateTimeLong, formatDate, formatNumber, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDoctorsStore, type TrackedDoctor } from "../doctors-store";
import { useUnverifyDoctor, useVerifyDoctor } from "../hooks";
import { UUID_RE } from "../schemas";

const BACK = { href: "/doctors", label: "Doctors" };

export function DoctorDetailView() {
  const id = useSearchParams().get("id")?.trim() ?? "";
  const doctor = useDoctorsStore((state) => state.doctors.find((d) => d.doctorId === id));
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

  if (!doctor) {
    return (
      <>
        <PageHeader back={BACK} title="Doctor" meta={<span className="font-mono">{id}</span>} />
        <EmptyState
          icon={StethoscopeIcon}
          title="Doctor details aren't cached on this PC"
          description="There is no server GET-doctor endpoint, so details appear after creating or verifying the doctor on this PC."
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

  return <DoctorDetail doctor={doctor} />;
}

function DoctorDetail({ doctor: d }: { doctor: TrackedDoctor }) {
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
          ? `${d.chambers.length} chamber${d.chambers.length === 1 ? "" : "s"} created`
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
            {d.updatedAt && (
              <>
                <span aria-hidden>·</span>
                <span>Updated {formatDate(d.updatedAt)}</span>
              </>
            )}
          </>
        }
        actions={
          d.verified ? (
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
          <DetailCard icon={StethoscopeIcon} title="Doctor profile" description="Registry identity and portal contact.">
            <Facts>
              <Fact label="Full name">{d.fullName}</Fact>
              <Fact label="BMDC reg. no.">{d.bmdcRegNo && <span className="font-mono text-[13px]">{d.bmdcRegNo}</span>}</Fact>
              <Fact label="Primary speciality">{d.primarySpeciality}</Fact>
              <Fact label="Attached hospital">{d.attachedHospital}</Fact>
              <Fact label="Mobile">{d.phone && <span className="tabular-nums">{d.phone}</span>}</Fact>
              <Fact label="Email">{mailLink(d.email)}</Fact>
              <Fact label="Additional specialities" wide>
                {d.additionalSpecialities.length > 0 ? d.additionalSpecialities.join(", ") : undefined}
              </Fact>
              <Fact label="Doctor ID" wide>
                <Copyable value={d.doctorId} label="doctor ID" />
              </Fact>
              {d.accountId && (
                <Fact label="Account ID" wide>
                  <Copyable value={d.accountId} label="account ID" />
                </Fact>
              )}
              <Fact label="Last updated on this PC" wide>
                {formatBdDateTimeLong(d.updatedAt)}
              </Fact>
            </Facts>
          </DetailCard>

          <DetailCard
            icon={BuildingIcon}
            title="Independent chambers"
            description="Chambers owned by this doctor."
            action={
              d.verified && (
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
            ) : d.chambers.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                <span>No chambers created on this PC yet.</span>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/doctors/chamber?id=${encodeURIComponent(d.doctorId)}`}>
                    <PlusIcon data-icon="inline-start" />
                    Create first chamber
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
        onConfirm={async () => {
          await unverifyDoctor.mutateAsync(d.doctorId);
        }}
      />
    </>
  );
}
