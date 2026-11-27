"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ActivityIcon,
  ArrowRightIcon,
  BadgeCheckIcon,
  BoxesIcon,
  Building2Icon,
  HistoryIcon,
  MegaphoneIcon,
  PlusIcon,
  ShieldUserIcon,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { ActiveBadge } from "@/components/feedback/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { useAdmins } from "@/features/admins/hooks";
import { useSessionStore } from "@/features/auth/session-store";
import { useCompanies } from "@/features/companies/hooks";
import { useModuleCatalog } from "@/features/modules/hooks";
import { useFitAreaRows } from "@/hooks/use-fit-rows";
import { formatDate, formatNumber } from "@/lib/format";

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

function Kpi({
  label,
  value,
  hint,
  icon: Icon,
  href,
  isLoading,
}: {
  label: string;
  value: number | null | undefined;
  hint?: string;
  icon: LucideIcon;
  href: string;
  isLoading: boolean;
}) {
  return (
    <Link href={href} className="group rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
      <Card className="h-full gap-0 py-0 transition-colors group-hover:border-primary/40">
        <CardContent className="flex flex-col gap-3 p-4 2xl:p-5">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium tracking-wide uppercase">{label}</span>
            <Icon className="size-4" />
          </div>
          {isLoading ? (
            <Skeleton className="h-8 w-16" />
          ) : (
            <span className="font-heading text-3xl font-semibold tracking-tight tabular-nums 2xl:text-4xl">
              {value === null || value === undefined ? "—" : formatNumber(value)}
            </span>
          )}
          {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        </CardContent>
      </Card>
    </Link>
  );
}

const quickActions = [
  { title: "Onboard a company", description: "Create a tenant and assign modules", href: "/companies/new", icon: PlusIcon },
  { title: "Onboard a doctor", description: "Register, verify BMDC and add chambers", href: "/doctors/new", icon: BadgeCheckIcon },
  { title: "Verify doctors", description: "Verify BMDC registrations and manage doctors", href: "/doctors", icon: ShieldUserIcon },
  { title: "Send a notification", description: "Broadcast to all or some companies", href: "/notifications", icon: MegaphoneIcon },
  { title: "Review failed POS events", description: "Offline sales that didn't sync", href: "/pos-events?status=FAILED", icon: ActivityIcon },
  { title: "View audit log", description: "Inspect company & module changes", href: "/audit-log", icon: HistoryIcon },
];

/** Built only from existing list endpoints (no dedicated stats API). */
export function OverviewView() {
  const router = useRouter();
  const profile = useSessionStore((state) => state.profile);
  const [recentCount, recentRef] = useFitAreaRows({ min: 6, max: 14, fallbackRowHeight: 61 });
  const allCompanies = useCompanies({ page: 1, size: 1, status: "all" });
  const activeCompanies = useCompanies({ page: 1, size: 1, status: "active" });
  const recent = useCompanies({ page: 1, size: recentCount, status: "all" });
  const admins = useAdmins({ page: 1, size: 1, status: "active" });
  const modules = useModuleCatalog();

  const total = allCompanies.data?.total;
  const active = activeCompanies.data?.total;
  const inactive = total != null && active != null ? total - active : null;
  const stretchRecentRows = (recent.data?.items.length ?? 0) >= 6;

  return (
    <>
      <PageHeader
        title={`${greeting()}${profile?.name ? `, ${profile.name.split(" ")[0]}` : ""}`}
        description="Here is the state of the PharmaZ247 platform."
      />

      <div className="flex flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 2xl:gap-5">
          <Kpi label="Companies" value={total} icon={Building2Icon} href="/companies" isLoading={allCompanies.isLoading} hint="All tenants" />
          <Kpi
            label="Active companies"
            value={active}
            icon={Building2Icon}
            href="/companies?status=active"
            isLoading={activeCompanies.isLoading}
            hint={inactive != null ? `${formatNumber(inactive)} inactive` : undefined}
          />
          <Kpi label="Active admins" value={admins.data?.total} icon={ShieldUserIcon} href="/admins" isLoading={admins.isLoading} hint="Can use this console" />
          <Kpi label="Modules" value={modules.data?.length} icon={BoxesIcon} href="/modules" isLoading={modules.isLoading} hint="In the catalog" />
        </div>

        <div className="grid items-stretch gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
          <Card className="flex flex-col pb-0">
            <CardHeader>
              <CardTitle>Recent companies</CardTitle>
              <CardDescription>The latest tenants returned by the companies list.</CardDescription>
              <CardAction>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/companies">
                    View all <ArrowRightIcon data-icon="inline-end" />
                  </Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent ref={recentRef} className="flex flex-1 flex-col px-0">
              {recent.isLoading ? (
                <div className="flex flex-col gap-2 px-6 pb-4">
                  {Array.from({ length: recentCount }, (_, i) => (
                    <Skeleton key={i} className="h-11" />
                  ))}
                </div>
              ) : recent.isError ? (
                <ErrorState error={recent.error} onRetry={() => void recent.refetch()} />
              ) : !recent.data?.items.length ? (
                <EmptyState
                  icon={Building2Icon}
                  title="No companies yet"
                  action={
                    <Button asChild size="sm">
                      <Link href="/companies/new">Onboard the first company</Link>
                    </Button>
                  }
                />
              ) : (
                <ul className={stretchRecentRows ? "flex flex-1 flex-col divide-y border-t" : "divide-y border-y"}>
                  {recent.data.items.map((company) => (
                    <li key={company.id} className={stretchRecentRows ? "flex flex-1" : undefined}>
                      <button
                        type="button"
                        onClick={() => router.push(`/companies/detail?id=${encodeURIComponent(company.id)}`)}
                        className="flex w-full flex-1 items-center justify-between gap-4 px-6 py-3 text-left transition-colors hover:bg-accent/50"
                      >
                        <div className="flex min-w-0 flex-col">
                          <span className="truncate font-medium">{company.name}</span>
                          <span className="truncate font-mono text-xs text-muted-foreground">
                            {company.tenantCode ?? "—"}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-4">
                          <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">
                            {formatDate(company.createdAt, "")}
                          </span>
                          <ActiveBadge active={company.active} />
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="flex flex-col">
            <CardHeader>
              <CardTitle>Quick actions</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between gap-2">
              {quickActions.map(({ title, description, href, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="group flex flex-1 max-h-24 items-center gap-3 rounded-lg border px-3.5 py-2.5 transition-colors hover:border-primary/40 hover:bg-primary/5 2xl:px-4 2xl:py-3"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-4" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm font-medium">{title}</span>
                    <span className="truncate text-xs text-muted-foreground">{description}</span>
                  </span>
                  <ArrowRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
