"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useKeepFirstRow } from "@/hooks/use-list-params";
import { readSizeMode, usePreferences, type PageSizeMode } from "@/stores/preferences-store";
import { EVENT_STATUSES, EVENT_TYPES, type EventStatus, type EventType } from "./schemas";

export interface EventFilters {
  companyId?: string;
  /** Display name of the selected company (kept in the URL so the picker needs no lookup). */
  companyName?: string;
  branchId?: string;
  deviceName?: string;
  userId?: string;
  eventId?: string;
  dateFrom?: string;
  dateTo?: string;
  status: EventStatus[];
  eventType: EventType[];
}

const KEYS = {
  companyId: "company",
  companyName: "companyName",
  branchId: "branch",
  deviceName: "device",
  userId: "cashier",
  eventId: "eventId",
  dateFrom: "from",
  dateTo: "to",
} as const;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: string | undefined) => Boolean(value && UUID.test(value.trim()));

function readList<T extends string>(value: string | null, allowed: readonly T[]): T[] {
  return (value ?? "")
    .split(",")
    .map((v) => v.trim().toUpperCase())
    .filter((v): v is T => (allowed as readonly string[]).includes(v));
}

/**
 * POS event filters + paging in the URL (so Back/Forward and sharing a view work). Must be
 * used inside <Suspense> (static export requirement for useSearchParams).
 */
export function useEventFilters(fitRows?: number) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const preference = usePreferences((state) => state.pageSize);

  const get = (key: string) => searchParams.get(key)?.trim() || undefined;
  const filters: EventFilters = {
    companyId: get(KEYS.companyId),
    companyName: get(KEYS.companyName),
    branchId: get(KEYS.branchId),
    deviceName: get(KEYS.deviceName),
    userId: get(KEYS.userId),
    eventId: get(KEYS.eventId),
    dateFrom: DATE.test(get(KEYS.dateFrom) ?? "") ? get(KEYS.dateFrom) : undefined,
    dateTo: DATE.test(get(KEYS.dateTo) ?? "") ? get(KEYS.dateTo) : undefined,
    status: readList(searchParams.get("status"), EVENT_STATUSES),
    eventType: readList(searchParams.get("type"), EVENT_TYPES),
  };
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  // "auto" (default): as many rows as fit on screen (useFitRows); otherwise the size picked.
  const sizeMode = readSizeMode(searchParams.get("size"), preference);
  const size = sizeMode === "auto" ? (fitRows ?? 10) : sizeMode;

  function write(mutate: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(searchParams.toString());
    mutate(next);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  /** Changes filters (any change resets to page 1). Choosing another company clears branch/cashier/device. */
  function setFilters(patch: Partial<EventFilters>) {
    write((next) => {
      const companyChanged = "companyId" in patch && patch.companyId !== filters.companyId;
      const merged = { ...filters, ...patch };
      if (companyChanged) {
        merged.branchId = undefined;
        merged.userId = undefined;
        merged.deviceName = undefined;
      }
      for (const [field, key] of Object.entries(KEYS)) {
        const value = merged[field as keyof typeof KEYS];
        if (value) next.set(key, value);
        else next.delete(key);
      }
      if (merged.status.length) next.set("status", merged.status.join(","));
      else next.delete("status");
      if (merged.eventType.length) next.set("type", merged.eventType.join(","));
      else next.delete("type");
      next.delete("page");
    });
  }

  function setPage(nextPage: number) {
    write((next) => (nextPage <= 1 ? next.delete("page") : next.set("page", String(nextPage))));
  }

  function setSize(nextSize: PageSizeMode) {
    write((next) => {
      if (nextSize === preference) next.delete("size");
      else next.set("size", String(nextSize));
      next.delete("page");
    });
  }

  useKeepFirstRow(page, size, sizeMode === "auto", setPage);

  function clearAll() {
    write((next) => {
      for (const key of [...Object.values(KEYS), "status", "type", "page"]) next.delete(key);
    });
  }

  const activeCount = [
    filters.companyId,
    filters.branchId,
    filters.deviceName,
    filters.userId,
    filters.eventId,
    filters.dateFrom,
    filters.dateTo,
  ].filter(Boolean).length + filters.status.length + filters.eventType.length;

  return { filters, page, size, sizeMode, setFilters, setPage, setSize, clearAll, activeCount };
}
