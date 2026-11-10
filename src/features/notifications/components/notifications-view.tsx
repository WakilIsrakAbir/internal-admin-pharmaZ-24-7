"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";
import { HistoryIcon, InfoIcon, OctagonAlertIcon, SendIcon, TriangleAlertIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { SelectField, TextareaField, TextField } from "@/components/forms/form-fields";
import { applyServerErrors } from "@/components/forms/server-errors";
import { PageHeader } from "@/components/layout/page-header";
import { createSessionHistory } from "@/features/auth/session-history";
import { CompanyPicker } from "@/features/companies/components/company-picker";
import { formatDateTime, pluralize } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { notificationsApi } from "../api";
import {
  BODY_MAX,
  emptyNotification,
  notificationFormSchema,
  SEVERITIES,
  type NotificationFormValues,
  type Severity,
} from "../schemas";

interface SentEntry {
  title: string;
  severity: Severity;
  audience: string;
  failed: number;
  at: number;
}

const useSent = createSessionHistory<SentEntry>();

const severityStyle: Record<Severity, { icon: typeof InfoIcon; tone: StatusTone; box: string }> = {
  INFO: { icon: InfoIcon, tone: "info", box: "bg-info/10 text-info" },
  WARNING: { icon: TriangleAlertIcon, tone: "warning", box: "bg-warning/10 text-warning" },
  CRITICAL: { icon: OctagonAlertIcon, tone: "danger", box: "bg-destructive/10 text-destructive" },
};

function audienceLabel(companies: { name: string }[]) {
  return companies.length === 1 ? companies[0].name : pluralize(companies.length, "company", "companies");
}

function Preview({ values }: { values: NotificationFormValues }) {
  const style = severityStyle[values.severity];
  const Icon = style.icon;
  return (
    <div className="flex gap-3 rounded-xl border bg-background p-4 shadow-xs">
      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", style.box)}>
        <Icon className="size-4.5" />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-medium wrap-break-word">{values.title?.trim() || "Notification title"}</p>
        <p className="text-sm whitespace-pre-line wrap-break-word text-muted-foreground">
          {values.body?.trim() || "Your message will appear here."}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">PharmaZ247 · just now</p>
      </div>
    </div>
  );
}

export function NotificationsView() {
  const sent = useSent((state) => state.entries);
  const addSent = useSent((state) => state.add);
  const [confirming, setConfirming] = useState<NotificationFormValues | null>(null);
  const form = useForm<NotificationFormValues>({
    resolver: zodResolver(notificationFormSchema),
    defaultValues: emptyNotification,
  });
  const values = useWatch({ control: form.control }) as NotificationFormValues;

  const send = useMutation({
    mutationFn: notificationsApi.broadcast,
    onSuccess: (result, submitted) => {
      addSent({
        title: submitted.title,
        severity: submitted.severity,
        audience: audienceLabel(result.sent),
        failed: result.failed.length,
        at: Date.now(),
      });
      if (result.failed.length === 0) {
        notify.success("Notification sent", `Delivered to ${audienceLabel(result.sent)}.`);
        form.reset(emptyNotification);
      } else {
        toast.warning(`Sent to ${result.sent.length}, failed for ${result.failed.length}`, {
          description: result.failed.map((f) => `${f.name}: ${f.error}`).join("\n"),
        });
        form.setValue("companies", result.failed.map(({ id, name }) => ({ id, name })));
      }
    },
    onError: (error) => {
      if (!applyServerErrors(form.setError, error, ["title", "body", "actionUrl"])) {
        notify.error(error, "Couldn't send the notification");
      }
    },
  });

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Send a system notification to the inbox of one or more companies."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <form onSubmit={form.handleSubmit(setConfirming)} noValidate>
          <Card>
            <CardHeader>
              <CardTitle>Compose</CardTitle>
              <CardDescription>Keep it short and actionable. Notifications can&apos;t be recalled.</CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup className="gap-5">
                <Controller
                  control={form.control}
                  name="companies"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel>
                        Send to<span className="-ml-1 text-destructive">*</span>
                      </FieldLabel>
                      <CompanyPicker value={field.value} onChange={field.onChange} invalid={fieldState.invalid} />
                      <FieldDescription>One notification is created per company.</FieldDescription>
                      <FieldError errors={[fieldState.error]} />
                    </Field>
                  )}
                />
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
                  <TextField control={form.control} name="title" label="Title" required placeholder="e.g. Scheduled maintenance tonight" />
                  <SelectField
                    control={form.control}
                    name="severity"
                    label="Severity"
                    options={SEVERITIES.map((s) => ({ value: s.value, label: s.label }))}
                  />
                </div>
                <TextareaField
                  control={form.control}
                  name="body"
                  label="Message"
                  required
                  rows={6}
                  maxLength={BODY_MAX}
                  placeholder="What should people know, and what should they do?"
                />
                <TextField
                  control={form.control}
                  name="actionUrl"
                  label="Link"
                  placeholder="Optional, e.g. /settings/billing"
                  description="Where the notification takes the user when clicked."
                />
              </FieldGroup>
            </CardContent>
            <CardFooter className="justify-end gap-2 border-t">
              <Button type="button" variant="ghost" onClick={() => form.reset(emptyNotification)} disabled={send.isPending}>
                Clear
              </Button>
              <Button type="submit" disabled={send.isPending}>
                {send.isPending ? <Spinner data-icon="inline-start" /> : <SendIcon data-icon="inline-start" />}
                Review and send
              </Button>
            </CardFooter>
          </Card>
        </form>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Preview</CardTitle>
              <CardDescription>Roughly how recipients will see it.</CardDescription>
            </CardHeader>
            <CardContent>
              <Preview values={values} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Sent this session</CardTitle>
              <CardDescription>The API keeps no history for this screen, so this list clears when you sign out.</CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              {sent.length === 0 ? (
                <EmptyState icon={HistoryIcon} title="Nothing sent yet" className="py-8" />
              ) : (
                <ul className="divide-y border-y">
                  {sent.map((entry) => (
                    <li key={entry.at} className="flex items-center justify-between gap-4 px-6 py-3">
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate font-medium">{entry.title}</span>
                        <span className="truncate text-xs text-muted-foreground">
                          {entry.audience}
                          {entry.failed > 0 && ` · ${entry.failed} failed`} · {formatDateTime(entry.at)}
                        </span>
                      </div>
                      <StatusBadge tone={severityStyle[entry.severity].tone}>
                        {SEVERITIES.find((s) => s.value === entry.severity)?.label}
                      </StatusBadge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
        title="Send this notification?"
        tone={confirming?.severity === "CRITICAL" ? "destructive" : "default"}
        description={
          <div className="flex flex-col gap-3">
            <p>
              It goes to <strong className="text-foreground">{confirming && audienceLabel(confirming.companies)}</strong>{" "}
              right away and can&apos;t be recalled.
            </p>
            {confirming && <Preview values={confirming} />}
          </div>
        }
        confirmLabel="Send now"
        isPending={send.isPending}
        onConfirm={() => confirming && send.mutateAsync(confirming)}
      />
    </>
  );
}
