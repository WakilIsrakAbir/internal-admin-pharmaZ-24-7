"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { usePreferences } from "@/stores/preferences-store";
import type { ListParams, StatusFilter } from "@/types/api";

const STATUS_VALUES: StatusFilter[] = ["all", "active", "inactive"];

/**
 * List state (page, size, search, status) kept in the URL so Back/Forward and returning
 * to a list keep the user's place. Components using this must sit inside <Suspense>
 * (static export requirement for useSearchParams).
 */
export function useListParams(): [ListParams, (patch: Partial<ListParams>) => void] {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const defaultSize = usePreferences((state) => state.pageSize);

  const status = searchParams.get("status") as StatusFilter | null;
  const params: ListParams = {
    page: Math.max(1, Number(searchParams.get("page")) || 1),
    size: Number(searchParams.get("size")) || defaultSize,
    search: searchParams.get("q") ?? "",
    status: status && STATUS_VALUES.includes(status) ? status : "all",
  };

  function update(patch: Partial<ListParams>) {
    const next = new URLSearchParams(searchParams.toString());
    const resetPage = patch.page === undefined;
    if (patch.search !== undefined) setOrDelete(next, "q", patch.search.trim());
    if (patch.status !== undefined) setOrDelete(next, "status", patch.status === "all" ? "" : patch.status);
    if (patch.size !== undefined) setOrDelete(next, "size", patch.size === defaultSize ? "" : String(patch.size));
    if (resetPage) next.delete("page");
    else setOrDelete(next, "page", patch.page! <= 1 ? "" : String(patch.page));
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return [params, update];
}

function setOrDelete(params: URLSearchParams, key: string, value: string) {
  if (value) params.set(key, value);
  else params.delete(key);
}
