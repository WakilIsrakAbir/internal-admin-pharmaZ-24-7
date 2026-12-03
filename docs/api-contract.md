# PharmaZ247 platform API: contract used by the desktop app

Source: the OpenAPI spec published by the backend at `https://api-dev.pharmaz247.com/api-docs/internal-admin`
(PharmAid360 API v1.0.0, synced on 2026-11-26; Medicine Master synced 2026-12-03). The app uses all **50** Internal Admin endpoints (`0` extra, `0` unused).
`src/test/endpoint-coverage.test.ts` checks that every endpoint is called, with nothing outside the official spec and the right
authentication scheme on each. `scripts/mock-api.mjs` reproduces this contract for offline work.

---

## Conventions

| Topic | Contract | Where in the app |
|---|---|---|
| Base URL | `NEXT_PUBLIC_API_BASE_URL` + `/api/v1/...` | `src/lib/http/endpoints.ts` |
| Success envelope | `{ nonce, status, message, error: null, payload: { count, data }, page: null }` | `unwrapEnvelope` in `src/lib/http/client.ts` |
| List envelope | `page: { pageNo, limit, count, pageCount, data: [...] }` | `normalizePage` in `src/lib/http/normalize.ts` |
| Unpaged lists | Units, dosage forms and platform admins take no `page`/`size`; the server returns every row, still inside the list envelope. The app pages, searches and filters them itself (`applyClientPaging` with `clientSide`), and does the same for any response that holds the whole list (more rows than asked for, `count` = rows returned). | `src/lib/http/query.ts` |
| Error envelope | `error: { code, fields: [{ field, value, message }], system: { domain, message } }` | `errorFromBody` in `src/lib/http/errors.ts`; field errors appear under the matching form field |
| Paging | Spring pageable: `page` (0-based), `size` | `toListQuery` in `src/lib/http/query.ts` |
| IDs | UUID strings | |

## Authentication

| Scheme | Header | Endpoints |
|---|---|---|
| None | — | `POST /auth/platform/login`, `POST /auth/platform/refresh` |
| Platform JWT | `Authorization: Bearer <accessToken>` from `POST /auth/platform/login`; refreshed on 401 | `/auth/platform/me`, admins, companies (list, onboard, detail, update, status, modules), module catalog, all master data, BD geography, POS offline events, notifications |

> **Updated 2026-11-25:** The backend removed `PLATFORM_API_KEY` (`Authorization: ApiKey <key>` and `apiKey` in JSON request bodies). All authenticated `/api/v1/platform/**` endpoints now use the platform admin JWT (`Authorization: Bearer <accessToken>`).

---

## Endpoints

### Auth (`PlatformAuthController`)

| Method / path | Request | Response `payload.data` |
|---|---|---|
| `POST /auth/platform/login` | `{ email*, password*, rememberMe }` | `{ tokens: { accessToken, refreshToken, tokenType, expiresIn }, user: { id, email, firstName, lastName }, roleName }` |
| `POST /auth/platform/refresh` | `{ refreshToken* }` | `{ accessToken, refreshToken, tokenType, expiresIn }` |
| `GET /auth/platform/me` | none | `{ id, email, firstName, lastName, isActive, createdAt }` |

### Platform admins (`Platform Admin Management`, read-only)

Startup-seeded platform administrators; cannot be created or deactivated via API.

| Method / path | Request | Response |
|---|---|---|
| `GET /platform/admins` | none (no paging; searched and paged in the app) | `[PlatformAdminResponse]` |

### Platform audit log (`Platform Administration`)

| Method / path | Request | Response |
|---|---|---|
| `GET /platform/audit` | `?companyId&actionType&from&to&page&size&sort` (`from`/`to`: `yyyy-MM-dd` Asia/Dhaka; `sort`: `createdAt\|companyName`; `size`: `1–2000`) | page of `PlatformAuditLogResponse { id, companyId, companyName, actionType, actionLabel, detail, changes[{ field, before, after }], ipAddress, createdAt }` |
| `GET /platform/audit/action-types` | none | `[{ code, label }]` |

### Companies and modules (`PlatformCompanyController`, `PlatformModuleController`)

| Method / path | Request | Response |
|---|---|---|
| `GET /platform/companies` | `?q` (name or tenantCode) `&active` `&page&size` | page of `CompanyResponse` |
| `POST /platform/companies` | `OnboardingRequest`: see below | `OnboardingResponse { companyId, tenantCode, companyName, userId, … }` |
| `GET /platform/companies/{id}` | none | `CompanyResponse` |
| `PUT /platform/companies/{id}` | `{ name* (≤255), registrationNo, taxIdentificationNo, email, phone }` | `CompanyResponse` |
| `PATCH /platform/companies/status` | `{ ids*: [uuid], active*: boolean }` (all or nothing; 404 if any id is missing) | void |
| `GET /platform/companies/{id}/modules` | none | granted modules, each `ACTIVE`/`INACTIVE` |
| `PUT /platform/companies/{id}/modules` | `{ modules*: [moduleKey] }` (replaces the set; the company page sends the full current set ± the one switched module, keeping any other keys the company holds) | message |
| `GET /platform/modules` | none | `[{ key, label, description, category, sortOrder, isActive }]` |

`CompanyResponse` contains:
- `id`, `tenantCode`, `name`, `registrationNo`, `taxIdentificationNo`, `currencyCode`, `isActive`, `createdAt`
- `modules[]`, `inactiveModules[]`
- `createdBy { id, firstName, lastName, email }`
- `superAdmin { firstName, lastName, email, phone }`
- `mainBranch { id, name, branchCode, phone, email, streetAddress, postalCode, divisionId, districtId, cityId, addressLine, dgdaLicenseNo, dgdaIssueDate, dgdaExpiryDate, dgdaLicense { status: VALID|EXPIRING|EXPIRED|MISSING, expiryDate, daysUntilExpiry } }`

**OnboardingRequest** (the single-page *Onboard a company* form). `*` marks a field the API requires. `†` marks a field the API leaves optional but the app requires, to match the PharmaZ247 web admin's onboarding form.
- **Company:** `companyName*` (≤255), `taxIdentificationNo`† (≤100, letters, digits, spaces, `. - /`), `registrationNo`, `currencyCode` (`^[A-Z]{3}$`; the app offers BDT, USD, EUR, GBP, INR, AED, SAR and defaults to BDT). The app never sends `tenantCode`; the backend generates it from the company name (`Acme Pharma Ltd.` → `ACME-PHARMA-LTD`, with `-2`, `-3`… added on collision) and returns it in `OnboardingResponse.tenantCode`.
- **DGDA licence:** `dgdaLicenseNo*` (≤20), `dgdaLicenseType`† (`FORM_7` or `FORM_7A`), `dgdaIssueDate`, `dgdaExpiryDate*` (must be after the issue date)
- **Main branch:** `branchName*`, `branchCode*` (auto-filled from the branch name, e.g. `DHANMONDI-BRANCH`, until edited), `divisionId`†, `districtId`†, `cityId`†, `postalCode`, `branchAddress*`, `gpsLat*`, `gpsLng*` (from the map pin), `branchPhone` (BD mobile when given), `branchEmail`
- **Super admin:** `firstName*`, `lastName*`, `userName*`, `email`†, `phone*` (BD mobile), `password*` (8–128; the form can generate a 16-character one). No confirm-password field: the password is shown and copied to hand over.
- **Other:** `modules` (`[key]`)

**Onboarding modules.** The form offers exactly the 13 modules of the web admin's *Module Subscriptions* step, in its order: Sales, Inventory, Purchase, POS (these four pre-ticked), Accounts, Appointment, Portal, Master Data, Customer Portal, Notifications, User Management, Setup, Reports (`src/features/companies/onboarding-modules.ts`). Other catalog modules are not offered here. Keys: the spec has no module enum, but the backend matches a role's permission prefixes (`MODULE:SUBMODULE:ACTION`) against subscribed module keys, and those prefixes give `SALES`, `INVENTORY`, `PURCHASE`, `POS`, `ACCOUNTS`, `APPOINTMENT`, `MASTER_DATA`, `USER_MGMT`, `SETUP` and `REPORTS`. Portal, Customer Portal and Notifications appear in no permission, so the app matches every module against `GET /platform/modules` by key candidates (e.g. `PORTAL`, `CUSTOMER_PORTAL`, `NOTIFICATIONS`) and then by label, and sends the catalog's own key. A module the catalog doesn't offer is shown greyed out ("Not offered by this server") and is never sent.

**Coordinates helper (zero external calls).** Branch & chamber GPS coordinates (`gpsLat`, `gpsLng`) are entered manually or parsed offline from pasted Google Maps URLs (`src/lib/geo/coordinates.ts` + `src/components/forms/location-picker.tsx`). Release CSP allows zero third-party network hosts.

### Master data: dosage forms and units (`PlatformLookupAdminController`, Bearer)

| Method / path | Request | Notes |
|---|---|---|
| `GET /platform/master-data/dosage-forms` | `?includeInactive=true` | `[LookupResponse { code, name, description, sortOrder, usedInProducts, extensions, isActive }]`, not paged |
| `POST …/dosage-forms` | `{ name* (2–100), description (≤300), sortOrder }` | the server generates `code` |
| `PUT …/dosage-forms/{code}` | `{ name, description, isActive, sortOrder }` | omitted fields are unchanged; used for activate/deactivate too |
| `DELETE …/dosage-forms/{code}` | none | soft delete, 204 |
| `GET /platform/master-data/units` | `?includeInactive=true` | same `LookupResponse` |
| `POST …/units` | `{ code* (1–10, no spaces), name* (1–50), description (≤200), isFractional*, sortOrder }` | |
| `PUT …/units/{code}` | `{ code, name, description, isFractional, isActive, sortOrder }` | |
| `DELETE …/units/{code}` | none | soft delete, 204 |

### Master data: manufacturers (`PlatformManufacturerAdminController`, Bearer)

| Method / path | Request | Notes |
|---|---|---|
| `GET …/manufacturers` | `?name&isActive&country&licenseNumber&page&size` | page of `ManufacturerResponse { id, code, name, country, licenseNumber, contactEmail, contactPhone, notes, productsCount, createdAt, updatedAt, isActive }` |
| `GET …/manufacturers/search` | `?q` | typeahead `[{ id, name }]`, used by the "Quick find" box |
| `GET …/manufacturers/{id}` | none | loaded before editing |
| `POST …/manufacturers` | `{ name* (3–150), country* (≤100), licenseNumber (≤50, alphanumeric), contactEmail (≤200), contactPhone (01XXXXXXXXX), notes (≤1000) }` | |
| `PUT …/manufacturers/{id}` | same fields plus `isActive`, all optional | the app sends only the changed fields |
| `PATCH …/manufacturers/{id}/status` | `{ isActive* }` | |
| `DELETE …/manufacturers/{id}` | none | soft delete, 204 |

### Master data: lab tests (`PlatformLabTestAdminController`, Bearer)

| Method / path | Request | Notes |
|---|---|---|
| `GET …/lab-tests` | `?q&isActive&source&page&size` | page of `{ id, name, searchAliases, active, source: SEEDED\|ADMIN_ADDED\|DOCTOR_ADDED, createdAt, updatedAt, … }` |
| `GET …/lab-tests/{id}` | none | loaded before editing |
| `POST …/lab-tests` | `{ name* (≤150), searchAliases (≤255) }` | |
| `PUT …/lab-tests/{id}` | `{ name, searchAliases, isActive }` | omitted fields are unchanged; `""` clears aliases |
| `PATCH …/lab-tests/{id}/status` | `{ isActive* }` | |
| `DELETE …/lab-tests/{id}` | none | retire, 204 |

### BD geography (`PlatformBdGeographyController`, Bearer, read-only)

| Method / path | Response |
|---|---|
| `GET …/bd/divisions` | `[{ id, code, name, bnName, sortOrder, divisionId, districtId, postalCode }]` |
| `GET …/bd/divisions/{divisionId}/districts` | same shape |
| `GET …/bd/divisions/{divisionId}/districts/{districtId}/cities` | same shape |

### POS offline events (`Platform — POS Offline Events`, Bearer, SYSTEM_ADMIN)

| Method / path | Request | Response |
|---|---|---|
| `GET /platform/pos/offline-events` | `?companyId&branchId&deviceName&userId&eventId&status&eventType&dateFrom&dateTo&page&size` | page of `PlatformPosOfflineEventResponse` (newest first; size ≤ 100) |
| `GET /platform/pos/offline-events/{id}` | `?companyId` (optional) | the event plus `payload` (the raw body the terminal uploaded) |

`PlatformPosOfflineEventResponse` contains:
- `id`, `eventId` (the terminal's idempotency UUID)
- `companyId`, `branchId`, `branchName`, `deviceId`, `deviceName`, `userId`, `userName`
- `eventType`: `OPEN_REGISTER | CREATE_SELL | CLOSE_REGISTER | CREATE_REFUND`
- `status`: `PENDING | RESERVED | SYNCING | SYNCED | FAILED`
- `retryCount` (FAILED is terminal at 5), `failureReason`
- `processedAt`, `createdAt`, `updatedAt`
- `payloadSummary`: one line, e.g. `POS-… · 1 item line · CASH ৳120.00`

How the filters behave:
- `status` and `eventType` take several values; the app repeats the parameter.
- `dateFrom` and `dateTo` are Bangladesh calendar days on `createdAt`, inclusive. The app also shows times in BD time.
- `deviceName` (case-insensitive part of the name) only works together with `companyId`.
- With `companyId`, `page.summary.filterOptions` returns `branches` and `cashiers` as `[{ id, name }]`; the app fills the Branch and Cashier dropdowns from it.
- The list leaves out `payload`. "Show JSON" calls `GET /{id}` and pretty-prints it.

Where: `src/features/pos-events/` (screen: **Operations → POS Events**).

### Doctors (`Platform — Doctors`, `Doctor Onboarding`, `Doctor Verification`)

- **UI placement:** **Tenants → Doctors** (`/doctors`, `/doctors/new`, `/doctors/detail?id=`, `/doctors/chamber?id=`) loads live doctors via `GET /platform/doctors` and handles onboarding, BMDC verification (`verify`/`unverify`), and chambers, while **Operations → Doctor Verification** (`/doctor-verification`) shows the `Coming soon` placeholder (`Soon`). Locally created chambers remain cached in `doctors-store.ts` because no `GET /doctors/{id}/chambers` endpoint exists.

| Method / path | Request | Response |
|---|---|---|
| `GET /platform/doctors` | `?search&bmdcRegNo&specialisation&active&verified&page&size` | page of `DoctorResponse { id, displayCode, fullName, bmdcRegNo, primarySpeciality, additionalSpecialities, designation, formerPosition, degrees, qualifications, attachedHospital, phone, email, address, gpsLat, gpsLng, notes, verified, active, experienceYears, fee*, photoUrl, createdAt, updatedAt }` |
| `POST /platform/doctors` | `multipart/form-data`: `doctor` JSON part (`fullName*`, `bmdcRegNo*`, `primarySpeciality*`, `phone*`, `password*` 8–72, optional `email`, `additionalSpecialities[]`, `attachedHospital`) + optional `photo` file | `DoctorRegisterResponse { accountId, doctorId, displayCode, email, phone, status }` (starts `PENDING_VERIFICATION` / unverified) |
| `PATCH /platform/doctors/{id}/verify` | none | `DoctorProfileResponse` (`verified: true`); 409 if already verified |
| `PATCH /platform/doctors/{id}/unverify` | none | `DoctorProfileResponse` (`verified: false`); 409 if already unverified |
| `POST /platform/doctors/{id}/chambers` | `ChamberCreateRequest` (`name*`, optional location/BD geo/GPS, fees, consultation/practice type, `availability[]`) | `ChamberResponse`; requires active + verified doctor (409 otherwise) |

### Notifications (`PlatformNotificationController`)

| Method / path | Request |
|---|---|
| `POST /platform/notifications` | `{ companyId, userId, doctorId, customerId, type*, title* (≤200), body* (≤2000), severity (INFO\|WARNING\|CRITICAL), actionUrl (≤500) }` |

The endpoint creates one inbox row per call; there is no broadcast. The app sends one request per
selected company with `companyId` and `type: GENERAL`.

**Open question for the backend:** the description says "the caller supplies `companyId` and `userId`".
Does a notification with only `companyId` reach the company's users, or is `userId` required? The
admin API has no endpoint that lists a company's users.


---

## 9. Platform — Medicine Master (`2026-12-03`)

Confirmed directly from the OpenAPI spec (`https://api-dev.pharmaz247.com/api-docs/internal-admin`). **Strictly `GET` and `PUT` only** (`POST`, `PATCH`, and `DELETE` are not exposed). Requires a platform JWT (`SYSTEM_ADMIN`). Total documented official endpoints: **50**.

### Endpoints

| Method | Path | Purpose | Query / Path Parameters | Response (`unwrapEnvelope`) |
|---|---|---|---|---|
| `GET` | `/api/v1/platform/master-data/medicines` | List medicines (national catalogue) | `q` (brand or generic name), `dosageForm` (exact), `manufacturer`, `isActive` (`true`/`false`), `page` (0-based, default `0`), `size` (default `25`), `sort` (`property:direction`, omit for default `productName` ascending or `q` relevance) | `Page<MedicineMasterResponse>` |
| `GET` | `/api/v1/platform/master-data/medicines/{id}` | Get medicine by ID (all master fields + pricing; used for detail page & edit pre-fill) | Path: `id` (`uuid`) | `MedicineMasterResponse` |
| `PUT` | `/api/v1/platform/master-data/medicines/{id}` | Full replacement of all master fields (null/omitted optional fields clear stored value) | Path: `id` (`uuid`); Body: `PlatformUpdateMedicineMasterRequest` | `PlatformMasterDataUpdateResponseMedicineMasterResponse` (`{ item, changed, change }`) |
| `GET` | `/api/v1/platform/master-data/medicines/{id}/history` | Paginated platform-admin change history, newest first | Path: `id` (`uuid`); Query: `page` (default `0`), `size` (default `20`) | `Page<MasterDataChangeHistoryResponse>` |

### Request & Response DTOs

```ts
// MedicineMasterResponse (list & detail)
interface MedicineMasterResponse {
  id: string; // UUID
  category: "allopathic" | "herbal" | null;
  productName: string; // brand / trade name
  genericName: string;
  strength: string | null;
  dosageForm: string | null;
  packSize: string | null;
  manufacturer: string;
  darNo: string | null;
  barcode: string | null; // EAN-13
  maximumRetailPrice: number | null; // Reference MRP in BDT
  stripPrice: number | null; // Reference strip price in BDT
  packPrice: number | null; // Reference pack price in BDT
  active: boolean;
  controlled: boolean; // DGDA controlled substance ('CD' badge)
  createdAt: string; // ISO-8601
  updatedAt: string; // ISO-8601
  coldChainRequired: boolean | null;
}

// PUT /api/v1/platform/master-data/medicines/{id}
interface PlatformUpdateMedicineMasterRequest {
  category?: "allopathic" | "herbal" | null;
  productName: string; // required, max 255
  manufacturer: string; // required, max 255
  genericName: string; // required, max 1000
  strength?: string | null; // max 500
  dosageForm?: string | null; // max 100
  packSize?: string | null; // max 50
  darNo?: string | null; // max 50
  barcode?: string | null; // max 13 (EAN-13 check digit + uniqueness checked when changed)
  maximumRetailPrice?: number | null; // >= 0; changing re-prices company products matching previous/empty MRP
  stripPrice?: number | null; // >= 0
  packPrice?: number | null; // >= 0
  active: boolean; // required
  controlled: boolean; // required
}

interface MasterDataFieldChange {
  field: string; // camelCase API field name
  before: unknown; // JsonNode
  after: unknown; // JsonNode
}

interface MasterDataChangeHistoryResponse {
  id: string; // History entry UUID
  changes: MasterDataFieldChange[];
  productsRepriced: number; // integer count of linked pharmacy products re-priced
  changedBy: string; // Platform admin UUID
  changedByName: string | null;
  changedAt: string; // ISO-8601
}

interface MedicineMasterUpdateResult {
  item: MedicineMasterResponse;
  changed: boolean; // false when no fields changed
  change: MasterDataChangeHistoryResponse | null;
}
```

### Error Responses on `PUT`

- `400`: Field-level validation errors (`error.fields`), including invalid EAN-13 `barcode`.
- `404`: `MEDICINE_MASTER_NOT_FOUND` (field `id`).
- `409`: `MEDICINE_MASTER_BARCODE_EXISTS` (field `barcode`) or `MEDICINE_MASTER_DUPLICATE_ITEM` (fields `productName` / `manufacturer` / `genericName` / `strength` / `dosageForm`).
