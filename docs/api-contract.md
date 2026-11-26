# PharmaZ247 platform API: contract used by the desktop app

Source: the OpenAPI spec published by the backend at `https://api-dev.pharmaz247.com/api-docs`
(PharmAid360 API v1.0.0, re-checked on 2026-11-25). The app uses 45 platform-admin endpoints: the original
list plus the 2 POS offline-event endpoints and the 2 doctor onboarding/chamber endpoints (with the 2 doctor
verify/unverify endpoints now active too). `src/test/endpoint-coverage.test.ts` checks that every one is called,
with nothing outside the list and the right authentication scheme on each. `scripts/mock-api.mjs` reproduces this contract for offline work.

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

### Platform admins (`PlatformAdminController`)

| Method / path | Request | Response |
|---|---|---|
| `GET /platform/admins` | none (no paging; searched and paged in the app) | `[PlatformAdminResponse]` |
| `POST /platform/admins` | `{ email*, password* (8–128), firstName* (≤100), lastName* (≤100) }` | `PlatformAdminResponse`; 409 `USER_ALREADY_EXISTS` |
| `PATCH /platform/admins/{id}/deactivate` | none | void (there is no reactivate endpoint) |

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

**Map pin (the only calls outside this API).** The branch map uses OpenStreetMap: tiles from `https://tile.openstreetmap.org` and place search from `https://nominatim.openstreetmap.org` (Bangladesh only, run on Enter or Search, never while typing). The release CSP allows exactly these two hosts (`img-src` and `connect-src` in `src-tauri/tauri.conf.json`). Google Maps links and plain `lat, lng` text are parsed locally without any request.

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

### Doctors (`PlatformDoctorOnboardingController`, `PlatformDoctorVerifyController`)

- **UI placement:** **Tenants → Doctors** (`/doctors`, `/doctors/new`, `/doctors/detail?id=`, `/doctors/chamber?id=`) handles onboarding, BMDC verification/unverification, and chamber creation using strictly these 4 endpoints (matching the Companies UI pattern). **Operations → Doctor Verification** (`/doctor-verification`) remains marked **Soon** because no pending-verification doctor queue/list endpoint (`GET /platform/doctors`) exists yet.

| Method / path | Request | Response |
|---|---|---|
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
