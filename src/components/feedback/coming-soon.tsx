"use client";

import { useRouter } from "next/navigation";
import { ArrowLeftIcon, ConstructionIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { findNavEntry } from "@/config/navigation";
import { StatusBadge } from "./status-badge";

/**
 * Placeholder for a section that is not available yet. Title and icon come from the
 * navigation entry for `href`, so a server page can render it with plain props.
 */
export function ComingSoon({ href, description }: { href: string; description?: string }) {
  const router = useRouter();
  const entry = findNavEntry(href);
  const Icon = entry?.item.icon ?? ConstructionIcon;
  const title = entry?.item.title ?? "This section";

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push("/overview");
  }

  return (
    <div className="flex min-h-[calc(100vh-10rem)] items-center justify-center">
      <Card className="w-full max-w-md">
        <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Icon className="size-7" />
          </span>
          <StatusBadge tone="brand">Coming soon</StatusBadge>
          <div className="flex flex-col gap-1.5">
            <h1 className="font-heading text-xl font-semibold tracking-tight">{title}</h1>
            <p className="text-sm text-muted-foreground">
              {description ?? "We're working on this section. It will be available in an upcoming version."}
            </p>
          </div>
          <Button variant="outline" onClick={goBack} className="mt-2">
            <ArrowLeftIcon data-icon="inline-start" />
            Go back
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
