import { z } from "zod";
import { isRecord, readActive, readId, readString, type Json } from "@/lib/http/normalize";
import type { MasterField, MasterItem, MasterResource, MasterValue } from "./types";

/** Reads a value by dot path ("extensions.isFractional"). */
function readPath(obj: Json, path: string): unknown {
  let current: unknown = obj;
  for (const part of path.split(".")) {
    if (!isRecord(current)) return undefined;
    current = current[part];
  }
  return current;
}

function readFieldValue(item: Json, field: MasterField): MasterValue {
  const keys = field.readKeys ?? [field.name];
  for (const key of keys) {
    const value = readPath(item, key);
    if (value === undefined || value === null) continue;
    if (field.kind === "boolean") return value === true || value === "true";
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  }
  return field.kind === "boolean" ? Boolean(field.defaultValue) : "";
}

export function parseMasterItem(resource: MasterResource, item: Json): MasterItem {
  const values: Record<string, MasterValue> = {};
  for (const field of resource.fields) values[field.name] = readFieldValue(item, field);
  return {
    id: resource.keyField === "code" ? (readString(item, ["code"]) ?? readId(item)) : readId(item),
    values,
    active: readActive(item, true),
    updatedAt: readString(item, ["updatedAt", "createdAt"]),
    raw: item,
  };
}

export function displayName(resource: MasterResource, item: MasterItem) {
  return String(item.values[resource.fields[0].name] ?? "") || "Untitled";
}

export const editableFields = (resource: MasterResource) => resource.fields.filter((f) => f.mode !== "display");

function fieldSchema(field: MasterField): z.ZodType {
  if (field.kind === "boolean") return z.boolean();
  const max = field.maxLength ?? 1000;
  let schema = z.string().trim().max(max, `Keep it under ${max} characters.`);
  if (field.required) schema = schema.min(1, `${field.label} is required.`);
  const rules: { test: (v: string) => boolean; message: string }[] = [];
  if (field.minLength) rules.push({ test: (v) => v.length >= field.minLength!, message: `Use at least ${field.minLength} characters.` });
  if (field.pattern) rules.push({ test: (v) => field.pattern!.regex.test(v), message: field.pattern.message });
  if (field.kind === "email") rules.push({ test: (v) => z.email().safeParse(v).success, message: "Enter a valid email address." });
  if (field.kind === "url") rules.push({ test: (v) => z.url().safeParse(v).success, message: "Enter a full URL, starting with https://" });
  if (field.kind === "number") rules.push({ test: (v) => /^-?\d+$/.test(v), message: "Enter a whole number." });
  // Optional fields may stay empty; every other rule applies once something is typed.
  return rules.reduce<z.ZodType<string>>(
    (acc, rule) => acc.refine((v) => v === "" || rule.test(v), rule.message),
    schema,
  );
}

export type MasterFormValues = Record<string, MasterValue>;

/** zod schema for a resource's create/edit form, built from its field config. */
export function buildMasterSchema(resource: MasterResource) {
  // Field keys are only known at runtime, so the inferred type is widened to the form's value type.
  return z.object(Object.fromEntries(editableFields(resource).map((f) => [f.name, fieldSchema(f)]))) as unknown as z.ZodType<
    MasterFormValues,
    MasterFormValues
  >;
}

export function emptyMasterValues(resource: MasterResource): MasterFormValues {
  return Object.fromEntries(
    editableFields(resource).map((f) => [f.name, f.defaultValue ?? (f.kind === "boolean" ? false : "")]),
  );
}

function toApiValue(field: MasterField, value: MasterValue | undefined) {
  if (field.kind === "boolean") return Boolean(value);
  const text = String(value ?? "").trim();
  if (field.kind === "number") return text === "" ? undefined : Number(text);
  return text;
}

/** POST body: every editable field; empty optional text is left out. */
export function toCreatePayload(resource: MasterResource, values: MasterFormValues): Json {
  const payload: Json = {};
  for (const field of editableFields(resource)) {
    const value = toApiValue(field, values[field.name]);
    if (value !== "" && value !== undefined) payload[field.name] = value;
  }
  return payload;
}

/**
 * PUT body: only the fields the user changed ("omit to leave unchanged" in the API spec).
 * A cleared text field is sent as "" so the server clears it.
 */
export function toUpdatePayload(resource: MasterResource, values: MasterFormValues, changed: Iterable<string>): Json {
  const changedSet = new Set(changed);
  const payload: Json = {};
  for (const field of editableFields(resource)) {
    if (!changedSet.has(field.name)) continue;
    const value = toApiValue(field, values[field.name]);
    if (value !== undefined) payload[field.name] = value;
  }
  return payload;
}
