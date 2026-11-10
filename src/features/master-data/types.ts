import type { LucideIcon } from "lucide-react";
import type { Json } from "@/lib/http/normalize";
import type { ListQueryOptions } from "@/lib/http/query";

export type MasterFieldKind = "text" | "textarea" | "email" | "tel" | "url" | "number" | "boolean";

export interface MasterField {
  /** Form field and request body key (matches the API DTO). */
  name: string;
  label: string;
  kind: MasterFieldKind;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: { regex: RegExp; message: string };
  placeholder?: string;
  description?: string;
  /** Response keys to read the value from, in order (dot paths allowed). Defaults to [name]. */
  readKeys?: string[];
  /** Spans the full width in the form. */
  wide?: boolean;
  /** "display": shown read-only when editing, never sent (server-generated values). */
  mode?: "both" | "display";
  defaultValue?: string | boolean;
}

export interface MasterColumn {
  field: string;
  header: string;
  className?: string;
  mono?: boolean;
  format?: "number" | "boolean" | "badge";
}

/** Everything that differs between master-data resources. One config per resource. */
export interface MasterResource {
  key: string;
  title: string;
  singular: string;
  description: string;
  icon: LucideIcon;
  /** Collection endpoint (GET list, POST create). */
  endpoint: string;
  /** Which value identifies an item in `{collection}/{key}` paths: `id` or `code`. */
  keyField: "id" | "code";
  /** How the list endpoint takes search / status / paging (from the OpenAPI spec). */
  listQuery: ListQueryOptions;
  /** Typeahead endpoint returning { id, name } (e.g. GET /manufacturers/search?q=). */
  typeahead?: { endpoint: string; param: string };
  /** GET {collection}/{key} exists: the edit sheet loads the full record first. */
  supportsDetail: boolean;
  /** How active/inactive is changed: PATCH {key}/status { isActive } or PUT {key} { isActive }. Null = no toggle. */
  status: { via: "patch" | "put" } | null;
  /** DELETE {collection}/{key} (soft delete). */
  supportsDelete: boolean;
  /** The first field is the item's display name. */
  fields: MasterField[];
  /** Extra table columns after the name. */
  columns: MasterColumn[];
  searchPlaceholder: string;
}

export type MasterValue = string | boolean;

export interface MasterItem {
  /** Path key: the item's id, or its code for code-keyed lookups. */
  id: string;
  values: Record<string, MasterValue>;
  active: boolean;
  updatedAt?: string;
  raw: Json;
}
