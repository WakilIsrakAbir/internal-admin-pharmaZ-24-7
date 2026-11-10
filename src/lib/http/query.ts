import type { ListParams, Page } from "@/types/api";
import { API_PAGE_BASE } from "./normalize";

export interface ListQueryOptions {
  /** Query parameter that carries the search text (`q`, `name`…), or null when the API has none. */
  search?: string | null;
  /** Boolean query parameter for the status filter (`active`, `isActive`…), or null when the API has none. */
  status?: string | null;
  /** Send page/size (0-based page) when the endpoint is paginated. Default true. */
  paginated?: boolean;
  extra?: Record<string, string | number | boolean | undefined>;
}

/**
 * Converts the UI list state into the endpoint's query parameters, following the
 * OpenAPI spec: Spring pageable `page` (0-based) + `size`, a per-endpoint search
 * parameter and a boolean status filter.
 */
export function toListQuery(params: ListParams, options: ListQueryOptions = {}) {
  const { search = "q", status = "active", paginated = true, extra = {} } = options;
  const term = params.search?.trim();
  const query: Record<string, string | number | boolean | undefined> = {};
  if (paginated) {
    query.page = params.page - 1 + API_PAGE_BASE;
    query.size = params.size;
  }
  if (search && term) query[search] = term;
  if (status && params.status && params.status !== "all") query[status] = params.status === "active";
  return { ...query, ...extra };
}

/**
 * When the API returns a plain array (no server pagination), apply search, status and
 * paging locally so every list behaves the same in the UI.
 */
export function applyClientPaging<T>(
  page: Page<T>,
  params: ListParams,
  options: { matches: (item: T, term: string) => boolean; isActive?: (item: T) => boolean },
): Page<T> {
  if (page.serverPaginated) return page;
  const term = params.search?.trim().toLowerCase() ?? "";
  let items = page.items;
  if (term) items = items.filter((item) => options.matches(item, term));
  if (options.isActive && params.status && params.status !== "all") {
    const wantActive = params.status === "active";
    items = items.filter((item) => options.isActive!(item) === wantActive);
  }
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / params.size));
  const current = Math.min(params.page, totalPages);
  const start = (current - 1) * params.size;
  return {
    items: items.slice(start, start + params.size),
    page: current,
    size: params.size,
    total,
    totalPages,
    serverPaginated: false,
  };
}

export function includesTerm(term: string, ...values: (string | undefined | null)[]) {
  return values.some((value) => value?.toLowerCase().includes(term));
}
