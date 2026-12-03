import { z } from "zod";
import { extractArray, isRecord, pick, readActive, readId, readNumber, readString, type Json } from "@/lib/http/normalize";

export const MEDICINE_CATEGORIES = ["allopathic", "herbal"] as const;
export type MedicineCategory = (typeof MEDICINE_CATEGORIES)[number];

export const DEFAULT_MEDICINE_SORT = "productName:asc" as const;

export const MEDICINE_SORTS = [
  { value: "productName:asc", label: "Product name (A–Z)" },
  { value: "productName:desc", label: "Product name (Z–A)" },
  { value: "genericName:asc", label: "Generic name (A–Z)" },
  { value: "updatedAt:desc", label: "Recently updated" },
  { value: "createdAt:desc", label: "Recently imported" },
] as const;

export type MedicineSort = (typeof MEDICINE_SORTS)[number]["value"];

export interface Medicine {
  id: string;
  category: MedicineCategory | null;
  productName: string;
  genericName: string;
  strength: string | null;
  dosageForm: string | null;
  packSize: string | null;
  manufacturer: string;
  darNo: string | null;
  barcode: string | null;
  maximumRetailPrice: number | null;
  stripPrice: number | null;
  packPrice: number | null;
  active: boolean;
  controlled: boolean;
  coldChainRequired: boolean | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface MedicineListFilters {
  page: number;
  size: number;
  search?: string;
  dosageForm?: string;
  manufacturer?: string;
  status: "all" | "active" | "inactive";
  sort: MedicineSort;
}

export interface MedicineFieldChange {
  field: string;
  label: string;
  before: string | null;
  after: string | null;
  beforeRaw: unknown;
  afterRaw: unknown;
}

export interface MedicineChangeEntry {
  id: string;
  changes: MedicineFieldChange[];
  productsRepriced: number;
  changedBy: string;
  changedByName: string | null;
  changedAt?: string;
}

export interface MedicineUpdateResult {
  item: Medicine;
  changed: boolean;
  change: MedicineChangeEntry | null;
}

export const MEDICINE_FIELD_LABELS: Record<string, string> = {
  category: "Category",
  productName: "Brand name",
  manufacturer: "Manufacturer",
  genericName: "Generic name",
  strength: "Strength",
  dosageForm: "Dosage form",
  packSize: "Pack size",
  darNo: "DAR no.",
  barcode: "EAN-13 barcode",
  maximumRetailPrice: "Reference MRP (BDT)",
  stripPrice: "Strip price (BDT)",
  packPrice: "Pack price (BDT)",
  active: "Active status",
  controlled: "Controlled (CD)",
};

const optionalNonNegativePrice = (label: string) =>
  z
    .string()
    .trim()
    .refine((value) => {
      if (value === "") return true;
      const n = Number(value);
      return Number.isFinite(n) && n >= 0;
    }, `${label} must be 0 or greater`);

export const medicineUpdateSchema = z.object({
  category: z.enum(["none", "allopathic", "herbal"]),
  productName: z.string().trim().min(1, "Enter the brand / trade name").max(255, "At most 255 characters"),
  manufacturer: z.string().trim().min(1, "Enter the manufacturer").max(255, "At most 255 characters"),
  genericName: z.string().trim().min(1, "Enter the generic / INN name").max(1000, "At most 1000 characters"),
  strength: z.string().trim().max(500, "At most 500 characters"),
  dosageForm: z.string().trim().max(100, "At most 100 characters"),
  packSize: z.string().trim().max(50, "At most 50 characters"),
  darNo: z.string().trim().max(50, "At most 50 characters"),
  barcode: z.string().trim().max(13, "EAN-13 barcode must be at most 13 characters"),
  maximumRetailPrice: optionalNonNegativePrice("Reference MRP"),
  stripPrice: optionalNonNegativePrice("Strip price"),
  packPrice: optionalNonNegativePrice("Pack price"),
  active: z.boolean(),
  controlled: z.boolean(),
});

export type MedicineUpdateValues = z.infer<typeof medicineUpdateSchema>;

export const medicineUpdateFields: (keyof MedicineUpdateValues)[] = [
  "category",
  "productName",
  "manufacturer",
  "genericName",
  "strength",
  "dosageForm",
  "packSize",
  "darNo",
  "barcode",
  "maximumRetailPrice",
  "stripPrice",
  "packPrice",
  "active",
  "controlled",
];

function readOptionalBool(obj: Json, keys: readonly string[]): boolean | null {
  const value = pick<unknown>(obj, keys);
  return typeof value === "boolean" ? value : null;
}

function normalizeCategory(raw: string | undefined): MedicineCategory | null {
  if (!raw) return null;
  const lowered = raw.trim().toLowerCase();
  return lowered === "allopathic" || lowered === "herbal" ? lowered : null;
}

function nullableTrim(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function parseMedicine(raw: Json): Medicine {
  return {
    id: readId(raw),
    category: normalizeCategory(readString(raw, ["category"])),
    productName: readString(raw, ["productName", "name"]) ?? "",
    genericName: readString(raw, ["genericName"]) ?? "",
    strength: nullableTrim(readString(raw, ["strength"])),
    dosageForm: nullableTrim(readString(raw, ["dosageForm"])),
    packSize: nullableTrim(readString(raw, ["packSize"])),
    manufacturer: readString(raw, ["manufacturer"]) ?? "",
    darNo: nullableTrim(readString(raw, ["darNo"])),
    barcode: nullableTrim(readString(raw, ["barcode"])),
    maximumRetailPrice: readNumber(raw, ["maximumRetailPrice"]) ?? null,
    stripPrice: readNumber(raw, ["stripPrice"]) ?? null,
    packPrice: readNumber(raw, ["packPrice"]) ?? null,
    active: readActive(raw, true),
    controlled: readOptionalBool(raw, ["controlled"]) ?? false,
    coldChainRequired: readOptionalBool(raw, ["coldChainRequired"]),
    createdAt: readString(raw, ["createdAt"]),
    updatedAt: readString(raw, ["updatedAt"]),
  };
}

function toPriceInput(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "";
}

function toNullableNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function medicineToUpdateForm(medicine: Medicine): MedicineUpdateValues {
  return {
    category: medicine.category ?? "none",
    productName: medicine.productName,
    manufacturer: medicine.manufacturer,
    genericName: medicine.genericName,
    strength: medicine.strength ?? "",
    dosageForm: medicine.dosageForm ?? "",
    packSize: medicine.packSize ?? "",
    darNo: medicine.darNo ?? "",
    barcode: medicine.barcode ?? "",
    maximumRetailPrice: toPriceInput(medicine.maximumRetailPrice),
    stripPrice: toPriceInput(medicine.stripPrice),
    packPrice: toPriceInput(medicine.packPrice),
    active: medicine.active,
    controlled: medicine.controlled,
  };
}

export interface PlatformUpdateMedicineMasterRequest {
  category: MedicineCategory | null;
  productName: string;
  manufacturer: string;
  genericName: string;
  strength: string | null;
  dosageForm: string | null;
  packSize: string | null;
  darNo: string | null;
  barcode: string | null;
  maximumRetailPrice: number | null;
  stripPrice: number | null;
  packPrice: number | null;
  active: boolean;
  controlled: boolean;
}

export function toMedicineUpdatePayload(values: MedicineUpdateValues): PlatformUpdateMedicineMasterRequest {
  return {
    category: values.category === "none" ? null : values.category,
    productName: values.productName.trim(),
    manufacturer: values.manufacturer.trim(),
    genericName: values.genericName.trim(),
    strength: nullableTrim(values.strength),
    dosageForm: nullableTrim(values.dosageForm),
    packSize: nullableTrim(values.packSize),
    darNo: nullableTrim(values.darNo),
    barcode: nullableTrim(values.barcode),
    maximumRetailPrice: toNullableNumber(values.maximumRetailPrice),
    stripPrice: toNullableNumber(values.stripPrice),
    packPrice: toNullableNumber(values.packPrice),
    active: values.active,
    controlled: values.controlled,
  };
}

function formatChangeNode(field: string, value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean") {
    if (field === "active") return value ? "Active" : "Inactive";
    if (field === "controlled") return value ? "Controlled (CD)" : "Regular";
    return value ? "Yes" : "No";
  }
  if (typeof value === "number") {
    if (field === "maximumRetailPrice" || field === "stripPrice" || field === "packPrice") {
      return formatBdt(value);
    }
    return String(value);
  }
  if (typeof value === "string") return value === "" ? null : value;
  return JSON.stringify(value);
}

function parseFieldChange(raw: unknown): MedicineFieldChange | null {
  if (!isRecord(raw)) return null;
  const field = readString(raw, ["field"]);
  if (!field) return null;
  const beforeRaw = raw.before ?? null;
  const afterRaw = raw.after ?? null;
  return {
    field,
    label: MEDICINE_FIELD_LABELS[field] ?? field,
    before: formatChangeNode(field, beforeRaw),
    after: formatChangeNode(field, afterRaw),
    beforeRaw,
    afterRaw,
  };
}

export function parseMedicineChangeEntry(raw: Json): MedicineChangeEntry {
  const rawChanges = extractArray(pick(raw, ["changes"])) ?? [];
  return {
    id: readId(raw),
    changes: rawChanges.map(parseFieldChange).filter((c): c is MedicineFieldChange => c !== null),
    productsRepriced: readNumber(raw, ["productsRepriced"]) ?? 0,
    changedBy: readString(raw, ["changedBy"]) ?? "",
    changedByName: nullableTrim(readString(raw, ["changedByName"])),
    changedAt: readString(raw, ["changedAt"]),
  };
}

export function parseMedicineUpdateResult(raw: unknown): MedicineUpdateResult {
  if (!isRecord(raw)) throw new Error("The server returned an unexpected medicine update response.");
  const itemRaw = isRecord(raw.item) ? raw.item : raw;
  const changed = typeof raw.changed === "boolean" ? raw.changed : true;
  const change = isRecord(raw.change) ? parseMedicineChangeEntry(raw.change) : null;
  return {
    item: parseMedicine(itemRaw),
    changed,
    change,
  };
}

export function formatBdt(value: number | null | undefined, fallback = "—"): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return `৳ ${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value)}`;
}

export function formatCategoryLabel(category: MedicineCategory | null | undefined): string {
  if (category === "allopathic") return "Allopathic";
  if (category === "herbal") return "Herbal";
  return "Uncategorized";
}
