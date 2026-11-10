"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { BadgeCheckIcon, BadgeXIcon, HistoryIcon, InfoIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusBadge } from "@/components/feedback/status-badge";
import { TextField } from "@/components/forms/form-fields";
import { PageHeader } from "@/components/layout/page-header";
import { createSessionHistory } from "@/features/auth/session-history";
import { errorMessage } from "@/lib/http/errors";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";
import { doctorsApi, type DoctorSummary, type VerificationAction } from "../api";

interface HistoryEntry {
  doctorId: string;
  action: VerificationAction;
  ok: boolean;
  doctor?: DoctorSummary;
  message?: string;
  at: number;
}

const useHistory = createSessionHistory<HistoryEntry>();

const schema = z.object({
  doctorId: z.uuid("Doctor IDs are UUIDs, e.g. 3f2b8c1e-…. Copy it exactly from the doctor's profile."),
});
type FormValues = z.infer<typeof schema>;

export function DoctorVerificationView() {
  const history = useHistory((state) => state.entries);
  const addHistory = useHistory((state) => state.add);
  const [pending, setPending] = useState<{ doctorId: string; action: VerificationAction } | null>(null);
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { doctorId: "" } });

  const mutation = useMutation({
    mutationFn: ({ doctorId, action }: { doctorId: string; action: VerificationAction }) =>
      doctorsApi.setVerification(doctorId, action),
    onSuccess: (doctor, { doctorId, action }) => {
      addHistory({ doctorId, action, ok: true, doctor, at: Date.now() });
      const who = doctor.name ? `${doctor.name}${doctor.bmdcRegNo ? ` (BMDC ${doctor.bmdcRegNo})` : ""}` : `Doctor ${doctorId}`;
      notify.success(action === "verify" ? "Doctor verified" : "Verification removed", who);
      form.reset({ doctorId: "" });
    },
    onError: (error, { doctorId, action }) => {
      addHistory({ doctorId, action, ok: false, message: errorMessage(error), at: Date.now() });
      notify.error(error, action === "verify" ? "Couldn't verify the doctor" : "Couldn't remove verification");
    },
  });

  const ask = (action: VerificationAction) =>
    form.handleSubmit(({ doctorId }) => setPending({ doctorId: doctorId.trim(), action }))();

  return (
    <>
      <PageHeader
        title="Doctor Verification"
        description="Mark a doctor's profile as verified, or remove the verification."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Change verification</CardTitle>
            <CardDescription>Verified doctors are shown as trusted to pharmacies and patients.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <Alert>
              <InfoIcon />
              <AlertDescription>
                The platform API has no doctor search, so enter the doctor&apos;s ID from their PharmaZ247 profile or
                registration record.
              </AlertDescription>
            </Alert>
            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void ask("verify");
              }}
              className="flex flex-col gap-4"
            >
              <TextField
                control={form.control}
                name="doctorId"
                label="Doctor ID"
                required
                autoFocus
                autoComplete="off"
                placeholder="e.g. 3f2b8c1e-9a4d-4c2e-8b1a-2d6f0e5c7a91"
              />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={mutation.isPending}>
                  <BadgeCheckIcon data-icon="inline-start" />
                  Verify doctor
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive"
                  disabled={mutation.isPending}
                  onClick={() => void ask("unverify")}
                >
                  <BadgeXIcon data-icon="inline-start" />
                  Remove verification
                </Button>
                {mutation.isPending && (
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Spinner /> Working…
                  </span>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>This session</CardTitle>
            <CardDescription>Actions you took since signing in. Cleared when you sign out.</CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            {history.length === 0 ? (
              <EmptyState icon={HistoryIcon} title="No actions yet" className="py-8" />
            ) : (
              <ul className="divide-y border-y">
                {history.map((entry) => (
                  <li key={`${entry.at}-${entry.doctorId}`} className="flex items-center justify-between gap-4 px-6 py-3">
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-medium">
                        {entry.doctor?.name ?? "Doctor"}
                        {entry.doctor?.bmdcRegNo && (
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">BMDC {entry.doctor.bmdcRegNo}</span>
                        )}
                      </span>
                      <span className="truncate font-mono text-[11px] text-muted-foreground">{entry.doctorId}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {formatDateTime(entry.at)}
                        {entry.message && ` · ${entry.message}`}
                      </span>
                    </div>
                    <StatusBadge tone={!entry.ok ? "danger" : entry.action === "verify" ? "success" : "warning"}>
                      {!entry.ok ? "Failed" : entry.action === "verify" ? "Verified" : "Unverified"}
                    </StatusBadge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        tone={pending?.action === "unverify" ? "destructive" : "default"}
        title={pending?.action === "verify" ? "Verify this doctor?" : "Remove this doctor's verification?"}
        description={
          <p>
            Doctor ID <strong className="font-mono text-foreground">{pending?.doctorId}</strong>{" "}
            {pending?.action === "verify"
              ? "will be marked as verified across PharmaZ247."
              : "will no longer be shown as verified."}
          </p>
        }
        confirmLabel={pending?.action === "verify" ? "Verify" : "Remove verification"}
        isPending={mutation.isPending}
        onConfirm={() => pending && mutation.mutateAsync(pending)}
      />
    </>
  );
}
