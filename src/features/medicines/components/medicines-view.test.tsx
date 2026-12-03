import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { navigation } from "@/config/navigation";
import { TooltipProvider } from "@/components/ui/tooltip";
import { medicinesApi } from "../api";
import type { Medicine, MedicineChangeEntry } from "../schemas";
import { MedicineDetailView } from "./medicine-detail-view";
import { MedicinesView } from "./medicines-view";

const mockPush = vi.fn();
const mockReplace = vi.fn();
let mockSearchParams = new URLSearchParams();
let mockPathname = "/medicines";

globalThis.ResizeObserver ??= class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  usePathname: () => mockPathname,
  useSearchParams: () => mockSearchParams,
}));

const sampleMedicine: Medicine = {
  id: "11111111-1111-4111-8111-111111111111",
  category: "allopathic",
  productName: "Napa",
  genericName: "Paracetamol",
  strength: "500 mg",
  dosageForm: "Tablet",
  packSize: "10 x 10",
  manufacturer: "Beximco Pharmaceuticals Ltd.",
  darNo: "039-0012-021",
  barcode: "8941100500019",
  maximumRetailPrice: 12,
  stripPrice: 12,
  packPrice: 120,
  active: true,
  controlled: false,
  coldChainRequired: null,
  createdAt: "2026-11-01T10:00:00Z",
  updatedAt: "2026-12-02T14:30:00Z",
};

const sampleHistory: MedicineChangeEntry = {
  id: "hist-1",
  productsRepriced: 18,
  changedBy: "admin-1",
  changedByName: "Platform Owner",
  changedAt: "2026-12-02T14:30:00Z",
  changes: [
    {
      field: "maximumRetailPrice",
      label: "Reference MRP (BDT)",
      before: "৳ 10",
      after: "৳ 12",
      beforeRaw: 10,
      afterRaw: 12,
    },
  ],
};

function renderWithQuery(node: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>{node}</TooltipProvider>
    </QueryClientProvider>,
  );
}

describe("Medicine Master UI flows", () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockReplace.mockReset();
    mockSearchParams = new URLSearchParams();
    mockPathname = "/medicines";

    vi.spyOn(medicinesApi, "list").mockResolvedValue({
      items: [sampleMedicine],
      total: 1,
      page: 1,
      size: 25,
      totalPages: 1,
      serverPaginated: true,
    });
    vi.spyOn(medicinesApi, "get").mockResolvedValue(sampleMedicine);
    vi.spyOn(medicinesApi, "history").mockResolvedValue({
      items: [sampleHistory],
      total: 1,
      page: 1,
      size: 10,
      totalPages: 1,
      serverPaginated: true,
    });
    vi.spyOn(medicinesApi, "update").mockResolvedValue({
      item: { ...sampleMedicine, maximumRetailPrice: 15 },
      changed: true,
      change: sampleHistory,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("places Medicine under Tenants and does not register a Medicine History menu", () => {
    const tenantsGroup = navigation.find((g) => g.label === "Tenants");
    expect(tenantsGroup?.items.some((i) => i.title === "Medicine" && i.href === "/medicines")).toBe(true);
    const allItems = navigation.flatMap((g) => g.items);
    expect(allItems.some((i) => i.href === "/medicine-history" || i.title === "Medicine History")).toBe(false);
  });

  it("shows medicines with inline Edit on the same page and Details link", async () => {
    renderWithQuery(<MedicinesView />);

    await screen.findByText("Napa");
    expect(screen.getByRole("link", { name: /details for napa/i }).getAttribute("href")).toBe(
      `/medicines/detail?id=${sampleMedicine.id}`,
    );
    expect(screen.queryByRole("link", { name: /change history/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Edit Napa" }));
    expect(mockPush).not.toHaveBeenCalled();

    const mrpInput = await screen.findByLabelText(/reference mrp/i);
    fireEvent.change(mrpInput, { target: { value: "15" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(medicinesApi.update).toHaveBeenCalledWith(
        sampleMedicine.id,
        expect.objectContaining({
          productName: "Napa",
          maximumRetailPrice: "15",
        }),
      );
    });
  });

  it("supports Edit medicine and paginated change history with diff dialog on MedicineDetailView", async () => {
    mockPathname = "/medicines/detail";
    mockSearchParams = new URLSearchParams(`id=${sampleMedicine.id}`);

    const page2Entry: MedicineChangeEntry = {
      id: "hist-2",
      productsRepriced: 0,
      changedBy: "admin-2",
      changedByName: "Catalog Reviewer",
      changedAt: "2026-12-01T09:00:00Z",
      changes: [
        {
          field: "strength",
          label: "Strength",
          before: "250 mg",
          after: "500 mg",
          beforeRaw: "250 mg",
          afterRaw: "500 mg",
        },
      ],
    };
    vi.spyOn(medicinesApi, "history").mockImplementation(async (_id, page = 1) => ({
      items: page === 1 ? [sampleHistory] : [page2Entry],
      total: 2,
      page,
      size: 10,
      totalPages: 2,
      serverPaginated: true,
    }));

    renderWithQuery(<MedicineDetailView />);

    await screen.findByRole("heading", { name: /napa/i });
    expect(screen.getByText("039-0012-021")).toBeTruthy();

    await screen.findByText("Platform Owner");
    expect(screen.getByText("18 re-priced")).toBeTruthy();
    expect(screen.getByText("Reference MRP (BDT):")).toBeTruthy();
    expect(screen.getByText("Page 1 of 2")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /inspect diff/i }));
    await screen.findByText("Recorded field changes");
    fireEvent.keyDown(document.body, { key: "Escape" });

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("Catalog Reviewer");
    expect(screen.getByText("Page 2 of 2")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /edit medicine/i }));
    await screen.findByRole("button", { name: "Save changes" });
  });
});
