"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Building2Icon, PowerIcon, PowerOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { ActiveBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { formatDate } from "@/lib/format";
import { useCompany } from "../hooks";
import { CompanyModulesTab } from "./company-modules-tab";
import { DgdaBadge } from "./dgda-badge";
import { CompanyProfileTab } from "./company-profile-tab";
import { CompanyStatusDialog, type CompanyStatusTarget } from "./company-status-dialog";

type Tab = "profile" | "modules";

export function CompanyDetailView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const id = searchParams.get("id");
  const tab: Tab = searchParams.get("tab") === "modules" ? "modules" : "profile";
  const company = useCompany(id);
  const [statusTarget, setStatusTarget] = useState<CompanyStatusTarget | null>(null);

  function setTab(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "profile") params.delete("tab");
    else params.set("tab", next);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  const back = { href: "/companies", label: "Companies" };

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
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-7 w-72" />
          <Skeleton className="h-4 w-48" />
        </div>
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  if (company.isError || !company.data) {
    return (
      <>
        <PageHeader back={back} title="Company" />
        <Card>
          <ErrorState error={company.error} onRetry={() => void company.refetch()} />
        </Card>
      </>
    );
  }

  const c = company.data;

  return (
    <>
      <PageHeader
        back={back}
        title={c.name}
        meta={
          <>
            <ActiveBadge active={c.active} />
            {c.tenantCode && <span className="font-mono">{c.tenantCode}</span>}
            {c.dgda?.status && (
              <span className="inline-flex items-center gap-1.5">
                DGDA <DgdaBadge license={c.dgda} />
              </span>
            )}
            {c.createdAt && <span>Onboarded {formatDate(c.createdAt)}</span>}
          </>
        }
        actions={
          c.active ? (
            <Button
              variant="outline"
              className="text-destructive"
              onClick={() => setStatusTarget({ ids: [c.id], names: [c.name], active: false })}
            >
              <PowerOffIcon data-icon="inline-start" />
              Deactivate
            </Button>
          ) : (
            <Button onClick={() => setStatusTarget({ ids: [c.id], names: [c.name], active: true })}>
              <PowerIcon data-icon="inline-start" />
              Activate
            </Button>
          )
        }
      />

      <Tabs value={tab} onValueChange={setTab} className="gap-4">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="modules">Modules</TabsTrigger>
        </TabsList>
        <TabsContent value="profile">
          <CompanyProfileTab company={c} />
        </TabsContent>
        <TabsContent value="modules">
          <CompanyModulesTab company={c} />
        </TabsContent>
      </Tabs>

      <CompanyStatusDialog target={statusTarget} onOpenChange={(open) => !open && setStatusTarget(null)} />
    </>
  );
}
