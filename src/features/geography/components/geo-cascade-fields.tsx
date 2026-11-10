"use client";

import { useWatch, type Control, type FieldValues, type Path, type PathValue, type UseFormSetValue } from "react-hook-form";
import { SelectField } from "@/components/forms/form-fields";
import { useCities, useDistricts, useDivisions } from "../hooks";

/**
 * Division -> District -> City selects for a react-hook-form form. Picking a parent clears
 * its children. Field names default to divisionId / districtId / cityId.
 */
export function GeoCascadeFields<T extends FieldValues>({
  control,
  setValue,
  names = {
    division: "divisionId" as Path<T>,
    district: "districtId" as Path<T>,
    city: "cityId" as Path<T>,
  },
  required = false,
}: {
  control: Control<T>;
  setValue: UseFormSetValue<T>;
  names?: { division: Path<T>; district: Path<T>; city: Path<T> };
  required?: boolean;
}) {
  const divisionId = useWatch({ control, name: names.division }) as string | undefined;
  const districtId = useWatch({ control, name: names.district }) as string | undefined;

  const divisions = useDivisions();
  const districts = useDistricts(divisionId || undefined);
  const cities = useCities(divisionId || undefined, districtId || undefined);

  const empty = "" as PathValue<T, Path<T>>;

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <SelectField
        control={control}
        name={names.division}
        label="Division"
        required={required}
        placeholder={divisions.isLoading ? "Loading…" : "Select division"}
        emptyMessage={divisions.isError ? "Couldn't load divisions" : "No divisions"}
        options={(divisions.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
        onValueChange={() => {
          setValue(names.district, empty, { shouldDirty: true });
          setValue(names.city, empty, { shouldDirty: true });
        }}
      />
      <SelectField
        control={control}
        name={names.district}
        label="District"
        required={required}
        disabled={!divisionId}
        placeholder={!divisionId ? "Select a division first" : districts.isLoading ? "Loading…" : "Select district"}
        emptyMessage={!divisionId ? "Select a division first" : "No districts"}
        options={(districts.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
        onValueChange={() => setValue(names.city, empty, { shouldDirty: true })}
      />
      <SelectField
        control={control}
        name={names.city}
        label="City / Upazila"
        required={required}
        disabled={!districtId}
        placeholder={!districtId ? "Select a district first" : cities.isLoading ? "Loading…" : "Select city"}
        emptyMessage={!districtId ? "Select a district first" : "No cities"}
        options={(cities.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
      />
    </div>
  );
}
