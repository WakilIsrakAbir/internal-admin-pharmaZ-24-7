import { describe, expect, it } from "vitest";
import type { Page } from "@/types/api";
import { normalizePage } from "./normalize";
import { applyClientPaging, toListQuery } from "./query";

interface Row {
  name: string;
  active: boolean;
}

const rows: Row[] = Array.from({ length: 30 }, (_, i) => ({ name: `Company ${i + 1}`, active: i % 3 !== 0 }));
const unpaged: Page<Row> = { items: rows, page: 1, size: 30, total: 30, totalPages: 1, serverPaginated: false };
const options = { matches: (r: Row, term: string) => r.name.toLowerCase().includes(term), isActive: (r: Row) => r.active };

describe("toListQuery", () => {
  it("defaults to Spring paging, `q` and boolean `active`", () => {
    expect(toListQuery({ page: 3, size: 25, search: "  acme ", status: "inactive" })).toEqual({
      page: 2,
      size: 25,
      q: "acme",
      active: false,
    });
  });

  it("uses the endpoint's own parameter names", () => {
    expect(toListQuery({ page: 1, size: 10, search: "nodi", status: "active" }, { search: "name", status: "isActive" })).toEqual({
      page: 0,
      size: 10,
      name: "nodi",
      isActive: true,
    });
  });

  it("omits paging/search/status when the endpoint has none, and adds extras", () => {
    expect(
      toListQuery({ page: 2, size: 10, search: "tab", status: "active" }, { search: null, status: null, paginated: false, extra: { includeInactive: true } }),
    ).toEqual({ includeInactive: true });
  });

  it("omits 'all' status and blank search", () => {
    expect(toListQuery({ page: 1, size: 10, search: " ", status: "all" })).toEqual({ page: 0, size: 10 });
  });
});

describe("applyClientPaging", () => {
  it("pages a plain array locally", () => {
    const page = applyClientPaging(unpaged, { page: 2, size: 10 }, options);
    expect(page.items.map((r) => r.name)).toEqual(rows.slice(10, 20).map((r) => r.name));
    expect(page.totalPages).toBe(3);
  });

  it("filters by search and status", () => {
    const page = applyClientPaging(unpaged, { page: 1, size: 50, search: "company 1", status: "inactive" }, options);
    expect(page.items.map((r) => r.name)).toEqual(["Company 1", "Company 10", "Company 13", "Company 16", "Company 19"]);
  });

  it("leaves server-paginated results untouched", () => {
    const serverPage: Page<Row> = { items: rows.slice(10, 20), page: 2, size: 10, total: 30, totalPages: 3, serverPaginated: true };
    expect(applyClientPaging(serverPage, { page: 2, size: 10 }, options)).toBe(serverPage);
  });

  it("pages locally when a paged-looking envelope holds the whole list (real API: units, dosage forms)", () => {
    // page: { pageNo: 0, limit: 21, count: 21, pageCount: 1, data: [21 rows] } for an endpoint without paging
    const raw = { pageNo: 0, limit: 21, count: 21, pageCount: 1, data: rows.slice(0, 21) };
    const page = applyClientPaging(normalizePage(raw, (r) => r as unknown as Row, { page: 3, size: 8 }), { page: 3, size: 8 }, options);
    expect(page.items.map((r) => r.name)).toEqual(rows.slice(16, 21).map((r) => r.name));
    expect(page).toMatchObject({ page: 3, size: 8, total: 21, totalPages: 3, serverPaginated: false });
  });

  it("always pages locally for endpoints without paging parameters (clientSide)", () => {
    const fewRows: Page<Row> = { items: rows.slice(0, 6), page: 1, size: 6, total: 6, totalPages: 1, serverPaginated: true };
    const page = applyClientPaging(fewRows, { page: 1, size: 25, search: "company 1" }, { ...options, clientSide: true });
    expect(page.items.map((r) => r.name)).toEqual(["Company 1"]);
    expect(page.total).toBe(1);
  });
});
