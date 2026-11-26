import { extractArray, isRecord, pick, readString, type Json } from "@/lib/http/normalize";

export const AUDIT_SORTS = [
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "companyName:asc", label: "Company (A–Z)" },
  { value: "companyName:desc", label: "Company (Z–A)" },
] as const;

export type AuditSort = (typeof AUDIT_SORTS)[number]["value"];

export interface AuditChange {
  field: string;
  before?: string;
  after?: string;
}

export interface AuditLogEntry {
  id: string;
  companyId?: string;
  companyName?: string;
  actionType: string;
  actionLabel: string;
  detail: string;
  changes: AuditChange[];
  ipAddress?: string;
  createdAt?: string;
}

export interface AuditActionTypeItem {
  code: string;
  label: string;
}

export interface AuditFilters {
  companyId?: string;
  companyName?: string;
  actionType?: string;
  from?: string;
  to?: string;
  sort: AuditSort;
}

function parseChange(raw: unknown): AuditChange | null {
  if (!isRecord(raw)) return null;
  const field = readString(raw, ["field"]);
  if (!field) return null;
  return {
    field,
    before: readString(raw, ["before"]),
    after: readString(raw, ["after"]),
  };
}

export function parseAuditEntry(item: Json): AuditLogEntry {
  const rawChanges = extractArray(pick(item, ["changes"])) ?? [];
  const actionType = readString(item, ["actionType"]) ?? "UNKNOWN";
  return {
    id: readString(item, ["id"]) ?? "",
    companyId: readString(item, ["companyId"]),
    companyName: readString(item, ["companyName"]),
    actionType,
    actionLabel: readString(item, ["actionLabel"]) ?? actionType,
    detail: readString(item, ["detail"]) ?? "",
    changes: rawChanges.map(parseChange).filter((c): c is AuditChange => c !== null),
    ipAddress: readString(item, ["ipAddress"]),
    createdAt: readString(item, ["createdAt"]),
  };
}

export function parseAuditActionTypes(raw: unknown): AuditActionTypeItem[] {
  const rows = extractArray(raw) ?? (Array.isArray(raw) ? raw : []);
  return rows
    .filter(isRecord)
    .map((r) => {
      const code = readString(r, ["code", "actionType"]);
      if (!code) return null;
      return {
        code,
        label: readString(r, ["label", "actionLabel"]) ?? code,
      };
    })
    .filter((item): item is AuditActionTypeItem => item !== null);
}
