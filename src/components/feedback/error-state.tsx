"use client";

import { RefreshCwIcon, ServerCrashIcon, ShieldAlertIcon, SearchXIcon, WifiOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiError, errorMessage } from "@/lib/http/errors";
import { EmptyState } from "./empty-state";

function describe(error: unknown) {
  if (error instanceof ApiError) {
    if (error.isNetworkError) return { icon: WifiOffIcon, title: "Can't reach the server" };
    if (error.isForbidden) return { icon: ShieldAlertIcon, title: "Access denied" };
    if (error.isNotFound) return { icon: SearchXIcon, title: "Not found" };
  }
  return { icon: ServerCrashIcon, title: "Couldn't load this" };
}

export function ErrorState({
  error,
  onRetry,
  title,
  className,
}: {
  error: unknown;
  onRetry?: () => void;
  title?: string;
  className?: string;
}) {
  const info = describe(error);
  return (
    <EmptyState
      className={className}
      icon={info.icon}
      title={title ?? info.title}
      description={errorMessage(error)}
      action={
        onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCwIcon data-icon="inline-start" />
            Try again
          </Button>
        )
      }
    />
  );
}
