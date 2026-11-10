import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "@/lib/http/errors";

/**
 * Maps API validation errors onto form fields. `fieldMap` translates API field names to
 * form field names when they differ. Returns true when at least one field got an error,
 * so callers can skip the generic toast.
 */
export function applyServerErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  error: unknown,
  formFields: readonly Path<T>[],
  fieldMap: Record<string, Path<T>> = {},
): boolean {
  if (!(error instanceof ApiError) || !error.hasFieldErrors) return false;
  let applied = false;
  for (const [apiField, message] of Object.entries(error.fieldErrors)) {
    const field = fieldMap[apiField] ?? (apiField as Path<T>);
    if (formFields.includes(field)) {
      setError(field, { type: "server", message });
      applied = true;
    }
  }
  return applied;
}
