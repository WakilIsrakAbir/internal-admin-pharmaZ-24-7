import { z } from "zod";
import { extractArray, isRecord, pick, readActive, readId, readNumber, readString, type Json } from "@/lib/http/normalize";
import { DEFAULT_ONBOARDING_MODULES } from "./onboarding-modules";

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
  /** The platform admin who onboarded the company. */
  createdBy?: { name: string; email?: string };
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
    createdBy: creator && fullName(creator) ? { name: fullName(creator), email: readString(creator, ["email"]) } : undefined,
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

export const CURRENCIES = [
  { value: "BDT", label: "BDT · Bangladeshi Taka" },
  { value: "USD", label: "USD · US Dollar" },
  { value: "EUR", label: "EUR · Euro" },
  { value: "GBP", label: "GBP · British Pound" },
  { value: "INR", label: "INR · Indian Rupee" },
  { value: "AED", label: "AED · UAE Dirham" },
  { value: "SAR", label: "SAR · Saudi Riyal" },
];

/** "BDT" -> "BDT · Bangladeshi Taka" (unknown codes are shown as they are). */
export const currencyLabel = (code?: string) => (code ? (CURRENCIES.find((c) => c.value === code)?.label ?? code) : undefined);

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const choose = (label: string) => z.string().min(1, `Select the ${label}.`);

/**
 * OnboardingRequest (POST /platform/companies), filled on one page. Field names match the API,
 * so server field errors map 1:1. Required fields follow the PharmaZ247 web admin's onboarding
 * form, which is stricter than the API in places (TIN, licence type, division/district/city,
 * super admin email); lengths and patterns follow the OpenAPI spec.
 *
 * `tenantCode` is never sent: the backend generates it from the company name
 * ("Acme Pharma Ltd." → "ACME-PHARMA-LTD", "-2"… on collision) and returns it.
 */
export const onboardingSchema = z
  .object({
    // Company information
    companyName: required("Company name", 255),
    taxIdentificationNo: required("TIN", 100).regex(REGISTRATION, "Use letters, numbers, spaces and . - / only."),
    dgdaLicenseNo: required("DGDA licence number", 20),
    // Boolean(v), not `v !== ""`: a type-guard refine would drop "" from the form's value type.
    dgdaLicenseType: z.enum(["", "FORM_7", "FORM_7A"]).refine((v) => Boolean(v), "Select the licence type."),
    dgdaIssueDate: z.string().refine((v) => v === "" || DATE.test(v), "Enter a valid date."),
    dgdaExpiryDate: z.string().regex(DATE, "Enter the licence expiry date."),
    registrationNo: text(100).regex(REGISTRATION, "Use letters, numbers, spaces and . - / only."),
    currencyCode: z.string().trim().regex(/^[A-Z]{3}$/, "Select a currency."),
    // Super admin account
    firstName: required("First name", 100),
    lastName: required("Last name", 100),
    userName: required("Username", 100).regex(/^\S+$/, "No spaces."),
    email: z.email("Enter a valid email address."),
    phone: z.string().trim().refine((v) => BD_MOBILE.test(cleanPhone(v)), "Enter an 11-digit mobile number, e.g. 01712345678."),
    password: z.string().min(8, "Use at least 8 characters.").max(128, "Use at most 128 characters."),
    // Main branch
    branchName: required("Branch name", 255),
    branchCode: required("Branch code", 50).regex(/^[A-Za-z0-9_-]+$/, "Letters, numbers, - and _ only."),
    divisionId: choose("division"),
    districtId: choose("district"),
    cityId: choose("city / upazila"),
    postalCode: text(20).regex(/^\d*$/, "Digits only."),
    branchAddress: required("Street address", 2000),
    gpsLat: coordinate("Latitude", 90),
    gpsLng: coordinate("Longitude", 180),
    branchPhone: z
      .string()
      .trim()
      .refine((v) => v === "" || BD_MOBILE.test(cleanPhone(v)), "Enter an 11-digit mobile number, e.g. 01712345678."),
    branchEmail: optionalEmail,
    // Module subscriptions
    modules: z.array(z.string()),
  })
  .refine((v) => !v.dgdaIssueDate || !v.dgdaExpiryDate || v.dgdaExpiryDate > v.dgdaIssueDate, {
    path: ["dgdaExpiryDate"],
    message: "Expiry must be after the issue date.",
  });

export type OnboardingValues = z.infer<typeof onboardingSchema>;

export const emptyOnboarding: OnboardingValues = {
  companyName: "",
  taxIdentificationNo: "",
  dgdaLicenseNo: "",
  dgdaLicenseType: "",
  dgdaIssueDate: "",
  dgdaExpiryDate: "",
  registrationNo: "",
  currencyCode: "BDT",
  firstName: "",
  lastName: "",
  userName: "",
  email: "",
  phone: "",
  password: "",
  branchName: "",
  branchCode: "",
  divisionId: "",
  districtId: "",
  cityId: "",
  postalCode: "",
  branchAddress: "",
  gpsLat: "",
  gpsLng: "",
  branchPhone: "",
  branchEmail: "",
  // Ids from ONBOARDING_MODULES; mapped to the server's keys on submit (toServerModuleKeys).
  modules: [...DEFAULT_ONBOARDING_MODULES],
};

export const onboardingFields = Object.keys(emptyOnboarding) as (keyof OnboardingValues)[];

/** The page's four sections and the fields each one owns (for progress and error navigation). */
export const ONBOARDING_SECTIONS = [
  {
    id: "company",
    title: "Company information",
    fields: ["companyName", "taxIdentificationNo", "dgdaLicenseNo", "dgdaLicenseType", "dgdaIssueDate", "dgdaExpiryDate", "registrationNo", "currencyCode"],
  },
  { id: "admin", title: "Super admin account", fields: ["firstName", "lastName", "userName", "email", "phone", "password"] },
  {
    id: "branch",
    title: "Main branch",
    fields: ["branchName", "branchCode", "divisionId", "districtId", "cityId", "postalCode", "branchAddress", "gpsLat", "gpsLng", "branchPhone", "branchEmail"],
  },
  { id: "modules", title: "Module subscriptions & API key", fields: ["modules"] },
] as const satisfies readonly { id: string; title: string; fields: readonly (keyof OnboardingValues)[] }[];

export type OnboardingSectionId = (typeof ONBOARDING_SECTIONS)[number]["id"];

/** "PharmaZ247 Dhanmondi" -> "PHARMAZ247-DHANMONDI" (≤ 30 chars), the auto branch code. */
export function branchCodeFrom(name: string) {
  return name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/g, "");
}

const optional = (value: string) => (value.trim() === "" ? undefined : value.trim());

/**
 * Request body. Blank optional fields are left out; `apiKey` is the stored PLATFORM_API_KEY.
 * No `tenantCode`, so the backend generates it.
 */
export function toOnboardingPayload(v: OnboardingValues, apiKey: string): Json {
  return {
    companyName: v.companyName.trim(),
    registrationNo: optional(v.registrationNo),
    taxIdentificationNo: v.taxIdentificationNo.trim(),
    dgdaLicenseNo: v.dgdaLicenseNo.trim(),
    currencyCode: v.currencyCode.trim(),
    userName: v.userName.trim(),
    email: v.email.trim(),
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
    branchPhone: optional(cleanPhone(v.branchPhone)),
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
