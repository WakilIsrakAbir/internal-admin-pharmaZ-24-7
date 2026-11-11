"use client";

import { CheckIcon, ShieldCheckIcon } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { CopyButton } from "@/components/data-display/copy-button";
import { StatusBadge } from "@/components/feedback/status-badge";
import { useGeoNames } from "@/features/geography/hooks";
import { formatBdDateTimeLong, formatDate, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { currencyLabel, type Company } from "../schemas";
import { DgdaBadge } from "./dgda-badge";

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

export function DetailCard({
  icon: Icon,
  title,
  description,
  action,
  children,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("[--card-spacing:--spacing(5)]", className)}>
      <CardHeader>
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="size-4.5" />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <CardTitle>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
        </div>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className="@container">{children}</CardContent>
    </Card>
  );
}

/** Label / value grid that adapts to the card's own width (1, 2 or 4 columns). */
function Facts({ children }: { children: React.ReactNode }) {
  return <dl className="grid gap-x-6 gap-y-5 @md:grid-cols-2 @3xl:grid-cols-4">{children}</dl>;
}

function Fact({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  const empty = children === undefined || children === null || children === "" || children === false;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", wide && "@md:col-span-2 @3xl:col-span-4")}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground">{empty ? <span className="font-normal text-muted-foreground">—</span> : children}</dd>
    </div>
  );
}

function Copyable({ value, label, mono = true }: { value?: string; label: string; mono?: boolean }) {
  if (!value) return null;
  return (
    <span className="flex items-start gap-1">
      <span className={cn("min-w-0 break-all", mono && "font-mono text-[13px]")}>{value}</span>
      <CopyButton value={value} label={label} className="-my-0.5 shrink-0" />
    </span>
  );
}

const mailLink = (email?: string) =>
  email && (
    <a href={`mailto:${email}`} className="break-all text-primary hover:underline">
      {email}
    </a>
  );

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------

export function CompanyProfileFacts({ company }: { company: Company }) {
  return (
    <Facts>
      <Fact label="Company name">{company.name}</Fact>
      <Fact label="Tenant code">
        <Copyable value={company.tenantCode} label="tenant code" />
      </Fact>
      <Fact label="Currency">{currencyLabel(company.currencyCode)}</Fact>
      <Fact label="TIN">{company.taxIdentificationNo}</Fact>
      <Fact label="Registration no.">{company.registrationNo}</Fact>
      <Fact label="Onboarded">{company.createdAt && formatBdDateTimeLong(company.createdAt)}</Fact>
      <Fact label="Company ID">
        <Copyable value={company.id} label="company ID" />
      </Fact>
      <Fact label="Provisioned by">
        {company.createdBy && (
          <span className="flex flex-col">
            <span>{company.createdBy.name}</span>
            {company.createdBy.email && <span className="text-xs font-normal break-all text-muted-foreground">{company.createdBy.email}</span>}
          </span>
        )}
      </Fact>
    </Facts>
  );
}

export function MainBranchFacts({ company }: { company: Company }) {
  const branch = company.mainBranch;
  const geo = useGeoNames(branch?.divisionId, branch?.districtId, branch?.cityId);
  const place = [geo.city, geo.district].filter(Boolean).join(", ");
  const address = [branch?.address, place].filter(Boolean).join(", ") + (branch?.postalCode ? ` ${branch.postalCode}` : "");
  const dgda = company.dgda;

  return (
    <div className="flex flex-col gap-5">
      <Facts>
        <Fact label="Branch name">{branch?.name}</Fact>
        <Fact label="Branch code">{branch?.branchCode && <span className="font-mono text-[13px]">{branch.branchCode}</span>}</Fact>
        <Fact label="Primary phone">{branch?.phone && <span className="tabular-nums">{branch.phone}</span>}</Fact>
        <Fact label="Branch email">{mailLink(branch?.email)}</Fact>
        <Fact label="Address" wide>
          {address.trim()}
        </Fact>
      </Facts>
      {dgda?.number && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
          <ShieldCheckIcon className="size-4 shrink-0" />
          <span>
            DGDA licence <span className="font-mono text-foreground">{dgda.number}</span>
            {dgda.expiryDate && <> · valid until {formatDate(dgda.expiryDate)}</>}
          </span>
          <DgdaBadge license={dgda} />
        </div>
      )}
    </div>
  );
}

export function SuperAdminBlock({ company }: { company: Company }) {
  const admin = company.superAdmin;
  if (!admin) return <p className="text-sm text-muted-foreground">No super admin details were returned for this company.</p>;
  return (
    <div className="flex items-start gap-4">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground">
        {initials(admin.name)}
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-base font-semibold">{admin.name || "—"}</span>
        <span className="flex flex-col gap-0.5 text-sm text-muted-foreground">
          {admin.email && mailLink(admin.email)}
          {admin.phone && <span className="tabular-nums">{admin.phone}</span>}
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <StatusBadge tone="brand" dot={false}>
            Super Admin
          </StatusBadge>
          {company.createdAt && <span>Account created {formatBdDateTimeLong(company.createdAt)}</span>}
        </span>
      </div>
    </div>
  );
}

/**
 * What onboarding created, from the API's own description of POST /platform/companies (one
 * atomic transaction). Only facts the API returns are shown; there is no audit-log endpoint.
 */
export function ProvisioningTimeline({ company }: { company: Company }) {
  const branch = company.mainBranch;
  const steps = [
    { title: "Company record created", detail: [company.tenantCode, company.id].filter(Boolean).join(" · ") },
    { title: "Main branch created", detail: branch?.name ? `${branch.name}${branch.branchCode ? ` (${branch.branchCode})` : ""}` : undefined },
    { title: "Roles seeded", detail: "SUPER_ADMIN role with full access, plus the company's role catalog" },
    { title: "Super admin account created", detail: company.superAdmin?.email ? `${company.superAdmin.email} → Super Admin` : undefined },
    { title: "Module subscriptions activated", detail: "Managed under Module subscriptions" },
  ];
  return (
    <ol className="flex flex-col gap-5">
      {steps.map((step, index) => (
        <li key={step.title} className="relative flex gap-3">
          {/* Connector to the next step (gap-5 = 1.25rem). */}
          {index < steps.length - 1 && <span aria-hidden className="absolute top-6 -bottom-5 left-[11px] w-px bg-border" />}
          <span className="z-10 flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-success bg-card text-success">
            <CheckIcon className="size-3.5" strokeWidth={3} />
          </span>
          <span className="flex min-w-0 flex-col pt-0.5">
            <span className="text-sm font-medium">{step.title}</span>
            {step.detail && <span className="text-xs break-all text-muted-foreground">{step.detail}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function TenantStatusControl({ company, onChange }: { company: Company; onChange: (active: boolean) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <label
        htmlFor="tenant-status"
        className={cn(
          "flex cursor-pointer items-center justify-between gap-4 rounded-lg px-4 py-3 ring-1 ring-inset",
          company.active ? "bg-success/10 ring-success/25" : "bg-muted ring-border",
        )}
      >
        <span className="flex items-center gap-2.5">
          <span className={cn("size-2.5 rounded-full", company.active ? "bg-success" : "bg-muted-foreground")} />
          <span className={cn("text-base font-semibold", company.active ? "text-success" : "text-muted-foreground")}>
            {company.active ? "Active" : "Inactive"}
          </span>
        </span>
        <Switch id="tenant-status" checked={company.active} onCheckedChange={onChange} />
      </label>
      <p className="text-xs text-muted-foreground">
        {company.active
          ? "Users of this company can sign in and use PharmaZ247."
          : "Users of this company can't sign in. Their data is kept."}
      </p>
    </div>
  );
}
