// Development mock of the PharmaZ247 platform-admin API (dependency-free, in-memory).
//
// Mirrors the real API's contract (from https://api-dev.pharmaz247.com/api-docs):
//   envelope  { nonce, status, message, error, payload: { count, data }, page: { pageNo, limit, count, pageCount, data } }
//   errors    error: { code, fields: [{ field, value, message }], system: { domain, message } }
//   auth      Bearer <platform JWT> on every authenticated endpoint (login & refresh are unauthenticated).
//
//   npm run mock:api                     -> http://localhost:4010
//   MOCK_PORT=5000 MOCK_DELAY=0 npm run mock:api
//
// Sign in:        admin@pharmaz247.local / Admin@1234

import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.MOCK_PORT ?? 4010);
const DELAY = Number(process.env.MOCK_DELAY ?? 250);
const ACCESS_TTL_S = Number(process.env.MOCK_ACCESS_TTL ?? 15 * 60);

const uuid = () => randomUUID();
const now = () => new Date().toISOString();
const daysAgo = (d) => new Date(Date.now() - d * 86_400_000).toISOString();
const dateIn = (d) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);

// ---------------------------------------------------------------------------
// Seed data
// ---------------------------------------------------------------------------
const admins = [
  { id: uuid(), email: "admin@pharmaz247.local", password: "Admin@1234", firstName: "Platform", lastName: "Owner", isActive: true, createdAt: daysAgo(400) },
  { id: uuid(), email: "nusrat@pharmaz247.local", password: "Admin@1234", firstName: "Nusrat", lastName: "Jahan", isActive: true, createdAt: daysAgo(210) },
  { id: uuid(), email: "tanvir@pharmaz247.local", password: "Admin@1234", firstName: "Tanvir", lastName: "Hasan", isActive: false, createdAt: daysAgo(330) },
  // More admins so the (unpaged) admin list needs local paging on small screens.
  ...["Sabrina Akter", "Imran Hossain", "Farzana Rahman", "Mahmud Kabir", "Tahmina Sultana", "Rakib Chowdhury", "Nadia Islam", "Shafiq Ahmed", "Ruma Begum", "Arif Mahmud", "Lamia Haque", "Sohel Rana"].map(
    (name, i) => {
      const [firstName, lastName] = name.split(" ");
      return { id: uuid(), email: `${firstName.toLowerCase()}@pharmaz247.local`, password: "Admin@1234", firstName, lastName, isActive: i % 5 !== 4, createdAt: daysAgo(20 + i * 13) };
    },
  ),
];

const geo = {
  Dhaka: ["ঢাকা", { Dhaka: ["Dhanmondi", "Gulshan", "Mirpur", "Uttara", "Motijheel", "Mohammadpur"], Gazipur: ["Gazipur Sadar", "Tongi", "Kaliakair"], Narayanganj: ["Narayanganj Sadar", "Rupganj"], Tangail: ["Tangail Sadar"] }],
  Chattogram: ["চট্টগ্রাম", { Chattogram: ["Panchlaish", "Kotwali", "Double Mooring", "Halishahar"], "Cox's Bazar": ["Cox's Bazar Sadar", "Teknaf"], Cumilla: ["Cumilla Sadar"] }],
  Sylhet: ["সিলেট", { Sylhet: ["Sylhet Sadar", "Beanibazar"], Moulvibazar: ["Sreemangal", "Moulvibazar Sadar"], Habiganj: ["Habiganj Sadar"] }],
  Rajshahi: ["রাজশাহী", { Rajshahi: ["Boalia", "Rajpara"], Bogura: ["Bogura Sadar"], Pabna: ["Pabna Sadar"] }],
  Khulna: ["খুলনা", { Khulna: ["Khulna Sadar", "Sonadanga"], Jashore: ["Jashore Sadar"] }],
  Barishal: ["বরিশাল", { Barishal: ["Barishal Sadar"] }],
  Rangpur: ["রংপুর", { Rangpur: ["Rangpur Sadar"], Dinajpur: ["Dinajpur Sadar"] }],
  Mymensingh: ["ময়মনসিংহ", { Mymensingh: ["Mymensingh Sadar"], Jamalpur: ["Jamalpur Sadar"] }],
};
const divisions = [];
const districts = [];
const cities = [];
let sort = 0;
for (const [divisionName, [bnName, districtMap]] of Object.entries(geo)) {
  const division = { id: uuid(), code: divisionName.slice(0, 3).toUpperCase(), name: divisionName, bnName, sortOrder: ++sort, divisionId: null, districtId: null, postalCode: null };
  divisions.push(division);
  for (const [districtName, cityNames] of Object.entries(districtMap)) {
    const district = { id: uuid(), code: districtName.slice(0, 3).toUpperCase(), name: districtName, bnName: null, sortOrder: ++sort, divisionId: division.id, districtId: null, postalCode: null };
    districts.push(district);
    for (const cityName of cityNames) {
      cities.push({ id: uuid(), code: null, name: cityName, bnName: null, sortOrder: ++sort, divisionId: division.id, districtId: district.id, postalCode: String(1000 + sort) });
    }
  }
}

// Keys follow the backend's permission prefixes (SALES:…, USER_MGMT:…, REPORTS:…). The last two
// are extra catalog modules that onboarding doesn't offer, so the app's filter can be seen working.
const modules = [
  ["SALES", "Sales", "Counter sales, invoices and returns", "OPERATIONS"],
  ["INVENTORY", "Inventory", "Stock, batches, expiry tracking and transfers", "OPERATIONS"],
  ["PURCHASE", "Purchase", "Purchase orders, GRN and supplier management", "OPERATIONS"],
  ["POS", "POS", "Fast checkout terminal for pharmacies", "OPERATIONS"],
  ["ACCOUNTS", "Accounts", "Ledgers, P&L and taxes", "FINANCE"],
  ["APPOINTMENT", "Appointment", "Doctor chambers and patient bookings", "CLINICAL"],
  ["PORTAL", "Portal", "Customer and MR portals", "GROWTH"],
  ["MASTER_DATA", "Master Data", "Products, brands and categories", "CORE"],
  ["CUSTOMER_PORTAL", "Customer Portal", "Customer self-service", "GROWTH"],
  ["NOTIFICATIONS", "Notifications", "SMS, email and push alerts", "CORE"],
  ["USER_MGMT", "User Management", "Users, roles and permissions", "CORE"],
  ["SETUP", "Setup", "System configuration", "CORE"],
  ["REPORTS", "Reports", "Sales, purchase and accounting reports", "FINANCE"],
  ["ECOMMERCE", "eCommerce", "Online orders and home delivery", "GROWTH"],
  ["HR", "HR & Payroll", "Staff records, attendance and salary", "FINANCE"],
].map(([key, label, description, category], i) => ({ key, label, description, category, sortOrder: i + 1, isActive: true }));

const companyNames = [
  "Shapla Pharmacy", "Meghna Medicine Corner", "Padma Drug House", "Jamuna Healthcare", "Karnaphuli Chemists",
  "Surma Medical Store", "Rupsha Pharmacy", "Teesta Medicine Point", "Buriganga Drug Store", "Madhumati Pharma Shop",
  "Dhaleshwari Healthcare", "Gorai Medicine Mart", "Kushiyara Pharmacy", "Shitalakshya Chemists", "Atrai Drug Corner",
  "Bhairab Medical Hall", "Kapotaksha Pharmacy", "Sangu Healthcare", "Feni Medicine House", "Ichamati Drug Point",
  "Banar Pharmacy", "Turag Medical Store", "Balu Healthcare", "Mahananda Chemists", "Dakatia Drug House",
  "Nabaganga Pharmacy", "Halda Medicine Corner", "Someshwari Pharma", "Kangsha Medical Hall", "Chitra Drug Store",
  "Bangali Healthcare", "Gumti Pharmacy", "Arial Khan Chemists", "Matamuhuri Medicine Point", "Naf Pharma Shop",
];
const people = [["Rafiq", "Islam"], ["Farhana", "Akter"], ["Shahidul", "Alam"], ["Sumaiya", "Khan"], ["Arif", "Hossain"]];
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Backend rule: "Acme Pharma Ltd." -> "ACME-PHARMA-LTD", suffixed -2, -3… on collision.
const tenantCodeFrom = (name) => slug(name).toUpperCase();

function dgdaSummary(expiry) {
  if (!expiry) return { status: "MISSING", expiryDate: null, daysUntilExpiry: null };
  const days = Math.round((new Date(expiry).getTime() - Date.now()) / 86_400_000);
  return { status: days < 0 ? "EXPIRED" : days <= 30 ? "EXPIRING" : "VALID", expiryDate: expiry, daysUntilExpiry: days };
}

const companies = companyNames.map((name, i) => {
  const city = cities[(i * 7) % cities.length];
  const [firstName, lastName] = people[i % people.length];
  const expiry = i % 9 === 4 ? dateIn(12) : i % 11 === 7 ? dateIn(-20) : dateIn(200 + i * 5);
  return {
    id: uuid(),
    tenantCode: tenantCodeFrom(name),
    name,
    registrationNo: `REG-${2020 + (i % 5)}-${String(100 + i)}`,
    taxIdentificationNo: `TIN${String(400000 + i * 37)}`,
    currencyCode: "BDT",
    email: `contact@${slug(name)}.example`,
    phone: `0171${String(1000000 + i * 1234).slice(0, 7)}`,
    isActive: i % 6 !== 5,
    createdAt: daysAgo(i * 9 + 1),
    modules: modules.filter((_, m) => (i + m) % 3 !== 0).map((m) => m.key),
    inactiveModules: i % 4 === 0 ? ["ECOMMERCE"] : [],
    createdBy: { id: admins[0].id, firstName: admins[0].firstName, lastName: admins[0].lastName, email: admins[0].email },
    superAdmin: { firstName, lastName, email: `${firstName.toLowerCase()}@${slug(name)}.example`, phone: `0181${String(2000000 + i * 4321).slice(0, 7)}` },
    mainBranch: {
      id: uuid(), name: "Main branch", branchCode: "MAIN", phone: `0191${String(3000000 + i * 777).slice(0, 7)}`, email: null,
      streetAddress: `House ${10 + i}, Road ${1 + (i % 12)}`, postalCode: city.postalCode,
      divisionId: city.divisionId, districtId: city.districtId, cityId: city.id, addressLine: `House ${10 + i}, Road ${1 + (i % 12)}`,
      dgdaLicenseNo: `DL-${String(10000 + i * 13)}`, dgdaIssueDate: dateIn(-700), dgdaExpiryDate: expiry,
    },
  };
});
const companyResponse = (c) => ({
  ...c,
  mainBranch: { ...c.mainBranch, dgdaLicense: dgdaSummary(c.mainBranch.dgdaExpiryDate) },
});

const lookups = {
  "dosage-forms": [["Tablet", "TAB"], ["Capsule", "CAP"], ["Syrup", "SYR"], ["Suspension", "SUSP"], ["Injection", "INJ"], ["Ointment", "OINT"], ["Cream", "CRM"], ["Eye Drops", "EYE_DROPS"], ["Inhaler", "INH"], ["Suppository", "SUPP"]]
    .map(([name, code], i) => ({ code, name, description: null, sortOrder: i + 1, usedInProducts: 40 - i * 3, extensions: {}, isActive: i !== 9, deleted: false })),
  // 21 units, like the dev server, so local paging of this unpaged list is exercised.
  units: [
    ["Milligram", "MG", false, "1/1000 of a gram"], ["Gram", "G", false, "Base mass unit (gram)"], ["Microgram", "MCG", false, "1/1000 of a milligram"],
    ["Millilitre", "ML", true, "1/1000 of a litre"], ["Litre", "L", true, "Base volume unit (litre)"], ["International Unit", "IU", false, "Biological-activity unit"],
    ["Milliequivalent", "MEQ", false, "Electrolyte molar equivalent"], ["Millimole", "MMOL", false, "1/1000 of a mole"], ["Pieces", "PCS", false, "Discrete piece count"],
    ["Pack", "PACK", false, "Pack-level count"], ["Box", "BOX", false, "Box-level count"], ["Strip", "STRIP", false, "Blister strip"],
    ["Bottle", "BTL", false, "Bottle count"], ["Vial", "VIAL", false, "Injection vial"], ["Ampoule", "AMP", false, "Sealed glass ampoule"],
    ["Tube", "TUBE", false, "Ointment or cream tube"], ["Sachet", "SACHET", false, "Single-dose sachet"], ["Drop", "DROP", false, "Single drop"],
    ["Tablet", "TAB", false, "Tablet count"], ["Capsule", "CAP", false, "Capsule count"], ["Percent", "PCT", true, "Concentration in %"],
  ].map(([name, code, isFractional, description], i) => ({ code, name, description, sortOrder: i + 1, usedInProducts: 0, extensions: { isFractional }, isActive: true, deleted: false })),
};

/**
 * Unpaged lists (units, dosage forms, admins): the dev server still answers with its `page`
 * envelope, holding every row (pageNo 0, limit = count, one page) and ignoring page/size.
 */
const wholeList = (items) => envelope(200, "OK", { page: { pageNo: 0, limit: items.length, count: items.length, pageCount: 1, data: items, summary: null } });

const manufacturers = ["Nodi Pharmaceuticals", "Shonali Life Sciences", "Abaron Laboratories", "Kashful Pharma", "Orion Biologics", "Bonolota Healthcare", "Sabuj Remedies", "Akash Generics", "Megh Biotech", "Prantik Pharma"]
  .map((name, i) => ({ id: uuid(), code: `MFR-${String(i + 1).padStart(4, "0")}`, name, country: i % 4 === 3 ? "India" : "Bangladesh", licenseNumber: `DGDA${1000 + i}`, contactEmail: `info@${slug(name)}.example`, contactPhone: `0171${String(5000000 + i * 911).slice(0, 7)}`, notes: null, productsCount: 120 - i * 9, createdAt: daysAgo(300 - i * 20), updatedAt: daysAgo(i * 4), isActive: i % 5 !== 4, deleted: false }));

const labTests = [
  ["CBC", "complete blood count hemogram", "SEEDED"], ["Lipid Profile", "cholesterol triglyceride", "SEEDED"],
  ["HbA1c", "glycated hemoglobin diabetes", "SEEDED"], ["Liver Function Test", "lft sgpt sgot bilirubin", "SEEDED"],
  ["Serum Creatinine", "kidney renal", "SEEDED"], ["TSH", "thyroid", "ADMIN_ADDED"],
  ["Urine R/E", "urine routine examination", "SEEDED"], ["X-Ray Chest P/A View", "cxr chest xray", "DOCTOR_ADDED"],
  ["Dengue NS1 Antigen", "dengue ns1", "DOCTOR_ADDED"], ["Fasting Blood Sugar", "fbs glucose", "SEEDED"],
].map(([name, searchAliases, source], i) => ({ id: uuid(), name, searchAliases, active: i !== 9, source, createdByDoctorId: null, createdBy: null, createdByCompanyId: null, createdAt: daysAgo(200 - i * 10), updatedAt: daysAgo(i * 5), deleted: false }));

const medicines = [
  ["allopathic", "Napa", "Paracetamol", "500 mg", "Tablet", "10 x 10", "Beximco Pharmaceuticals Ltd.", "039-0012-021", "8941100500019", 12, 12, 120, true, false],
  ["allopathic", "Napa Extra", "Paracetamol + Caffeine", "500 mg + 65 mg", "Tablet", "10 x 10", "Beximco Pharmaceuticals Ltd.", "039-0015-021", "8941100500026", 25, 25, 250, true, false],
  ["allopathic", "Seclo", "Omeprazole", "20 mg", "Capsule", "10 x 10", "Square Pharmaceuticals Ltd.", "014-0102-020", "8941100600016", 60, 60, 600, true, false],
  ["allopathic", "Sergel", "Esomeprazole", "20 mg", "Capsule", "10 x 14", "Healthcare Pharmaceuticals Ltd.", "241-0088-020", "8941100700013", 98, 98, 980, true, false],
  ["allopathic", "Monas", "Montelukast", "10 mg", "Tablet", "3 x 10", "ACME Laboratories Ltd.", "088-0341-021", "8941100800010", 175, 175, 525, true, false],
  ["allopathic", "Fexo", "Fexofenadine Hydrochloride", "120 mg", "Tablet", "5 x 10", "Square Pharmaceuticals Ltd.", "014-0512-022", "8941100900017", 90, 90, 450, true, false],
  ["allopathic", "Tufnil", "Tolfenamic Acid", "200 mg", "Tablet", "5 x 10", "Eskayef Pharmaceuticals Ltd.", "177-0221-019", "8941101000013", 100, 100, 500, true, false],
  ["allopathic", "Rivotril", "Clonazepam", "0.5 mg", "Tablet", "3 x 10", "Radiant Pharmaceuticals Ltd.", "310-0019-021", "8941101100010", 85, 85, 255, true, true],
  ["allopathic", "Maxpro", "Esomeprazole", "40 mg", "Tablet", "5 x 10", "Renata Limited", "012-0774-022", "8941101200017", 100, 100, 500, true, false],
  ["allopathic", "Cef-3", "Cefixime Trihydrate", "200 mg", "Capsule", "2 x 7", "Square Pharmaceuticals Ltd.", "014-0811-020", "8941101300014", 245, 245, 490, true, false],
  ["allopathic", "Napa Syrup", "Paracetamol", "120 mg / 5 ml", "Syrup", "60 ml Bottle", "Beximco Pharmaceuticals Ltd.", "039-0013-021", null, 35, null, 35, true, false],
  ["allopathic", "Bextram Gold", "Multivitamin & Multimineral", null, "Tablet", "30's Pot", "Beximco Pharmaceuticals Ltd.", "039-0901-022", null, 390, null, 390, true, false],
  ["herbal", "Cinkara", "Polyherbal Tonic", "450 ml", "Syrup", "450 ml Bottle", "Hamdard Laboratories (Waqf) Bangladesh", "HD-0012-018", null, 240, null, 240, true, false],
  ["allopathic", "Azithrocin", "Azithromycin", "500 mg", "Tablet", "2 x 6", "Beximco Pharmaceuticals Ltd.", "039-0420-019", null, 210, 210, 420, false, false],
].map(([category, productName, genericName, strength, dosageForm, packSize, manufacturer, darNo, barcode, maximumRetailPrice, stripPrice, packPrice, active, controlled], i) => ({
  id: uuid(),
  category,
  productName,
  genericName,
  strength,
  dosageForm,
  packSize,
  manufacturer,
  darNo,
  barcode,
  maximumRetailPrice,
  stripPrice,
  packPrice,
  active,
  controlled,
  coldChainRequired: null,
  createdAt: daysAgo(120 - i * 4),
  updatedAt: daysAgo(i),
}));

const medicineHistory = new Map(
  medicines.map((m, i) => [
    m.id,
    i < 5
      ? [
          {
            id: uuid(),
            changes: [
              { field: "maximumRetailPrice", before: Math.max(1, (m.maximumRetailPrice ?? 10) - 2), after: m.maximumRetailPrice },
              { field: "darNo", before: null, after: m.darNo },
            ],
            productsRepriced: i % 2 === 0 ? 18 + i * 3 : 0,
            changedBy: admins[i % admins.length].id,
            changedByName: `${admins[i % admins.length].firstName} ${admins[i % admins.length].lastName}`.trim(),
            changedAt: daysAgo(i),
          },
          {
            id: uuid(),
            changes: [{ field: "strength", before: m.strength ? m.strength.toLowerCase() : null, after: m.strength }],
            productsRepriced: 0,
            changedBy: admins[0].id,
            changedByName: `${admins[0].firstName} ${admins[0].lastName}`.trim(),
            changedAt: daysAgo(i + 6),
          },
        ]
      : [],
  ]),
);

const doctors = Array.from({ length: 12 }, (_, i) => ({
  accountId: uuid(),
  doctorId: uuid(),
  displayCode: `DOC-${String(1001 + i)}`,
  email: `doctor${i + 1}@clinic.example`,
  phone: `01711${String(100000 + i).slice(-6)}`,
  verified: i % 2 === 0,
  active: i !== 11,
  firstName: ["Ayesha", "Kamal", "Nadia", "Rashed", "Sharmin", "Tareq"][i % 6],
  lastName: ["Rahman", "Hossain", "Chowdhury", "Ahmed"][i % 4],
  bmdcRegNo: `A-${String(40000 + i * 113)}`,
  primarySpeciality: ["Medicine", "Paediatrics", "Cardiology"][i % 3],
  additionalSpecialities: [],
  designation: ["Consultant", "Associate Professor", "Senior Registrar"][i % 3],
  degrees: "MBBS, FCPS",
  attachedHospital: "Dhaka Medical Center",
  chambers: [],
  createdAt: daysAgo(15 + i * 2),
  updatedAt: daysAgo(i),
}));
const doctorResponse = (d) => ({
  accountId: d.accountId,
  doctorId: d.doctorId,
  email: d.email,
  verified: d.verified,
  active: d.active,
  phone: d.phone,
  firstName: d.firstName,
  lastName: d.lastName,
  fullName: d.fullName ?? `Dr. ${d.firstName} ${d.lastName}`,
  bmdcRegNo: d.bmdcRegNo,
  primarySpeciality: d.primarySpeciality,
  additionalSpecialities: d.additionalSpecialities,
  attachedHospital: d.attachedHospital,
  chambers: d.chambers.map((c) => ({ chamberId: c.id, name: c.name, address: c.address, consultationType: c.consultationType, practiceType: c.practiceType })),
  updatedAt: now(),
});
const doctorListResponse = (d) => ({
  id: d.doctorId,
  displayCode: d.displayCode,
  fullName: d.fullName ?? `Dr. ${d.firstName} ${d.lastName}`,
  bmdcRegNo: d.bmdcRegNo,
  primarySpeciality: d.primarySpeciality,
  additionalSpecialities: d.additionalSpecialities,
  designation: d.designation ?? null,
  formerPosition: null,
  degrees: d.degrees ?? null,
  qualifications: [],
  attachedHospital: d.attachedHospital,
  phone: d.phone,
  email: d.email,
  address: null,
  gpsLat: null,
  gpsLng: null,
  notes: null,
  verified: d.verified,
  active: d.active,
  experienceYears: 5,
  feeFirstVisit: null,
  feeSecondVisit: null,
  feeReportView: null,
  feeAfterOneMonth: null,
  photoUrl: null,
  createdBy: admins[0].id,
  createdAt: d.createdAt ?? now(),
  updatedAt: d.updatedAt ?? now(),
  prescriptionsCount: 0,
  lastVisitAt: null,
});

const AUDIT_ACTION_TYPES = [
  { code: "COMPANY_CREATED", label: "Company created" },
  { code: "COMPANY_UPDATED", label: "Company updated" },
  { code: "COMPANY_ACTIVATED", label: "Company activated" },
  { code: "COMPANY_DEACTIVATED", label: "Company deactivated" },
  { code: "MODULES_UPDATED", label: "Modules updated" },
];
const auditLabel = (code) => AUDIT_ACTION_TYPES.find((t) => t.code === code)?.label ?? code;
const auditLogs = companies.slice(0, 12).flatMap((c, i) => [
  {
    id: uuid(),
    companyId: c.id,
    actionType: "COMPANY_CREATED",
    detail: `Onboarded ${c.name} (${c.tenantCode})`,
    changes: [{ field: "name", before: null, after: c.name }, { field: "tenantCode", before: null, after: c.tenantCode }],
    ipAddress: "103.145.22.10",
    createdAt: c.createdAt,
  },
  ...(i % 2 === 0
    ? [
        {
          id: uuid(),
          companyId: c.id,
          actionType: "MODULES_UPDATED",
          detail: `Updated modules (${c.modules.slice(0, 3).join(", ")})`,
          changes: [{ field: "modules", before: "POS, SALES", after: c.modules.join(", ") }],
          ipAddress: "103.145.22.14",
          createdAt: daysAgo(i + 1),
        },
      ]
    : []),
]);
function recordAudit(companyId, actionType, detail, changes = []) {
  auditLogs.unshift({
    id: uuid(),
    companyId,
    actionType,
    detail,
    changes,
    ipAddress: "127.0.0.1",
    createdAt: now(),
  });
}

// ---------------------------------------------------------------------------
// Tokens (fake JWTs: signature is not checked, `exp` is real)
// ---------------------------------------------------------------------------
const accessTokens = new Map();
const refreshTokens = new Map();
const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
function issueTokens(adminId) {
  const exp = Math.floor(Date.now() / 1000) + ACCESS_TTL_S;
  const accessToken = `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: adminId, exp, jti: uuid() })}.mock`;
  const refreshToken = uuid();
  accessTokens.set(accessToken, { adminId, exp });
  refreshTokens.set(refreshToken, adminId);
  return { accessToken, refreshToken, tokenType: "Bearer", expiresIn: ACCESS_TTL_S };
}

// ---------------------------------------------------------------------------
// Envelope helpers
// ---------------------------------------------------------------------------
const envelope = (status, message, extra) => ({ status, body: { nonce: null, status, message, error: null, payload: null, page: null, ...extra } });
const ok = (data, message = "OK", status = 200) => envelope(status, message, { payload: { count: Array.isArray(data) ? data.length : 1, data } });
const created = (data, message = "Created") => ok(data, message, 201);
const noContent = () => ({ status: 204, body: null });
const fail = (status, code, message, domain = "Platform") => envelope(status, message, { error: { code, fields: null, system: { domain, message }, meta: null } });
const invalid = (fields) =>
  envelope(400, "Validation error", { error: { code: "VALIDATION_ERROR", fields: fields.map(([field, message, value = ""]) => ({ field, value, message })), system: null } });

function paged(items, query) {
  const limit = Math.max(1, Math.min(200, Number(query.get("size") ?? 25)));
  const pageNo = Math.max(0, Number(query.get("page") ?? 0));
  const count = items.length;
  return envelope(200, "OK", { page: { pageNo, limit, count, pageCount: Math.max(1, Math.ceil(count / limit)), data: items.slice(pageNo * limit, pageNo * limit + limit), summary: null } });
}

const blank = (v) => v === undefined || v === null || String(v).trim() === "";
const contains = (value, term) => String(value ?? "").toLowerCase().includes(term);
const boolParam = (query, name) => (query.has(name) ? query.get(name) === "true" : undefined);
const publicAdmin = (a) => ({ id: a.id, email: a.email, firstName: a.firstName, lastName: a.lastName, isActive: a.isActive, createdAt: a.createdAt });
const strip = (item) => Object.fromEntries(Object.entries(item).filter(([key]) => key !== "deleted"));
function patch(target, body, allowed) {
  for (const key of allowed) if (body[key] !== undefined) target[key] = body[key];
}

// ---------------------------------------------------------------------------
// Routes: auth is "bearer" | "none"
// ---------------------------------------------------------------------------
const routes = [];
const route = (method, pattern, auth, handler) =>
  routes.push({ method, regex: new RegExp(`^/api/v1${pattern.replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`), auth, handler });

// PlatformAuthController
route("POST", "/auth/platform/login", "none", ({ body }) => {
  const errors = [];
  if (blank(body.email)) errors.push(["email", "Email is required."]);
  if (blank(body.password)) errors.push(["password", "Password is required"]);
  if (errors.length) return invalid(errors);
  const admin = admins.find((a) => a.email.toLowerCase() === String(body.email).toLowerCase());
  if (!admin || admin.password !== body.password) return fail(401, "AUTH_INVALID_CREDENTIALS", "Invalid email or password", "Auth");
  if (!admin.isActive) return fail(403, "AUTH_ACCOUNT_DISABLED", "This account is deactivated", "Auth");
  return ok({ tokens: issueTokens(admin.id), user: { id: admin.id, email: admin.email, firstName: admin.firstName, lastName: admin.lastName }, roleName: "SYSTEM_ADMIN" }, "Login successful");
});
route("POST", "/auth/platform/refresh", "none", ({ body }) => {
  if (blank(body.refreshToken)) return invalid([["refreshToken", "Refresh token is required"]]);
  const adminId = refreshTokens.get(body.refreshToken);
  if (!adminId) return fail(401, "AUTH_TOKEN_INVALID", "Invalid or expired refresh token", "SECURITY");
  refreshTokens.delete(body.refreshToken);
  return ok(issueTokens(adminId), "Token refreshed");
});
route("GET", "/auth/platform/me", "bearer", ({ admin }) => ok(publicAdmin(admin)));

// Platform Admin Management (read-only startup-seeded admins)
route("GET", "/platform/admins", "bearer", () => wholeList([...admins].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(publicAdmin)));

// Platform Administration — Audit Log (Bearer JWT)
route("GET", "/platform/audit/action-types", "bearer", () => ok(AUDIT_ACTION_TYPES));
route("GET", "/platform/audit", "bearer", ({ query }) => {
  const companyId = query.get("companyId")?.trim();
  const actionType = query.get("actionType")?.trim();
  const from = query.get("from")?.trim();
  const to = query.get("to")?.trim();
  const sort = query.get("sort")?.trim() || "createdAt:desc";
  if (actionType && !AUDIT_ACTION_TYPES.some((t) => t.code === actionType)) {
    return invalid([["actionType", "Unknown actionType code", actionType]]);
  }
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  if (from && !DATE.test(from)) return invalid([["from", "Expected yyyy-MM-dd", from]]);
  if (to && !DATE.test(to)) return invalid([["to", "Expected yyyy-MM-dd", to]]);
  if (from && to && from > to) return invalid([["from", "from cannot be after to", from]]);
  const [sortProp, sortDir] = sort.split(":");
  if (!["createdAt", "companyName"].includes(sortProp) || !["asc", "desc"].includes(sortDir ?? "desc")) {
    return invalid([["sort", "Invalid sort specification", sort]]);
  }
  const companyNameFor = (cid) => companies.find((c) => c.id === cid)?.name ?? "Unknown company";
  const rows = auditLogs
    .map((e) => ({
      ...e,
      companyName: companyNameFor(e.companyId),
      actionLabel: auditLabel(e.actionType),
    }))
    .filter(
      (e) =>
        (!companyId || e.companyId === companyId) &&
        (!actionType || e.actionType === actionType) &&
        (!from || bdDate(e.createdAt) >= from) &&
        (!to || bdDate(e.createdAt) <= to),
    )
    .sort((a, b) => {
      if (sortProp === "companyName") {
        const cmp = a.companyName.localeCompare(b.companyName);
        if (cmp !== 0) return sortDir === "asc" ? cmp : -cmp;
        return b.createdAt.localeCompare(a.createdAt);
      }
      const cmp = a.createdAt.localeCompare(b.createdAt);
      return sortDir === "asc" ? cmp : -cmp;
    });
  const limit = Math.max(1, Math.min(2000, Number(query.get("size") ?? 20)));
  const pageNo = Math.max(0, Number(query.get("page") ?? 0));
  return envelope(200, "OK", {
    page: {
      pageNo,
      limit,
      count: rows.length,
      pageCount: Math.max(1, Math.ceil(rows.length / limit)),
      data: rows.slice(pageNo * limit, pageNo * limit + limit),
      summary: null,
    },
  });
});

// PlatformCompanyController + PlatformModuleController (Bearer JWT)
route("GET", "/platform/modules", "bearer", () => ok(modules.filter((m) => m.isActive)));
route("GET", "/platform/companies", "bearer", ({ query }) => {
  const term = (query.get("q") ?? "").toLowerCase().trim();
  const active = boolParam(query, "active");
  const list = companies
    .filter((c) => (!term || contains(c.name, term) || contains(c.tenantCode, term)) && (active === undefined || c.isActive === active))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return paged(list.map(companyResponse), query);
});
route("POST", "/platform/companies", "bearer", ({ body }) => {
  const required = ["companyName", "dgdaLicenseNo", "userName", "firstName", "lastName", "phone", "password", "branchName", "branchCode", "branchAddress", "gpsLat", "gpsLng", "dgdaExpiryDate"];
  const errors = required.filter((f) => blank(body[f])).map((f) => [f, "must not be blank"]);
  if (!blank(body.password) && String(body.password).length < 8) errors.push(["password", "Password must be 8–128 characters"]);
  if (!blank(body.tenantCode) && !/^[A-Za-z0-9_-]*$/.test(body.tenantCode)) errors.push(["tenantCode", "Only letters, digits, - and _", body.tenantCode]);
  if (errors.length) return invalid(errors);
  const taken = (code) => companies.some((c) => c.tenantCode === code);
  let tenantCode = body.tenantCode;
  if (tenantCode) {
    if (taken(tenantCode)) return fail(409, "TENANT_CODE_TAKEN", `Tenant code '${tenantCode}' is already in use`);
  } else {
    const base = tenantCodeFrom(body.companyName);
    tenantCode = base;
    for (let n = 2; taken(tenantCode); n++) tenantCode = `${base}-${n}`;
  }
  const company = {
    id: uuid(), tenantCode, name: body.companyName, registrationNo: body.registrationNo ?? null, taxIdentificationNo: body.taxIdentificationNo ?? null,
    currencyCode: body.currencyCode ?? "BDT", email: body.email ?? null, phone: body.phone, isActive: true, createdAt: now(),
    modules: (body.modules ?? []).filter((k) => modules.some((m) => m.key === k)), inactiveModules: [],
    createdBy: null, superAdmin: { firstName: body.firstName, lastName: body.lastName, email: body.email ?? null, phone: body.phone },
    mainBranch: {
      id: uuid(), name: body.branchName, branchCode: body.branchCode, phone: body.branchPhone ?? null, email: body.branchEmail ?? null,
      streetAddress: body.branchAddress, addressLine: body.branchAddress, postalCode: body.postalCode ?? null,
      divisionId: body.divisionId ?? null, districtId: body.districtId ?? null, cityId: body.cityId ?? null,
      dgdaLicenseNo: body.dgdaLicenseNo, dgdaIssueDate: body.dgdaIssueDate ?? null, dgdaExpiryDate: body.dgdaExpiryDate,
    },
  };
  companies.push(company);
  recordAudit(company.id, "COMPANY_CREATED", `Onboarded ${company.name} (${tenantCode})`, [{ field: "name", before: null, after: company.name }]);
  return created({
    createdBy: null, companyId: company.id, tenantCode, companyName: company.name, userId: uuid(), userName: body.userName,
    email: body.email ?? null, phone: body.phone, ...issueTokens(admins[0].id), modules: company.modules, superAdmin: company.superAdmin, createdAt: company.createdAt,
  }, "Company onboarded");
});
route("PATCH", "/platform/companies/status", "bearer", ({ body }) => {
  if (!Array.isArray(body.ids) || body.ids.length === 0 || typeof body.active !== "boolean") {
    return invalid([["ids", "must not be empty"], ["active", "must not be null"]]);
  }
  const found = companies.filter((c) => body.ids.includes(c.id));
  if (found.length !== body.ids.length) return fail(404, "COMPANY_NOT_FOUND", "One or more companies were not found");
  for (const c of found) {
    const before = String(c.isActive);
    c.isActive = body.active;
    recordAudit(c.id, body.active ? "COMPANY_ACTIVATED" : "COMPANY_DEACTIVATED", `${body.active ? "Activated" : "Deactivated"} ${c.name}`, [{ field: "isActive", before, after: String(body.active) }]);
  }
  return ok(null, `${found.length} company status updated`);
});
route("GET", "/platform/companies/:id", "bearer", ({ params }) => {
  const c = companies.find((x) => x.id === params.id);
  return c ? ok(companyResponse(c)) : fail(404, "COMPANY_NOT_FOUND", "Company not found");
});
route("PUT", "/platform/companies/:id", "bearer", ({ params, body }) => {
  const c = companies.find((x) => x.id === params.id);
  if (!c) return fail(404, "COMPANY_NOT_FOUND", "Company not found");
  if (blank(body.name)) return invalid([["name", "Company name is required"]]);
  const prevName = c.name;
  patch(c, body, ["name", "registrationNo", "taxIdentificationNo", "email", "phone"]);
  recordAudit(c.id, "COMPANY_UPDATED", `Updated profile for ${c.name}`, prevName !== c.name ? [{ field: "name", before: prevName, after: c.name }] : []);
  return ok(companyResponse(c), "Company updated");
});
route("GET", "/platform/companies/:id/modules", "bearer", ({ params }) => {
  const c = companies.find((x) => x.id === params.id);
  if (!c) return fail(404, "COMPANY_NOT_FOUND", "Company not found");
  return ok(c.modules.map((key) => ({ key, label: modules.find((m) => m.key === key)?.label ?? key, status: c.inactiveModules.includes(key) ? "INACTIVE" : "ACTIVE" })));
});
route("PUT", "/platform/companies/:id/modules", "bearer", ({ params, body }) => {
  const c = companies.find((x) => x.id === params.id);
  if (!c) return fail(404, "COMPANY_NOT_FOUND", "Company not found");
  if (!Array.isArray(body.modules)) return invalid([["modules", "must not be null"]]);
  const unknown = body.modules.filter((k) => !modules.some((m) => m.key === k));
  if (unknown.length) return invalid([["modules", `Unknown module key(s): ${unknown.join(", ")}`]]);
  const prev = c.modules.join(", ");
  c.modules = [...new Set(body.modules)];
  c.inactiveModules = c.inactiveModules.filter((k) => c.modules.includes(k));
  recordAudit(c.id, "MODULES_UPDATED", `Updated modules for ${c.name}`, [{ field: "modules", before: prev, after: c.modules.join(", ") }]);
  return ok("Modules updated", "Modules updated");
});

// PlatformLookupAdminController (Bearer): dosage forms & units, keyed by code
for (const kind of ["dosage-forms", "units"]) {
  const items = lookups[kind];
  const base = `/platform/master-data/${kind}`;
  const visible = (includeInactive) => items.filter((i) => !i.deleted && (includeInactive || i.isActive));
  const find = (code) => items.find((i) => !i.deleted && i.code === code);
  const view = (i) => strip(i);
  route("GET", base, "bearer", ({ query }) => wholeList(visible(query.get("includeInactive") === "true").sort((a, b) => a.sortOrder - b.sortOrder).map(view)));
  route("POST", base, "bearer", ({ body }) => {
    const errors = [];
    if (blank(body.name)) errors.push(["name", "Name is required"]);
    if (kind === "units") {
      if (blank(body.code)) errors.push(["code", "Code is required"]);
      else if (/\s/.test(body.code)) errors.push(["code", "Code must not contain spaces", body.code]);
      if (typeof body.isFractional !== "boolean") errors.push(["isFractional", "isFractional is required"]);
    }
    if (errors.length) return invalid(errors);
    if (items.some((i) => !i.deleted && i.name.toLowerCase() === String(body.name).toLowerCase())) return fail(409, "DUPLICATE_NAME", `'${body.name}' already exists`);
    const code = kind === "units" ? body.code : String(body.name).toUpperCase().replace(/[^A-Z0-9]+/g, "_");
    if (find(code)) return fail(409, "DUPLICATE_CODE", `Code '${code}' already exists`);
    const item = { code, name: body.name, description: body.description ?? null, sortOrder: body.sortOrder ?? 0, usedInProducts: 0, extensions: kind === "units" ? { isFractional: body.isFractional } : {}, isActive: true, deleted: false };
    items.push(item);
    return created(view(item));
  });
  route("PUT", `${base}/:code`, "bearer", ({ params, body }) => {
    const item = find(decodeURIComponent(params.code));
    if (!item) return fail(404, "NOT_FOUND", "Not found");
    patch(item, body, ["name", "description", "isActive", "sortOrder", ...(kind === "units" ? ["code"] : [])]);
    if (kind === "units" && typeof body.isFractional === "boolean") item.extensions = { ...item.extensions, isFractional: body.isFractional };
    return ok(view(item));
  });
  route("DELETE", `${base}/:code`, "bearer", ({ params }) => {
    const item = find(decodeURIComponent(params.code));
    if (!item) return fail(404, "NOT_FOUND", "Not found");
    item.deleted = true;
    return noContent();
  });
}

// PlatformManufacturerAdminController (Bearer). Register /search before /:id.
const liveManufacturers = () => manufacturers.filter((m) => !m.deleted);
route("GET", "/platform/master-data/manufacturers/search", "bearer", ({ query }) => {
  const term = (query.get("q") ?? "").toLowerCase().trim();
  return ok(liveManufacturers().filter((m) => !term || contains(m.name, term)).slice(0, 20).map(({ id, name }) => ({ id, name })));
});
route("GET", "/platform/master-data/manufacturers", "bearer", ({ query }) => {
  const name = (query.get("name") ?? "").toLowerCase().trim();
  const isActive = boolParam(query, "isActive");
  return paged(liveManufacturers().filter((m) => (!name || contains(m.name, name)) && (isActive === undefined || m.isActive === isActive)).map(strip), query);
});
route("GET", "/platform/master-data/manufacturers/:id", "bearer", ({ params }) => {
  const m = liveManufacturers().find((x) => x.id === params.id);
  return m ? ok(strip(m)) : fail(404, "MANUFACTURER_NOT_FOUND", "Manufacturer not found");
});
const validateManufacturer = (body, creating) => {
  const errors = [];
  if (creating || body.name !== undefined) {
    if (blank(body.name) || String(body.name).trim().length < 3) errors.push(["name", "Name must be 3–150 characters", body.name]);
  }
  if (creating && blank(body.country)) errors.push(["country", "Country is required"]);
  if (!blank(body.licenseNumber) && !/^[A-Za-z0-9]*$/.test(body.licenseNumber)) errors.push(["licenseNumber", "Licence number must be alphanumeric", body.licenseNumber]);
  if (!blank(body.contactPhone) && !/^01\d{9}$/.test(body.contactPhone)) errors.push(["contactPhone", "Must be an 11-digit Bangladesh mobile starting with 01", body.contactPhone]);
  return errors;
};
route("POST", "/platform/master-data/manufacturers", "bearer", ({ body }) => {
  const errors = validateManufacturer(body, true);
  if (errors.length) return invalid(errors);
  if (liveManufacturers().some((m) => m.name.toLowerCase() === String(body.name).toLowerCase())) return fail(409, "DUPLICATE_NAME", "A manufacturer with this name already exists");
  const m = { id: uuid(), code: `MFR-${String(manufacturers.length + 1).padStart(4, "0")}`, name: body.name, country: body.country, licenseNumber: body.licenseNumber ?? null, contactEmail: body.contactEmail ?? null, contactPhone: body.contactPhone ?? null, notes: body.notes ?? null, productsCount: 0, createdAt: now(), updatedAt: now(), isActive: true, deleted: false };
  manufacturers.push(m);
  return created(strip(m));
});
route("PUT", "/platform/master-data/manufacturers/:id", "bearer", ({ params, body }) => {
  const m = liveManufacturers().find((x) => x.id === params.id);
  if (!m) return fail(404, "MANUFACTURER_NOT_FOUND", "Manufacturer not found");
  const errors = validateManufacturer(body, false);
  if (errors.length) return invalid(errors);
  patch(m, body, ["name", "country", "licenseNumber", "contactEmail", "contactPhone", "notes", "isActive"]);
  m.updatedAt = now();
  return ok(strip(m));
});
route("PATCH", "/platform/master-data/manufacturers/:id/status", "bearer", ({ params, body }) => {
  const m = liveManufacturers().find((x) => x.id === params.id);
  if (!m) return fail(404, "MANUFACTURER_NOT_FOUND", "Manufacturer not found");
  if (typeof body.isActive !== "boolean") return invalid([["isActive", "isActive is required"]]);
  m.isActive = body.isActive;
  m.updatedAt = now();
  return ok({ id: m.id, linkedProductsCount: m.productsCount, isActive: m.isActive });
});
route("DELETE", "/platform/master-data/manufacturers/:id", "bearer", ({ params }) => {
  const m = liveManufacturers().find((x) => x.id === params.id);
  if (!m) return fail(404, "MANUFACTURER_NOT_FOUND", "Manufacturer not found");
  m.deleted = true;
  return noContent();
});

// PlatformLabTestAdminController (Bearer)
const liveLabTests = () => labTests.filter((t) => !t.deleted);
route("GET", "/platform/master-data/lab-tests", "bearer", ({ query }) => {
  const term = (query.get("q") ?? "").toLowerCase().trim();
  const isActive = boolParam(query, "isActive");
  const source = query.get("source");
  return paged(
    liveLabTests()
      .filter((t) => (!term || contains(t.name, term) || contains(t.searchAliases, term)) && (isActive === undefined || t.active === isActive) && (!source || t.source === source))
      .map(strip),
    query,
  );
});
route("GET", "/platform/master-data/lab-tests/:id", "bearer", ({ params }) => {
  const t = liveLabTests().find((x) => x.id === params.id);
  return t ? ok(strip(t)) : fail(404, "LAB_TEST_NOT_FOUND", "Lab test not found");
});
route("POST", "/platform/master-data/lab-tests", "bearer", ({ body }) => {
  if (blank(body.name)) return invalid([["name", "Name is required"]]);
  if (liveLabTests().some((t) => t.name.toLowerCase() === String(body.name).toLowerCase())) return fail(409, "DUPLICATE_NAME", "A lab test with this name already exists");
  const t = { id: uuid(), name: body.name, searchAliases: body.searchAliases ?? null, active: true, source: "ADMIN_ADDED", createdByDoctorId: null, createdBy: null, createdByCompanyId: null, createdAt: now(), updatedAt: now(), deleted: false };
  labTests.push(t);
  return created(strip(t));
});
route("PUT", "/platform/master-data/lab-tests/:id", "bearer", ({ params, body }) => {
  const t = liveLabTests().find((x) => x.id === params.id);
  if (!t) return fail(404, "LAB_TEST_NOT_FOUND", "Lab test not found");
  if (body.name !== undefined && blank(body.name)) return invalid([["name", "Name must not be blank"]]);
  patch(t, body, ["name"]);
  if (body.searchAliases !== undefined) t.searchAliases = body.searchAliases === "" ? null : body.searchAliases;
  if (typeof body.isActive === "boolean") t.active = body.isActive;
  t.updatedAt = now();
  return ok(strip(t));
});
route("PATCH", "/platform/master-data/lab-tests/:id/status", "bearer", ({ params, body }) => {
  const t = liveLabTests().find((x) => x.id === params.id);
  if (!t) return fail(404, "LAB_TEST_NOT_FOUND", "Lab test not found");
  if (typeof body.isActive !== "boolean") return invalid([["isActive", "isActive is required"]]);
  t.active = body.isActive;
  t.updatedAt = now();
  return ok(strip(t));
});
route("DELETE", "/platform/master-data/lab-tests/:id", "bearer", ({ params }) => {
  const t = liveLabTests().find((x) => x.id === params.id);
  if (!t) return fail(404, "LAB_TEST_NOT_FOUND", "Lab test not found");
  t.deleted = true;
  return noContent();
});

// PlatformBdGeographyController (Bearer)
route("GET", "/platform/master-data/bd/divisions", "bearer", () => ok(divisions));
route("GET", "/platform/master-data/bd/divisions/:divisionId/districts", "bearer", ({ params }) => {
  if (!divisions.some((d) => d.id === params.divisionId)) return fail(404, "DIVISION_NOT_FOUND", "Division not found");
  return ok(districts.filter((d) => d.divisionId === params.divisionId));
});
route("GET", "/platform/master-data/bd/divisions/:divisionId/districts/:districtId/cities", "bearer", ({ params }) => {
  const district = districts.find((d) => d.id === params.districtId && d.divisionId === params.divisionId);
  return district ? ok(cities.filter((c) => c.districtId === district.id)) : fail(404, "DISTRICT_NOT_FOUND", "District not found in this division");
});

// Platform — Doctors, Onboarding & Verification (Bearer)
route("GET", "/platform/doctors", "bearer", ({ query }) => {
  const term = (query.get("search") ?? "").toLowerCase().trim();
  const bmdcRegNo = (query.get("bmdcRegNo") ?? "").trim();
  const specialisation = (query.get("specialisation") ?? "").trim();
  const active = boolParam(query, "active");
  const verified = boolParam(query, "verified");
  const rows = doctors
    .filter((d) => {
      const name = d.fullName ?? `Dr. ${d.firstName} ${d.lastName}`;
      if (term && !contains(name, term) && !contains(d.bmdcRegNo, term) && !contains(d.attachedHospital, term)) return false;
      if (bmdcRegNo && d.bmdcRegNo !== bmdcRegNo) return false;
      if (specialisation && d.primarySpeciality !== specialisation && !(d.additionalSpecialities ?? []).includes(specialisation)) {
        return false;
      }
      if (active !== undefined && d.active !== active) return false;
      if (verified !== undefined && d.verified !== verified) return false;
      return true;
    })
    .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")))
    .map(doctorListResponse);
  return paged(rows, query);
});
route("POST", "/platform/doctors", "bearer", ({ body }) => {
  const errors = [];
  if (blank(body.fullName)) errors.push(["fullName", "Full name is required"]);
  if (blank(body.bmdcRegNo)) errors.push(["bmdcRegNo", "BMDC registration number is required"]);
  if (blank(body.primarySpeciality)) errors.push(["primarySpeciality", "Primary speciality is required"]);
  if (blank(body.phone)) errors.push(["phone", "Phone is required"]);
  if (blank(body.password) || String(body.password).length < 8) errors.push(["password", "Password must be 8–72 characters"]);
  if (errors.length) return invalid(errors);
  if (doctors.some((d) => d.bmdcRegNo.toLowerCase() === String(body.bmdcRegNo).trim().toLowerCase())) {
    return fail(409, "DOCTOR_BMDC_EXISTS", "A doctor with this BMDC registration number already exists");
  }
  if (doctors.some((d) => d.phone === body.phone)) {
    return fail(409, "DOCTOR_PHONE_EXISTS", "A doctor with this phone already exists");
  }
  if (!blank(body.email) && doctors.some((d) => d.email?.toLowerCase() === String(body.email).toLowerCase())) {
    return fail(409, "DOCTOR_EMAIL_EXISTS", "A doctor with this email already exists");
  }
  const doctor = {
    accountId: uuid(),
    doctorId: uuid(),
    displayCode: `DOC-${String(1001 + doctors.length)}`,
    fullName: String(body.fullName).trim(),
    firstName: String(body.fullName).trim().split(" ")[0],
    lastName: String(body.fullName).trim().split(" ").slice(1).join(" "),
    bmdcRegNo: String(body.bmdcRegNo).trim(),
    primarySpeciality: String(body.primarySpeciality).trim(),
    additionalSpecialities: Array.isArray(body.additionalSpecialities) ? body.additionalSpecialities : [],
    attachedHospital: body.attachedHospital ?? null,
    phone: String(body.phone).trim(),
    email: body.email ?? null,
    verified: false,
    active: true,
    chambers: [],
    createdAt: now(),
    updatedAt: now(),
  };
  doctors.push(doctor);
  return created(
    {
      accountId: doctor.accountId,
      doctorId: doctor.doctorId,
      displayCode: doctor.displayCode,
      email: doctor.email,
      phone: doctor.phone,
      status: "PENDING_VERIFICATION",
    },
    "Doctor created (pending verification)",
  );
});

route("POST", "/platform/doctors/:id/chambers", "bearer", ({ params, body }) => {
  const doctor = doctors.find((d) => d.doctorId === params.id || d.accountId === params.id);
  if (!doctor) return fail(404, "DOCTOR_NOT_FOUND", "Doctor not found");
  if (!doctor.active || !doctor.verified) {
    return fail(409, "DOCTOR_NOT_VERIFIED", "Doctor must be verified and active before creating a chamber");
  }
  if (blank(body.name) || !/\p{L}/u.test(String(body.name))) {
    return invalid([["name", "Chamber name is required and must contain a letter", body.name ?? ""]]);
  }
  if (doctor.chambers.some((c) => c.name.toLowerCase() === String(body.name).trim().toLowerCase())) {
    return fail(409, "CHAMBER_ALREADY_EXISTS", "A chamber with this name already exists for this doctor");
  }
  const chamberId = uuid();
  const sessions = Array.isArray(body.availability)
    ? body.availability.map((s) => ({
        id: uuid(),
        doctorId: doctor.doctorId,
        chamberId,
        sessionName: s.sessionName,
        dayOfWeek: Array.isArray(s.daysOfWeek) ? s.daysOfWeek[0] ?? null : null,
        specificDate: s.specificDate ?? null,
        sessionStart: s.sessionStart,
        sessionEnd: s.sessionEnd,
        avgConsultationTime: s.avgConsultationTime ?? body.avgConsultationTime ?? 15,
        consultationTypes: s.consultationTypes ?? [],
        active: true,
        createdAt: now(),
        updatedAt: now(),
      }))
    : [];
  const chamber = {
    id: chamberId,
    ownerType: "DOCTOR",
    ownerDoctorId: doctor.doctorId,
    name: String(body.name).trim(),
    address: body.address ?? null,
    postalCode: body.postalCode ?? null,
    phone: body.phone ?? null,
    gpsLat: body.gpsLat ?? null,
    gpsLng: body.gpsLng ?? null,
    divisionId: body.divisionId ?? null,
    districtId: body.districtId ?? null,
    cityId: body.cityId ?? null,
    avgConsultationTime: body.avgConsultationTime ?? 15,
    lift: body.lift ?? null,
    room: body.room ?? null,
    notes: body.notes ?? null,
    scheduleEffectiveFrom: body.scheduleEffectiveFrom ?? null,
    consultationType: body.consultationType ?? "IN_PERSON",
    practiceType: body.practiceType ?? "PRIVATE",
    active: true,
    createdAt: now(),
    updatedAt: now(),
    linkedDoctors: [{ doctorId: doctor.doctorId, doctorName: doctor.fullName ?? `Dr. ${doctor.firstName} ${doctor.lastName}`, status: "ACTIVE" }],
    sessions,
  };
  doctor.chambers.push(chamber);
  return created(chamber, "Chamber created");
});

for (const action of ["verify", "unverify"]) {
  route("PATCH", `/platform/doctors/:id/${action}`, "bearer", ({ params }) => {
    const doctor = doctors.find((d) => d.doctorId === params.id || d.accountId === params.id);
    if (!doctor) return fail(404, "DOCTOR_NOT_FOUND", "Doctor not found");
    const target = action === "verify";
    if (doctor.verified === target) return fail(409, "DOCTOR_ALREADY_IN_STATE", `Doctor is already ${target ? "verified" : "unverified"}`);
    doctor.verified = target;
    return ok(doctorResponse(doctor), target ? "Doctor verified" : "Verification withdrawn");
  });
}

// PlatformNotificationController (platform JWT)
route("POST", "/platform/notifications", "bearer", ({ body }) => {
  const errors = [];
  if (blank(body.type)) errors.push(["type", "Type is required"]);
  if (blank(body.title)) errors.push(["title", "Title is required"]);
  if (blank(body.body)) errors.push(["body", "Body is required"]);
  if (errors.length) return invalid(errors);
  if (body.companyId && !companies.some((c) => c.id === body.companyId)) return fail(404, "COMPANY_NOT_FOUND", "Company not found");
  return created({ id: uuid(), type: body.type, module: null, title: body.title, body: body.body, severity: body.severity ?? "INFO", readAt: null, actionUrl: body.actionUrl ?? null, createdAt: now() });
});

// Platform — POS Offline Events (Bearer, SYSTEM_ADMIN)
const posEvents = (() => {
  const branchNames = ["Gulshan-2", "Dhanmondi 27", "Mirpur 10", "Uttara Sector 7"];
  const cashierNames = ["UJJAL CHANDRA DEB", "Rina Akter", "Mahmudul Hasan", "Sadia Islam", "Kamrul Alam"];
  const methods = ["CASH", "BKASH", "CARD"];
  const list = [];
  let seed = 7;
  const rand = (n) => {
    seed = (seed * 9301 + 49297) % 233280;
    return Math.floor((seed / 233280) * n);
  };
  for (const company of companies.slice(0, 8)) {
    const branches = [{ id: company.mainBranch.id, name: company.mainBranch.name }, { id: uuid(), name: branchNames[rand(4)] }];
    const cashiers = [0, 1, 2].map(() => ({ id: uuid(), name: cashierNames[rand(5)] }));
    const devices = [0, 1].map(() => {
      const code = Math.random().toString(36).slice(2, 9).toUpperCase();
      return { id: `dev-${code.toLowerCase()}`, name: `DESKTOP-${code}` };
    });
    for (let i = 0; i < 36; i++) {
      const branch = branches[rand(2)];
      const cashier = cashiers[rand(3)];
      const device = devices[rand(2)];
      const type = i % 12 === 0 ? "OPEN_REGISTER" : i % 12 === 11 ? "CLOSE_REGISTER" : i % 9 === 4 ? "CREATE_REFUND" : "CREATE_SELL";
      const createdAt = new Date(Date.now() - (i * 3 + rand(3)) * 3_600_000 - rand(3_000_000)).toISOString();
      const roll = rand(100);
      const status = i < 2 ? ["PENDING", "SYNCING"][i] : roll < 8 ? "FAILED" : roll < 11 ? "RESERVED" : "SYNCED";
      const lines = 1 + rand(3);
      const amount = (lines * (30 + rand(500))).toFixed(2);
      const method = methods[rand(3)];
      const invoiceNo = `POS-${Math.random().toString(16).slice(2, 10).toUpperCase()}`;
      const payload =
        type === "CREATE_SELL" || type === "CREATE_REFUND"
          ? {
              [type === "CREATE_SELL" ? "invoiceNo" : "refundNo"]: invoiceNo,
              lines: Array.from({ length: lines }, (_, n) => ({ productId: uuid(), name: ["Napa 500mg", "Seclo 20mg", "Fexo 120mg", "Ace Plus"][n % 4], qty: 1 + n, unitPrice: 10 + n * 5 })),
              payments: [{ method, amount: Number(amount) }],
              total: Number(amount),
            }
          : type === "OPEN_REGISTER"
            ? { openingFloat: 2000, openedAt: createdAt }
            : { closingCash: 18450, expectedCash: 18500, closedAt: createdAt };
      list.push({
        id: uuid(),
        eventId: uuid(),
        companyId: company.id,
        branchId: branch.id,
        branchName: branch.name,
        deviceId: device.id,
        deviceName: device.name,
        userId: cashier.id,
        userName: cashier.name,
        eventType: type,
        status,
        retryCount: status === "FAILED" ? 5 : status === "SYNCED" ? rand(2) : rand(3),
        failureReason: status === "FAILED" ? ["Batch B-2219 has insufficient stock", "Register is already closed", "Product no longer exists"][rand(3)] : null,
        processedAt: status === "SYNCED" ? new Date(new Date(createdAt).getTime() + 1000 + rand(60_000)).toISOString() : null,
        createdAt,
        updatedAt: createdAt,
        payloadSummary:
          type === "CREATE_SELL" || type === "CREATE_REFUND"
            ? `${invoiceNo} · ${lines} item line${lines > 1 ? "s" : ""} · ${method} ৳${amount}`
            : type === "OPEN_REGISTER"
              ? "Opening float ৳2,000.00"
              : "Closing cash ৳18,450.00",
        payload: JSON.stringify(payload),
      });
    }
  }
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
})();
const bdDate = (iso) => new Date(new Date(iso).getTime() + 6 * 3_600_000).toISOString().slice(0, 10);
const multi = (query, name) => query.getAll(name).flatMap((v) => v.split(",")).map((v) => v.trim()).filter(Boolean);
// The list omits `payload`; GET /{id} returns it.
const withoutPayload = (event) => Object.fromEntries(Object.entries(event).filter(([key]) => key !== "payload"));

route("GET", "/platform/pos/offline-events", "bearer", ({ query }) => {
  const companyId = query.get("companyId");
  const deviceName = (query.get("deviceName") ?? "").toLowerCase().trim();
  if (deviceName && !companyId) return invalid([["deviceName", "deviceName needs companyId"]]);
  const statuses = multi(query, "status");
  const types = multi(query, "eventType");
  const from = query.get("dateFrom");
  const to = query.get("dateTo");
  const eq = (name, value) => !query.get(name) || query.get(name) === value;
  const scoped = posEvents.filter((e) => !companyId || e.companyId === companyId);
  const rows = scoped.filter(
    (e) =>
      eq("branchId", e.branchId) &&
      eq("deviceId", e.deviceId) &&
      eq("userId", e.userId) &&
      eq("eventId", e.eventId) &&
      (!deviceName || contains(e.deviceName, deviceName)) &&
      (!statuses.length || statuses.includes(e.status)) &&
      (!types.length || types.includes(e.eventType)) &&
      (!from || bdDate(e.createdAt) >= from) &&
      (!to || bdDate(e.createdAt) <= to),
  );
  const limit = Math.max(1, Math.min(100, Number(query.get("size") ?? 20)));
  const pageNo = Math.max(0, Number(query.get("page") ?? 0));
  const uniq = (pairs) => [...new Map(pairs.map((p) => [p.id, p])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const summary = companyId
    ? {
        filterOptions: {
          branches: uniq(scoped.map((e) => ({ id: e.branchId, name: e.branchName }))),
          cashiers: uniq(scoped.map((e) => ({ id: e.userId, name: e.userName }))),
        },
      }
    : null;
  return envelope(200, "OK", {
    page: {
      pageNo,
      limit,
      count: rows.length,
      pageCount: Math.max(1, Math.ceil(rows.length / limit)),
      data: rows.slice(pageNo * limit, pageNo * limit + limit).map(withoutPayload),
      summary,
    },
  });
});
route("GET", "/platform/pos/offline-events/:id", "bearer", ({ params, query }) => {
  const companyId = query.get("companyId");
  const event = posEvents.find((e) => e.id === params.id && (!companyId || e.companyId === companyId));
  return event ? ok(event) : fail(404, "POS_EVENT_NOT_FOUND", "POS offline event not found");
});

// Platform — Medicine Master (GET & PUT only, Bearer)
const MEDICINE_EDIT_FIELDS = [
  "category", "productName", "manufacturer", "genericName", "strength", "dosageForm",
  "packSize", "darNo", "barcode", "maximumRetailPrice", "stripPrice", "packPrice", "active", "controlled",
];
function validEan13(code) {
  if (!/^\d{13}$/.test(code)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(code[i]) * (i % 2 === 0 ? 1 : 3);
  return (10 - (sum % 10)) % 10 === Number(code[12]);
}
const optStr = (v) => (blank(v) ? null : String(v).trim());
const optNum = (v) => (v === null || v === undefined || v === "" ? null : Number(v));

route("GET", "/platform/master-data/medicines", "bearer", ({ query }) => {
  const term = (query.get("q") ?? "").toLowerCase().trim();
  const dosageForm = (query.get("dosageForm") ?? "").toLowerCase().trim();
  const manufacturer = (query.get("manufacturer") ?? "").toLowerCase().trim();
  const isActive = boolParam(query, "isActive");
  const rawSort = query.get("sort");
  const ALLOWED_MEDICINE_SORTS = new Set(["productName", "genericName", "updatedAt", "createdAt"]);
  let sortField = "productName";
  let dir = 1;
  if (rawSort !== null && rawSort !== "") {
    const parts = rawSort.split(":");
    const [field, direction] = parts;
    if (
      parts.length !== 2 ||
      !ALLOWED_MEDICINE_SORTS.has(field) ||
      !["asc", "desc"].includes(String(direction).toLowerCase())
    ) {
      return fail(400, "INVALID_SORT", "Invalid sort parameter");
    }
    sortField = field;
    dir = direction.toLowerCase() === "desc" ? -1 : 1;
  }

  const rows = medicines
    .filter((m) =>
      (!term || contains(m.productName, term) || contains(m.genericName, term)) &&
      (!dosageForm || String(m.dosageForm ?? "").toLowerCase() === dosageForm) &&
      (!manufacturer || contains(m.manufacturer, manufacturer)) &&
      (isActive === undefined || m.active === isActive),
    )
    .sort((a, b) => String(a[sortField] ?? "").localeCompare(String(b[sortField] ?? "")) * dir);

  return paged(rows, query);
});

route("GET", "/platform/master-data/medicines/:id/history", "bearer", ({ params, query }) => {
  const med = medicines.find((m) => m.id === params.id);
  if (!med) return fail(404, "MEDICINE_MASTER_NOT_FOUND", "Medicine not found");
  return paged(medicineHistory.get(med.id) ?? [], query);
});

route("GET", "/platform/master-data/medicines/:id", "bearer", ({ params }) => {
  const med = medicines.find((m) => m.id === params.id);
  return med ? ok(med) : fail(404, "MEDICINE_MASTER_NOT_FOUND", "Medicine not found");
});

route("PUT", "/platform/master-data/medicines/:id", "bearer", ({ params, body, admin }) => {
  const med = medicines.find((m) => m.id === params.id);
  if (!med) return fail(404, "MEDICINE_MASTER_NOT_FOUND", "Medicine not found");

  const errors = [];
  if (blank(body.productName)) errors.push(["productName", "Brand name is required", body.productName]);
  if (blank(body.manufacturer)) errors.push(["manufacturer", "Manufacturer is required", body.manufacturer]);
  if (blank(body.genericName)) errors.push(["genericName", "Generic name is required", body.genericName]);
  if (typeof body.active !== "boolean") errors.push(["active", "active flag is required", body.active]);
  if (typeof body.controlled !== "boolean") errors.push(["controlled", "controlled flag is required", body.controlled]);
  if (!blank(body.category) && !["allopathic", "herbal"].includes(String(body.category).toLowerCase())) {
    errors.push(["category", "Category must be allopathic or herbal", body.category]);
  }
  const barcode = optStr(body.barcode);
  if (barcode !== null && barcode !== med.barcode && !validEan13(barcode)) {
    errors.push(["barcode", "Invalid EAN-13 barcode check digit", body.barcode]);
  }
  for (const pf of ["maximumRetailPrice", "stripPrice", "packPrice"]) {
    const val = optNum(body[pf]);
    if (val !== null && (!Number.isFinite(val) || val < 0)) errors.push([pf, "Price must be >= 0", body[pf]]);
  }
  if (errors.length) return invalid(errors);

  if (barcode && medicines.some((other) => other.id !== med.id && other.barcode === barcode)) {
    return envelope(409, "Barcode already assigned to another medicine", {
      error: { code: "MEDICINE_MASTER_BARCODE_EXISTS", fields: [{ field: "barcode", value: barcode, message: "Another medicine already uses this barcode" }], system: null },
    });
  }

  const nextState = {
    category: blank(body.category) ? null : String(body.category).toLowerCase(),
    productName: String(body.productName).trim(),
    manufacturer: String(body.manufacturer).trim(),
    genericName: String(body.genericName).trim(),
    strength: optStr(body.strength),
    dosageForm: optStr(body.dosageForm),
    packSize: optStr(body.packSize),
    darNo: optStr(body.darNo),
    barcode,
    maximumRetailPrice: optNum(body.maximumRetailPrice),
    stripPrice: optNum(body.stripPrice),
    packPrice: optNum(body.packPrice),
    active: body.active,
    controlled: body.controlled,
  };

  if (medicines.some((other) =>
    other.id !== med.id &&
    other.productName.toLowerCase() === nextState.productName.toLowerCase() &&
    other.manufacturer.toLowerCase() === nextState.manufacturer.toLowerCase() &&
    other.genericName.toLowerCase() === nextState.genericName.toLowerCase() &&
    String(other.strength ?? "").toLowerCase() === String(nextState.strength ?? "").toLowerCase() &&
    String(other.dosageForm ?? "").toLowerCase() === String(nextState.dosageForm ?? "").toLowerCase(),
  )) {
    return envelope(409, "Duplicate medicine catalogue entry", {
      error: { code: "MEDICINE_MASTER_DUPLICATE_ITEM", fields: [{ field: "productName", value: nextState.productName, message: "A medicine with these identifying attributes already exists" }], system: null },
    });
  }

  const changes = [];
  for (const field of MEDICINE_EDIT_FIELDS) {
    if (med[field] !== nextState[field]) {
      changes.push({ field, before: med[field] ?? null, after: nextState[field] ?? null });
    }
  }
  if (changes.length === 0) return ok({ item: med, changed: false, change: null }, "Unchanged");

  const mrpChanged = nextState.maximumRetailPrice !== null && nextState.maximumRetailPrice !== med.maximumRetailPrice;
  Object.assign(med, nextState, { updatedAt: now() });
  const entry = {
    id: uuid(),
    changes,
    productsRepriced: mrpChanged ? 12 : 0,
    changedBy: admin.id,
    changedByName: `${admin.firstName} ${admin.lastName}`.trim(),
    changedAt: now(),
  };
  medicineHistory.get(med.id)?.unshift(entry);
  return ok({ item: med, changed: true, change: entry });
});

// Print sample ids that are handy for manual testing.
const sampleDoctors = doctors.slice(0, 3).map((d) => `${d.doctorId} (${d.verified ? "verified" : "unverified"})`);

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Authorization,Content-Type,Accept",
};

function send(res, status, body) {
  res.writeHead(status, { ...CORS, ...(body === null ? {} : { "Content-Type": "application/json" }) });
  res.end(body === null ? undefined : JSON.stringify(body));
}

function authenticate(header) {
  const [scheme, ...rest] = (header ?? "").split(" ");
  const credential = rest.join(" ").trim();
  const session = /^Bearer$/i.test(scheme) ? accessTokens.get(credential) : undefined;
  const admin = session && session.exp * 1000 > Date.now() ? admins.find((a) => a.id === session.adminId && a.isActive) : undefined;
  if (admin) return { ok: true, admin };
  return { ok: false, result: fail(401, credential ? "AUTH_TOKEN_INVALID" : "AUTH_UNAUTHORIZED", credential ? "Invalid or expired token" : "Unauthorized", "SECURITY") };
}

createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, null);
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const rawBuffer = Buffer.concat(chunks);
  const contentType = String(req.headers["content-type"] ?? "");
  let body = {};
  try {
    if (rawBuffer.length > 0 && /^multipart\/form-data/i.test(contentType)) {
      const form = await new Request("http://localhost/", {
        method: "POST",
        headers: { "content-type": contentType },
        body: rawBuffer,
      }).formData();
      const doctorPart = form.get("doctor");
      const rawDoctor = typeof doctorPart === "string" ? doctorPart : doctorPart ? await doctorPart.text() : "{}";
      body = JSON.parse(rawDoctor);
    } else if (rawBuffer.length > 0) {
      body = JSON.parse(rawBuffer.toString("utf8"));
    }
  } catch {
    return send(res, 400, fail(400, "MALFORMED_JSON", "Malformed JSON").body);
  }

  await new Promise((resolve) => setTimeout(resolve, DELAY));
  let result = fail(404, "NOT_FOUND", `No mock route for ${req.method} ${url.pathname}`);
  const matching = routes.filter((r) => r.regex.test(url.pathname));
  const match = matching.find((r) => r.method === req.method);
  if (matching.length && !match) result = fail(405, "METHOD_NOT_ALLOWED", "Method not allowed");
  if (match) {
    const auth = match.auth === "none" ? { ok: true } : authenticate(req.headers.authorization);
    if (!auth.ok) result = auth.result;
    else {
      try {
        result = match.handler({ params: url.pathname.match(match.regex).groups ?? {}, query: url.searchParams, body, admin: auth.admin });
      } catch (error) {
        console.error(error);
        result = fail(500, "INTERNAL_ERROR", "Mock server error");
      }
    }
  }
  send(res, result.status, result.body);
  console.log(`${req.method?.padEnd(6)} ${url.pathname}${url.search} -> ${result.status}`);
}).listen(PORT, () => {
  console.log(`PharmaZ247 mock API on http://localhost:${PORT}/api/v1  (delay ${DELAY}ms, access token ${ACCESS_TTL_S}s)`);
  console.log("Sign in with admin@pharmaz247.local / Admin@1234");
  console.log(`Doctor ids: ${sampleDoctors.join(", ")}`);
});
