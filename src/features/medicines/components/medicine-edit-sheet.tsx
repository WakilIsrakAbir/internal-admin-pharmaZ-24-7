"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { InfoIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { ErrorState } from "@/components/feedback/error-state";
import { SelectField, SwitchField, TextField } from "@/components/forms/form-fields";
import { applyServerErrors } from "@/components/forms/server-errors";
import { notify } from "@/lib/notify";
import { useMedicine, useUpdateMedicine } from "../hooks";
import {
  formatBdt,
  medicineToUpdateForm,
  medicineUpdateFields,
  medicineUpdateSchema,
  type Medicine,
  type MedicineUpdateValues,
} from "../schemas";

const CATEGORY_OPTIONS = [
  { value: "none", label: "Uncategorized (clear)" },
  { value: "allopathic", label: "Allopathic" },
  { value: "herbal", label: "Herbal" },
];

/**
 * Full-replacement edit sheet for PUT /api/v1/platform/master-data/medicines/{id}.
 * Pre-loads the full record via GET /{id} so blank/omitted optional fields are never wiped accidentally.
 * Shared identically by inline row edits on /medicines and the Edit button on /medicines/detail.
 */
export function MedicineEditSheet({
  medicineId,
  previewName,
  open,
  onOpenChange,
}: {
  medicineId: string | null;
  previewName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-xl">
        {open && medicineId && (
          <MedicineLoader
            key={medicineId}
            medicineId={medicineId}
            previewName={previewName}
            onClose={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function MedicineLoader({
  medicineId,
  previewName,
  onClose,
}: {
  medicineId: string;
  previewName?: string;
  onClose: () => void;
}) {
  const detail = useMedicine(medicineId);

  if (!detail.data) {
    return (
      <div className="flex h-full flex-col">
        <SheetHeader className="border-b px-6 py-5">
          <SheetTitle>{previewName ? `Edit ${previewName}` : "Edit medicine"}</SheetTitle>
          <SheetDescription>Loading full catalogue record from the server…</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
          {detail.isError ? (
            <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
          ) : (
            Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)
          )}
        </div>
        <SheetFooter className="flex-row justify-end border-t px-6 py-4">
          <Button type="button" variant="ghost" onClick={onClose}>
            Close
          </Button>
        </SheetFooter>
      </div>
    );
  }

  return <EditForm medicine={detail.data} onClose={onClose} />;
}

function EditForm({ medicine, onClose }: { medicine: Medicine; onClose: () => void }) {
  const update = useUpdateMedicine();
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const form = useForm<MedicineUpdateValues>({
    resolver: zodResolver(medicineUpdateSchema),
    defaultValues: medicineToUpdateForm(medicine),
  });

  const mrpInput = useWatch({ control: form.control, name: "maximumRetailPrice" });
  const originalMrp = medicine.maximumRetailPrice === null ? "" : String(medicine.maximumRetailPrice);
  const mrpWillPropagate = mrpInput.trim() !== "" && mrpInput.trim() !== originalMrp;

  async function save(values: MedicineUpdateValues) {
    try {
      await update.mutateAsync({ id: medicine.id, values });
      onClose();
    } catch (error) {
      if (!applyServerErrors(form.setError, error, medicineUpdateFields)) {
        notify.error(error, "Couldn't save medicine");
      }
    }
  }

  function requestClose() {
    if (update.isPending) return;
    if (form.formState.isDirty) setConfirmDiscard(true);
    else onClose();
  }

  return (
    <form onSubmit={(event) => void form.handleSubmit(save)(event)} noValidate className="flex min-h-0 flex-1 flex-col">
      <SheetHeader className="border-b px-6 py-5">
        <SheetTitle className="truncate">{`Edit ${medicine.productName}`}</SheetTitle>
        <SheetDescription>
          Updates all master fields on the shared national catalogue. Leaving an optional field blank clears it.
        </SheetDescription>
      </SheetHeader>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <TextField control={form.control} name="productName" label="Brand / trade name" required autoFocus className="sm:col-span-2" />
          <TextField control={form.control} name="genericName" label="Generic / INN name" required className="sm:col-span-2" />
          <TextField control={form.control} name="manufacturer" label="Manufacturer" required />
          <SelectField control={form.control} name="category" label="Category" options={CATEGORY_OPTIONS} />

          <TextField control={form.control} name="dosageForm" label="Dosage form" placeholder="e.g. Tablet, Syrup" />
          <TextField control={form.control} name="strength" label="Strength" placeholder="e.g. 500 mg" />
          <TextField control={form.control} name="packSize" label="Pack size" placeholder="e.g. 10 x 10" />
          <TextField control={form.control} name="darNo" label="DGDA DAR no." placeholder="e.g. 039-0012-021" />

          <TextField
            control={form.control}
            name="barcode"
            label="EAN-13 barcode"
            placeholder="13 digits (optional)"
            inputMode="numeric"
            className="sm:col-span-2"
          />

          <div className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
            <TextField
              control={form.control}
              name="maximumRetailPrice"
              label="Reference MRP (BDT)"
              type="number"
              inputMode="decimal"
              placeholder="0.00"
            />
            <TextField
              control={form.control}
              name="stripPrice"
              label="Strip price (BDT)"
              type="number"
              inputMode="decimal"
              placeholder="0.00"
            />
            <TextField
              control={form.control}
              name="packPrice"
              label="Pack price (BDT)"
              type="number"
              inputMode="decimal"
              placeholder="0.00"
            />
          </div>

          {mrpWillPropagate && (
            <Alert className="sm:col-span-2">
              <InfoIcon />
              <AlertDescription className="text-xs">
                Changing reference MRP from {formatBdt(medicine.maximumRetailPrice)} will re-price linked pharmacy
                products whose MRP is empty or still equals the previous reference value.
              </AlertDescription>
            </Alert>
          )}

          <SwitchField
            control={form.control}
            name="active"
            label="Active catalogue entry"
            description="Turn off to hide from new pharmacy selections without deleting historical records."
            className="sm:col-span-2"
          />
          <SwitchField
            control={form.control}
            name="controlled"
            label="Controlled substance (CD)"
            description="Marks narcotic or psychotropic formulations with the DGDA CD badge."
            className="sm:col-span-2"
          />
        </FieldGroup>
      </div>

      <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">
        <Button type="button" variant="ghost" disabled={update.isPending} onClick={requestClose}>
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
        title="Discard your edits?"
        description="Unsaved changes to this medicine will be lost."
        confirmLabel="Discard edits"
        tone="destructive"
        onConfirm={onClose}
      />
    </form>
  );
}
