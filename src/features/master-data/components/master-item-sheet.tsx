"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { DescriptionList } from "@/components/data-display/description-list";
import { ErrorState } from "@/components/feedback/error-state";
import { SwitchField, TextareaField, TextField } from "@/components/forms/form-fields";
import { applyServerErrors } from "@/components/forms/server-errors";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { useMasterDetail, useMasterMutations } from "../hooks";
import { buildMasterSchema, editableFields, emptyMasterValues, type MasterFormValues } from "../schemas";
import type { MasterItem, MasterResource } from "../types";

interface Props {
  resource: MasterResource;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = create. */
  item: MasterItem | null;
}

export function MasterItemSheet(props: Props) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        {/* Remount per item so the form starts from that item's values. */}
        {props.open && <MasterItemLoader key={props.item?.id ?? "new"} {...props} />}
      </SheetContent>
    </Sheet>
  );
}

function SheetHeading({ resource, isEdit }: { resource: MasterResource; isEdit: boolean }) {
  return (
    <SheetHeader className="border-b px-6 py-5">
      <SheetTitle>{isEdit ? `Edit ${resource.singular}` : `Add ${resource.singular}`}</SheetTitle>
      <SheetDescription>{resource.description}</SheetDescription>
    </SheetHeader>
  );
}

/** With GET {collection}/{id}, edit from the full record rather than the list row. */
function MasterItemLoader(props: Props) {
  const { resource, item } = props;
  const detail = useMasterDetail(resource, item?.id);

  if (item && resource.supportsDetail && !detail.data) {
    return (
      <div className="flex h-full flex-col">
        <SheetHeading resource={resource} isEdit />
        <div className="flex flex-col gap-4 px-6 py-5">
          {detail.isError ? (
            <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
          ) : (
            Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-14" />)
          )}
        </div>
      </div>
    );
  }

  return <MasterItemForm {...props} item={detail.data ?? item} />;
}

function MasterItemForm({ resource, item, onOpenChange }: Props) {
  const { save } = useMasterMutations(resource);
  const isEdit = Boolean(item);
  const fields = editableFields(resource);
  const displayFields = resource.fields.filter((f) => f.mode === "display");
  const form = useForm<MasterFormValues>({
    resolver: zodResolver(buildMasterSchema(resource)),
    defaultValues: item
      ? Object.fromEntries(fields.map((f) => [f.name, item.values[f.name] ?? emptyMasterValues(resource)[f.name]]))
      : emptyMasterValues(resource),
  });

  async function submit(values: MasterFormValues) {
    try {
      await save.mutateAsync({ item, values, changed: Object.keys(form.formState.dirtyFields) });
      onOpenChange(false);
    } catch (error) {
      if (!applyServerErrors(form.setError, error, fields.map((f) => f.name))) {
        notify.error(error, `Couldn't save the ${resource.singular}`);
      }
    }
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} noValidate className="flex h-full flex-col">
      <SheetHeading resource={resource} isEdit={isEdit} />

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
        {isEdit && item && displayFields.length > 0 && (
          <DescriptionList
            className="rounded-lg border bg-muted/30 p-4"
            items={displayFields.map((f) => ({ label: f.label, value: String(item.values[f.name] ?? "") }))}
          />
        )}
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          {fields.map((field, index) => {
            const common = {
              control: form.control,
              name: field.name,
              label: field.label,
              description: field.description,
            };
            if (field.kind === "boolean") return <SwitchField key={field.name} {...common} className="sm:col-span-2" />;
            if (field.kind === "textarea") {
              return (
                <TextareaField
                  key={field.name}
                  {...common}
                  required={field.required}
                  placeholder={field.placeholder}
                  maxLength={field.maxLength}
                  rows={3}
                  className="sm:col-span-2"
                />
              );
            }
            return (
              <TextField
                key={field.name}
                {...common}
                required={field.required}
                placeholder={field.placeholder}
                type={field.kind === "number" ? "number" : field.kind}
                inputMode={field.kind === "number" ? "numeric" : undefined}
                autoFocus={index === 0}
                className={cn(field.wide && "sm:col-span-2")}
              />
            );
          })}
        </FieldGroup>
      </div>

      <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">
        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending || (isEdit && !form.formState.isDirty)}>
          {save.isPending && <Spinner data-icon="inline-start" />}
          {isEdit ? "Save changes" : `Add ${resource.singular}`}
        </Button>
      </SheetFooter>
    </form>
  );
}
