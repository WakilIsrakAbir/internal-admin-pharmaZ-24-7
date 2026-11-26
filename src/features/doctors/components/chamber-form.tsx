"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon, ShieldAlertIcon, ShieldCheckIcon, Trash2Icon } from "lucide-react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel, FieldSeparator } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { SelectField, TextareaField, TextField } from "@/components/forms/form-fields";
import { LocationPicker } from "@/components/forms/location-picker";
import { applyServerErrors } from "@/components/forms/server-errors";
import { GeoCascadeFields } from "@/features/geography/components/geo-cascade-fields";
import { ApiError } from "@/lib/http/errors";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { useCreateChamber, useVerifyDoctor } from "../hooks";
import {
  chamberCreateFields,
  chamberCreateSchema,
  CONSULTATION_TYPES,
  DAYS_OF_WEEK,
  emptyAvailabilitySession,
  emptyChamberCreate,
  PRACTICE_TYPES,
  SESSION_CONSULTATION_TYPES,
  type ChamberCreateValues,
  type DoctorChamber,
} from "../schemas";

function SubHeading({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="flex flex-col gap-0.5 md:col-span-6">
      <h3 className="text-sm font-medium">{children}</h3>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ChamberForm({
  doctorId,
  doctorName,
  doctorVerified,
  onCreated,
  submitLabel = "Create chamber",
}: {
  doctorId: string;
  doctorName?: string;
  /** When explicitly false, chamber creation is blocked until BMDC verification runs. */
  doctorVerified?: boolean;
  onCreated?: (chamber: DoctorChamber) => void;
  submitLabel?: string;
}) {
  const createChamber = useCreateChamber();
  const verifyDoctor = useVerifyDoctor();
  const [needsVerification, setNeedsVerification] = useState(false);

  const form = useForm<ChamberCreateValues>({
    resolver: zodResolver(chamberCreateSchema),
    defaultValues: emptyChamberCreate,
    mode: "onTouched",
  });
  const { control, setValue } = form;
  const sessions = useFieldArray({ control, name: "availability" });

  const lat = useWatch({ control, name: "gpsLat" });
  const lng = useWatch({ control, name: "gpsLng" });
  const latError = form.formState.errors.gpsLat;
  const lngError = form.formState.errors.gpsLng;
  const availabilityWatch = useWatch({ control, name: "availability" });

  const isExplicitlyUnverified = doctorVerified === false;
  const showVerifyPrompt = isExplicitlyUnverified || needsVerification;

  async function handleVerify() {
    try {
      await verifyDoctor.mutateAsync(doctorId);
      setNeedsVerification(false);
    } catch {
      // Toast handled by useVerifyDoctor.onError
    }
  }

  async function submit(values: ChamberCreateValues) {
    if (isExplicitlyUnverified) {
      notify.error(new Error("Verify the doctor's BMDC registration before creating a chamber."), "Verification required");
      return;
    }
    try {
      const chamber = await createChamber.mutateAsync({ doctorId, values });
      setNeedsVerification(false);
      form.reset(emptyChamberCreate);
      onCreated?.(chamber);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && /verif/i.test(error.message)) {
        setNeedsVerification(true);
      }
      if (applyServerErrors(form.setError, error, chamberCreateFields)) {
        notify.error(error, "Please fix the highlighted fields");
      } else {
        notify.error(error, "Couldn't create the chamber");
      }
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {showVerifyPrompt && (
        <Alert className="border-warning/40 bg-warning/10">
          <ShieldAlertIcon className="size-4 text-warning" />
          <AlertTitle>BMDC verification required</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {doctorName ? `${doctorName} must be` : "This doctor must be"} verified before an independent chamber can be created.
            </span>
            <Button type="button" size="sm" onClick={() => void handleVerify()} disabled={verifyDoctor.isPending}>
              {verifyDoctor.isPending ? <Spinner data-icon="inline-start" /> : <ShieldCheckIcon data-icon="inline-start" />}
              Verify BMDC now
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <form onSubmit={(event) => void form.handleSubmit(submit)(event)} noValidate className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Chamber details &amp; consultation settings</CardTitle>
            <CardDescription>
              Independent chamber owned by {doctorName ?? `doctor ${doctorId.slice(0, 8)}…`}.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-x-4 gap-y-5 md:grid-cols-6">
            <TextField
              control={control}
              name="name"
              label="Chamber name"
              required
              className="md:col-span-4"
              placeholder="e.g. Dhanmondi Evening Chamber"
            />
            <TextField
              control={control}
              name="phone"
              label="Chamber phone"
              type="tel"
              inputMode="tel"
              className="md:col-span-2"
              placeholder="01XXXXXXXXX"
            />
            <SelectField
              control={control}
              name="consultationType"
              label="Consultation type"
              className="md:col-span-2"
              options={[...CONSULTATION_TYPES]}
            />
            <SelectField
              control={control}
              name="practiceType"
              label="Practice type"
              className="md:col-span-2"
              options={[...PRACTICE_TYPES]}
            />
            <TextField
              control={control}
              name="avgConsultationTime"
              label="Avg. minutes / patient"
              inputMode="numeric"
              className="md:col-span-2"
              placeholder="15"
            />
            <TextField
              control={control}
              name="room"
              label="Room"
              className="md:col-span-2"
              placeholder="e.g. Room 3B"
            />
            <TextField
              control={control}
              name="lift"
              label="Lift floor"
              inputMode="numeric"
              className="md:col-span-2"
              placeholder="e.g. 3"
            />
            <TextField
              control={control}
              name="scheduleEffectiveFrom"
              label="Schedule effective from"
              type="date"
              className="md:col-span-2"
            />
            <TextareaField
              control={control}
              name="notes"
              label="Visitor notes"
              rows={2}
              maxLength={2000}
              className="md:col-span-6"
              placeholder="e.g. Ground floor, near reception"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Location</CardTitle>
            <CardDescription>Address, Bangladesh geography filters, and optional map coordinates.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-x-4 gap-y-5 md:grid-cols-6">
            <div className="md:col-span-6">
              <GeoCascadeFields control={control} setValue={setValue} />
            </div>
            <TextField
              control={control}
              name="address"
              label="Street address"
              className="md:col-span-4"
              placeholder="House 12, Road 5, Dhanmondi, Dhaka"
            />
            <TextField
              control={control}
              name="postalCode"
              label="Postal code"
              inputMode="numeric"
              className="md:col-span-2"
              placeholder="1209"
            />
            <FieldSeparator className="md:col-span-6" />
            <SubHeading hint="Optional: paste a Google Maps link or enter coordinates directly.">
              Map location
            </SubHeading>
            <div className="md:col-span-6">
              <LocationPicker
                lat={lat}
                lng={lng}
                invalid={Boolean(latError || lngError)}
                hint="Paste a Google Maps pin URL or enter latitude & longitude below."
                searchAriaLabel="Paste Google Maps link or coordinates for the chamber"
                onChange={(nextLat, nextLng) => {
                  const options = { shouldDirty: true, shouldTouch: true, shouldValidate: true };
                  setValue("gpsLat", nextLat, options);
                  setValue("gpsLng", nextLng, options);
                }}
              />
            </div>
            <TextField
              control={control}
              name="gpsLat"
              label="Latitude"
              inputMode="decimal"
              className="md:col-span-3"
              placeholder="e.g. 23.746500"
            />
            <TextField
              control={control}
              name="gpsLng"
              label="Longitude"
              inputMode="decimal"
              className="md:col-span-3"
              placeholder="e.g. 90.376000"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Visit fees (BDT)</CardTitle>
            <CardDescription>Optional consultation fees stored with the chamber.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-x-4 gap-y-5 md:grid-cols-4">
            <TextField control={control} name="feeFirstVisit" label="First visit" inputMode="decimal" placeholder="e.g. 800" />
            <TextField control={control} name="feeReportView" label="Report view" inputMode="decimal" placeholder="e.g. 500" />
            <TextField
              control={control}
              name="feeSecondVisitWithinMonth"
              label="Follow-up (within month)"
              inputMode="decimal"
              placeholder="e.g. 300"
            />
            <TextField
              control={control}
              name="feeSecondVisitAfterMonth"
              label="Follow-up (after month)"
              inputMode="decimal"
              placeholder="e.g. 600"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Availability sessions</CardTitle>
              <CardDescription>Optional recurring or one-off sessions created atomically with the chamber (max 20).</CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sessions.fields.length >= 20}
              onClick={() => sessions.append(emptyAvailabilitySession())}
            >
              <PlusIcon data-icon="inline-start" />
              Add session
            </Button>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {sessions.fields.length === 0 ? (
              <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                No availability sessions added yet. You can add them now or skip and create just the chamber.
              </p>
            ) : (
              sessions.fields.map((item, index) => {
                const mode = availabilityWatch?.[index]?.scheduleMode ?? "days";
                return (
                  <div key={item.id} className="flex flex-col gap-4 rounded-lg border p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">Session {index + 1}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={() => sessions.remove(index)}
                      >
                        <Trash2Icon data-icon="inline-start" />
                        Remove
                      </Button>
                    </div>

                    <div className="grid gap-x-4 gap-y-4 md:grid-cols-6">
                      <TextField
                        control={control}
                        name={`availability.${index}.sessionName`}
                        label="Session name"
                        required
                        className="md:col-span-3"
                        placeholder="e.g. Evening Session"
                      />
                      <TextField
                        control={control}
                        name={`availability.${index}.sessionStart`}
                        label="Start time"
                        type="time"
                        required
                        className="md:col-span-1"
                      />
                      <TextField
                        control={control}
                        name={`availability.${index}.sessionEnd`}
                        label="End time"
                        type="time"
                        required
                        className="md:col-span-1"
                      />
                      <TextField
                        control={control}
                        name={`availability.${index}.avgConsultationTime`}
                        label="Min / patient"
                        inputMode="numeric"
                        className="md:col-span-1"
                        placeholder="15"
                      />

                      <div className="flex flex-col gap-2 md:col-span-6">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-muted-foreground">Schedule:</span>
                          <Button
                            type="button"
                            size="xs"
                            variant={mode === "days" ? "default" : "outline"}
                            onClick={() => setValue(`availability.${index}.scheduleMode`, "days", { shouldValidate: true })}
                          >
                            Recurring days
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant={mode === "date" ? "default" : "outline"}
                            onClick={() => setValue(`availability.${index}.scheduleMode`, "date", { shouldValidate: true })}
                          >
                            Specific date
                          </Button>
                        </div>

                        {mode === "days" ? (
                          <Controller
                            control={control}
                            name={`availability.${index}.daysOfWeek`}
                            render={({ field, fieldState }) => {
                              const current = new Set(field.value);
                              const toggle = (day: string) => {
                                const next = new Set(current);
                                if (next.has(day)) next.delete(day);
                                else next.add(day);
                                field.onChange([...next]);
                              };
                              return (
                                <Field data-invalid={fieldState.invalid}>
                                  <div className="flex flex-wrap gap-1.5">
                                    {DAYS_OF_WEEK.map((day) => {
                                      const checked = current.has(day.value);
                                      return (
                                        <button
                                          key={day.value}
                                          type="button"
                                          onClick={() => toggle(day.value)}
                                          className={cn(
                                            "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                                            checked
                                              ? "border-primary bg-primary text-primary-foreground"
                                              : "bg-background text-foreground hover:bg-accent",
                                          )}
                                        >
                                          {day.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                  <FieldError errors={[fieldState.error]} />
                                </Field>
                              );
                            }}
                          />
                        ) : (
                          <TextField
                            control={control}
                            name={`availability.${index}.specificDate`}
                            label="Specific date"
                            type="date"
                            required
                            className="max-w-xs"
                          />
                        )}
                      </div>

                      <Controller
                        control={control}
                        name={`availability.${index}.consultationTypes`}
                        render={({ field }) => {
                          const current = new Set(field.value);
                          const toggle = (val: string, on: boolean) => {
                            const next = new Set(current);
                            if (on) next.add(val);
                            else next.delete(val);
                            field.onChange([...next]);
                          };
                          return (
                            <Field className="md:col-span-6">
                              <FieldLabel>Accepted consultation modes</FieldLabel>
                              <div className="flex flex-wrap gap-4">
                                {SESSION_CONSULTATION_TYPES.map((ct) => {
                                  const cid = `session-${index}-${ct.value}`;
                                  return (
                                    <label key={ct.value} htmlFor={cid} className="flex cursor-pointer items-center gap-2 text-sm">
                                      <Checkbox
                                        id={cid}
                                        checked={current.has(ct.value)}
                                        onCheckedChange={(v) => toggle(ct.value, v === true)}
                                      />
                                      {ct.label}
                                    </label>
                                  );
                                })}
                              </div>
                              <FieldDescription>Leave all unchecked to accept all consultation modes.</FieldDescription>
                            </Field>
                          );
                        }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Button type="submit" disabled={createChamber.isPending || isExplicitlyUnverified}>
            {createChamber.isPending && <Spinner data-icon="inline-start" />}
            {createChamber.isPending ? "Creating chamber…" : submitLabel}
          </Button>
        </div>
      </form>
    </div>
  );
}
