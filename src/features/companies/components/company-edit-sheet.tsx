"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { TextField } from "@/components/forms/form-fields";
import { applyServerErrors } from "@/components/forms/server-errors";
import { notify } from "@/lib/notify";
import { useUpdateCompany } from "../hooks";
import { companyToUpdateForm, companyUpdateFields, companyUpdateSchema, type Company, type CompanyUpdateValues } from "../schemas";

/** Edit panel for the fields PUT /platform/companies/{id} accepts. */
export function CompanyEditSheet({ company, open, onOpenChange }: { company: Company; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        {/* Remount per open so the form starts from the latest saved values. */}
        {open && <EditForm company={company} onClose={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  );
}

function EditForm({ company, onClose }: { company: Company; onClose: () => void }) {
  const update = useUpdateCompany();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const form = useForm<CompanyUpdateValues>({
    resolver: zodResolver(companyUpdateSchema),
    defaultValues: companyToUpdateForm(company),
  });

  async function save(values: CompanyUpdateValues) {
    try {
      await update.mutateAsync({ company, values });
      onClose();
    } catch (error) {
      if (!applyServerErrors(form.setError, error, companyUpdateFields)) notify.error(error, "Couldn't save the company");
    }
  }

  return (
    <form onSubmit={(event) => void form.handleSubmit(save)(event)} noValidate className="flex min-h-0 flex-1 flex-col">
      <SheetHeader className="border-b px-6 py-5">
        <SheetTitle>Edit company</SheetTitle>
        <SheetDescription>
          Branch and super admin details are managed by the company in the PharmaZ247 app.
        </SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <FieldGroup className="gap-5">
          <TextField control={form.control} name="name" label="Company name" required autoFocus />
          <TextField control={form.control} name="registrationNo" label="Registration no." />
          <TextField control={form.control} name="taxIdentificationNo" label="TIN" />
          <TextField control={form.control} name="email" label="Company email" type="email" />
          <TextField control={form.control} name="phone" label="Company phone" type="tel" />
        </FieldGroup>
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">
        <Button
          type="button"
          variant="ghost"
          disabled={update.isPending}
          onClick={() => (form.formState.isDirty ? setConfirmDiscard(true) : onClose())}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={update.isPending || !form.formState.isDirty}>
          {update.isPending && <Spinner data-icon="inline-start" />}
          Save changes
        </Button>
      </SheetFooter>

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard your changes?"
        description="The edits you made to this company will be lost."
        confirmLabel="Discard changes"
        tone="destructive"
        onConfirm={onClose}
      />
    </form>
  );
}
