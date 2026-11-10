"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { EyeIcon, EyeOffIcon, KeyRoundIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { StatusBadge } from "@/components/feedback/status-badge";
import { notify } from "@/lib/notify";
import { queryKeys } from "@/lib/query/keys";
import { clearPlatformApiKey, getPlatformApiKey, savePlatformApiKey, usePlatformKeyStore } from "../platform-key";

export function PlatformKeyCard() {
  const status = usePlatformKeyStore((state) => state.status);
  const queryClient = useQueryClient();
  const [value, setValue] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    void getPlatformApiKey();
  }, []);

  function refetchKeyedData() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.modules.catalog });
  }

  async function save() {
    if (!value.trim()) return;
    setSaving(true);
    try {
      await savePlatformApiKey(value);
      setValue("");
      refetchKeyedData();
      notify.success("Platform API key saved", "Stored in Windows Credential Manager on this PC.");
    } catch (error) {
      notify.error(error, "Couldn't save the key");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Platform API key
          {status === "set" && <StatusBadge tone="success">Saved</StatusBadge>}
          {status === "missing" && <StatusBadge tone="warning">Not set</StatusBadge>}
        </CardTitle>
        <CardDescription>
          Companies, modules and onboarding need the server&apos;s <span className="font-mono">PLATFORM_API_KEY</span>.
          It is kept in Windows Credential Manager on this PC and never leaves it except to call the PharmaZ247 API.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <Field className="max-w-md flex-1">
            <FieldLabel htmlFor="platform-api-key">{status === "set" ? "Replace key" : "Key"}</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="platform-api-key"
                type={show ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                value={value}
                onChange={(event) => setValue(event.target.value)}
                placeholder={status === "set" ? "Enter a new key to replace the saved one" : "Paste the platform API key"}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" aria-label={show ? "Hide key" : "Show key"} onClick={() => setShow((s) => !s)}>
                  {show ? <EyeOffIcon /> : <EyeIcon />}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            <FieldDescription>Ask the backend team for the value of pharmacare.platform.api-key.</FieldDescription>
          </Field>
          <div className="flex gap-2 pb-6">
            <Button type="submit" disabled={!value.trim() || saving}>
              {saving ? <Spinner data-icon="inline-start" /> : <KeyRoundIcon data-icon="inline-start" />}
              Save key
            </Button>
            {status === "set" && (
              <Button type="button" variant="outline" className="text-destructive" onClick={() => setConfirmRemove(true)}>
                <Trash2Icon data-icon="inline-start" />
                Remove
              </Button>
            )}
          </div>
        </form>
      </CardContent>

      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        tone="destructive"
        title="Remove the platform API key?"
        description="Companies, modules and onboarding stop working on this PC until a key is saved again."
        confirmLabel="Remove key"
        onConfirm={async () => {
          await clearPlatformApiKey();
          void queryClient.removeQueries({ queryKey: queryKeys.companies.all });
          notify.success("Platform API key removed");
        }}
      />
    </Card>
  );
}
