"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { TextField } from "@/components/forms/form-fields";
import { applyServerErrors } from "@/components/forms/server-errors";
import { notify } from "@/lib/notify";
import { useCreateAdmin } from "../hooks";
import { adminFormFields, adminFormSchema, type AdminFormValues } from "../schemas";

const EMPTY: AdminFormValues = { firstName: "", lastName: "", email: "", password: "", confirmPassword: "" };

export function CreateAdminDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">{open && <CreateAdminForm onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function CreateAdminForm({ onDone }: { onDone: () => void }) {
  const create = useCreateAdmin();
  const form = useForm<AdminFormValues>({ resolver: zodResolver(adminFormSchema), defaultValues: EMPTY });

  async function submit(values: AdminFormValues) {
    try {
      await create.mutateAsync(values);
      onDone();
    } catch (error) {
      if (!applyServerErrors(form.setError, error, adminFormFields)) {
        notify.error(error, "Couldn't create the admin");
      }
    }
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} noValidate className="grid gap-5">
      <DialogHeader>
        <DialogTitle>Add a platform admin</DialogTitle>
        <DialogDescription>
          They get full access to this console. Share the password through a secure channel.
        </DialogDescription>
      </DialogHeader>

      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <TextField control={form.control} name="firstName" label="First name" required autoFocus />
        <TextField control={form.control} name="lastName" label="Last name" required />
        <TextField
          control={form.control}
          name="email"
          label="Email"
          type="email"
          required
          autoComplete="off"
          className="sm:col-span-2"
        />
        <TextField
          control={form.control}
          name="password"
          label="Temporary password"
          type="password"
          required
          autoComplete="new-password"
          description="8+ characters with letters and numbers."
        />
        <TextField
          control={form.control}
          name="confirmPassword"
          label="Confirm password"
          type="password"
          required
          autoComplete="new-password"
        />
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone} disabled={create.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={create.isPending}>
          {create.isPending && <Spinner data-icon="inline-start" />}
          Create admin
        </Button>
      </DialogFooter>
    </form>
  );
}
