import { describe, expect, it } from "vitest";
import {
  formatBdt,
  formatCategoryLabel,
  medicineToUpdateForm,
  medicineUpdateSchema,
  parseMedicine,
  parseMedicineChangeEntry,
  parseMedicineUpdateResult,
  toMedicineUpdatePayload,
} from "./schemas";

describe("medicines schemas and parsers", () => {
  it("parses MedicineMasterResponse including nullable pricing and controlled flags", () => {
    const parsed = parseMedicine({
      id: "med-1",
      category: "allopathic",
      productName: "Rivotril",
      genericName: "Clonazepam",
      strength: "0.5 mg",
      dosageForm: "Tablet",
      packSize: "3 x 10",
      manufacturer: "Radiant Pharmaceuticals",
      darNo: "310-0019-021",
      barcode: "8941101100010",
      maximumRetailPrice: 85,
      stripPrice: 85,
      packPrice: 255,
      active: true,
      controlled: true,
      coldChainRequired: false,
      createdAt: "2026-11-01T10:00:00Z",
      updatedAt: "2026-12-01T12:00:00Z",
    });

    expect(parsed).toMatchObject({
      id: "med-1",
      category: "allopathic",
      productName: "Rivotril",
      controlled: true,
      active: true,
      coldChainRequired: false,
      maximumRetailPrice: 85,
    });
  });

  it("round-trips form conversion and converts blank optional fields to null for PUT", () => {
    const med = parseMedicine({
      id: "med-2",
      category: "herbal",
      productName: "Cinkara",
      genericName: "Polyherbal Tonic",
      manufacturer: "Hamdard",
      active: true,
      controlled: false,
      maximumRetailPrice: 240,
    });

    const formValues = medicineToUpdateForm(med);
    expect(formValues.category).toBe("herbal");
    expect(formValues.maximumRetailPrice).toBe("240");
    expect(formValues.darNo).toBe("");

    const payload = toMedicineUpdatePayload({
      ...formValues,
      category: "none",
      maximumRetailPrice: "",
      darNo: "  ",
    });

    expect(payload).toMatchObject({
      category: null,
      darNo: null,
      maximumRetailPrice: null,
      stripPrice: null,
      packPrice: null,
      productName: "Cinkara",
      active: true,
      controlled: false,
    });
  });

  it("validates required fields and non-negative numeric prices in medicineUpdateSchema", () => {
    const valid = medicineUpdateSchema.safeParse({
      category: "allopathic",
      productName: "Napa",
      manufacturer: "Beximco",
      genericName: "Paracetamol",
      strength: "500 mg",
      dosageForm: "Tablet",
      packSize: "10 x 10",
      darNo: "",
      barcode: "8941100500019",
      maximumRetailPrice: "12.5",
      stripPrice: "",
      packPrice: "0",
      active: true,
      controlled: false,
    });
    expect(valid.success).toBe(true);

    const negativePrice = medicineUpdateSchema.safeParse({
      category: "none",
      productName: "Napa",
      manufacturer: "Beximco",
      genericName: "Paracetamol",
      strength: "",
      dosageForm: "",
      packSize: "",
      darNo: "",
      barcode: "",
      maximumRetailPrice: "-1",
      stripPrice: "",
      packPrice: "",
      active: true,
      controlled: false,
    });
    expect(negativePrice.success).toBe(false);
  });

  it("parses MasterDataChangeHistoryResponse and update response with changed=false", () => {
    const entry = parseMedicineChangeEntry({
      id: "hist-1",
      productsRepriced: 37,
      changedBy: "admin-1",
      changedByName: "Platform Owner",
      changedAt: "2026-12-03T10:15:00Z",
      changes: [
        { field: "maximumRetailPrice", before: 10, after: 12 },
        { field: "active", before: false, after: true },
        { field: "darNo", before: null, after: "039-0012-021" },
      ],
    });

    expect(entry.productsRepriced).toBe(37);
    expect(entry.changedByName).toBe("Platform Owner");
    expect(entry.changes[0]).toMatchObject({ label: "Reference MRP (BDT)", before: "৳ 10", after: "৳ 12" });
    expect(entry.changes[1]).toMatchObject({ before: "Inactive", after: "Active" });
    expect(entry.changes[2]).toMatchObject({ before: null, after: "039-0012-021" });

    const unchanged = parseMedicineUpdateResult({
      item: { id: "med-1", productName: "Napa", genericName: "Paracetamol", manufacturer: "Beximco", active: true, controlled: false },
      changed: false,
      change: null,
    });
    expect(unchanged.changed).toBe(false);
    expect(unchanged.change).toBeNull();
  });

  it("formats BDT prices and categories cleanly", () => {
    expect(formatBdt(12)).toBe("৳ 12");
    expect(formatBdt(12.5)).toBe("৳ 12.50");
    expect(formatBdt(null)).toBe("—");
    expect(formatCategoryLabel("allopathic")).toBe("Allopathic");
    expect(formatCategoryLabel("herbal")).toBe("Herbal");
    expect(formatCategoryLabel(null)).toBe("Uncategorized");
  });
});
