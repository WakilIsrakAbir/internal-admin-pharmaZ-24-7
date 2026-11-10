import { z } from "zod";
import { extractArray, isRecord, pick, readActive, readId, readNumber, readString, type Json } from "@/lib/http/normalize";

// ---------------------------------------------------------------------------
// Model: CompanyResponse (GET/PUT /platform/companies/{id}, list items)
// ---------------------------------------------------------------------------

export type DgdaStatus = "VALID" | "EXPIRING" | "EXPIRED" | "MISSING";

export interface DgdaLicense {
  number?: string;
  issueDate?: string;
  expiryDate?: string;
  status?: DgdaStatus;
  daysUntilExpiry?: number;
}

export interface MainBranch {
  id?: string;
  name?: string;
  branchCode?: string;
  phone?: string;
  email?: string;
  address?: string;
  postalCode?: string;
  divisionId?: string;
  districtId?: string;
  cityId?: string;
}

export interface Company {
  id: string;
  name: string;
  tenantCode?: string;
  registrationNo?: string;
  taxIdentificationNo?: string;
  currencyCode?: string;
  email?: string;
  phone?: string;
  active: boolean;
  createdAt?: string;
  /** Subscribed module keys. */
  modules: string[];
  inactiveModules: string[];
  createdBy?: string;
  superAdmin?: { name: string; email?: string; phone?: string };
  mainBranch?: MainBranch;
  dgda?: DgdaLicense;
  raw: Json;
}

const asRecord = (value: unknown): Json | undefined => (isRecord(value) ? value : undefined);
const fullName = (r: Json) =>
  [readString(r, ["firstName"]), readString(r, ["lastName"])].filter(Boolean).join(" ") || readString(r, ["email"]) || "";
const stringList = (value: unknown) =>
  Array.isArray(value) ? value.filter((v): v is string | number => typeof v === "string" || typeof v === "number").map(String) : [];

export function parseCompany(item: Json): Company {
  const branch = asRecord(item.mainBranch);
  const admin = asRecord(item.superAdmin);
  const creator = asRecord(item.createdBy);
  const license = branch ? asRecord(branch.dgdaLicense) : undefined;
  const status = license ? readString(license, ["status"]) : undefined;

  return {
    id: readId(item, ["id", "companyId"]),
    name: readString(item, ["name", "companyName"]) ?? "Unnamed company",
    tenantCode: readString(item, ["tenantCode"]),
    registrationNo: readString(item, ["registrationNo"]),
    taxIdentificationNo: readString(item, ["taxIdentificationNo"]),
    currencyCode: readString(item, ["currencyCode"]),
    email: readString(item, ["email"]),
    phone: readString(item, ["phone"]),
    active: readActive(item, true),
    createdAt: readString(item, ["createdAt"]),
    modules: stringList(item.modules),
    inactiveModules: stringList(item.inactiveModules),
    createdBy: creator ? fullName(creator) || undefined : undefined,
    superAdmin: admin
      ? { name: fullName(admin), email: readString(admin, ["email"]), phone: readString(admin, ["phone"]) }
      : undefined,
    mainBranch: branch
      ? {
          id: readString(branch, ["id"]),
          name: readString(branch, ["name"]),
          branchCode: readString(branch, ["branchCode"]),
          phone: readString(branch, ["phone"]),
          email: readString(branch, ["email"]),
          address: readString(branch, ["addressLine", "streetAddress"]),
          postalCode: readString(branch, ["postalCode"]),
          divisionId: readString(branch, ["divisionId"]),
          districtId: readString(branch, ["districtId"]),
          cityId: readString(branch, ["cityId"]),
        }
      : undefined,
    dgda: branch
      ? {
          number: readString(branch, ["dgdaLicenseNo"]),
          issueDate: readString(branch, ["dgdaIssueDate"]),
          expiryDate: (license && readString(license, ["expiryDate"])) ?? readString(branch, ["dgdaExpiryDate"]),
          status: (["VALID", "EXPIRING", "EXPIRED", "MISSING"] as const).find((s) => s === status),
          daysUntilExpiry: license ? readNumber(license, ["daysUntilExpiry"]) : undefined,
        }
      : undefined,
    raw: item,
  };
}

// ---------------------------------------------------------------------------
// Company modules: GET /platform/companies/{id}/modules
// "Returns the modules currently granted to a company, each with its ACTIVE/INACTIVE status"
// ---------------------------------------------------------------------------

export interface CompanyModules {
  /** Every granted module key. */
  granted: string[];
  /** Granted but switched to INACTIVE. */
  inactive: string[];
}

export function parseCompanyModules(raw: unknown): CompanyModules {
  const granted: string[] = [];
  const inactive: string[] = [];
  const add = (key: string | undefined, active: boolean) => {
    if (!key) return;
    granted.push(key);
    if (!active) inactive.push(key);
  };

  const source = isRecord(raw) ? (pick<unknown>(raw, ["modules", "items"]) ?? extractArray(raw) ?? raw) : raw;
  if (Array.isArray(source)) {
    for (const entry of source) {
      if (typeof entry === "string") add(entry, true);
      else if (isRecord(entry)) {
        const nested = asRecord(entry.module) ?? entry;
        add(readString(nested, ["key", "moduleKey", "module", "code", "name"]), readActive(entry, true));
      }
    }
  } else if (isRecord(source)) {
    // Map form: { SALES: "ACTIVE", INVENTORY: "INACTIVE" }
    for (const [key, value] of Object.entries(source)) {
      add(key, typeof value === "string" ? value.toUpperCase() !== "INACTIVE" : value !== false);
    }
  }
  return { granted: [...new Set(granted)], inactive: [...new Set(inactive)] };
}

// ---------------------------------------------------------------------------
// Forms
// ---------------------------------------------------------------------------

const BD_MOBILE = /^(?:\+?88)?01[3-9]\d{8}$/;
const cleanPhone = (value: string) => value.replace(/[\s-]/g, "");
const max = (n: number) => `Keep it under ${n} characters.`;
const text = (n: number) => z.string().trim().max(n, max(n));
const required = (label: string, n: number) => z.string().trim().min(1, `${label} is required.`).max(n, max(n));
const optionalEmail = z.union([z.literal(""), z.email("Enter a valid email address.")]);
const coordinate = (label: string, limit: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .refine((v) => Number.isFinite(Number(v)) && Math.abs(Number(v)) <= limit, `Enter a ${label.toLowerCase()} between -${limit} and ${limit}.`);
const REGISTRATION = /^[a-zA-Z0-9\s.\-/]*$/;

/**
 * OnboardingRequest (POST /platform/companies). Field names match the API, so server field
 * errors map 1:1. `tenantCode` is never sent: the backend generates it from the company name
 * ("Acme Pharma Ltd." → "ACME-PHARMA-LTD", "-2"… on collision) and returns it.
 */
export const onboardingSchema = z
  .object({
    // Company
    companyName: required("Company name", 255),
    registrationNo: text(100).regex(REGISTRATION, "Use letters, numbers, spaces and . - / only."),
    taxIdentificationNo: text(100).regex(REGISTRATION, "Use letters, numbers, spaces and . - / only."),
    currencyCode: z.string().trim().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code, e.g. BDT."),
    // DGDA licence (main branch)
    dgdaLicenseNo: required("DGDA licence number", 20),
    dgdaLicenseType: z.enum(["", "FORM_7", "FORM_7A"]),
    dgdaIssueDate: z.string(),
    dgdaExpiryDate: z.string().min(1, "Enter the licence expiry date."),
    // Main branch
    branchName: required("Branch name", 255),
    branchCode: required("Branch code", 50),
    branchAddress: required("Branch address", 2000),
    divisionId: z.string(),
    districtId: z.string(),
    cityId: z.string(),
    postalCode: text(20),
    branchPhone: text(30),
    branchEmail: optionalEmail,
    gpsLat: coordinate("Latitude", 90),
    gpsLng: coordinate("Longitude", 180),
    // Super admin
    firstName: required("First name", 100),
    lastName: required("Last name", 100),
    userName: required("Username", 100),
    email: optionalEmail,
    phone: z.string().trim().refine((v) => BD_MOBILE.test(cleanPhone(v)), "Enter a valid Bangladesh mobile number."),
    password: z.string().min(8, "Use at least 8 characters.").max(128, "Use at most 128 characters."),
    confirmPassword: z.string(),
    // Modules
    modules: z.array(z.string()),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords don't match." })
  .refine((v) => !v.dgdaIssueDate || !v.dgdaExpiryDate || v.dgdaExpiryDate > v.dgdaIssueDate, {
    path: ["dgdaExpiryDate"],
    message: "Expiry must be after the issue date.",
  });

export type OnboardingValues = z.infer<typeof onboardingSchema>;

export const emptyOnboarding: OnboardingValues = {
  companyName: "",
  registrationNo: "",
  taxIdentificationNo: "",
  currencyCode: "BDT",
  dgdaLicenseNo: "",
  dgdaLicenseType: "",
  dgdaIssueDate: "",
  dgdaExpiryDate: "",
  branchName: "Main branch",
  branchCode: "MAIN",
  branchAddress: "",
  divisionId: "",
  districtId: "",
  cityId: "",
  postalCode: "",
  branchPhone: "",
  branchEmail: "",
  gpsLat: "",
  gpsLng: "",
  firstName: "",
  lastName: "",
  userName: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  modules: [],
};

export const onboardingFields = Object.keys(emptyOnboarding) as (keyof OnboardingValues)[];

const optional = (value: string) => (value.trim() === "" ? undefined : value.trim());

/**
 * Request body. Blank optional fields are left out; `apiKey` is the stored PLATFORM_API_KEY.
 * No `tenantCode`, so the backend generates it.
 */
export function toOnboardingPayload(v: OnboardingValues, apiKey: string): Json {
  return {
    companyName: v.companyName.trim(),
    registrationNo: optional(v.registrationNo),
    taxIdentificationNo: optional(v.taxIdentificationNo),
    dgdaLicenseNo: v.dgdaLicenseNo.trim(),
    currencyCode: v.currencyCode.trim(),
    userName: v.userName.trim(),
    email: optional(v.email),
    firstName: v.firstName.trim(),
    lastName: v.lastName.trim(),
    phone: cleanPhone(v.phone),
    password: v.password,
    modules: v.modules,
    branchName: v.branchName.trim(),
    branchCode: v.branchCode.trim(),
    branchAddress: v.branchAddress.trim(),
    gpsLat: Number(v.gpsLat),
    gpsLng: Number(v.gpsLng),
    divisionId: optional(v.divisionId),
    districtId: optional(v.districtId),
    cityId: optional(v.cityId),
    postalCode: optional(v.postalCode),
    branchPhone: optional(v.branchPhone),
    branchEmail: optional(v.branchEmail),
    apiKey,
    dgdaExpiryDate: v.dgdaExpiryDate,
    dgdaIssueDate: optional(v.dgdaIssueDate),
    dgdaLicenseType: optional(v.dgdaLicenseType),
  };
}

/** UpdateCompanyRequest (PUT /platform/companies/{id}): name (required), registrationNo, taxIdentificationNo, email, phone. */
export const companyUpdateSchema = z.object({
  name: required("Company name", 255),
  registrationNo: text(100).regex(REGISTRATION, "Use letters, numbers, spaces and . - / only."),
  taxIdentificationNo: text(100).regex(REGISTRATION, "Use letters, numbers, spaces and . - / only."),
  email: optionalEmail,
  phone: text(30),
});

export type CompanyUpdateValues = z.infer<typeof companyUpdateSchema>;

export const companyUpdateFields = Object.keys(companyUpdateSchema.shape) as (keyof CompanyUpdateValues)[];

export function companyToUpdateForm(company: Company): CompanyUpdateValues {
  return {
    name: company.name,
    registrationNo: company.registrationNo ?? "",
    taxIdentificationNo: company.taxIdentificationNo ?? "",
    email: company.email ?? "",
    phone: company.phone ?? "",
  };
}

export function toUpdatePayload(v: CompanyUpdateValues): Json {
  return {
    name: v.name.trim(),
    registrationNo: optional(v.registrationNo),
    taxIdentificationNo: optional(v.taxIdentificationNo),
    email: optional(v.email),
    phone: optional(v.phone),
  };
}
