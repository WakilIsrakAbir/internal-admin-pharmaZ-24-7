/**
 * Guards the rule "use only the given API": calls every API function in the app, records
 * the method + path actually sent, and checks it against the official endpoint list.
 * Fails if the app calls anything outside the list, or leaves a listed endpoint unused.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

/** The platform endpoint list, as provided by the backend team. */
const OFFICIAL: [string, string][] = [
  // PlatformAuthController
  ["POST", "/api/v1/auth/platform/login"],
  ["POST", "/api/v1/auth/platform/refresh"],
  ["GET", "/api/v1/auth/platform/me"],
  // PlatformAdminController
  ["POST", "/api/v1/platform/admins"],
  ["GET", "/api/v1/platform/admins"],
  ["PATCH", "/api/v1/platform/admins/{id}/deactivate"],
  // PlatformCompanyController, PlatformModuleController
  ["POST", "/api/v1/platform/companies"],
  ["GET", "/api/v1/platform/companies"],
  ["GET", "/api/v1/platform/companies/{id}"],
  ["PUT", "/api/v1/platform/companies/{id}"],
  ["PATCH", "/api/v1/platform/companies/status"],
  ["GET", "/api/v1/platform/companies/{id}/modules"],
  ["PUT", "/api/v1/platform/companies/{id}/modules"],
  ["GET", "/api/v1/platform/modules"],
  // PlatformLookupAdminController
  ["GET", "/api/v1/platform/master-data/dosage-forms"],
  ["POST", "/api/v1/platform/master-data/dosage-forms"],
  ["PUT", "/api/v1/platform/master-data/dosage-forms/{code}"],
  ["DELETE", "/api/v1/platform/master-data/dosage-forms/{code}"],
  ["GET", "/api/v1/platform/master-data/units"],
  ["POST", "/api/v1/platform/master-data/units"],
  ["PUT", "/api/v1/platform/master-data/units/{code}"],
  ["DELETE", "/api/v1/platform/master-data/units/{code}"],
  // PlatformManufacturerAdminController
  ["GET", "/api/v1/platform/master-data/manufacturers"],
  ["GET", "/api/v1/platform/master-data/manufacturers/search"],
  ["GET", "/api/v1/platform/master-data/manufacturers/{id}"],
  ["POST", "/api/v1/platform/master-data/manufacturers"],
  ["PUT", "/api/v1/platform/master-data/manufacturers/{id}"],
  ["PATCH", "/api/v1/platform/master-data/manufacturers/{id}/status"],
  ["DELETE", "/api/v1/platform/master-data/manufacturers/{id}"],
  // PlatformLabTestAdminController
  ["GET", "/api/v1/platform/master-data/lab-tests"],
  ["GET", "/api/v1/platform/master-data/lab-tests/{id}"],
  ["POST", "/api/v1/platform/master-data/lab-tests"],
  ["PUT", "/api/v1/platform/master-data/lab-tests/{id}"],
  ["PATCH", "/api/v1/platform/master-data/lab-tests/{id}/status"],
  ["DELETE", "/api/v1/platform/master-data/lab-tests/{id}"],
  // PlatformBdGeographyController
  ["GET", "/api/v1/platform/master-data/bd/divisions"],
  ["GET", "/api/v1/platform/master-data/bd/divisions/{divisionId}/districts"],
  ["GET", "/api/v1/platform/master-data/bd/divisions/{divisionId}/districts/{districtId}/cities"],
  // PlatformNotificationController
  ["POST", "/api/v1/platform/notifications"],
  // Platform — POS Offline Events
  ["GET", "/api/v1/platform/pos/offline-events"],
  ["GET", "/api/v1/platform/pos/offline-events/{id}"],
];

/**
 * Listed by the backend but intentionally not called yet (their screens show "Coming soon").
 * They are NOT in OFFICIAL, so any call to them fails the "outside the list" check.
 */
export const DEFERRED: [string, string][] = [
  ["PATCH", "/api/v1/platform/doctors/{id}/verify"],
  ["PATCH", "/api/v1/platform/doctors/{id}/unverify"],
];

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
    return new Response(JSON.stringify({ id: "1", companyId: "9", code: "C1", name: "N", accessToken: "a.b.c" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
});

describe("endpoint coverage", () => {
  it("uses exactly the official endpoints: nothing more, nothing less", async () => {
    const { authApi } = await import("@/features/auth/api");
    const { adminsApi } = await import("@/features/admins/api");
    const { companiesApi } = await import("@/features/companies/api");
    const { emptyOnboarding } = await import("@/features/companies/schemas");
    const { modulesApi } = await import("@/features/modules/api");
    const { masterDataApi } = await import("@/features/master-data/api");
    const { masterResources } = await import("@/features/master-data/registry");
    const { parseMasterItem } = await import("@/features/master-data/schemas");
    const { geographyApi } = await import("@/features/geography/api");
    const { posEventsApi } = await import("@/features/pos-events/api");
    const { notificationsApi } = await import("@/features/notifications/api");
    const { savePlatformApiKey } = await import("@/features/platform-key/platform-key");
    const { useSessionStore } = await import("@/features/auth/session-store");
    // Registers the session's token provider with the HTTP client, as the app does at start-up.
    await import("@/features/auth/session");

    await savePlatformApiKey("platform-key");
    useSessionStore.setState({ accessToken: "jwt" });
    const list = { page: 1, size: 10, status: "all" as const };

    await authApi.login("a@b.c", "x", true);
    await authApi.refresh("r");
    await authApi.me();

    await adminsApi.list(list);
    await adminsApi.create({ firstName: "A", lastName: "B", email: "a@b.c", password: "Password1", confirmPassword: "Password1" });
    await adminsApi.deactivate("7");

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

    const unknown = sent.filter((call) => !toTemplate(call.method, call.path)).map((c) => `${c.method} ${c.path}`);
    expect(unknown, "calls outside the official endpoint list").toEqual([]);

    const used = new Set(sent.map((call) => toTemplate(call.method, call.path)));
    const unused = OFFICIAL.map(([m, p]) => `${m} ${p}`).filter((endpoint) => !used.has(endpoint));
    expect(unused, "official endpoints the app never calls").toEqual([]);

    // Code-keyed lookups put the code (not an id) in the path.
    expect(sent).toContainEqual(expect.objectContaining({ method: "PUT", path: "/api/v1/platform/master-data/units/C5" }));
    expect(sent).toContainEqual(expect.objectContaining({ method: "DELETE", path: "/api/v1/platform/master-data/dosage-forms/C5" }));

    // Authentication per the spec: ApiKey for companies/modules, nothing for login/refresh, Bearer otherwise.
    const API_KEY_ENDPOINTS = new Set([
      "GET /api/v1/platform/companies",
      "GET /api/v1/platform/companies/{id}",
      "PUT /api/v1/platform/companies/{id}",
      "PATCH /api/v1/platform/companies/status",
      "GET /api/v1/platform/companies/{id}/modules",
      "PUT /api/v1/platform/companies/{id}/modules",
      "GET /api/v1/platform/modules",
      "POST /api/v1/platform/notifications",
    ]);
    const NO_AUTH = new Set(["POST /api/v1/auth/platform/login", "POST /api/v1/auth/platform/refresh"]);
    for (const call of sent) {
      const endpoint = toTemplate(call.method, call.path)!;
      const expected = NO_AUTH.has(endpoint) ? undefined : API_KEY_ENDPOINTS.has(endpoint) ? "ApiKey platform-key" : "Bearer jwt";
      expect(call.authorization, endpoint).toBe(expected);
    }
  });
});
