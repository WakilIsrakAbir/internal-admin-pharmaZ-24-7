/**
 * Tolerant readers for API payloads.
 *
 * The exact DTOs of the PharmaZ247 API are not documented yet, so each feature maps raw
 * JSON to a UI model through these helpers instead of assuming one field name. When the
 * real contract is confirmed, tighten the key lists in each feature's `schemas.ts`.
 */
import type { Id, Page } from "@/types/api";

export type Json = Record<string, unknown>;

export function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** First key whose value is neither undefined nor null. */
export function pick<T = unknown>(obj: Json, keys: readonly string[]): T | undefined {
  for (const key of keys) {
    const value = obj[key];
    if (value !== undefined && value !== null) return value as T;
  }
  return undefined;
}

export function readString(obj: Json, keys: readonly string[]): string | undefined {
  const value = pick<unknown>(obj, keys);
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return undefined;
}

export function readNumber(obj: Json, keys: readonly string[]): number | undefined {
  const value = pick<unknown>(obj, keys);
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  return undefined;
}

export function readId(obj: Json, keys: readonly string[] = ["id", "uuid", "_id"]): Id {
  return readString(obj, keys) ?? "";
}

const ACTIVE_WORDS = new Set(["active", "enabled", "approved", "verified", "true", "1"]);
const INACTIVE_WORDS = new Set(["inactive", "disabled", "deactivated", "suspended", "blocked", "false", "0"]);

/**
 * Reads an active/inactive flag from the usual spellings:
 * active, isActive, enabled, status ("ACTIVE"/"INACTIVE"), deactivated.
 * Returns `fallback` when nothing is present.
 */
export function readActive(obj: Json, fallback = true): boolean {
  const flag = pick<unknown>(obj, ["active", "isActive", "enabled", "isEnabled"]);
  if (typeof flag === "boolean") return flag;
  const deactivated = pick<unknown>(obj, ["deactivated", "isDeactivated", "disabled"]);
  if (typeof deactivated === "boolean") return !deactivated;
  const status = readString(obj, ["status", "state"]);
  if (status) {
    const word = status.toLowerCase();
    if (ACTIVE_WORDS.has(word)) return true;
    if (INACTIVE_WORDS.has(word)) return false;
  }
  return fallback;
}

const ARRAY_KEYS = ["content", "items", "results", "records", "rows", "list", "data"] as const;
const TOTAL_KEYS = ["totalElements", "total", "totalCount", "totalItems", "count", "totalRecords"] as const;
const PAGE_KEYS = ["number", "page", "pageNumber", "currentPage", "pageIndex"] as const;
const SIZE_KEYS = ["size", "pageSize", "perPage", "limit"] as const;
const PAGES_KEYS = ["totalPages", "pages", "pageCount", "lastPage"] as const;

/** Index base of the API's `page` number. Spring Data pages are 0-based. */
export const API_PAGE_BASE = 0;

/** Finds the list inside a response: the value itself, or the first array under a known key. */
export function extractArray(raw: unknown): unknown[] | undefined {
  if (Array.isArray(raw)) return raw;
  if (!isRecord(raw)) return undefined;
  for (const key of ARRAY_KEYS) {
    const value = raw[key];
    if (Array.isArray(value)) return value;
    if (isRecord(value)) {
      const nested = extractArray(value);
      if (nested) return nested;
    }
  }
  return undefined;
}

/**
 * Normalizes a list response to Page<T>. Understands plain arrays, Spring Data `Page`
 * ({ content, totalElements, totalPages, number, size }) and the common
 * { items|data|results, total, page, size } and { data, meta|pagination } shapes.
 */
export function normalizePage<T>(
  raw: unknown,
  mapItem: (item: Json) => T,
  requested: { page: number; size: number },
): Page<T> {
  const array = extractArray(raw) ?? [];
  const items = array.filter(isRecord).map(mapItem);

  if (Array.isArray(raw) || !isRecord(raw)) {
    return {
      items,
      page: 1,
      size: items.length,
      total: items.length,
      totalPages: 1,
      serverPaginated: false,
    };
  }

  const meta: Json = {
    ...raw,
    ...(isRecord(raw.meta) ? raw.meta : {}),
    ...(isRecord(raw.pagination) ? raw.pagination : {}),
    ...(isRecord(raw.page) ? raw.page : {}),
    ...(isRecord(raw.pageable) ? { size: raw.pageable.pageSize, number: raw.pageable.pageNumber } : {}),
  };
  const total = readNumber(meta, TOTAL_KEYS) ?? null;
  const size = readNumber(meta, SIZE_KEYS) ?? requested.size;
  const apiPage = readNumber(meta, PAGE_KEYS);
  const totalPages =
    readNumber(meta, PAGES_KEYS) ?? (total !== null && size > 0 ? Math.max(1, Math.ceil(total / size)) : null);
  const looksPaginated = total !== null || apiPage !== undefined || totalPages !== null;

  return {
    items,
    // The requested page is authoritative; APIs differ on whether their page number is 0- or 1-based.
    page: requested.page,
    size,
    total: looksPaginated ? total : items.length,
    totalPages: looksPaginated ? totalPages : 1,
    serverPaginated: looksPaginated,
  };
}
