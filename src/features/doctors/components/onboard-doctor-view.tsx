"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  BuildingIcon,
  CheckIcon,
  ImagePlusIcon,
  InfoIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
  UserRoundCogIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { TextField } from "@/components/forms/form-fields";
import { PasswordField } from "@/components/forms/password-field";
import { applyServerErrors } from "@/components/forms/server-errors";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { useCreateDoctor } from "../hooks";
import {
  doctorRegisterFields,
  doctorRegisterSchema,
  emptyDoctorRegister,
  type DoctorRegisterValues,
} from "../schemas";

type SectionId = "profile" | "account";
type FieldName = keyof DoctorRegisterValues;

const SECTIONS: readonly { id: SectionId; title: string; description: string; icon: LucideIcon; fields: readonly FieldName[] }[] = [
  {
    id: "profile",
    title: "Doctor profile & BMDC",
    description: "Identity, BMDC registration number, specialities and optional photo.",
    icon: StethoscopeIcon,
    fields: ["fullName", "bmdcRegNo", "primarySpeciality", "attachedHospital", "additionalSpecialities"],
  },
  {
    id: "account",
    title: "Portal login account",
    description: "Mobile number for OTP login and password for portal access.",
    icon: UserRoundCogIcon,
    fields: ["phone", "email", "password"],
  },
];

const CREATES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: StethoscopeIcon, title: "Doctor registry row", text: "Created active and unverified." },
  { icon: UserRoundCogIcon, title: "Doctor portal login", text: "Signs in with phone OTP or password." },
  { icon: ShieldCheckIcon, title: "Next: Verify BMDC", text: "Unlocks chamber creation on the doctor page." },
  { icon: BuildingIcon, title: "Next: Independent chambers", text: "Add chambers, fees and schedules once verified." },
];

const shape = doctorRegisterSchema.shape;
const fieldOk = (field: FieldName, value: unknown) => shape[field].safeParse(value).success;
const isRequired = (field: FieldName) => !fieldOk(field, "");

function sectionProgress(fields: readonly FieldName[], values: DoctorRegisterValues) {
  const required = fields.filter(isRequired);
  const done = required.filter((field) => fieldOk(field, values[field])).length;
  return {
    done,
    required: required.length,
    complete: done === required.length && fields.every((field) => fieldOk(field, values[field])),
  };
}

function scrollToSection(id: SectionId) {
  document.getElementById(`onboard-doctor-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export function OnboardDoctorView() {
  const router = useRouter();
  const createDoctor = useCreateDoctor();
  const formRef = useRef<HTMLFormElement>(null);

  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const form = useForm<DoctorRegisterValues>({
    resolver: zodResolver(doctorRegisterSchema),
    defaultValues: emptyDoctorRegister,
    mode: "onTouched",
    shouldFocusError: false,
  });
  const values = useWatch({ control: form.control }) as DoctorRegisterValues;

  const progress = Object.fromEntries(
    SECTIONS.map((section) => [section.id, sectionProgress(section.fields, values)]),
  ) as Record<SectionId, { done: number; required: number; complete: boolean }>;

  const totals = Object.values(progress).reduce(
    (sum, p) => ({ done: sum.done + p.done, required: sum.required + p.required }),
    { done: 0, required: 0 },
  );
  const percent = totals.required ? Math.round((totals.done / totals.required) * 100) : 0;
  const remaining = totals.required - totals.done;

  function onPhotoChange(file: File | null) {
    if (!file) {
      setPhoto(null);
      setPhotoPreview(null);
      return;
    }
    if (!file.type.startsWith("image/")) {
      notify.error(new Error("Select an image file (PNG, JPG, or WebP)."), "Invalid photo");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      notify.error(new Error("Keep the profile photo under 5 MB."), "Photo too large");
      return;
    }
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  function revealFirstError() {
    window.setTimeout(() => {
      const target = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      target?.focus({ preventScroll: true });
    }, 60);
  }

  async function submit(formValues: DoctorRegisterValues) {
    try {
      const created = await createDoctor.mutateAsync({ values: formValues, photo });
      router.push(created.doctorId ? `/doctors/detail?id=${encodeURIComponent(created.doctorId)}` : "/doctors");
    } catch (error) {
      if (applyServerErrors(form.setError, error, doctorRegisterFields)) {
        revealFirstError();
        notify.error(error, "Please fix the highlighted fields");
      } else {
        notify.error(error, "Couldn't onboard the doctor");
      }
    }
  }

  return (
    <>
      <PageHeader
        back={{ href: "/doctors", label: "Doctors" }}
        title="Onboard a doctor"
        description="One form creates the doctor profile and portal login. Verify BMDC next to add independent chambers."
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <form
          ref={formRef}
          onSubmit={(event) => void form.handleSubmit(submit, revealFirstError)(event)}
          noValidate
          className="flex min-w-0 flex-col gap-6"
        >
          <Card
            id="onboard-doctor-profile"
            className="scroll-mt-[calc(var(--page-header-height,0px)+1rem)] [--card-spacing:--spacing(5)]"
          >
            <CardHeader className="border-b">
              <div className="flex items-start gap-3">
                <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <StethoscopeIcon className="size-5" />
                  <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border-2 border-card bg-primary text-[10px] font-semibold text-primary-foreground tabular-nums">
                    1
                  </span>
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <CardTitle>{SECTIONS[0].title}</CardTitle>
                  <CardDescription>{SECTIONS[0].description}</CardDescription>
                </div>
              </div>
              <CardAction>
                <SectionBadge progress={progress.profile} />
              </CardAction>
            </CardHeader>
            <CardContent className="grid gap-x-4 gap-y-5 md:grid-cols-6">
              <TextField
                control={form.control}
                name="fullName"
                label="Full name"
                required
                className="md:col-span-4"
                placeholder="e.g. Dr. Md. Rahim Uddin"
              />
              <TextField
                control={form.control}
                name="bmdcRegNo"
                label="BMDC registration no."
                required
                className="md:col-span-2"
                placeholder="e.g. A-12345"
                description="Up to 10 letters, digits, - or ,"
              />
              <TextField
                control={form.control}
                name="primarySpeciality"
                label="Primary speciality"
                required
                className="md:col-span-3"
                placeholder="e.g. Cardiology"
              />
              <TextField
                control={form.control}
                name="attachedHospital"
                label="Attached hospital"
                className="md:col-span-3"
                placeholder="e.g. Square Hospital, Dhaka"
              />
              <TextField
                control={form.control}
                name="additionalSpecialities"
                label="Additional specialities"
                className="md:col-span-6"
                placeholder="e.g. Interventional Cardiology, Echocardiography"
                description="Optional, comma-separated (max 20)."
              />
              <Field className="md:col-span-6">
                <FieldLabel htmlFor="doctor-photo">Profile photo (optional)</FieldLabel>
                <div className="flex flex-wrap items-center gap-4">
                  {photoPreview ? (
                    <div className="relative size-16 overflow-hidden rounded-lg border bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photoPreview} alt="Doctor preview" className="size-full object-cover" />
                    </div>
                  ) : (
                    <div className="flex size-16 items-center justify-center rounded-lg border border-dashed text-muted-foreground">
                      <ImagePlusIcon className="size-5" />
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border bg-background px-3 py-1.5 text-sm font-medium hover:bg-accent">
                      <input
                        id="doctor-photo"
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(event) => onPhotoChange(event.target.files?.[0] ?? null)}
                      />
                      {photo ? "Change photo" : "Choose photo"}
                    </label>
                    {photo && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => onPhotoChange(null)}>
                        <XIcon data-icon="inline-start" />
                        Remove ({photo.name})
                      </Button>
                    )}
                  </div>
                </div>
                <FieldDescription>Sent as an optional multipart image (max 5 MB).</FieldDescription>
              </Field>
            </CardContent>
          </Card>

          <Card
            id="onboard-doctor-account"
            className="scroll-mt-[calc(var(--page-header-height,0px)+1rem)] [--card-spacing:--spacing(5)]"
          >
            <CardHeader className="border-b">
              <div className="flex items-start gap-3">
                <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <UserRoundCogIcon className="size-5" />
                  <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border-2 border-card bg-primary text-[10px] font-semibold text-primary-foreground tabular-nums">
                    2
                  </span>
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <CardTitle>{SECTIONS[1].title}</CardTitle>
                  <CardDescription>{SECTIONS[1].description}</CardDescription>
                </div>
              </div>
              <CardAction>
                <SectionBadge progress={progress.account} />
              </CardAction>
            </CardHeader>
            <CardContent className="grid gap-x-4 gap-y-5 md:grid-cols-6">
              <TextField
                control={form.control}
                name="phone"
                label="Mobile number"
                type="tel"
                inputMode="tel"
                required
                className="md:col-span-3"
                placeholder="01712345678"
              />
              <TextField
                control={form.control}
                name="email"
                label="Email (optional)"
                type="email"
                className="md:col-span-3"
                placeholder="doctor@example.com"
              />
              <PasswordField
                control={form.control}
                className="md:col-span-6"
                description="8–72 characters. Copy it now and share it with the doctor privately."
              />
            </CardContent>
          </Card>

          {/* Action bar: stays at the bottom of the window while the form scrolls. */}
          <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card/95 px-4 py-3 shadow-lg backdrop-blur supports-backdrop-filter:bg-card/80">
            <div className="flex min-w-0 items-center gap-3">
              <ProgressRing percent={percent} />
              <div className="flex flex-col">
                <span className="text-sm font-medium">
                  {remaining === 0 ? "Ready to create" : `${remaining} required ${remaining === 1 ? "item" : "items"} left`}
                </span>
                <span className="text-xs text-muted-foreground">Nothing is saved until you click Create doctor.</span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" asChild>
                <Link href="/doctors">Cancel</Link>
              </Button>
              <Button type="submit" disabled={createDoctor.isPending}>
                {createDoctor.isPending ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
                {createDoctor.isPending ? "Creating…" : "Create doctor"}
              </Button>
            </div>
          </div>
        </form>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-[calc(var(--page-header-height,0px)+1rem)]" aria-label="Doctor onboarding checklist">
          <Card size="sm">
            <CardHeader>
              <CardTitle>Checklist</CardTitle>
              <CardDescription className="tabular-nums">
                {totals.done} of {totals.required} required items done
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div
                className="h-1.5 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${percent}%` }} />
              </div>
              <ol className="-mx-2 flex flex-col">
                {SECTIONS.map((section, index) => {
                  const p = progress[section.id];
                  return (
                    <li key={section.id}>
                      <button
                        type="button"
                        onClick={() => scrollToSection(section.id)}
                        className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-accent"
                      >
                        <span
                          className={cn(
                            "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums",
                            p.complete ? "border-success bg-success text-white" : "text-muted-foreground",
                          )}
                        >
                          {p.complete ? <CheckIcon className="size-3.5" /> : index + 1}
                        </span>
                        <span className="flex-1 text-sm">{section.title}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {p.done}/{p.required}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </CardContent>
          </Card>

          <Card size="sm">
            <CardHeader>
              <CardTitle>What gets created</CardTitle>
              <CardDescription>Starts unverified; verify BMDC next to add chambers.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-3">
                {CREATES.map(({ icon: Icon, title, text }) => (
                  <li key={title} className="flex gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                      <Icon className="size-4" />
                    </span>
                    <span className="flex flex-col">
                      <span className="text-sm font-medium">{title}</span>
                      <span className="text-xs text-muted-foreground">{text}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <p className="flex gap-2 px-1 text-xs text-muted-foreground">
            <InfoIcon className="size-4 shrink-0" />
            After creating the doctor, you&apos;ll go to the Doctor page to verify BMDC and create independent chambers.
          </p>
        </aside>
      </div>
    </>
  );
}

function SectionBadge({ progress }: { progress: { done: number; required: number; complete: boolean } }) {
  if (progress.complete) {
    return (
      <Badge variant="outline" className="border-success/40 bg-success/10 text-success">
        <CheckIcon data-icon="inline-start" />
        Complete
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="text-muted-foreground tabular-nums">
      {progress.done}/{progress.required} required
    </Badge>
  );
}

function ProgressRing({ percent }: { percent: number }) {
  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg viewBox="0 0 36 36" className="size-9 shrink-0 -rotate-90" aria-hidden>
      <circle cx="18" cy="18" r={radius} fill="none" strokeWidth="3.5" className="stroke-muted" />
      <circle
        cx="18"
        cy="18"
        r={radius}
        fill="none"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - percent / 100)}
        className={cn("transition-[stroke-dashoffset] duration-300", percent === 100 ? "stroke-success" : "stroke-primary")}
      />
    </svg>
  );
}
