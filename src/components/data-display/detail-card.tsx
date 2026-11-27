"use client";

import type { LucideIcon } from "lucide-react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CopyButton } from "@/components/data-display/copy-button";
import { cn } from "@/lib/utils";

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
export function Facts({ children }: { children: React.ReactNode }) {
  return <dl className="grid gap-x-6 gap-y-5 @md:grid-cols-2 @3xl:grid-cols-4">{children}</dl>;
}

export function Fact({
  label,
  children,
  wide,
  className,
}: {
  label: string;
  children: React.ReactNode;
  wide?: boolean;
  className?: string;
}) {
  const empty = children === undefined || children === null || children === "" || children === false;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", wide && "@md:col-span-2 @3xl:col-span-4", className)}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground">
        {empty ? <span className="font-normal text-muted-foreground">—</span> : children}
      </dd>
    </div>
  );
}

export function Copyable({ value, label, mono = true }: { value?: string; label: string; mono?: boolean }) {
  if (!value) return null;
  return (
    <span className="flex items-start gap-1">
      <span className={cn("min-w-0 break-all", mono && "font-mono text-[13px]")}>{value}</span>
      <CopyButton value={value} label={label} className="-my-0.5 shrink-0" />
    </span>
  );
}

export function mailLink(email?: string) {
  if (!email) return null;
  return (
    <a href={`mailto:${email}`} className="break-all text-primary hover:underline">
      {email}
    </a>
  );
}
