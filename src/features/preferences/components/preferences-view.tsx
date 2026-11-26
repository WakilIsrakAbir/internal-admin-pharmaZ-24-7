"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import { DownloadCloudIcon, KeyRoundIcon, LogOutIcon, MonitorIcon, MoonIcon, RefreshCwIcon, SunIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { DescriptionList } from "@/components/data-display/description-list";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { StatusBadge } from "@/components/feedback/status-badge";
import { EnvironmentBadge } from "@/components/layout/environment-badge";
import { PageHeader } from "@/components/layout/page-header";
import { env } from "@/config/env";
import { forgetThisDevice, signOut } from "@/features/auth/session";
import { useSessionStore } from "@/features/auth/session-store";
import { useUpdaterStore } from "@/features/updater/updater-store";
import { formatRelative } from "@/lib/format";
import { isTauri } from "@/lib/tauri/runtime";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { PAGE_SIZE_OPTIONS, usePreferences } from "@/stores/preferences-store";

const THEMES = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "Match Windows", icon: MonitorIcon },
] as const;

export function PreferencesView() {
  const { theme, setTheme } = useTheme();
  const pageSize = usePreferences((state) => state.pageSize);
  const setPageSize = usePreferences((state) => state.setPageSize);
  const remember = useSessionStore((state) => state.remember);
  const profile = useSessionStore((state) => state.profile);
  const updateStatus = useUpdaterStore((state) => state.status);
  const availableVersion = useUpdaterStore((state) => state.availableVersion);
  const lastCheckedAt = useUpdaterStore((state) => state.lastCheckedAt);
  const checkForUpdates = useUpdaterStore((state) => state.checkForUpdates);
  const setUpdateDialogOpen = useUpdaterStore((state) => state.setDialogOpen);
  const [confirmForget, setConfirmForget] = useState(false);

  return (
    <>
      <PageHeader title="Preferences" description="Settings for this app on this PC. Nothing here changes platform data." />

      <div className="grid max-w-4xl gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>Choose how PharmaZ247 Admin looks.</CardDescription>
          </CardHeader>
          <CardContent>
            <div role="radiogroup" aria-label="Theme" className="grid max-w-xl grid-cols-3 gap-3">
              {THEMES.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={theme === value}
                  onClick={() => setTheme(value)}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-lg border p-4 text-sm transition-colors hover:bg-accent/50",
                    theme === value && "border-primary bg-primary/5 ring-1 ring-primary",
                  )}
                >
                  <Icon className="size-5" />
                  {label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tables</CardTitle>
          </CardHeader>
          <CardContent>
            <Field orientation="horizontal">
              <FieldContent>
                <FieldLabel htmlFor="pref-page-size">Rows per page</FieldLabel>
                <FieldDescription>
                  Auto shows as many rows as fit on the screen, so lists don&apos;t need scrolling. You can still change it per list.
                </FieldDescription>
              </FieldContent>
              <Select value={String(pageSize)} onValueChange={(value) => setPageSize(value === "auto" ? "auto" : Number(value))}>
                <SelectTrigger id="pref-page-size" className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Auto · fit screen</SelectItem>
                  {PAGE_SIZE_OPTIONS.map((option) => (
                    <SelectItem key={option} value={String(option)}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Session</CardTitle>
            <CardDescription>
              Signed in as <span className="font-medium text-foreground">{profile?.email || profile?.name}</span>.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Field orientation="horizontal">
              <FieldContent>
                <FieldLabel>Keep me signed in on this PC</FieldLabel>
                <FieldDescription>
                  {remember
                    ? "Your session is stored in Windows Credential Manager and restored when the app starts."
                    : "Your session lasts until you close the app."}
                </FieldDescription>
              </FieldContent>
              {remember && (
                <Button variant="outline" size="sm" onClick={() => setConfirmForget(true)}>
                  <KeyRoundIcon data-icon="inline-start" />
                  Forget this PC
                </Button>
              )}
            </Field>
            <div>
              <Button variant="outline" className="text-destructive" onClick={() => void signOut()}>
                <LogOutIcon data-icon="inline-start" />
                Sign out
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>About & Updates</CardTitle>
            <CardDescription>Installed app version, backend target, and automatic updates.</CardDescription>
            {isTauri() && (
              <CardAction className="flex items-center gap-2">
                {availableVersion && (
                  <Button size="sm" onClick={() => setUpdateDialogOpen(true)}>
                    <DownloadCloudIcon data-icon="inline-start" />
                    Install v{availableVersion}
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={updateStatus === "checking" || updateStatus === "downloading" || updateStatus === "installing"}
                  onClick={() => void checkForUpdates({ interactive: true })}
                >
                  {updateStatus === "checking" ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <RefreshCwIcon data-icon="inline-start" />
                  )}
                  Check for updates
                </Button>
              </CardAction>
            )}
          </CardHeader>
          <CardContent>
            <DescriptionList
              items={[
                {
                  label: "Version",
                  value: (
                    <span className="flex flex-wrap items-center gap-2 tabular-nums">
                      <span>v{env.appVersion}</span>
                      {updateStatus === "up-to-date" && <StatusBadge tone="success">Up to date</StatusBadge>}
                      {availableVersion && <StatusBadge tone="brand">v{availableVersion} available</StatusBadge>}
                    </span>
                  ),
                },
                { label: "Environment", value: <EnvironmentBadge /> },
                { label: "API server", value: <span className="font-mono text-xs break-all">{env.apiBaseUrl}</span>, wide: true },
                { label: "Runtime", value: isTauri() ? "Desktop app (Tauri)" : "Browser (development)" },
                ...(isTauri()
                  ? [
                      {
                        label: "Auto-update checks",
                        value: lastCheckedAt
                          ? `On launch & every 30 min · last checked ${formatRelative(lastCheckedAt)}`
                          : "On launch & every 30 min",
                        wide: true,
                      },
                    ]
                  : []),
              ]}
            />
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmForget}
        onOpenChange={setConfirmForget}
        title="Forget this PC?"
        description="Your saved session is removed from Windows Credential Manager. You stay signed in until you close the app."
        confirmLabel="Forget this PC"
        onConfirm={async () => {
          await forgetThisDevice();
          notify.success("This PC was forgotten", "You'll need to sign in next time the app starts.");
        }}
      />
    </>
  );
}
