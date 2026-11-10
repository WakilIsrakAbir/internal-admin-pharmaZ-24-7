import { describe, expect, it } from "vitest";
import { normalizePage, readActive, readId, readString, type Json } from "./normalize";

const mapName = (item: Json) => readString(item, ["name"]) ?? "";

describe("normalizePage", () => {
  it("reads a Spring Data page (0-based number)", () => {
    const page = normalizePage(
      { content: [{ name: "A" }, { name: "B" }], totalElements: 42, totalPages: 3, number: 1, size: 20 },
      mapName,
      { page: 2, size: 20 },
    );
    expect(page).toEqual({ items: ["A", "B"], page: 2, size: 20, total: 42, totalPages: 3, serverPaginated: true });
  });

  it("reads Spring Boot 3.3 'page' metadata object", () => {
    const page = normalizePage(
      { content: [{ name: "A" }], page: { size: 10, number: 0, totalElements: 1, totalPages: 1 } },
      mapName,
      { page: 1, size: 10 },
    );
    expect(page.total).toBe(1);
    expect(page.page).toBe(1);
    expect(page.serverPaginated).toBe(true);
  });

  it("reads { data, meta } envelopes", () => {
    const page = normalizePage({ data: [{ name: "A" }], meta: { total: 7, page: 0, pageSize: 5 } }, mapName, {
      page: 1,
      size: 5,
    });
    expect(page.items).toEqual(["A"]);
    expect(page.total).toBe(7);
    expect(page.totalPages).toBe(2);
  });

  it("treats a plain array as not server-paginated", () => {
    const page = normalizePage([{ name: "A" }, { name: "B" }, "junk"], mapName, { page: 1, size: 25 });
    expect(page.items).toEqual(["A", "B"]);
    expect(page.serverPaginated).toBe(false);
    expect(page.total).toBe(2);
  });

  it("treats { items } without totals as not server-paginated", () => {
    const page = normalizePage({ items: [{ name: "A" }] }, mapName, { page: 1, size: 25 });
    expect(page.serverPaginated).toBe(false);
  });
});

describe("readActive", () => {
  it.each([
    [{ active: false }, false],
    [{ isActive: true }, true],
    [{ enabled: false }, false],
    [{ status: "ACTIVE" }, true],
    [{ status: "INACTIVE" }, false],
    [{ status: "Suspended" }, false],
    [{ deactivated: true }, false],
    [{}, true],
  ])("%j -> %s", (input, expected) => {
    expect(readActive(input as Json)).toBe(expected);
  });
});

describe("readId / readString", () => {
  it("converts numeric ids to strings", () => {
    expect(readId({ id: 12 })).toBe("12");
  });
  it("skips null and undefined values", () => {
    expect(readString({ a: null, b: "x" }, ["a", "b"])).toBe("x");
  });
});
