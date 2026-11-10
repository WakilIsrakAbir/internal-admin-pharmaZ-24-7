"use client";

import Link from "next/link";
import { KeyRoundIcon, RefreshCwIcon, ServerCrashIcon, ShieldAlertIcon, SearchXIcon, WifiOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLATFORM_API_KEY_MISSING, PLATFORM_API_KEY_REJECTED } from "@/lib/http/client";
import { ApiError, errorMessage } from "@/lib/http/errors";
import { EmptyState } from "./empty-state";

function describe(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === PLATFORM_API_KEY_MISSING) return { icon: KeyRoundIcon, title: "Platform API key needed", key: true };
    if (error.code === PLATFORM_API_KEY_REJECTED) return { icon: KeyRoundIcon, title: "Platform API key rejected", key: true };
    if (error.isNetworkError) return { icon: WifiOffIcon, title: "Can't reach the server", key: false };
    if (error.isForbidden) return { icon: ShieldAlertIcon, title: "Access denied", key: false };
    if (error.isNotFound) return { icon: SearchXIcon, title: "Not found", key: false };
  }
  return { icon: ServerCrashIcon, title: "Couldn't load this", key: false };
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
        info.key ? (
          <Button asChild size="sm">
            <Link href="/preferences">
              <KeyRoundIcon data-icon="inline-start" />
              Open Preferences
            </Link>
          </Button>
        ) : (
          onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RefreshCwIcon data-icon="inline-start" />
              Try again
            </Button>
          )
        )
      }
    />
  );
}
