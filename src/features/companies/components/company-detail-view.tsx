"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BoxesIcon,
  Building2Icon,
  HistoryIcon,
  PencilIcon,
  PowerIcon,
  PowerOffIcon,
  ShieldCheckIcon,
  StoreIcon,
  ToggleRightIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { ActiveBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { formatBdDateTimeLong, formatDate, initials } from "@/lib/format";
import { useCompany } from "../hooks";
import {
  CompanyProfileFacts,
  DetailCard,
  MainBranchFacts,
  ProvisioningTimeline,
  SuperAdminBlock,
  TenantStatusControl,
} from "./company-detail-cards";
import { CompanyEditSheet } from "./company-edit-sheet";
import { CompanyModuleSwitches, useModuleSummary } from "./company-module-switches";
import { CompanyStatusDialog, type CompanyStatusTarget } from "./company-status-dialog";
import type { Company } from "../schemas";

const BACK = { href: "/companies", label: "Companies" };

export function CompanyDetailView() {
  const id = useSearchParams().get("id");
  const company = useCompany(id);

  if (!id) {
    return (
      <EmptyState
        icon={Building2Icon}
        title="No company selected"
        description="Open a company from the list."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/companies">Go to companies</Link>
          </Button>
        }
      />
    );
  }

  if (company.isLoading) {
    return (
      <>
        <PageHeader back={BACK} title={<Skeleton className="h-7 w-64" />} meta={<Skeleton className="h-4 w-80" />} />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex flex-col gap-6">
            <Skeleton className="h-48 rounded-xl" />
            <Skeleton className="h-40 rounded-xl" />
          </div>
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </>
    );
  }

  if (company.isError || !company.data) {
    return (
      <>
        <PageHeader back={BACK} title="Company" />
        <Card>
          <ErrorState error={company.error} onRetry={() => void company.refetch()} />
        </Card>
      </>
    );
  }

  return <CompanyDetail company={company.data} />;
}

function CompanyDetail({ company: c }: { company: Company }) {
  const [statusTarget, setStatusTarget] = useState<CompanyStatusTarget | null>(null);
  const [editing, setEditing] = useState(false);
  const moduleSummary = useModuleSummary(c);
  const askStatus = (active: boolean) => setStatusTarget({ ids: [c.id], names: [c.name], active });

  return (
    <>
      <PageHeader
        back={BACK}
        leading={
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-lg font-semibold text-primary-foreground">
            {initials(c.name)}
          </span>
        }
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {c.name}
            <ActiveBadge active={c.active} />
          </span>
        }
        meta={
          <>
            {c.tenantCode && <span className="font-mono">{c.tenantCode}</span>}
            {c.createdAt && (
              <>
                <span aria-hidden>·</span>
                <span>Onboarded {formatDate(c.createdAt)}</span>
              </>
            )}
            {c.createdBy && (
              <>
                <span aria-hidden>·</span>
                <span>by {c.createdBy.name}</span>
              </>
            )}
          </>
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`/audit-log?company=${encodeURIComponent(c.id)}&companyName=${encodeURIComponent(c.name)}`}>
                <HistoryIcon data-icon="inline-start" />
                Audit log
              </Link>
            </Button>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <PencilIcon data-icon="inline-start" />
              Edit
            </Button>
            {c.active ? (
              <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => askStatus(false)}>
                <PowerOffIcon data-icon="inline-start" />
                Deactivate
              </Button>
            ) : (
              <Button onClick={() => askStatus(true)}>
                <PowerIcon data-icon="inline-start" />
                Activate
              </Button>
            )}
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          <DetailCard icon={Building2Icon} title="Company profile" description="Legal identity and onboarding record.">
            <CompanyProfileFacts company={c} />
          </DetailCard>
          <DetailCard icon={StoreIcon} title="Main branch" description="Primary location.">
            <MainBranchFacts company={c} />
          </DetailCard>
          <DetailCard icon={ShieldCheckIcon} title="Super admin account" description="The company's first user, with the Super Admin role.">
            <SuperAdminBlock company={c} />
          </DetailCard>
          <DetailCard
            icon={HistoryIcon}
            title="Provisioning"
            description={c.createdAt ? `Created together in one transaction · ${formatBdDateTimeLong(c.createdAt)}` : "Created together in one transaction."}
          >
            <ProvisioningTimeline company={c} />
          </DetailCard>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <DetailCard icon={ToggleRightIcon} title="Tenant status" description="Whether the company's users can sign in.">
            <TenantStatusControl company={c} onChange={askStatus} />
          </DetailCard>
          <DetailCard
            icon={BoxesIcon}
            title="Module subscriptions"
            description={moduleSummary ? `${moduleSummary} · changes apply immediately` : "Changes apply immediately."}
          >
            <CompanyModuleSwitches company={c} />
          </DetailCard>
        </div>
      </div>

      <CompanyEditSheet company={c} open={editing} onOpenChange={setEditing} />
      <CompanyStatusDialog target={statusTarget} onOpenChange={(open) => !open && setStatusTarget(null)} />
    </>
  );
}
