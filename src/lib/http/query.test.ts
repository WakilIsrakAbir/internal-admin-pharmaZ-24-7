import { describe, expect, it } from "vitest";
import type { Page } from "@/types/api";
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
    const serverPage = { ...unpaged, serverPaginated: true };
    expect(applyClientPaging(serverPage, { page: 2, size: 10 }, options)).toBe(serverPage);
  });
});
