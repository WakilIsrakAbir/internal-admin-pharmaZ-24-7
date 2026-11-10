/** Identifiers are always handled as strings in the UI (numbers from the API are converted). */
export type Id = string;

export type EntityStatus = "active" | "inactive";
export type StatusFilter = "all" | EntityStatus;

/** List query as the UI thinks about it (1-based page). Converted to API params in lib/http/query.ts. */
export interface ListParams {
  page: number;
  size: number;
  search?: string;
  status?: StatusFilter;
}

/** One page of results, normalized from whatever pagination shape the API returns. */
export interface Page<T> {
  items: T[];
  /** 1-based page number. */
  page: number;
  size: number;
  /** Total matching items, or null when the API does not report it. */
  total: number | null;
  totalPages: number | null;
  /** false when the API returned a plain array (the UI then pages and filters locally). */
  serverPaginated: boolean;
}
