"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { readSizeMode, usePreferences, type PageSizeMode } from "@/stores/preferences-store";
import type { ListParams, StatusFilter } from "@/types/api";

const STATUS_VALUES: StatusFilter[] = ["all", "active", "inactive"];

export interface ListParamsUpdate extends Partial<Omit<ListParams, "size">> {
  size?: PageSizeMode;
}

/**
 * List state (page, size, search, status) kept in the URL so Back/Forward and returning
 * to a list keep the user's place. Components using this must sit inside <Suspense>
 * (static export requirement for useSearchParams).
 *
 * `fitRows` (from useFitRows) is the page size used in "auto" mode, the default: as many rows as
 * fit on screen. When it changes (window resized) the page is moved so the first visible row
 * stays on screen.
 */
export function useListParams(fitRows?: number): [ListParams, (patch: ListParamsUpdate) => void, PageSizeMode] {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const preference = usePreferences((state) => state.pageSize);

  const status = searchParams.get("status") as StatusFilter | null;
  const sizeMode = readSizeMode(searchParams.get("size"), preference);
  const params: ListParams = {
    page: Math.max(1, Number(searchParams.get("page")) || 1),
    size: sizeMode === "auto" ? (fitRows ?? 10) : sizeMode,
    search: searchParams.get("q") ?? "",
    status: status && STATUS_VALUES.includes(status) ? status : "all",
  };

  function update(patch: ListParamsUpdate) {
    const next = new URLSearchParams(searchParams.toString());
    const resetPage = patch.page === undefined;
    if (patch.search !== undefined) setOrDelete(next, "q", patch.search.trim());
    if (patch.status !== undefined) setOrDelete(next, "status", patch.status === "all" ? "" : patch.status);
    if (patch.size !== undefined) setOrDelete(next, "size", patch.size === preference ? "" : String(patch.size));
    if (resetPage) next.delete("page");
    else setOrDelete(next, "page", patch.page! <= 1 ? "" : String(patch.page));
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  useKeepFirstRow(params.page, params.size, sizeMode === "auto", (page) => update({ page }));

  return [params, update, sizeMode];
}

/** When the auto page size changes, move to the page that still contains the first visible row. */
export function useKeepFirstRow(page: number, size: number, auto: boolean, setPage: (page: number) => void) {
  const previous = useRef(size);
  const latestSetPage = useRef(setPage);
  useEffect(() => {
    latestSetPage.current = setPage;
  });
  useEffect(() => {
    const before = previous.current;
    previous.current = size;
    if (!auto || before === size || page <= 1) return;
    const target = Math.floor(((page - 1) * before) / size) + 1;
    if (target !== page) latestSetPage.current(target);
  }, [auto, page, size]);
}

function setOrDelete(params: URLSearchParams, key: string, value: string) {
  if (value) params.set(key, value);
  else params.delete(key);
}
