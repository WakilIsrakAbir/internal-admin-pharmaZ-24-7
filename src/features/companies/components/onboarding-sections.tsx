"use client";

import { useId, useState } from "react";
import { Controller, useFormState, useWatch, type UseFormReturn } from "react-hook-form";
import { CheckIcon, RotateCcwIcon } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel, FieldSeparator } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { SelectField, TextareaField, TextField } from "@/components/forms/form-fields";
import { GeoCascadeFields } from "@/features/geography/components/geo-cascade-fields";
import { useModuleCatalog } from "@/features/modules/hooks";
import { PlatformKeyInline } from "@/features/platform-key/components/platform-key-inline";
import { usePlatformKeyStatus } from "@/features/platform-key/platform-key";
import { cn } from "@/lib/utils";
import { ONBOARDING_MODULES, resolveOnboardingModules } from "../onboarding-modules";
import { branchCodeFrom, type OnboardingSectionId, type OnboardingValues } from "../schemas";
import { LocationPicker } from "./location-picker";
import { PasswordField } from "./password-field";

type Form = UseFormReturn<OnboardingValues>;

export const CURRENCIES = [
  { value: "BDT", label: "BDT · Bangladeshi Taka" },
  { value: "USD", label: "USD · US Dollar" },
  { value: "EUR", label: "EUR · Euro" },
  { value: "GBP", label: "GBP · British Pound" },
  { value: "INR", label: "INR · Indian Rupee" },
  { value: "AED", label: "AED · UAE Dirham" },
  { value: "SAR", label: "SAR · Saudi Riyal" },
];

export const LICENCE_TYPES = [
  { value: "FORM_7", label: "Form 7" },
  { value: "FORM_7A", label: "Form 7A" },
];

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

export interface SectionProgress {
  done: number;
  required: number;
  complete: boolean;
}

export function SectionCard({
  id,
  step,
  icon: Icon,
  title,
  description,
  progress,
  children,
}: {
  id: OnboardingSectionId;
  step: number;
  icon: LucideIcon;
  title: string;
  description: string;
  progress: SectionProgress;
  children: React.ReactNode;
}) {
  return (
    <Card id={`onboard-${id}`} className="scroll-mt-6 [--card-spacing:--spacing(5)]" aria-labelledby={`onboard-${id}-title`}>
      <CardHeader className="border-b">
        <div className="flex items-start gap-3">
          <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="size-5" />
            <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border-2 border-card bg-primary text-[10px] font-semibold text-primary-foreground tabular-nums">
              {step}
            </span>
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <CardTitle id={`onboard-${id}-title`}>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
        <CardAction>
          <SectionBadge progress={progress} />
        </CardAction>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function SectionBadge({ progress }: { progress: SectionProgress }) {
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

function SubHeading({ children, hint }: { children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 md:col-span-6">
      <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{children}</h3>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
}

function Required() {
  return (
    <span aria-hidden className="-ml-1 text-destructive">
      *
    </span>
  );
}

// ---------------------------------------------------------------------------
// 1. Company information (+ DGDA licence of the main branch)
// ---------------------------------------------------------------------------

export function CompanyFields({ form }: { form: Form }) {
  const { control } = form;
  return (
    <div className="grid gap-x-4 gap-y-5 md:grid-cols-6">
      <TextField
        control={control}
        name="companyName"
        label="Company name"
        required
        autoFocus
        className="md:col-span-6"
        placeholder="e.g. Shapla Pharmacy Ltd."
        description="The server builds the tenant code from this name, e.g. SHAPLA-PHARMACY-LTD."
      />
      <TextField control={control} name="taxIdentificationNo" label="TIN" required className="md:col-span-2" placeholder="Tax identification no." />
      <TextField control={control} name="registrationNo" label="Registration no." className="md:col-span-2" placeholder="Optional" />
      <SelectField control={control} name="currencyCode" label="Currency" required className="md:col-span-2" options={CURRENCIES} />

      <FieldSeparator className="md:col-span-6" />
      <SubHeading hint="Main branch's drug licence. The certificate is uploaded later from the app.">DGDA licence</SubHeading>
      <TextField control={control} name="dgdaLicenseNo" label="Licence number" required className="md:col-span-3" placeholder="Up to 20 characters" />
      <SelectField
        control={control}
        name="dgdaLicenseType"
        label="Licence type"
        required
        className="md:col-span-3"
        placeholder="Select type"
        options={LICENCE_TYPES}
      />
      <TextField control={control} name="dgdaIssueDate" label="Issue date" type="date" className="md:col-span-3" />
      <TextField control={control} name="dgdaExpiryDate" label="Expiry date" type="date" required className="md:col-span-3" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Super admin account
// ---------------------------------------------------------------------------

export function AdminFields({ form }: { form: Form }) {
  const { control } = form;
  return (
    <div className="grid gap-x-4 gap-y-5 md:grid-cols-6">
      <TextField control={control} name="firstName" label="First name" required className="md:col-span-3" autoComplete="off" />
      <TextField control={control} name="lastName" label="Last name" required className="md:col-span-3" autoComplete="off" />
      <TextField
        control={control}
        name="userName"
        label="Username"
        required
        className="md:col-span-3"
        autoComplete="off"
        placeholder="e.g. shapla.admin"
        description="Used to sign in to the PharmaZ247 app."
      />
      <TextField control={control} name="email" label="Email" type="email" required className="md:col-span-3" autoComplete="off" placeholder="owner@example.com" />
      <TextField control={control} name="phone" label="Mobile" type="tel" required className="md:col-span-2" inputMode="tel" placeholder="01XXXXXXXXX" />
      <PasswordField control={control} className="md:col-span-4" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Main branch
// ---------------------------------------------------------------------------

function BranchNameAndCode({ form }: { form: Form }) {
  const { control, setValue, getFieldState } = form;
  const nameId = useId();
  const codeId = useId();
  /** The code follows the branch name until the admin types their own. */
  const [codeEdited, setCodeEdited] = useState(false);

  function syncCode(name: string) {
    setValue("branchCode", branchCodeFrom(name), { shouldValidate: Boolean(getFieldState("branchCode").error), shouldDirty: true });
  }

  return (
    <>
      <Controller
        control={control}
        name="branchName"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid} className="md:col-span-4">
            <FieldLabel htmlFor={nameId}>
              Branch name
              <Required />
            </FieldLabel>
            <Input
              {...field}
              id={nameId}
              placeholder="e.g. Dhanmondi Branch"
              aria-invalid={fieldState.invalid}
              onChange={(event) => {
                field.onChange(event);
                if (!codeEdited) syncCode(event.target.value);
              }}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
      <Controller
        control={control}
        name="branchCode"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid} className="md:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor={codeId}>
                Branch code
                <Required />
              </FieldLabel>
              {codeEdited ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="-my-1 text-muted-foreground"
                  onClick={() => {
                    setCodeEdited(false);
                    syncCode(form.getValues("branchName"));
                  }}
                >
                  <RotateCcwIcon data-icon="inline-start" />
                  Auto
                </Button>
              ) : (
                <Badge variant="secondary" className="h-5 text-[10px]">
                  Auto
                </Badge>
              )}
            </div>
            <Input
              {...field}
              id={codeId}
              className="font-mono uppercase"
              placeholder="DHANMONDI-BRANCH"
              aria-invalid={fieldState.invalid}
              onChange={(event) => {
                setCodeEdited(true);
                field.onChange(event.target.value.toUpperCase());
              }}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
    </>
  );
}

export function BranchFields({ form }: { form: Form }) {
  const { control, setValue } = form;
  const [lat, lng] = useWatch({ control, name: ["gpsLat", "gpsLng"] });
  // useFormState (not form.formState): the React Compiler memoizes this component on `form`.
  const { errors } = useFormState({ control, name: ["gpsLat", "gpsLng"] });
  const latError = errors.gpsLat;
  const lngError = errors.gpsLng;

  return (
    <div className="grid gap-x-4 gap-y-5 md:grid-cols-6">
      <BranchNameAndCode form={form} />

      <FieldSeparator className="md:col-span-6" />
      <SubHeading>Address</SubHeading>
      <div className="md:col-span-6">
        <GeoCascadeFields control={control} setValue={setValue} required />
      </div>
      <TextareaField
        control={control}
        name="branchAddress"
        label="Street address"
        required
        rows={2}
        maxLength={2000}
        className="md:col-span-4"
        placeholder="House, road, area, landmark"
      />
      <TextField control={control} name="postalCode" label="Postal code" className="md:col-span-2" inputMode="numeric" placeholder="e.g. 1209" />

      <FieldSeparator className="md:col-span-6" />
      <SubHeading hint="Search, paste a Google Maps link, click the map or type the coordinates.">
        <span className="inline-flex items-center gap-1">
          Map location <Required />
        </span>
      </SubHeading>
      <div className="md:col-span-6">
        <LocationPicker
          lat={lat}
          lng={lng}
          invalid={Boolean(latError || lngError)}
          onChange={(nextLat, nextLng) => {
            const options = { shouldDirty: true, shouldTouch: true, shouldValidate: true };
            setValue("gpsLat", nextLat, options);
            setValue("gpsLng", nextLng, options);
          }}
        />
      </div>
      <TextField control={control} name="gpsLat" label="Latitude" required className="md:col-span-3" inputMode="decimal" placeholder="e.g. 23.746500" />
      <TextField control={control} name="gpsLng" label="Longitude" required className="md:col-span-3" inputMode="decimal" placeholder="e.g. 90.376000" />

      <FieldSeparator className="md:col-span-6" />
      <SubHeading hint="Optional">Branch contact</SubHeading>
      <TextField control={control} name="branchPhone" label="Primary phone" type="tel" className="md:col-span-3" inputMode="tel" placeholder="01XXXXXXXXX" />
      <TextField control={control} name="branchEmail" label="Branch email" type="email" className="md:col-span-3" placeholder="branch@example.com" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Modules & API key
// ---------------------------------------------------------------------------

/**
 * The 13 onboarding modules (ONBOARDING_MODULES), checked against the server catalog once the
 * platform key is saved: a module the server doesn't offer is shown but can't be ticked.
 */
function ModuleChecklist({ form }: { form: Form }) {
  const keyStatus = usePlatformKeyStatus();
  const catalog = useModuleCatalog();
  // Until the catalog has loaded (it needs the key), every module stays selectable.
  const catalogData = keyStatus === "set" ? catalog.data : undefined;
  const modules = resolveOnboardingModules(catalogData);
  const available = modules.filter((m) => m.serverKey).map((m) => m.id);
  const unavailable = modules.filter((m) => !m.serverKey);

  return (
    <Controller
      control={form.control}
      name="modules"
      render={({ field, fieldState }) => {
        const selected = new Set(field.value.filter((id) => available.includes(id)));
        const set = (next: Set<string>) => field.onChange(ONBOARDING_MODULES.map((m) => m.id).filter((id) => next.has(id)));
        const toggle = (id: string, on: boolean) => {
          const next = new Set(selected);
          if (on) next.add(id);
          else next.delete(id);
          set(next);
        };
        return (
          <Field data-invalid={fieldState.invalid} className="gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FieldDescription className="tabular-nums">
                {selected.size} of {available.length} selected · can be changed later from the company&apos;s Modules tab.
              </FieldDescription>
              <div className="flex gap-1">
                <Button type="button" variant="ghost" size="xs" onClick={() => set(new Set(available))} disabled={selected.size === available.length}>
                  Select all
                </Button>
                <Button type="button" variant="ghost" size="xs" onClick={() => set(new Set())} disabled={selected.size === 0}>
                  Clear
                </Button>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
              {modules.map((module) => {
                const id = `onboard-module-${module.id}`;
                const offered = Boolean(module.serverKey);
                const on = offered && selected.has(module.id);
                return (
                  <label
                    key={module.id}
                    htmlFor={id}
                    className={cn(
                      "flex items-start gap-3 rounded-lg border p-3 transition-colors",
                      offered ? "cursor-pointer hover:bg-accent/50" : "cursor-not-allowed border-dashed opacity-60",
                      on && "border-primary/50 bg-primary/5 hover:bg-primary/10",
                    )}
                  >
                    <Checkbox
                      id={id}
                      checked={on}
                      disabled={!offered}
                      onCheckedChange={(v) => toggle(module.id, v === true)}
                      className="mt-0.5"
                    />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-sm font-medium">{module.label}</span>
                      <span className="text-xs text-muted-foreground">{offered ? module.description : "Not offered by this server"}</span>
                    </span>
                  </label>
                );
              })}
            </div>

            {keyStatus === "set" && catalog.isLoading && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Spinner className="size-3.5" />
                Checking the server&apos;s module catalog…
              </p>
            )}
            {keyStatus === "set" && catalog.isError && (
              <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                Couldn&apos;t load the server&apos;s module catalog, so the selected modules are sent with their standard keys.
                <Button type="button" variant="link" size="xs" className="h-auto px-0" onClick={() => void catalog.refetch()}>
                  Retry
                </Button>
              </p>
            )}
            {catalogData && unavailable.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Not in this server&apos;s module catalog yet: {unavailable.map((m) => m.label).join(", ")}.
              </p>
            )}
            <FieldError errors={[fieldState.error]} />
          </Field>
        );
      }}
    />
  );
}

export function ModuleFields({ form, keyInputRef, keyInvalid }: { form: Form; keyInputRef: React.Ref<HTMLInputElement>; keyInvalid: boolean }) {
  return (
    <div className="flex flex-col gap-5">
      <ModuleChecklist form={form} />
      <FieldSeparator />
      <PlatformKeyInline ref={keyInputRef} invalid={keyInvalid} />
    </div>
  );
}
