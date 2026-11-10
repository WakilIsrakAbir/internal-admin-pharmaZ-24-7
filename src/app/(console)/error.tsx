"use client";

import { RefreshCwIcon, ServerCrashIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/feedback/empty-state";

/** Catches unexpected rendering errors inside the console so the shell stays usable. */
export default function ConsoleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <EmptyState
      className="mt-16"
      icon={ServerCrashIcon}
      title="This page hit an unexpected error"
      description={error.message || "Something went wrong while showing this page."}
      action={
        <Button variant="outline" size="sm" onClick={reset}>
          <RefreshCwIcon data-icon="inline-start" />
          Try again
        </Button>
      }
    />
  );
}
