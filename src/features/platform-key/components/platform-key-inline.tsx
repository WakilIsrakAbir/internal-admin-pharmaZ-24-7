"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2Icon, EyeIcon, EyeOffIcon, KeyRoundIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { notify } from "@/lib/notify";
import { queryKeys } from "@/lib/query/keys";
import { cn } from "@/lib/utils";
import { savePlatformApiKey, usePlatformKeyStatus } from "../platform-key";

/**
 * The platform API key inside a form (onboarding). When a key is saved on this PC it just says
 * so; when it isn't, the admin can paste it right here. Either way it is stored in Windows
 * Credential Manager (never in the form values), exactly like Preferences → Platform API key.
 */
export function PlatformKeyInline({ invalid, ref }: { invalid?: boolean; ref?: React.Ref<HTMLInputElement> }) {
  const status = usePlatformKeyStatus();
  const queryClient = useQueryClient();
  const [value, setValue] = useState("");
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!value.trim()) return;
    setSaving(true);
    try {
      await savePlatformApiKey(value);
      setValue("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.modules.catalog });
      void queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
      notify.success("Platform API key saved", "Stored in Windows Credential Manager on this PC.");
    } catch (error) {
      notify.error(error, "Couldn't save the key");
    } finally {
      setSaving(false);
    }
  }

  if (status === "unknown") return <Skeleton className="h-16" />;

  if (status === "set") {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-success/30 bg-success/5 px-4 py-3">
        <CheckCircle2Icon className="size-5 shrink-0 text-success" />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-medium">Platform API key is saved on this PC</span>
          <span className="text-xs text-muted-foreground">
            Sent with this request only. Kept in Windows Credential Manager, not in the form.
          </span>
        </div>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/preferences">Manage</Link>
        </Button>
      </div>
    );
  }

  return (
    <Field data-invalid={invalid} className={cn("rounded-lg border border-dashed p-4", invalid && "border-destructive")}>
      <FieldLabel htmlFor="onboard-platform-key">
        <KeyRoundIcon className="size-4" />
        Platform API key
        <span aria-hidden className="-ml-1 text-destructive">
          *
        </span>
      </FieldLabel>
      <div className="flex flex-wrap gap-2">
        <InputGroup className="min-w-64 flex-1">
          <InputGroupInput
            ref={ref}
            id="onboard-platform-key"
            type={visible ? "text" : "password"}
            autoComplete="off"
            spellCheck={false}
            value={value}
            aria-invalid={invalid}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void save();
              }
            }}
            placeholder="Paste the platform API key"
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton size="icon-xs" aria-label={visible ? "Hide key" : "Show key"} onClick={() => setVisible((v) => !v)}>
              {visible ? <EyeOffIcon /> : <EyeIcon />}
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <Button type="button" variant="secondary" disabled={!value.trim() || saving} onClick={() => void save()}>
          {saving ? <Spinner data-icon="inline-start" /> : <KeyRoundIcon data-icon="inline-start" />}
          Save key
        </Button>
      </div>
      <FieldDescription>
        The server&apos;s <span className="font-mono">pharmacare.platform.api-key</span>. Saved once in Windows Credential Manager on
        this PC; it also unlocks the Companies and Modules pages.
      </FieldDescription>
    </Field>
  );
}
