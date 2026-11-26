"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useKeepFirstRow } from "@/hooks/use-list-params";
import { readSizeMode, usePreferences, type PageSizeMode } from "@/stores/preferences-store";
import { AUDIT_SORTS, type AuditFilters, type AuditSort } from "./schemas";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseSort(raw: string | null): AuditSort {
  const match = AUDIT_SORTS.find((s) => s.value === raw);
  return match ? match.value : "createdAt:desc";
}

export function useAuditFilters(fitRows?: number) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const preference = usePreferences((state) => state.pageSize);

  const get = (key: string) => searchParams.get(key)?.trim() || undefined;
  const fromRaw = get("from");
  const toRaw = get("to");
  const filters: AuditFilters = {
    companyId: get("company"),
    companyName: get("companyName"),
    actionType: get("actionType"),
    from: fromRaw && DATE_RE.test(fromRaw) ? fromRaw : undefined,
    to: toRaw && DATE_RE.test(toRaw) ? toRaw : undefined,
    sort: parseSort(searchParams.get("sort")),
  };
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const sizeMode = readSizeMode(searchParams.get("size"), preference);
  const size = sizeMode === "auto" ? (fitRows ?? 12) : sizeMode;

  function write(mutate: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(searchParams.toString());
    mutate(next);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function setFilters(patch: Partial<AuditFilters>) {
    write((next) => {
      const merged = { ...filters, ...patch };
      const entries: [string, string | undefined][] = [
        ["company", merged.companyId],
        ["companyName", merged.companyName],
        ["actionType", merged.actionType],
        ["from", merged.from],
        ["to", merged.to],
        ["sort", merged.sort === "createdAt:desc" ? undefined : merged.sort],
      ];
      for (const [key, val] of entries) {
        if (val) next.set(key, val);
        else next.delete(key);
      }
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
      for (const key of ["company", "companyName", "actionType", "from", "to", "sort", "page"]) {
        next.delete(key);
      }
    });
  }

  const activeCount = [filters.companyId, filters.actionType, filters.from, filters.to].filter(Boolean).length;
  return { filters, page, size, sizeMode, setFilters, setPage, setSize, clearAll, activeCount };
}
