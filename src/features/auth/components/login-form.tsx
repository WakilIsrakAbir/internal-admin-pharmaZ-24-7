"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { CircleXIcon, EyeIcon, EyeOffIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { TextField } from "@/components/forms/form-fields";
import { env } from "@/config/env";
import { ApiError, errorMessage } from "@/lib/http/errors";
import { loginFormSchema, type LoginFormValues } from "../schemas";
import { signIn } from "../session";

function loginErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.isNetworkError) {
    return `Can't reach the PharmaZ247 server at ${env.apiBaseUrl}. Check your connection, or make sure the API server is running.`;
  }
  if (error instanceof ApiError && (error.status === 400 || error.status === 401)) {
    return "Incorrect email or password.";
  }
  if (error instanceof ApiError && error.status === 403) {
    return "This account can't use the admin console. It may be deactivated.";
  }
  return errorMessage(error, "Sign-in failed. Try again.");
}

export function LoginForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { identifier: "", password: "", remember: true },
  });

  const login = useMutation({
    mutationFn: signIn,
    onSuccess: () => router.replace("/overview"),
  });

  return (
    <form onSubmit={form.handleSubmit((values) => login.mutate(values))} noValidate>
      <FieldGroup className="gap-4">
        {login.isError && (
          <Alert variant="destructive">
            <CircleXIcon />
            <AlertTitle>Couldn&apos;t sign in</AlertTitle>
            <AlertDescription>{loginErrorMessage(login.error)}</AlertDescription>
          </Alert>
        )}

        <TextField
          control={form.control}
          name="identifier"
          label="Email"
          type="email"
          autoComplete="username"
          placeholder="you@pharmaz247.com"
          autoFocus
        />

        <Controller
          control={form.control}
          name="password"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="login-password">Password</FieldLabel>
              <InputGroup>
                <InputGroupInput
                  {...field}
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  aria-invalid={fieldState.invalid}
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((value) => !value)}
                  >
                    {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Controller
          control={form.control}
          name="remember"
          render={({ field }) => (
            <Field orientation="horizontal" className="gap-2.5">
              <Checkbox id="login-remember" checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />
              <FieldLabel htmlFor="login-remember" className="font-normal text-muted-foreground">
                Keep me signed in on this PC
              </FieldLabel>
            </Field>
          )}
        />

        <Button type="submit" size="lg" className="mt-1 w-full" disabled={login.isPending}>
          {login.isPending && <Spinner data-icon="inline-start" />}
          {login.isPending ? "Signing in…" : "Sign in"}
        </Button>
      </FieldGroup>
    </form>
  );
}
