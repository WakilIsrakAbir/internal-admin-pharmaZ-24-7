"use client";

import { useEffect } from "react";
import { DownloadCloudIcon, RefreshCwIcon, SparklesIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { StatusBadge } from "@/components/feedback/status-badge";
import { formatDate } from "@/lib/format";
import { isTauri } from "@/lib/tauri/runtime";
import { INITIAL_UPDATE_CHECK_DELAY_MS, UPDATE_CHECK_INTERVAL_MS, useUpdaterStore } from "../updater-store";

function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Checks for signed desktop releases on launch, every 30 minutes while running, and on window
 * resume if overdue (inside Tauri only), showing a progress dialog to update and restart.
 */
export function UpdateManager() {
  const status = useUpdaterStore((state) => state.status);
  const currentVersion = useUpdaterStore((state) => state.currentVersion);
  const availableVersion = useUpdaterStore((state) => state.availableVersion);
  const releaseDate = useUpdaterStore((state) => state.releaseDate);
  const releaseNotes = useUpdaterStore((state) => state.releaseNotes);
  const downloadedBytes = useUpdaterStore((state) => state.downloadedBytes);
  const totalBytes = useUpdaterStore((state) => state.totalBytes);
  const errorMessage = useUpdaterStore((state) => state.errorMessage);
  const dialogOpen = useUpdaterStore((state) => state.dialogOpen);
  const dismissUpdate = useUpdaterStore((state) => state.dismissUpdate);
  const setDialogOpen = useUpdaterStore((state) => state.setDialogOpen);
  const checkForUpdates = useUpdaterStore((state) => state.checkForUpdates);
  const installUpdate = useUpdaterStore((state) => state.installUpdate);

  useEffect(() => {
    if (!isTauri()) return;

    const initialTimer = window.setTimeout(() => {
      void checkForUpdates({ interactive: false });
    }, INITIAL_UPDATE_CHECK_DELAY_MS);

    const periodicTimer = window.setInterval(() => {
      void checkForUpdates({ interactive: false });
    }, UPDATE_CHECK_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      const { lastCheckedAt } = useUpdaterStore.getState();
      if (lastCheckedAt !== null && Date.now() - lastCheckedAt >= UPDATE_CHECK_INTERVAL_MS) {
        void checkForUpdates({ interactive: false });
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(periodicTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [checkForUpdates]);

  const busy = status === "downloading" || status === "installing";
  const progressPercent =
    totalBytes && totalBytes > 0 ? Math.min(100, Math.round((downloadedBytes / totalBytes) * 100)) : null;

  return (
    <Dialog
      open={dialogOpen}
      onOpenChange={(open) => {
        if (busy) return;
        if (open) setDialogOpen(true);
        else dismissUpdate();
      }}
    >
      <DialogContent className="sm:max-w-md" showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            <SparklesIcon className="size-4 text-primary" />
            <span>Update available</span>
            {availableVersion && (
              <StatusBadge tone="brand" dot={false}>
                v{availableVersion}
              </StatusBadge>
            )}
          </DialogTitle>
          <DialogDescription>
            {currentVersion
              ? `A newer release of PharmaZ247 Admin is ready (v${currentVersion} → v${availableVersion}).`
              : "A newer release of PharmaZ247 Admin is ready to install."}
            {releaseDate ? ` Released ${formatDate(releaseDate)}.` : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          {releaseNotes && (
            <div className="max-h-48 overflow-y-auto rounded-lg border bg-muted/40 p-3 text-xs leading-relaxed whitespace-pre-wrap text-muted-foreground">
              {releaseNotes}
            </div>
          )}

          {busy && (
            <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center justify-between text-xs font-medium">
                <span>{status === "installing" ? "Installing update & restarting…" : "Downloading signed package…"}</span>
                <span className="font-mono tabular-nums text-muted-foreground">
                  {progressPercent !== null
                    ? `${progressPercent}% (${formatMegabytes(downloadedBytes)} / ${formatMegabytes(totalBytes!)})`
                    : formatMegabytes(downloadedBytes)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-200"
                  style={{ width: `${status === "installing" ? 100 : (progressPercent ?? 25)}%` }}
                />
              </div>
            </div>
          )}

          {status === "error" && errorMessage && (
            <Alert variant="destructive">
              <TriangleAlertIcon />
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={dismissUpdate} disabled={busy}>
            Later
          </Button>
          <Button type="button" onClick={() => void installUpdate()} disabled={busy || !availableVersion}>
            {busy ? (
              <Spinner data-icon="inline-start" />
            ) : status === "error" ? (
              <RefreshCwIcon data-icon="inline-start" />
            ) : (
              <DownloadCloudIcon data-icon="inline-start" />
            )}
            {status === "installing"
              ? "Restarting…"
              : status === "downloading"
                ? "Downloading…"
                : status === "error"
                  ? "Retry update"
                  : "Update & restart"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
