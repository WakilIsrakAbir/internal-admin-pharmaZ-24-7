"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useKeepFirstRow } from "@/hooks/use-list-params";
import { readSizeMode, usePreferences, type PageSizeMode } from "@/stores/preferences-store";
import { DEFAULT_MEDICINE_SORT, MEDICINE_SORTS, type MedicineListFilters, type MedicineSort } from "./schemas";

function parseSort(raw: string | null): MedicineSort {
  const match = MEDICINE_SORTS.find((s) => s.value === raw);
  return match ? match.value : DEFAULT_MEDICINE_SORT;
}

function parseStatus(raw: string | null): "all" | "active" | "inactive" {
  if (raw === "active" || raw === "inactive") return raw;
  return "all";
}

export function useMedicineFilters(fitRows?: number) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const preference = usePreferences((state) => state.pageSize);

  const get = (key: string) => searchParams.get(key)?.trim() || undefined;
  const search = get("q") ?? "";
  const dosageForm = get("dosageForm") ?? "";
  const manufacturer = get("manufacturer") ?? "";
  const status = parseStatus(searchParams.get("status"));
  const sort = parseSort(searchParams.get("sort"));
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const sizeMode = readSizeMode(searchParams.get("size"), preference);
  const size = sizeMode === "auto" ? (fitRows ?? 12) : sizeMode;

  const filters: MedicineListFilters = {
    page,
    size,
    search,
    dosageForm,
    manufacturer,
    status,
    sort,
  };

  function write(mutate: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(searchParams.toString());
    mutate(next);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function setFilters(patch: Partial<MedicineListFilters>) {
    write((next) => {
      const merged = { ...filters, ...patch };
      const entries: [string, string | undefined][] = [
        ["q", merged.search?.trim() || undefined],
        ["dosageForm", merged.dosageForm?.trim() || undefined],
        ["manufacturer", merged.manufacturer?.trim() || undefined],
        ["status", merged.status === "all" ? undefined : merged.status],
        ["sort", merged.sort === DEFAULT_MEDICINE_SORT ? undefined : merged.sort],
      ];
      for (const [key, val] of entries) {
        if (val) next.set(key, val);
        else next.delete(key);
      }
      if ("page" in patch && patch.page && patch.page > 1) {
        next.set("page", String(patch.page));
      } else {
        next.delete("page");
      }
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
      for (const key of ["q", "dosageForm", "manufacturer", "status", "sort", "page"]) {
        next.delete(key);
      }
    });
  }

  const activeCount = [
    Boolean(search),
    Boolean(dosageForm),
    Boolean(manufacturer),
    status !== "all",
    sort !== DEFAULT_MEDICINE_SORT,
  ].filter(Boolean).length;

  return { filters, page, size, sizeMode, setFilters, setPage, setSize, clearAll, activeCount };
}
