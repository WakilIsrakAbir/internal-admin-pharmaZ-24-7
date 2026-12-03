/**
 * Guards the rule "use only the given API": calls every API function in the app, records
 * the method + path actually sent, and checks it against the official endpoint list.
 * Fails if the app calls anything outside the list, or leaves a listed endpoint unused.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

/** The platform endpoint list, matching the live Internal Admin OpenAPI spec (`/api-docs/internal-admin`). */
const OFFICIAL: [string, string][] = [
  // Internal Admin Authentication
  ["POST", "/api/v1/auth/platform/login"],
  ["POST", "/api/v1/auth/platform/refresh"],
  ["GET", "/api/v1/auth/platform/me"],
  // Platform Admin Management (startup-seeded, read-only)
  ["GET", "/api/v1/platform/admins"],
  // Platform Administration — Companies, Modules & Audit
  ["POST", "/api/v1/platform/companies"],
  ["GET", "/api/v1/platform/companies"],
  ["GET", "/api/v1/platform/companies/{id}"],
  ["PUT", "/api/v1/platform/companies/{id}"],
  ["PATCH", "/api/v1/platform/companies/status"],
  ["GET", "/api/v1/platform/companies/{id}/modules"],
  ["PUT", "/api/v1/platform/companies/{id}/modules"],
  ["GET", "/api/v1/platform/modules"],
  ["GET", "/api/v1/platform/audit"],
  ["GET", "/api/v1/platform/audit/action-types"],
  // Platform — Master Data Lookups
  ["GET", "/api/v1/platform/master-data/dosage-forms"],
  ["POST", "/api/v1/platform/master-data/dosage-forms"],
  ["PUT", "/api/v1/platform/master-data/dosage-forms/{code}"],
  ["DELETE", "/api/v1/platform/master-data/dosage-forms/{code}"],
  ["GET", "/api/v1/platform/master-data/units"],
  ["POST", "/api/v1/platform/master-data/units"],
  ["PUT", "/api/v1/platform/master-data/units/{code}"],
  ["DELETE", "/api/v1/platform/master-data/units/{code}"],
  // Platform — Manufacturers
  ["GET", "/api/v1/platform/master-data/manufacturers"],
  ["GET", "/api/v1/platform/master-data/manufacturers/search"],
  ["GET", "/api/v1/platform/master-data/manufacturers/{id}"],
  ["POST", "/api/v1/platform/master-data/manufacturers"],
  ["PUT", "/api/v1/platform/master-data/manufacturers/{id}"],
  ["PATCH", "/api/v1/platform/master-data/manufacturers/{id}/status"],
  ["DELETE", "/api/v1/platform/master-data/manufacturers/{id}"],
  // Platform — Lab Tests
  ["GET", "/api/v1/platform/master-data/lab-tests"],
  ["GET", "/api/v1/platform/master-data/lab-tests/{id}"],
  ["POST", "/api/v1/platform/master-data/lab-tests"],
  ["PUT", "/api/v1/platform/master-data/lab-tests/{id}"],
  ["PATCH", "/api/v1/platform/master-data/lab-tests/{id}/status"],
  ["DELETE", "/api/v1/platform/master-data/lab-tests/{id}"],
  // Platform — BD Geography
  ["GET", "/api/v1/platform/master-data/bd/divisions"],
  ["GET", "/api/v1/platform/master-data/bd/divisions/{divisionId}/districts"],
  ["GET", "/api/v1/platform/master-data/bd/divisions/{divisionId}/districts/{districtId}/cities"],
  // Notifications (Internal)
  ["POST", "/api/v1/platform/notifications"],
  // Platform — Doctors, Onboarding & Verification
  ["GET", "/api/v1/platform/doctors"],
  ["POST", "/api/v1/platform/doctors"],
  ["POST", "/api/v1/platform/doctors/{id}/chambers"],
  ["PATCH", "/api/v1/platform/doctors/{id}/verify"],
  ["PATCH", "/api/v1/platform/doctors/{id}/unverify"],
  // Platform — POS Offline Events
  ["GET", "/api/v1/platform/pos/offline-events"],
  ["GET", "/api/v1/platform/pos/offline-events/{id}"],
  // Platform — Medicine Master
  ["GET", "/api/v1/platform/master-data/medicines"],
  ["GET", "/api/v1/platform/master-data/medicines/{id}"],
  ["PUT", "/api/v1/platform/master-data/medicines/{id}"],
  ["GET", "/api/v1/platform/master-data/medicines/{id}/history"],
];

/**
 * Listed by the backend but intentionally not called yet.
 */
export const DEFERRED: [string, string][] = [];

const sent: { method: string; path: string; authorization?: string }[] = [];

function toTemplate(method: string, path: string): string | null {
  const candidates = OFFICIAL.filter(([m]) => m === method);
  // Literal paths win (so /manufacturers/search is not read as /manufacturers/{id}).
  const literal = candidates.find(([, template]) => template === path);
  if (literal) return `${method} ${literal[1]}`;
  const templated = candidates.find(([, template]) =>
    new RegExp(`^${template.replace(/\{[^}]+\}/g, "[^/]+")}$`).test(path),
  );
  return templated ? `${method} ${templated[1]}` : null;
}

beforeAll(() => {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.test");
  window.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    sent.push({
      method: init?.method ?? "GET",
      path: new URL(String(input)).pathname,
      authorization: (init?.headers as Record<string, string> | undefined)?.Authorization,
    });
    // A body every mapper accepts.
    return new Response(JSON.stringify({ id: "1", doctorId: "d1", companyId: "9", code: "C1", name: "N", accessToken: "a.b.c" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
});

describe("endpoint coverage", () => {
  it("uses exactly the official endpoints: nothing more, nothing less", async () => {
    const { authApi } = await import("@/features/auth/api");
    const { adminsApi } = await import("@/features/admins/api");
    const { auditApi } = await import("@/features/audit/api");
    const { companiesApi } = await import("@/features/companies/api");
    const { emptyOnboarding } = await import("@/features/companies/schemas");
    const { modulesApi } = await import("@/features/modules/api");
    const { masterDataApi } = await import("@/features/master-data/api");
    const { masterResources } = await import("@/features/master-data/registry");
    const { parseMasterItem } = await import("@/features/master-data/schemas");
    const { geographyApi } = await import("@/features/geography/api");
    const { posEventsApi } = await import("@/features/pos-events/api");
    const { notificationsApi } = await import("@/features/notifications/api");
    const { doctorsApi } = await import("@/features/doctors/api");
    const { emptyDoctorRegister, emptyChamberCreate } = await import("@/features/doctors/schemas");
    const { medicinesApi } = await import("@/features/medicines/api");
    const { useSessionStore } = await import("@/features/auth/session-store");
    // Registers the session's token provider with the HTTP client, as the app does at start-up.
    await import("@/features/auth/session");

    useSessionStore.setState({ accessToken: "jwt" });
    const list = { page: 1, size: 10, status: "all" as const };

    await authApi.login("a@b.c", "x", true);
    await authApi.refresh("r");
    await authApi.me();

    await adminsApi.list(list);

    await auditApi.actionTypes();
    await auditApi.list({ sort: "createdAt:desc" }, 1, 20);

    await companiesApi.list(list);
    await companiesApi.create({ ...emptyOnboarding, companyName: "Co" });
    await companiesApi.get("9");
    await companiesApi.update("9", { name: "Co", registrationNo: "", taxIdentificationNo: "", email: "", phone: "" });
    await companiesApi.setStatus(["9"], false);
    await companiesApi.modules("9");
    await companiesApi.updateModules("9", ["SALES"]);
    await modulesApi.catalog();

    for (const resource of Object.values(masterResources)) {
      const item = parseMasterItem(resource, { id: "5", code: "C5", name: "Item" });
      await masterDataApi.list(resource, list);
      if (resource.supportsDetail) await masterDataApi.get(resource, item.id);
      if (resource.typeahead) await masterDataApi.typeahead(resource, "term");
      await masterDataApi.create(resource, { name: "Item", code: "C5" });
      await masterDataApi.update(resource, item, { name: "Item 2" }, ["name"]);
      if (resource.status) await masterDataApi.setStatus(resource, item, false);
      if (resource.supportsDelete) await masterDataApi.remove(resource, item.id);
    }

    await geographyApi.divisions();
    await geographyApi.districts("3");
    await geographyApi.cities("3", "30");

    await posEventsApi.list({ companyId: "9", status: ["FAILED"], eventType: ["CREATE_SELL"] }, 1, 25);
    await posEventsApi.get("e1", "9");
    await notificationsApi.broadcast({ title: "T", body: "M", severity: "INFO", actionUrl: "", companies: [{ id: "9", name: "Co" }] });
    await doctorsApi.list({ page: 1, size: 10, verified: "all", active: "all" });
    await doctorsApi.create({ ...emptyDoctorRegister, fullName: "Dr. A", bmdcRegNo: "A-1", primarySpeciality: "Medicine", phone: "01711111111", password: "Password1" });
    await doctorsApi.verify("d1");
    await doctorsApi.createChamber("d1", { ...emptyChamberCreate, name: "Main Chamber" });
    await doctorsApi.unverify("d1");

    await medicinesApi.list({ page: 1, size: 25, status: "all", sort: "productName:asc" });
    await medicinesApi.get("med-1");
    await medicinesApi.update("med-1", {
      category: "allopathic",
      productName: "Napa",
      manufacturer: "Beximco",
      genericName: "Paracetamol",
      strength: "500 mg",
      dosageForm: "Tablet",
      packSize: "10 x 10",
      darNo: "",
      barcode: "",
      maximumRetailPrice: "12",
      stripPrice: "",
      packPrice: "",
      active: true,
      controlled: false,
    });
    await medicinesApi.history("med-1", 1, 20);

    const unknown = sent.filter((call) => !toTemplate(call.method, call.path)).map((c) => `${c.method} ${c.path}`);
    expect(unknown, "calls outside the official endpoint list").toEqual([]);

    const used = new Set(sent.map((call) => toTemplate(call.method, call.path)));
    const unused = OFFICIAL.map(([m, p]) => `${m} ${p}`).filter((endpoint) => !used.has(endpoint));
    expect(unused, "official endpoints the app never calls").toEqual([]);

    // Code-keyed lookups put the code (not an id) in the path.
    expect(sent).toContainEqual(expect.objectContaining({ method: "PUT", path: "/api/v1/platform/master-data/units/C5" }));
    expect(sent).toContainEqual(expect.objectContaining({ method: "DELETE", path: "/api/v1/platform/master-data/dosage-forms/C5" }));

    // Authentication per the spec: nothing for login/refresh, Bearer JWT everywhere else.
    const NO_AUTH = new Set(["POST /api/v1/auth/platform/login", "POST /api/v1/auth/platform/refresh"]);
    for (const call of sent) {
      const endpoint = toTemplate(call.method, call.path)!;
      const expected = NO_AUTH.has(endpoint) ? undefined : "Bearer jwt";
      expect(call.authorization, endpoint).toBe(expected);
    }
  });
});
