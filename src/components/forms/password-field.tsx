"use client";

import { useId, useState } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { CheckIcon, CopyIcon, EyeIcon, EyeOffIcon, WandSparklesIcon } from "lucide-react";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { notify } from "@/lib/notify";
import { generatePassword } from "@/lib/password";

/** Password input with show/hide, copy, and generator button. */
export function PasswordField<T extends FieldValues>({
  control,
  name = "password" as FieldPath<T>,
  description = "8–128 characters. Copy it now and share it with the owner privately.",
  className,
}: {
  control: Control<T>;
  name?: FieldPath<T>;
  description?: string;
  className?: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        async function copy() {
          if (!field.value) return;
          try {
            await navigator.clipboard.writeText(String(field.value));
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          } catch (error) {
            notify.error(error, "Couldn't copy the password");
          }
        }

        return (
          <Field data-invalid={fieldState.invalid} className={className}>
            <FieldLabel htmlFor={id}>
              Password
              <span aria-hidden className="-ml-1 text-destructive">
                *
              </span>
            </FieldLabel>
            <InputGroup>
              <InputGroupInput
                {...field}
                id={id}
                value={field.value ?? ""}
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                spellCheck={false}
                className="font-mono"
                placeholder="At least 8 characters"
                aria-invalid={fieldState.invalid}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible((v) => !v)}>
                  {visible ? <EyeOffIcon /> : <EyeIcon />}
                </InputGroupButton>
                <InputGroupButton size="icon-xs" aria-label="Copy password" disabled={!field.value} onClick={() => void copy()}>
                  {copied ? <CheckIcon className="text-success" /> : <CopyIcon />}
                </InputGroupButton>
                <InputGroupButton
                  size="xs"
                  variant="secondary"
                  onClick={() => {
                    field.onChange(generatePassword());
                    setVisible(true);
                  }}
                >
                  <WandSparklesIcon />
                  Generate
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            <FieldDescription>{description}</FieldDescription>
            <FieldError errors={[fieldState.error]} />
          </Field>
        );
      }}
    />
  );
}
