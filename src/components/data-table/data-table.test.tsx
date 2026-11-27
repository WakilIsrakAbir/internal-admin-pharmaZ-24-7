import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DataTable } from "./data-table";

describe("DataTable layout", () => {
  afterEach(() => {
    cleanup();
  });

  it("stretches the table container so footer pagination stays pinned at the bottom", () => {
    const { container } = render(
      <DataTable
        columns={[{ id: "name", header: "Name", cell: (r: { id: string; name: string }) => r.name }]}
        rows={[{ id: "1", name: "Alpha" }]}
        getRowId={(r) => r.id}
        tableClassName="table-fixed"
        empty={<div>Empty</div>}
        footer={<div data-testid="pager">Footer</div>}
      />,
    );

    const frame = container.firstElementChild as HTMLElement;
    const tableWrapper = frame.firstElementChild as HTMLElement;
    const table = container.querySelector("table");
    expect(frame.className).toContain("flex-1");
    expect(frame.className).toContain("flex-col");
    expect(tableWrapper.className).toContain("flex-1");
    expect(table?.className).toContain("table-fixed");
    expect(screen.getByTestId("pager")).toBeTruthy();
  });
});
