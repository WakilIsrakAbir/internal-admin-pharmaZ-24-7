/**
 * End-to-end check of the app's API layer (http client, auth modes, session, feature APIs
 * and mappers) against scripts/mock-api.mjs, which mirrors the real PharmaZ247 contract.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const PORT = 4400 + Math.floor(Math.random() * 400);
let server: ChildProcess;

async function toMultipartInit(init?: RequestInit): Promise<RequestInit | undefined> {
  if (!(init?.body instanceof FormData)) return init;
  const boundary = `----vitest-${Math.random().toString(16).slice(2)}`;
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  for (const [name, value] of init.body.entries()) {
    if (typeof value === "string") {
      chunks.push(enc.encode(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`));
    } else {
      const type = value.type || "application/octet-stream";
      const fileAttr = value instanceof File && value.name ? `; filename="${value.name}"` : "";
      chunks.push(enc.encode(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"${fileAttr}\r\nContent-Type: ${type}\r\n\r\n`));
      chunks.push(new Uint8Array(await value.arrayBuffer()));
      chunks.push(enc.encode("\r\n"));
    }
  }
  chunks.push(enc.encode(`--${boundary}--\r\n`));
  const body = new Uint8Array(chunks.reduce((sum, c) => sum + c.byteLength, 0));
  let offset = 0;
  for (const c of chunks) {
    body.set(c, offset);
    offset += c.byteLength;
  }
  const headers = { ...(init.headers as Record<string, string>), "Content-Type": `multipart/form-data; boundary=${boundary}` };
  return { ...init, headers, body };
}

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", `http://localhost:${PORT}`);
  // jsdom aliases window === globalThis, so capture Node's fetch before wrapping window.fetch.
  const realFetch = globalThis.fetch.bind(globalThis);
  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) =>
    realFetch(input, await toMultipartInit(init))) as typeof fetch;
  server = spawn(process.execPath, ["scripts/mock-api.mjs"], {
    env: { ...process.env, MOCK_PORT: String(PORT), MOCK_DELAY: "0" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("mock API did not start")), 10_000);
    let output = "";
    server.stdout!.on("data", (chunk: Buffer) => {
      output += chunk.toString();
      if (output.includes("mock API on")) {
        clearTimeout(timer);
        resolve();
      }
    });
    server.on("error", reject);
  });
});

afterAll(() => {
  server?.kill();
  vi.unstubAllEnvs();
});

async function load() {
  const [session, store, companies, modules, master, resources, medicines, geography, admins, audit, posEvents, notifications, doctors] =
    await Promise.all([
      import("@/features/auth/session"),
      import("@/features/auth/session-store"),
      import("@/features/companies/api"),
      import("@/features/modules/api"),
      import("@/features/master-data/api"),
      import("@/features/master-data/resources"),
      import("@/features/medicines/api"),
      import("@/features/geography/api"),
      import("@/features/admins/api"),
      import("@/features/audit/api"),
      import("@/features/pos-events/api"),
      import("@/features/notifications/api"),
      import("@/features/doctors/api"),
    ]);
  return { session, store, companies, modules, master, resources, medicines, geography, admins, audit, posEvents, notifications, doctors };
}

describe("API flow against the mock server", () => {
  it("rejects a wrong password with the server's message", async () => {
    const { session } = await load();
    await expect(
      session.signIn({ identifier: "admin@pharmaz247.local", password: "wrong", remember: false }),
    ).rejects.toMatchObject({ status: 401, message: "Invalid email or password" });
  });

  it("signs in (payload.data.tokens) and loads the profile with the login role", async () => {
    const { session, store } = await load();
    await session.signIn({ identifier: "admin@pharmaz247.local", password: "Admin@1234", remember: true });
    const state = store.useSessionStore.getState();
    expect(state.status).toBe("authenticated");
    expect(state.profile).toMatchObject({ name: "Platform Owner", roles: ["SYSTEM_ADMIN"] });
    expect(state.expiresAt).toBeGreaterThan(Date.now());
  });

  it("recovers from an invalid access token by refreshing", async () => {
    const { store, admins } = await load();
    store.useSessionStore.setState({ accessToken: "garbage" });
    const list = await admins.adminsApi.list({ page: 1, size: 25, status: "all" });
    expect(list.items.length).toBeGreaterThan(0);
    expect(store.useSessionStore.getState().accessToken).not.toBe("garbage");
  });

  it("loads the module catalog with the signed-in Bearer JWT", async () => {
    const { modules } = await load();
    const catalog = await modules.modulesApi.catalog();
    expect(catalog.map((m) => m.key)).toContain("SALES");
    expect(catalog[0]).toMatchObject({ key: "SALES", label: "Sales", category: "OPERATIONS" });
  });

  it("lists, searches (q), filters (active) and pages companies from page.data", async () => {
    const { companies } = await load();
    const first = await companies.companiesApi.list({ page: 1, size: 10, status: "all" });
    expect(first).toMatchObject({ serverPaginated: true, total: 35, totalPages: 4 });
    expect(first.items).toHaveLength(10);
    expect(first.items[0].dgda?.status).toBeDefined();

    const inactive = await companies.companiesApi.list({ page: 1, size: 50, status: "inactive" });
    expect(inactive.items.length).toBeGreaterThan(0);
    expect(inactive.items.every((c) => !c.active)).toBe(true);

    const search = await companies.companiesApi.list({ page: 1, size: 10, search: "padma", status: "all" });
    expect(search.items.map((c) => c.name)).toEqual(["Padma Drug House"]);
  });

  it("onboards a company, edits it, toggles status and replaces its modules", async () => {
    const { companies, geography } = await load();
    const [division] = await geography.geographyApi.divisions();
    const [district] = await geography.geographyApi.districts(division.id);
    const [city] = await geography.geographyApi.cities(division.id, district.id);

    const created = await companies.companiesApi.create({
      companyName: "Test Pharmacy Ltd",
      registrationNo: "",
      taxIdentificationNo: "123456789012",
      currencyCode: "BDT",
      dgdaLicenseNo: "DL-777",
      dgdaLicenseType: "FORM_7",
      dgdaIssueDate: "2025-01-01",
      dgdaExpiryDate: new Date(Date.now() + 180 * 86_400_000).toISOString().slice(0, 10),
      branchName: "Main branch",
      branchCode: "MAIN",
      branchAddress: "Road 1",
      divisionId: division.id,
      districtId: district.id,
      cityId: city.id,
      postalCode: "",
      branchPhone: "",
      branchEmail: "",
      gpsLat: "23.75",
      gpsLng: "90.37",
      firstName: "Test",
      lastName: "Owner",
      userName: "testowner",
      email: "owner@test-pharmacy.example",
      phone: "01711111111",
      password: "Password1",
      modules: ["SALES", "INVENTORY"],
    });
    // The tenant code comes from the backend, generated from the company name.
    expect(created).toMatchObject({ name: "Test Pharmacy Ltd", tenantCode: "TEST-PHARMACY-LTD" });
    expect(created.id).toMatch(/^[0-9a-f-]{36}$/);

    const detail = await companies.companiesApi.get(created.id);
    expect(detail).toMatchObject({ tenantCode: "TEST-PHARMACY-LTD", modules: ["SALES", "INVENTORY"], superAdmin: { name: "Test Owner" } });
    expect(detail.mainBranch).toMatchObject({ cityId: city.id, address: "Road 1" });
    expect(detail.dgda).toMatchObject({ number: "DL-777", status: "VALID" });

    await companies.companiesApi.update(created.id, { name: "Test Pharmacy Limited", registrationNo: "R-1", taxIdentificationNo: "", email: "", phone: "" });
    expect((await companies.companiesApi.get(created.id)).name).toBe("Test Pharmacy Limited");

    await companies.companiesApi.setStatus([created.id], false);
    expect((await companies.companiesApi.get(created.id)).active).toBe(false);

    await companies.companiesApi.updateModules(created.id, ["POS", "ACCOUNTS"]);
    expect((await companies.companiesApi.modules(created.id)).granted).toEqual(["POS", "ACCOUNTS"]);
  });

  it("lets the backend suffix the generated tenant code when the name is taken", async () => {
    const { companies } = await load();
    const again = await companies.companiesApi.create({
      ...(await import("@/features/companies/schemas")).emptyOnboarding,
      companyName: "Padma Drug House",
      dgdaLicenseNo: "DL-1",
      dgdaExpiryDate: "2027-01-01",
      branchName: "Padma Main",
      branchCode: "PADMA-MAIN",
      branchAddress: "Road 2",
      gpsLat: "23.7",
      gpsLng: "90.4",
      firstName: "P",
      lastName: "D",
      userName: "padma2",
      email: "padma2@example.com",
      phone: "01711111112",
      password: "Password1",
    });
    expect(again.tenantCode).toBe("PADMA-DRUG-HOUSE-2");
  });

  it("surfaces validation errors from error.fields", async () => {
    const { companies } = await load();
    const { emptyOnboarding } = await import("@/features/companies/schemas");
    await expect(
      companies.companiesApi.create({ ...emptyOnboarding, companyName: "", branchName: "", branchCode: "" }),
    ).rejects.toMatchObject({ status: 400, fieldErrors: { companyName: expect.any(String), branchName: expect.any(String) } });
  });

  it("runs lookup CRUD by code, with status via PUT { isActive }", async () => {
    const { master, resources } = await load();
    const units = resources.unitsResource;
    await master.masterDataApi.create(units, { name: "Kilogram", code: "kg", description: "", isFractional: true, sortOrder: "9" });
    const found = await master.masterDataApi.list(units, { page: 1, size: 50, search: "kilo", status: "all" });
    expect(found.items).toHaveLength(1);
    const kg = found.items[0];
    expect(kg).toMatchObject({ id: "kg", values: { isFractional: true, sortOrder: "9" } });

    await master.masterDataApi.update(units, kg, { ...kg.values, description: "SI unit of mass" }, ["description"]);
    await master.masterDataApi.setStatus(units, kg, false);
    const inactive = await master.masterDataApi.list(units, { page: 1, size: 50, status: "inactive" });
    expect(inactive.items.find((u) => u.id === "kg")?.values.description).toBe("SI unit of mass");

    await master.masterDataApi.remove(units, kg.id);
    expect((await master.masterDataApi.list(units, { page: 1, size: 50, search: "kilo", status: "all" })).items).toHaveLength(0);

    const forms = resources.dosageFormsResource;
    await master.masterDataApi.create(forms, { name: "Lozenge", description: "", sortOrder: "" });
    const lozenge = (await master.masterDataApi.list(forms, { page: 1, size: 50, search: "lozenge", status: "all" })).items[0];
    expect(lozenge.id).toBe("LOZENGE");
  });

  it("pages the unpaged lists (units, dosage forms, admins) locally, even inside the page envelope", async () => {
    const { master, resources, admins } = await load();
    const units = resources.unitsResource;
    const first = await master.masterDataApi.list(units, { page: 1, size: 8, status: "all" });
    expect(first).toMatchObject({ page: 1, size: 8, total: 21, totalPages: 3 });
    expect(first.items.map((u) => u.id)).toEqual(["MG", "G", "MCG", "ML", "L", "IU", "MEQ", "MMOL"]);
    const last = await master.masterDataApi.list(units, { page: 3, size: 8, status: "all" });
    expect(last.items.map((u) => u.id)).toEqual(["SACHET", "DROP", "TAB", "CAP", "PCT"]);
    const searched = await master.masterDataApi.list(units, { page: 1, size: 8, search: "milli", status: "all" });
    // Search covers name, code and description ("Microgram" is "1/1000 of a milligram").
    expect(searched.items.map((u) => u.id)).toEqual(["MG", "MCG", "ML", "MEQ", "MMOL"]);

    const forms = await master.masterDataApi.list(resources.dosageFormsResource, { page: 2, size: 4, status: "all" });
    expect(forms.items).toHaveLength(4);
    expect(forms.totalPages).toBeGreaterThanOrEqual(3);

    const adminPage = await admins.adminsApi.list({ page: 1, size: 5, status: "all" });
    expect(adminPage.items).toHaveLength(5);
    expect(adminPage.total).toBeGreaterThanOrEqual(15);
    const inactiveAdmins = await admins.adminsApi.list({ page: 1, size: 50, status: "inactive" });
    expect(inactiveAdmins.items.every((a) => !a.active)).toBe(true);
  });

  it("filters manufacturers by name, quick-finds via /search, edits, toggles and deletes", async () => {
    const { master, resources } = await load();
    const manufacturers = resources.manufacturersResource;
    const filtered = await master.masterDataApi.list(manufacturers, { page: 1, size: 25, search: "nodi", status: "all" });
    expect(filtered.items.map((m) => m.values.name)).toEqual(["Nodi Pharmaceuticals"]);

    const hits = await master.masterDataApi.typeahead(manufacturers, "shon");
    expect(hits.map((h) => h.name)).toEqual(["Shonali Life Sciences"]);

    const detail = await master.masterDataApi.get(manufacturers, hits[0].id);
    expect(detail.values).toMatchObject({ country: "Bangladesh", code: expect.stringMatching(/^MFR-/) });

    await master.masterDataApi.update(manufacturers, detail, { ...detail.values, notes: "Preferred supplier" }, ["notes"]);
    expect((await master.masterDataApi.get(manufacturers, detail.id)).values.notes).toBe("Preferred supplier");

    await master.masterDataApi.setStatus(manufacturers, detail, false);
    const inactive = await master.masterDataApi.list(manufacturers, { page: 1, size: 50, status: "inactive" });
    expect(inactive.items.some((m) => m.id === detail.id)).toBe(true);

    await master.masterDataApi.remove(manufacturers, detail.id);
    await expect(master.masterDataApi.get(manufacturers, detail.id)).rejects.toMatchObject({ status: 404 });
  });

  it("adds a lab test, deactivates it (PATCH status) and retires it", async () => {
    const { master, resources } = await load();
    const labTests = resources.labTestsResource;
    await master.masterDataApi.create(labTests, { name: "Serum Ferritin", searchAliases: "iron ferritin" });
    const [test] = (await master.masterDataApi.list(labTests, { page: 1, size: 25, search: "ferritin", status: "all" })).items;
    expect(test.values).toMatchObject({ name: "Serum Ferritin", source: "ADMIN_ADDED" });
    await master.masterDataApi.setStatus(labTests, test, false);
    expect((await master.masterDataApi.get(labTests, test.id)).active).toBe(false);
    await master.masterDataApi.remove(labTests, test.id);
  });

  it("lists startup-seeded platform admins (read-only)", async () => {
    const { admins } = await load();
    const list = await admins.adminsApi.list({ page: 1, size: 50, search: "admin@pharmaz247.local", status: "active" });
    expect(list.items[0]).toMatchObject({ email: "admin@pharmaz247.local", active: true });
  });

  it("lists platform audit action types and filters audit log entries", async () => {
    const { audit } = await load();
    const types = await audit.auditApi.actionTypes();
    expect(types.some((t) => t.code === "COMPANY_CREATED")).toBe(true);

    const createdOnly = await audit.auditApi.list({ actionType: "COMPANY_CREATED", sort: "createdAt:desc" }, 1, 20);
    expect(createdOnly.items.length).toBeGreaterThan(0);
    expect(createdOnly.items.every((e) => e.actionType === "COMPANY_CREATED")).toBe(true);
    expect(createdOnly.items[0].changes.length).toBeGreaterThan(0);
  });

  it("lists POS events across companies, newest first, without payloads", async () => {
    const { posEvents } = await load();
    const all = await posEvents.posEventsApi.list({ status: [], eventType: [] }, 1, 25);
    expect(all.serverPaginated).toBe(true);
    expect(all.total).toBeGreaterThan(100);
    expect(all.items).toHaveLength(25);
    expect(all.filterOptions).toBeNull();
    const created = all.items.map((e) => e.createdAt!);
    expect([...created].sort().reverse()).toEqual(created);
    expect(all.items[0].payload).toBeUndefined();
    expect(all.items.find((e) => e.eventType === "CREATE_SELL")?.payloadSummary).toMatch(/^POS-.+ · \d+ item line/);
  });

  it("filters POS events by company (with branch/cashier options), status, type, event id and BD date", async () => {
    const { posEvents } = await load();
    const [first] = (await posEvents.posEventsApi.list({ status: [], eventType: [] }, 1, 1)).items;

    const forCompany = await posEvents.posEventsApi.list({ companyId: first.companyId, status: [], eventType: [] }, 1, 100);
    expect(forCompany.items.every((e) => e.companyId === first.companyId)).toBe(true);
    expect(forCompany.filterOptions?.branches.length).toBeGreaterThan(0);
    expect(forCompany.filterOptions?.cashiers.length).toBeGreaterThan(0);

    const cashier = forCompany.filterOptions!.cashiers[0];
    const byCashier = await posEvents.posEventsApi.list({ companyId: first.companyId, userId: cashier.id, status: [], eventType: [] }, 1, 100);
    expect(byCashier.items.every((e) => e.userId === cashier.id)).toBe(true);

    const failedSales = await posEvents.posEventsApi.list({ status: ["FAILED"], eventType: ["CREATE_SELL", "CREATE_REFUND"] }, 1, 100);
    expect(failedSales.items.length).toBeGreaterThan(0);
    expect(failedSales.items.every((e) => e.status === "FAILED" && e.retryCount === 5 && e.failureReason)).toBe(true);

    const byId = await posEvents.posEventsApi.list({ eventId: first.eventId, status: [], eventType: [] }, 1, 25);
    expect(byId.items.map((e) => e.id)).toEqual([first.id]);

    const today = new Date(Date.now() + 6 * 3_600_000).toISOString().slice(0, 10);
    const future = await posEvents.posEventsApi.list({ dateFrom: "2099-01-01", status: [], eventType: [] }, 1, 25);
    expect(future.total).toBe(0);
    const upToToday = await posEvents.posEventsApi.list({ dateTo: today, status: [], eventType: [] }, 1, 25);
    expect(upToToday.total).toBeGreaterThan(0);
  });

  it("loads one POS event with its JSON payload", async () => {
    const { posEvents } = await load();
    const [sale] = (await posEvents.posEventsApi.list({ eventType: ["CREATE_SELL"], status: [] }, 1, 1)).items;
    const detail = await posEvents.posEventsApi.get(sale.id, sale.companyId);
    expect(detail).toMatchObject({ id: sale.id, eventType: "CREATE_SELL" });
    expect(JSON.parse(detail.payload!)).toMatchObject({ invoiceNo: expect.stringMatching(/^POS-/), payments: expect.any(Array) });
  });

  it("sends a notification to each selected company", async () => {
    const { notifications, companies } = await load();
    const two = (await companies.companiesApi.list({ page: 1, size: 2, status: "all" })).items;
    const result = await notifications.notificationsApi.broadcast({
      title: "Maintenance",
      body: "Tonight 11pm",
      severity: "INFO",
      actionUrl: "",
      companies: two.map((c) => ({ id: c.id, name: c.name })),
    });
    expect(result.sent).toHaveLength(2);
    expect(result.failed).toHaveLength(0);
  });

  it("onboards a doctor (unverified), rejects chamber before verify, verifies BMDC, creates chamber, then unverifies", async () => {
    const { doctors } = await load();
    const { emptyChamberCreate, emptyAvailabilitySession, emptyDoctorRegister } = await import("@/features/doctors/schemas");

    const created = await doctors.doctorsApi.create(
      {
        ...emptyDoctorRegister,
        fullName: "Dr. Farhana Kabir",
        bmdcRegNo: "A-99101",
        primarySpeciality: "Gynaecology",
        additionalSpecialities: "Obstetrics",
        attachedHospital: "Popular Medical",
        phone: "01719998877",
        email: "farhana@clinic.example",
        password: "Password1",
      },
      new File(["photo"], "doc.png", { type: "image/png" }),
    );
    expect(created.doctorId).toMatch(/^[0-9a-f-]{36}$/);
    expect(created.status).toBe("PENDING_VERIFICATION");

    const chamberInput = {
      ...emptyChamberCreate,
      name: "Dhanmondi Evening Chamber",
      feeFirstVisit: "800",
      availability: [{ ...emptyAvailabilitySession(), sessionName: "Evening", daysOfWeek: ["SATURDAY"] }],
    };

    await expect(doctors.doctorsApi.createChamber(created.doctorId, chamberInput)).rejects.toMatchObject({ status: 409 });

    const verified = await doctors.doctorsApi.verify(created.doctorId);
    expect(verified.verified).toBe(true);

    const chamber = await doctors.doctorsApi.createChamber(created.doctorId, chamberInput);
    expect(chamber).toMatchObject({ name: "Dhanmondi Evening Chamber", sessionCount: 1 });

    const unverified = await doctors.doctorsApi.unverify(created.doctorId);
    expect(unverified.verified).toBe(false);

    const listed = await doctors.doctorsApi.list({ page: 1, size: 25, search: "Farhana", verified: "unverified", active: "active" });
    expect(listed.items.some((d) => d.doctorId === created.doctorId && d.bmdcRegNo === "A-99101")).toBe(true);

    await expect(doctors.doctorsApi.createChamber(created.doctorId, { ...chamberInput, name: "Second Chamber" })).rejects.toMatchObject({ status: 409 });
  });

  it("lists medicines, fetches detail, updates full master record with history tracking, and rejects duplicate barcode", async () => {
    const { medicines } = await load();
    const { medicineToUpdateForm } = await import("@/features/medicines/schemas");

    const listed = await medicines.medicinesApi.list({
      page: 1,
      size: 10,
      search: "napa",
      status: "all",
      sort: "productName:asc",
    });
    expect(listed.items.length).toBeGreaterThanOrEqual(2);
    const first = listed.items.find((m) => m.productName === "Napa") ?? listed.items[0];
    const other = (await medicines.medicinesApi.list({ page: 1, size: 10, status: "all", sort: "productName:asc" })).items.find(
      (m) => m.id !== first.id && Boolean(m.barcode),
    );
    const reverseSorted = await medicines.medicinesApi.list({
      page: 1,
      size: 10,
      status: "all",
      sort: "productName:desc",
    });
    expect(reverseSorted.items.length).toBeGreaterThan(1);

    const detail = await medicines.medicinesApi.get(first.id);
    expect(detail.id).toBe(first.id);

    const baseForm = medicineToUpdateForm(detail);
    const unchanged = await medicines.medicinesApi.update(detail.id, baseForm);
    expect(unchanged.changed).toBe(false);
    expect(unchanged.change).toBeNull();

    const updated = await medicines.medicinesApi.update(detail.id, {
      ...baseForm,
      maximumRetailPrice: "15",
      controlled: !detail.controlled,
    });
    expect(updated.changed).toBe(true);
    expect(updated.item.maximumRetailPrice).toBe(15);
    expect(updated.change).toMatchObject({
      changedByName: "Platform Owner",
      productsRepriced: 12,
    });
    expect(updated.change?.changes.some((c) => c.field === "maximumRetailPrice" && c.after === "৳ 15")).toBe(true);

    const history = await medicines.medicinesApi.history(detail.id, 1, 20);
    expect(history.items[0]?.id).toBe(updated.change?.id);
    expect(history.items[0]?.changedByName).toBe("Platform Owner");

    if (other?.barcode) {
      await expect(
        medicines.medicinesApi.update(detail.id, {
          ...medicineToUpdateForm(updated.item),
          barcode: other.barcode,
        }),
      ).rejects.toMatchObject({ status: 409, code: "MEDICINE_MASTER_BARCODE_EXISTS" });
    }
  });

  it("signs out locally and stops sending the token", async () => {
    const { session, store, admins } = await load();
    await session.signOut();
    expect(store.useSessionStore.getState().status).toBe("anonymous");
    await expect(admins.adminsApi.list({ page: 1, size: 10, status: "all" })).rejects.toMatchObject({ status: 401 });
  });
});
