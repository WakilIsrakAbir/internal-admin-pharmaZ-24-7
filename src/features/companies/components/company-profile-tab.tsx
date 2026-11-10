"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { PencilIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { DescriptionList } from "@/components/data-display/description-list";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { TextField } from "@/components/forms/form-fields";
import { applyServerErrors } from "@/components/forms/server-errors";
import { useGeoNames } from "@/features/geography/hooks";
import { formatDate, formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";
import { useUpdateCompany } from "../hooks";
import {
  companyToUpdateForm,
  companyUpdateFields,
  companyUpdateSchema,
  type Company,
  type CompanyUpdateValues,
} from "../schemas";
import { DgdaBadge } from "./dgda-badge";

const mail = (email?: string) =>
  email && (
    <a className="text-primary hover:underline" href={`mailto:${email}`}>
      {email}
    </a>
  );

function ProfileView({ company, onEdit }: { company: Company; onEdit: () => void }) {
  const branch = company.mainBranch;
  const geo = useGeoNames(branch?.divisionId, branch?.districtId, branch?.cityId);

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Company</CardTitle>
          <CardAction>
            <Button variant="outline" size="sm" onClick={onEdit}>
              <PencilIcon data-icon="inline-start" />
              Edit
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <DescriptionList
            items={[
              { label: "Company name", value: company.name, wide: true },
              { label: "Tenant code", value: company.tenantCode && <span className="font-mono">{company.tenantCode}</span> },
              { label: "Currency", value: company.currencyCode },
              { label: "Registration no.", value: company.registrationNo },
              { label: "TIN", value: company.taxIdentificationNo },
              { label: "Email", value: mail(company.email) },
              { label: "Phone", value: company.phone },
              { label: "Onboarded", value: formatDateTime(company.createdAt, "") },
              { label: "Onboarded by", value: company.createdBy },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Super admin</CardTitle>
          <CardDescription>The company&apos;s bootstrap administrator.</CardDescription>
        </CardHeader>
        <CardContent>
          <DescriptionList
            items={[
              { label: "Name", value: company.superAdmin?.name, wide: true },
              { label: "Email", value: mail(company.superAdmin?.email) },
              { label: "Mobile", value: company.superAdmin?.phone && <span className="tabular-nums">{company.superAdmin.phone}</span> },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Main branch</CardTitle>
        </CardHeader>
        <CardContent>
          <DescriptionList
            items={[
              { label: "Branch", value: branch?.name && `${branch.name}${branch.branchCode ? ` (${branch.branchCode})` : ""}`, wide: true },
              { label: "Address", value: branch?.address, wide: true },
              { label: "City / Upazila", value: geo.city ?? branch?.cityId },
              { label: "District", value: geo.district ?? branch?.districtId },
              { label: "Division", value: geo.division ?? branch?.divisionId },
              { label: "Postal code", value: branch?.postalCode },
              { label: "Phone", value: branch?.phone },
              { label: "Email", value: mail(branch?.email) },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>DGDA licence</CardTitle>
          <CardDescription>Drug licence of the main branch.</CardDescription>
        </CardHeader>
        <CardContent>
          <DescriptionList
            items={[
              { label: "Status", value: <DgdaBadge license={company.dgda} /> },
              { label: "Licence number", value: company.dgda?.number && <span className="font-mono">{company.dgda.number}</span> },
              { label: "Issue date", value: formatDate(company.dgda?.issueDate, "") },
              { label: "Expiry date", value: formatDate(company.dgda?.expiryDate, "") },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}

function ProfileEdit({ company, onDone }: { company: Company; onDone: () => void }) {
  const update = useUpdateCompany();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const form = useForm<CompanyUpdateValues>({
    resolver: zodResolver(companyUpdateSchema),
    defaultValues: companyToUpdateForm(company),
  });

  async function save(values: CompanyUpdateValues) {
    try {
      await update.mutateAsync({ company, values });
      onDone();
    } catch (error) {
      if (!applyServerErrors(form.setError, error, companyUpdateFields)) notify.error(error, "Couldn't save the company");
    }
  }

  return (
    <form onSubmit={form.handleSubmit(save)} noValidate>
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>Edit company</CardTitle>
          <CardDescription>
            The update API changes these fields only. Branch, licence and super admin details are managed in the PharmaZ247 app.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <TextField control={form.control} name="name" label="Company name" required autoFocus className="sm:col-span-2" />
            <TextField control={form.control} name="registrationNo" label="Registration no." />
            <TextField control={form.control} name="taxIdentificationNo" label="TIN" />
            <TextField control={form.control} name="email" label="Email" type="email" />
            <TextField control={form.control} name="phone" label="Phone" type="tel" />
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end gap-2 border-t">
          <Button
            type="button"
            variant="ghost"
            onClick={() => (form.formState.isDirty ? setConfirmDiscard(true) : onDone())}
            disabled={update.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={update.isPending || !form.formState.isDirty}>
            {update.isPending && <Spinner data-icon="inline-start" />}
            Save changes
          </Button>
        </CardFooter>
      </Card>

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard your changes?"
        description="The edits you made to this company will be lost."
        confirmLabel="Discard changes"
        tone="destructive"
        onConfirm={onDone}
      />
    </form>
  );
}

export function CompanyProfileTab({ company }: { company: Company }) {
  const [editing, setEditing] = useState(false);
  return editing ? (
    <ProfileEdit company={company} onDone={() => setEditing(false)} />
  ) : (
    <ProfileView company={company} onEdit={() => setEditing(true)} />
  );
}
