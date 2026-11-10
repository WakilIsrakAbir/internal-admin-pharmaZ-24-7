import { describe, expect, it } from "vitest";
import {
  emptyOnboarding,
  onboardingSchema,
  parseCompany,
  parseCompanyModules,
  toOnboardingPayload,
  toUpdatePayload,
} from "./schemas";

const companyResponse = {
  id: "c1",
  tenantCode: "shapla",
  name: "Shapla Pharmacy",
  currencyCode: "BDT",
  isActive: false,
  createdAt: "2026-11-01T10:00:00Z",
  modules: ["SALES", "INVENTORY"],
  inactiveModules: ["INVENTORY"],
  createdBy: { id: "a1", firstName: "Platform", lastName: "Owner", email: "o@x.com" },
  superAdmin: { firstName: "Rafiq", lastName: "Islam", email: "r@x.com", phone: "01711111111" },
  mainBranch: {
    id: "b1",
    name: "Main",
    branchCode: "MAIN",
    addressLine: "House 1",
    divisionId: "d1",
    districtId: "d2",
    cityId: "d3",
    dgdaLicenseNo: "DL-1",
    dgdaExpiryDate: "2027-01-01",
    dgdaLicense: { status: "EXPIRING", expiryDate: "2027-01-01", daysUntilExpiry: 12 },
  },
};

describe("parseCompany (CompanyResponse)", () => {
  it("maps the nested company DTO", () => {
    const c = parseCompany(companyResponse);
    expect(c).toMatchObject({
      id: "c1",
      name: "Shapla Pharmacy",
      tenantCode: "shapla",
      active: false,
      modules: ["SALES", "INVENTORY"],
      createdBy: "Platform Owner",
      superAdmin: { name: "Rafiq Islam", phone: "01711111111" },
      mainBranch: { address: "House 1", divisionId: "d1", cityId: "d3" },
      dgda: { number: "DL-1", status: "EXPIRING", daysUntilExpiry: 12 },
    });
  });
});

describe("parseCompanyModules", () => {
  it("reads [{ key, status }]", () => {
    expect(parseCompanyModules([{ key: "SALES", status: "ACTIVE" }, { key: "POS", status: "INACTIVE" }])).toEqual({
      granted: ["SALES", "POS"],
      inactive: ["POS"],
    });
  });
  it("reads plain key arrays and { KEY: status } maps", () => {
    expect(parseCompanyModules(["SALES"]).granted).toEqual(["SALES"]);
    expect(parseCompanyModules({ SALES: "ACTIVE", HR: "INACTIVE" })).toEqual({ granted: ["SALES", "HR"], inactive: ["HR"] });
  });
});

describe("onboarding", () => {
  const valid = {
    ...emptyOnboarding,
    companyName: "Test Ltd",
    dgdaLicenseNo: "DL-9",
    dgdaExpiryDate: "2027-05-01",
    branchAddress: "Road 1",
    gpsLat: "23.75",
    gpsLng: "90.37",
    firstName: "A",
    lastName: "B",
    userName: "ab",
    phone: "017-1234 5678",
    password: "Password1",
    confirmPassword: "Password1",
    modules: ["SALES"],
  };

  it("validates the spec's required fields and patterns", () => {
    expect(onboardingSchema.safeParse(valid).success).toBe(true);
    const bad = onboardingSchema.safeParse({ ...valid, gpsLat: "999", currencyCode: "bdt" });
    expect(bad.success).toBe(false);
    const paths = bad.error!.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["gpsLat", "currencyCode"]));
  });

  it("builds the OnboardingRequest body with numbers, cleaned phone, apiKey and no blanks", () => {
    const body = toOnboardingPayload(valid, "secret");
    expect(body).toMatchObject({ companyName: "Test Ltd", gpsLat: 23.75, gpsLng: 90.37, phone: "01712345678", apiKey: "secret", modules: ["SALES"] });
    expect(body.divisionId).toBeUndefined();
  });

  it("never sends tenantCode, so the backend generates it", () => {
    expect("tenantCode" in toOnboardingPayload(valid, "secret")).toBe(false);
  });

  it("builds UpdateCompanyRequest with only its five fields", () => {
    expect(toUpdatePayload({ name: " X ", registrationNo: "", taxIdentificationNo: "T1", email: "", phone: "" })).toEqual({
      name: "X",
      registrationNo: undefined,
      taxIdentificationNo: "T1",
      email: undefined,
      phone: undefined,
    });
  });
});
