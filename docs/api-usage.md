# API Usage Guide & Audit

> Updated **26 Nov 2026** — organized part-by-part across the entire app so every endpoint, hook, API wrapper, and screen can be traced at a glance. Verified against `src/`, `out/`, Tauri CSP & HTTP capabilities, the live Internal Admin OpenAPI spec (`/api-docs/internal-admin`), and [`src/test/endpoint-coverage.test.ts`](../src/test/endpoint-coverage.test.ts).

---

## At a Glance

| Metric | Count | Details |
|---|---:|---|
| Official Swagger endpoints used | **50** | 100% of `/api-docs/internal-admin`; enforced by [`endpoint-coverage.test.ts`](../src/test/endpoint-coverage.test.ts) |
| Deferred / unused backend endpoints | **0** | `DEFERRED = []` — every Internal Admin endpoint is wired up |
| Calls outside Swagger list | **0** | Deprecated admin write routes and external OpenStreetMap APIs removed |
| External network hosts | **0** | Strictly `'self'` + configured PharmaZ247 backend API host |

### Quick Index by App Part

| Part | App Section (Sidebar / Flow) | Route(s) | OpenAPI Group | Endpoints | Auth |
|---|---|---|---:|---:|---|
| [Part 1](#part-1--authentication) | Login & Session Lifecycle | `/login` (global bootstrap) | `Internal Admin Authentication` | 3 | None (`login`/`refresh`), Bearer JWT (`/me`) |
| [Part 2](#part-2--administration-platform-admins) | Administration → Platform Admins | `/admins`, `/overview` | `Platform Admin Management` | 1 | Bearer JWT (read-only) |
| [Part 3](#part-3--administration-audit-log) | Administration → Audit Log | `/audit-log` (+ company detail link) | `Platform Administration` | 2 | Bearer JWT |
| [Part 4](#part-4--tenants-companies--modules) | Tenants → Companies & Modules | `/companies`, `/companies/new`, `/companies/detail`, `/overview` | `Platform Administration` | 8 | Bearer JWT |
| [Part 5](#part-5--tenants-doctors-verification--chambers) | Tenants → Doctors | `/doctors`, `/doctors/new`, `/doctors/detail`, `/doctors/chamber` | `Platform — Doctors`, `Onboarding`, `Verification` | 5 | Bearer JWT (`multipart/form-data` on create) |
| [Part 6](#part-6--master-data-dosage-forms--units) | Master Data → Dosage Forms & Units | `/master-data/dosage-forms`, `/master-data/units` | `Platform — Master Data Lookups` | 8 | Bearer JWT |
| [Part 7](#part-7--master-data-manufacturers) | Master Data → Manufacturers | `/master-data/manufacturers` | `Platform — Manufacturers` | 7 | Bearer JWT |
| [Part 8](#part-8--master-data-lab-tests) | Master Data → Lab Tests | `/master-data/lab-tests` | `Platform — Lab Tests` | 6 | Bearer JWT |
| [Part 9](#part-9--master-data-bd-geography) | Master Data → BD Geography | `/master-data/geography` (+ onboarding & detail cards) | `Platform — BD Geography` | 3 | Bearer JWT |
| [Part 10](#part-10--operations-pos-offline-events) | Operations → POS Events | `/pos-events` | `Platform — POS Offline Events` | 2 | Bearer JWT |
| [Part 11](#part-11--operations-notifications) | Operations → Notifications | `/notifications` | `Notifications (Internal)` | 1 | Bearer JWT |
| [Part 12](#part-12--offline-helpers--tauri-sandbox) | Coordinates, Fonts & Build Security | Onboarding / Chamber forms, CSP & HTTP scope | Local only | — | None |

> **Sidebar items marked `Soon` (`ComingSoon` placeholder):**
> - **Tenants → Module Catalog** (`/modules`, [`navigation.ts:69`](../src/config/navigation.ts#L69)) — placeholder page only; the live read-only `GET /platform/modules` catalog is used inside Company onboarding, Company detail switches, and Overview.
> - **Operations → Doctor Verification** (`/doctor-verification`, [`navigation.ts:122`](../src/config/navigation.ts#L122)) — placeholder page marked `Soon`; doctor BMDC verification actions run inside **Tenants → Doctors** and Doctor Detail.

---

## How Every Backend Call Flows

```text
Screen / Component ─▶ Hook (TanStack Query) ─▶ features/<area>/api.ts ─▶ http client ─▶ transport (Tauri HTTP) ─▶ endpoints.ts
```

1. **Single source of paths:** Every PharmaZ247 route constant lives in [`src/lib/http/endpoints.ts`](../src/lib/http/endpoints.ts); all paths below start with `/api/v1`.
2. **Auth & multipart client:** [`src/lib/http/client.ts`](../src/lib/http/client.ts) injects `Authorization: Bearer <platform JWT>` on all authenticated calls, supports JSON & `FormData` (`multipart/form-data`), and triggers a single-flight token refresh ([`refreshAccessToken`](../src/lib/http/client.ts#L46) at [`client.ts:143`](../src/lib/http/client.ts#L143)) on `401`.
3. **Desktop transport sandbox:** In Tauri release builds, [`src/lib/http/transport.ts`](../src/lib/http/transport.ts#L14-L15) routes requests through `@tauri-apps/plugin-http`, scoped strictly to `https://api-dev.pharmaz247.com/*` in [`src-tauri/capabilities/http-api.json`](../src-tauri/capabilities/http-api.json). Release CSP in [`src-tauri/tauri.conf.json`](../src-tauri/tauri.conf.json#L27-L34) allows no third-party network hosts.
4. **Automated coverage guard:** [`src/test/endpoint-coverage.test.ts`](../src/test/endpoint-coverage.test.ts) calls every API function and verifies exact 1:1 coverage of all **50** Internal Admin endpoints (`0` extra, `0` unused).

---

## Part 1 — Authentication

**Tag:** `Internal Admin Authentication` (3 endpoints)

| Method | Path | API Function | Caller / Lifecycle | Where Used |
|---|---|---|---|---|
| `POST` | [`/auth/platform/login`](../src/lib/http/endpoints.ts#L15) | [`auth/api.ts:13`](../src/features/auth/api.ts#L13) `authApi.login` (`auth: "none"`) | [`session.ts:36`](../src/features/auth/session.ts#L36) `signIn` | Login screen ([`login-form.tsx:43`](../src/features/auth/components/login-form.tsx#L43)) |
| `POST` | [`/auth/platform/refresh`](../src/lib/http/endpoints.ts#L16) | [`auth/api.ts:20`](../src/features/auth/api.ts#L20) `authApi.refresh` (`auth: "none"`) | [`session.ts:55`](../src/features/auth/session.ts#L55) `refreshSession`, [`session.ts:89`](../src/features/auth/session.ts#L89) `bootstrapSession` | Startup restore ([`session-bootstrap.tsx:17`](../src/features/auth/components/session-bootstrap.tsx#L17)), timer (`#L23`), and `401` retry ([`client.ts:143`](../src/lib/http/client.ts#L143)) |
| `GET` | [`/auth/platform/me`](../src/lib/http/endpoints.ts#L17) | [`auth/api.ts:26`](../src/features/auth/api.ts#L26) `authApi.me` | [`session.ts:41`](../src/features/auth/session.ts#L41) `signIn`, [`session.ts:92`](../src/features/auth/session.ts#L92) `bootstrapSession` | Loads signed-in admin profile after login/startup |

---

## Part 2 — Administration: Platform Admins

**Tag:** `Platform Admin Management` (1 endpoint — startup-seeded admins, read-only per live OpenAPI spec)  
**Route:** `/admins` (`Administration → Platform Admins`)

| Method | Path | API Function | Hook | Screen / Action |
|---|---|---|---|---|
| `GET` | [`/platform/admins`](../src/lib/http/endpoints.ts#L22) | [`admins/api.ts:11`](../src/features/admins/api.ts#L11) `adminsApi.list` | [`admins/hooks.ts:8`](../src/features/admins/hooks.ts#L8) `useAdmins` | Platform Admins table ([`admins-view.tsx:23`](../src/features/admins/components/admins-view.tsx#L23)), Overview active admin count ([`overview-view.tsx:88`](../src/features/overview/components/overview-view.tsx#L88)) |

---

## Part 3 — Administration: Audit Log

**Tag:** `Platform Administration` (2 endpoints)  
**Route:** `/audit-log` (`Administration → Audit Log`, plus direct link from Company detail pages)  
**Purpose:** Inspect immutable admin actions across tenant companies (`COMPANY_CREATED`, `COMPANY_UPDATED`, `COMPANY_ACTIVATED`, `COMPANY_DEACTIVATED`, `MODULES_UPDATED`) with company, action-type, and Asia/Dhaka date range filtering plus field-level `before → after` diffs.

| Method | Path | API Function | Hook | Screen / Action |
|---|---|---|---|---|
| `GET` | [`/platform/audit`](../src/lib/http/endpoints.ts#L39) | [`audit/api.ts:16`](../src/features/audit/api.ts#L16) `auditApi.list` | [`audit/hooks.ts:16`](../src/features/audit/hooks.ts#L16) `useAuditLogs` | Audit Log table & change diff modal ([`audit-log-view.tsx:29`](../src/features/audit/components/audit-log-view.tsx#L29)) |
| `GET` | [`/platform/audit/action-types`](../src/lib/http/endpoints.ts#L40) | [`audit/api.ts:34`](../src/features/audit/api.ts#L34) `auditApi.actionTypes` | [`audit/hooks.ts:8`](../src/features/audit/hooks.ts#L8) `useAuditActionTypes` | Action type filter dropdown ([`audit-log-view.tsx:30`](../src/features/audit/components/audit-log-view.tsx#L30)) |

---

## Part 4 — Tenants: Companies & Modules

**Tag:** `Platform Administration` (8 endpoints)  
**Routes:** `/companies`, `/companies/new`, `/companies/detail` (`Tenants → Companies`)

| Method | Path | API Function | Hook | Screen / Action |
|---|---|---|---|---|
| `GET` | [`/platform/companies`](../src/lib/http/endpoints.ts#L27) | [`companies/api.ts:28`](../src/features/companies/api.ts#L28) `companiesApi.list` | [`companies/hooks.ts:10`](../src/features/companies/hooks.ts#L10) `useCompanies` | Companies list ([`companies-list-view.tsx:35`](../src/features/companies/components/companies-list-view.tsx#L35)), Overview ([`overview-view.tsx:85-87`](../src/features/overview/components/overview-view.tsx#L85-L87)), POS Events company filter ([`company-select.tsx:34`](../src/features/companies/components/company-select.tsx#L34)), Notifications & Audit filters (`company-picker.tsx`, `company-select.tsx`) |
| `POST` | [`/platform/companies`](../src/lib/http/endpoints.ts#L27) | [`companies/api.ts:48`](../src/features/companies/api.ts#L48) `companiesApi.create` | [`companies/hooks.ts:35`](../src/features/companies/hooks.ts#L35) `useCreateCompany` | Onboard a company ([`onboard-company-view.tsx:72`](../src/features/companies/components/onboard-company-view.tsx#L72)) |
| `GET` | [`/platform/companies/{id}`](../src/lib/http/endpoints.ts#L28) | [`companies/api.ts:40`](../src/features/companies/api.ts#L40) `companiesApi.get` | [`companies/hooks.ts:19`](../src/features/companies/hooks.ts#L19) `useCompany` | Company detail ([`company-detail-view.tsx:43`](../src/features/companies/components/company-detail-view.tsx#L43)) |
| `PUT` | [`/platform/companies/{id}`](../src/lib/http/endpoints.ts#L28) | [`companies/api.ts:59`](../src/features/companies/api.ts#L59) `companiesApi.update` | [`companies/hooks.ts:49`](../src/features/companies/hooks.ts#L49) `useUpdateCompany` | Company detail → Edit (`company-edit-sheet.tsx:30`) |
| `PATCH` | [`/platform/companies/status`](../src/lib/http/endpoints.ts#L29) | [`companies/api.ts:64`](../src/features/companies/api.ts#L64) `companiesApi.setStatus` | [`companies/hooks.ts:61`](../src/features/companies/hooks.ts#L61) `useSetCompanyStatus` | Activate / Deactivate dialog ([`company-status-dialog.tsx:25`](../src/features/companies/components/company-status-dialog.tsx#L25)) |
| `GET` | [`/platform/companies/{id}/modules`](../src/lib/http/endpoints.ts#L30) | [`companies/api.ts:69`](../src/features/companies/api.ts#L69) `companiesApi.modules` | [`companies/hooks.ts:27`](../src/features/companies/hooks.ts#L27) `useCompanyModules` | Company detail → Module subscriptions ([`company-module-switches.tsx:21`](../src/features/companies/components/company-module-switches.tsx#L21)) |
| `PUT` | [`/platform/companies/{id}/modules`](../src/lib/http/endpoints.ts#L30) | [`companies/api.ts:74`](../src/features/companies/api.ts#L74) `companiesApi.updateModules` | [`companies/hooks.ts:78`](../src/features/companies/hooks.ts#L78) `useSwitchCompanyModule` | Company detail → module toggle ([`company-module-switches.tsx:22`](../src/features/companies/components/company-module-switches.tsx#L22)) |
| `GET` | [`/platform/modules`](../src/lib/http/endpoints.ts#L34) | [`modules/api.ts:10`](../src/features/modules/api.ts#L10) `modulesApi.catalog` | [`modules/hooks.ts:7`](../src/features/modules/hooks.ts#L7) `useModuleCatalog` | Onboarding modules ([`onboarding-sections.tsx:343`](../src/features/companies/components/onboarding-sections.tsx#L343), [`onboard-company-view.tsx:73`](../src/features/companies/components/onboard-company-view.tsx#L73)), Module switches ([`company-module-switches.tsx:20`](../src/features/companies/components/company-module-switches.tsx#L20)), Overview ([`overview-view.tsx:89`](../src/features/overview/components/overview-view.tsx#L89)) |

---

## Part 5 — Tenants: Doctors, Verification & Chambers

**Tags:** `Platform — Doctors`, `Platform — Doctor Onboarding`, `Platform — Doctor Verification` (5 endpoints)  
**Routes:** `/doctors`, `/doctors/new`, `/doctors/detail?id=`, `/doctors/chamber?id=` (`Operations → Doctor Verification` `/doctor-verification` is marked `Soon`)  
**Purpose:** Live server directory of platform doctors (`Tenants → Doctors`), doctor account onboarding (`multipart/form-data` with JSON `doctor` part + optional `photo`), BMDC verification/withdrawal (from Doctors row actions & Doctor detail), and independent chamber creation (verified, active doctors only). Note that locally created chambers are still merged from [`doctors-store.ts`](../src/features/doctors/doctors-store.ts) because no `GET /platform/doctors/{id}/chambers` endpoint exists in Swagger.

| Method | Path | API Function | Hook | Screen / Action |
|---|---|---|---|---|
| `GET` | [`/platform/doctors`](../src/lib/http/endpoints.ts#L66) | [`doctors/api.ts:25`](../src/features/doctors/api.ts#L25) `doctorsApi.list` | [`doctors/hooks.ts:11`](../src/features/doctors/hooks.ts#L11) `useDoctors`, [`#L24`](../src/features/doctors/hooks.ts#L24) `useDoctorById` | Doctors list ([`doctors-view.tsx:48`](../src/features/doctors/components/doctors-view.tsx#L48)), Doctor detail ([`doctor-detail-view.tsx:83`](../src/features/doctors/components/doctor-detail-view.tsx#L83)), Chamber target picker ([`create-chamber-view.tsx`](../src/features/doctors/components/create-chamber-view.tsx)) |
| `POST` | [`/platform/doctors`](../src/lib/http/endpoints.ts#L66) | [`doctors/api.ts:46`](../src/features/doctors/api.ts#L46) `doctorsApi.create` | [`doctors/hooks.ts:52`](../src/features/doctors/hooks.ts#L52) `useCreateDoctor` | Onboard doctor ([`onboard-doctor-view.tsx:87`](../src/features/doctors/components/onboard-doctor-view.tsx#L87)) |
| `PATCH` | [`/platform/doctors/{id}/verify`](../src/lib/http/endpoints.ts#L68) | [`doctors/api.ts:52`](../src/features/doctors/api.ts#L52) `doctorsApi.verify` | [`doctors/hooks.ts:69`](../src/features/doctors/hooks.ts#L69) `useVerifyDoctor` | Doctors list ([`doctors-view.tsx:55`](../src/features/doctors/components/doctors-view.tsx#L55)), Doctor detail ([`doctor-detail-view.tsx:84`](../src/features/doctors/components/doctor-detail-view.tsx#L84), `#L156`), Chamber quick-verify ([`chamber-form.tsx:58`](../src/features/doctors/components/chamber-form.tsx#L58)) |
| `PATCH` | [`/platform/doctors/{id}/unverify`](../src/lib/http/endpoints.ts#L69) | [`doctors/api.ts:57`](../src/features/doctors/api.ts#L57) `doctorsApi.unverify` | [`doctors/hooks.ts:83`](../src/features/doctors/hooks.ts#L83) `useUnverifyDoctor` | Doctors list ([`doctors-view.tsx:56`](../src/features/doctors/components/doctors-view.tsx#L56)), Doctor detail (`doctor-detail-view.tsx:157`) |
| `POST` | [`/platform/doctors/{id}/chambers`](../src/lib/http/endpoints.ts#L67) | [`doctors/api.ts:62`](../src/features/doctors/api.ts#L62) `doctorsApi.createChamber` | [`doctors/hooks.ts:97`](../src/features/doctors/hooks.ts#L97) `useCreateChamber` | Create independent chamber ([`chamber-form.tsx:57`](../src/features/doctors/components/chamber-form.tsx#L57)) |

---

## Part 6 — Master Data: Dosage Forms & Units

**Tag:** `Platform — Master Data Lookups` (8 endpoints)  
**Config:** [`resources.ts:20`](../src/features/master-data/resources.ts#L20) (dosage forms), [`resources.ts:49`](../src/features/master-data/resources.ts#L49) (units). Both set `supportsDetail: false`.

| Method | Path | API Function | Hook | Screen / Action |
|---|---|---|---|---|
| `GET` | [`/platform/master-data/dosage-forms`](../src/lib/http/endpoints.ts#L45)<br>[`/platform/master-data/units`](../src/lib/http/endpoints.ts#L46) | [`master-data/api.ts:17`](../src/features/master-data/api.ts#L17) `masterDataApi.list` | [`master-data/hooks.ts:13`](../src/features/master-data/hooks.ts#L13) `useMasterList` | Dosage Forms / Units table ([`master-data-view.tsx:44`](../src/features/master-data/components/master-data-view.tsx#L44)) |
| `POST` | Same collection paths | [`master-data/api.ts:45`](../src/features/master-data/api.ts#L45) `masterDataApi.create` | [`master-data/hooks.ts:41`](../src/features/master-data/hooks.ts#L41) `useMasterMutations` | Add sheet ([`master-item-sheet.tsx:72`](../src/features/master-data/components/master-item-sheet.tsx#L72)) |
| `PUT` | [`…/{code}`](../src/lib/http/endpoints.ts#L51) | [`master-data/api.ts:50`](../src/features/master-data/api.ts#L50), [`#L56`](../src/features/master-data/api.ts#L56) `setStatus` (`{ isActive }`) | [`master-data/hooks.ts:48`](../src/features/master-data/hooks.ts#L48), `#L58` | Edit sheet; Active switch (`master-data-view.tsx:45`) |
| `DELETE` | [`…/{code}`](../src/lib/http/endpoints.ts#L51) | [`master-data/api.ts:64`](../src/features/master-data/api.ts#L64) `masterDataApi.remove` | [`master-data/hooks.ts:77`](../src/features/master-data/hooks.ts#L77) | Row menu → Delete (`master-data-view.tsx:45`) |

---

## Part 7 — Master Data: Manufacturers

**Tag:** `Platform — Manufacturers` (7 endpoints)  
**Config:** [`resources.ts:96`](../src/features/master-data/resources.ts#L96); typeahead path [`resources.ts:100`](../src/features/master-data/resources.ts#L100).

| Method | Path | API Function | Hook | Screen / Action |
|---|---|---|---|---|
| `GET` | [`/platform/master-data/manufacturers`](../src/lib/http/endpoints.ts#L47) | [`master-data/api.ts:17`](../src/features/master-data/api.ts#L17) | [`master-data/hooks.ts:13`](../src/features/master-data/hooks.ts#L13) | Manufacturers table (`master-data-view.tsx:44`) |
| `GET` | [`…/manufacturers/search`](../src/lib/http/endpoints.ts#L48) | [`master-data/api.ts:36`](../src/features/master-data/api.ts#L36) | [`master-data/hooks.ts:32`](../src/features/master-data/hooks.ts#L32) | Quick find (`master-quick-find.tsx:24`) |
| `GET` | [`…/manufacturers/{id}`](../src/lib/http/endpoints.ts#L51) | [`master-data/api.ts:28`](../src/features/master-data/api.ts#L28) | [`master-data/hooks.ts:23`](../src/features/master-data/hooks.ts#L23) | Edit sheet (`master-item-sheet.tsx:51`) |
| `POST` | [`/platform/master-data/manufacturers`](../src/lib/http/endpoints.ts#L47) | [`master-data/api.ts:45`](../src/features/master-data/api.ts#L45) | [`master-data/hooks.ts:48`](../src/features/master-data/hooks.ts#L48) | Add sheet (`master-item-sheet.tsx:72`) |
| `PUT` | [`…/manufacturers/{id}`](../src/lib/http/endpoints.ts#L51) | [`master-data/api.ts:50`](../src/features/master-data/api.ts#L50) | [`master-data/hooks.ts:48`](../src/features/master-data/hooks.ts#L48) | Edit sheet (`master-item-sheet.tsx:72`) |
| `PATCH` | [`…/manufacturers/{id}/status`](../src/lib/http/endpoints.ts#L53) | [`master-data/api.ts:58`](../src/features/master-data/api.ts#L58) | [`master-data/hooks.ts:58`](../src/features/master-data/hooks.ts#L58) | Active switch (`master-data-view.tsx:45`) |
| `DELETE` | [`…/manufacturers/{id}`](../src/lib/http/endpoints.ts#L51) | [`master-data/api.ts:64`](../src/features/master-data/api.ts#L64) | [`master-data/hooks.ts:77`](../src/features/master-data/hooks.ts#L77) | Delete (`master-data-view.tsx:45`) |

---

## Part 8 — Master Data: Lab Tests

**Tag:** `Platform — Lab Tests` (6 endpoints)  
**Config:** [`resources.ts:138`](../src/features/master-data/resources.ts#L138).

| Method | Path | API Function | Hook | Screen / Action |
|---|---|---|---|---|
| `GET` | [`/platform/master-data/lab-tests`](../src/lib/http/endpoints.ts#L49) | [`master-data/api.ts:17`](../src/features/master-data/api.ts#L17) | [`master-data/hooks.ts:13`](../src/features/master-data/hooks.ts#L13) | Lab Tests table (`master-data-view.tsx:44`) |
| `GET` | [`…/lab-tests/{id}`](../src/lib/http/endpoints.ts#L51) | [`master-data/api.ts:28`](../src/features/master-data/api.ts#L28) | [`master-data/hooks.ts:23`](../src/features/master-data/hooks.ts#L23) | Edit sheet (`master-item-sheet.tsx:51`) |
| `POST` | [`/platform/master-data/lab-tests`](../src/lib/http/endpoints.ts#L49) | [`master-data/api.ts:45`](../src/features/master-data/api.ts#L45) | [`master-data/hooks.ts:48`](../src/features/master-data/hooks.ts#L48) | Add sheet (`master-item-sheet.tsx:72`) |
| `PUT` | [`…/lab-tests/{id}`](../src/lib/http/endpoints.ts#L51) | [`master-data/api.ts:50`](../src/features/master-data/api.ts#L50) | [`master-data/hooks.ts:48`](../src/features/master-data/hooks.ts#L48) | Edit sheet (`master-item-sheet.tsx:72`) |
| `PATCH` | [`…/lab-tests/{id}/status`](../src/lib/http/endpoints.ts#L53) | [`master-data/api.ts:58`](../src/features/master-data/api.ts#L58) | [`master-data/hooks.ts:58`](../src/features/master-data/hooks.ts#L58) | Active switch (`master-data-view.tsx:45`) |
| `DELETE` | [`…/lab-tests/{id}`](../src/lib/http/endpoints.ts#L51) | [`master-data/api.ts:64`](../src/features/master-data/api.ts#L64) | [`master-data/hooks.ts:77`](../src/features/master-data/hooks.ts#L77) | Retire (`master-data-view.tsx:45`) |

---

## Part 9 — Master Data: BD Geography

**Tag:** `Platform — BD Geography` (3 endpoints)

| Method | Path | API Function | Hook | Screen / Action |
|---|---|---|---|---|
| `GET` | [`/platform/master-data/bd/divisions`](../src/lib/http/endpoints.ts#L58) | [`geography/api.ts:12`](../src/features/geography/api.ts#L12) | [`geography/hooks.ts:10`](../src/features/geography/hooks.ts#L10) `useDivisions` | BD Geography ([`geography-browser.tsx:110`](../src/features/geography/components/geography-browser.tsx#L110)), cascading selects ([`geo-cascade-fields.tsx:29`](../src/features/geography/components/geo-cascade-fields.tsx#L29)), Company detail address via [`useGeoNames`](../src/features/geography/hooks.ts#L28) ([`company-detail-cards.tsx:47`](../src/features/companies/components/company-detail-cards.tsx#L47)) |
| `GET` | [`…/bd/divisions/{divisionId}/districts`](../src/lib/http/endpoints.ts#L59) | [`geography/api.ts:14`](../src/features/geography/api.ts#L14) | [`geography/hooks.ts:18`](../src/features/geography/hooks.ts#L18) `useDistricts` | Same consumers (`geography-browser.tsx:111`, `geo-cascade-fields.tsx:30`) |
| `GET` | [`…/districts/{districtId}/cities`](../src/lib/http/endpoints.ts#L60) | [`geography/api.ts:16`](../src/features/geography/api.ts#L16) | [`geography/hooks.ts:43`](../src/features/geography/hooks.ts#L43) `useCities` | Same consumers (`geography-browser.tsx:112`, `geo-cascade-fields.tsx:31`) |

---

## Part 10 — Operations: POS Offline Events

**Tag:** `Platform — POS Offline Events` (2 endpoints)

| Method | Path | API Function | Hook | Screen / Action |
|---|---|---|---|---|
| `GET` | [`/platform/pos/offline-events`](../src/lib/http/endpoints.ts#L74) | [`pos-events/api.ts:24`](../src/features/pos-events/api.ts#L24) `posEventsApi.list` | [`pos-events/hooks.ts:7`](../src/features/pos-events/hooks.ts#L7) `usePosEvents` | POS Events table ([`pos-events-view.tsx:24`](../src/features/pos-events/components/pos-events-view.tsx#L24)) |
| `GET` | [`/platform/pos/offline-events/{id}`](../src/lib/http/endpoints.ts#L75) | [`pos-events/api.ts:48`](../src/features/pos-events/api.ts#L48) `posEventsApi.get` | [`pos-events/hooks.ts:18`](../src/features/pos-events/hooks.ts#L18) `usePosEvent` | Event JSON detail dialog ([`event-detail-dialog.tsx:42`](../src/features/pos-events/components/event-detail-dialog.tsx#L42)) |

---

## Part 11 — Operations: Notifications

**Tag:** `Notifications (Internal)` (1 endpoint)

| Method | Path | API Function | Caller / Mutation | Screen / Action |
|---|---|---|---|---|
| `POST` | [`/platform/notifications`](../src/lib/http/endpoints.ts#L80) | [`notifications/api.ts:21`](../src/features/notifications/api.ts#L21) `notificationsApi.broadcast` | `useMutation` ([`notifications-view.tsx:83-84`](../src/features/notifications/components/notifications-view.tsx#L83-L84)) | Notifications → Send ([`notifications-view.tsx`](../src/features/notifications/components/notifications-view.tsx)) |

---

## Part 12 — Offline Helpers & Tauri Sandbox

- **Google Maps URL & Coordinate Parser ([`location-picker.tsx:15`](../src/components/forms/location-picker.tsx#L15), [`coordinates.ts`](../src/lib/geo/coordinates.ts)):** Extracts `lat, lng` locally from pasted Google Maps links or coordinate text (`0` network requests). An optional plain anchor opens Google Maps externally in the user's browser only if clicked.
- **Bundled fonts (Geist):** Downloaded at build time by `next/font` inside `out/_next/static/media`; zero runtime external font requests.
- **Tauri CSP & Network Capabilities ([`src-tauri/tauri.conf.json`](../src-tauri/tauri.conf.json#L27-L34)):** Strictly `'self'` + IPC + configured PharmaZ247 backend API host in [`capabilities/http-api.json`](../src-tauri/capabilities/http-api.json).
- **Dev fallback base URL (`http://localhost:4010`):** [`env.ts:14`](../src/config/env.ts#L14) used only when `NEXT_PUBLIC_API_BASE_URL` is unset.

---

## Recent Implementation Updates (2026-11-26)

1. **Removed deprecated Admin write APIs:** Removed `POST /platform/admins` and `PATCH /platform/admins/{id}/deactivate` across [`endpoints.ts`](../src/lib/http/endpoints.ts), [`src/features/admins/`](../src/features/admins), [`admins-view.tsx`](../src/features/admins/components/admins-view.tsx), deleted `create-admin-dialog.tsx`, and synced mocks/tests to Swagger (`Startup seeder only`, read-only `GET /platform/admins`).
2. **Removed unlisted external OpenStreetMap calls:** Removed `place-search.ts` (`nominatim.openstreetmap.org`), Leaflet tile fetching (`tile.openstreetmap.org`), and external CSP hosts from [`tauri.conf.json`](../src-tauri/tauri.conf.json); replaced [`location-picker.tsx`](../src/components/forms/location-picker.tsx) with offline coordinate & Google Maps URL parsing.
3. **Implemented 3 new Swagger APIs (`GET /platform/doctors`, `GET /platform/audit`, `GET /platform/audit/action-types`):**
   - Connected **Tenants → Doctors** (`/doctors`, with Companies-style header), Doctor detail & Chamber target picker to live `GET /platform/doctors`; kept **Operations → Doctor Verification** (`/doctor-verification`) as a `Soon` placeholder.
   - Built **Administration → Audit Log** (`/audit-log`, [`src/features/audit/`](../src/features/audit)) with dynamic action-type filtering, BD date range, sort options, field-level change diff modal, and deep-link from Company Detail pages.


---

## Completed updates (2026-12-03) — Platform Medicine Master (`50` total endpoints)

Implemented **Platform — Medicine Master** strictly with its **4 `GET`/`PUT` endpoints** (no `POST`, `PATCH`, or `DELETE`):

| Method & Path | API client (`src/features/medicines/api.ts`) | Hook (`src/features/medicines/hooks.ts`) | Screens & Components |
|---|---|---|---|
| `GET /api/v1/platform/master-data/medicines` | `medicinesApi.list` | `useMedicines` | **Tenants → Medicine** (`src/app/(console)/medicines/page.tsx` → `MedicinesView`) |
| `GET /api/v1/platform/master-data/medicines/{id}` | `medicinesApi.get` | `useMedicine` | **Medicine Detail** (`src/app/(console)/medicines/detail/page.tsx` → `MedicineDetailView`) & pre-fill in `MedicineEditSheet` |
| `PUT /api/v1/platform/master-data/medicines/{id}` | `medicinesApi.update` | `useUpdateMedicine` | `MedicineEditSheet` — opened inline on `/medicines` rows (same-page edit) AND from `/medicines/detail` header |
| `GET /api/v1/platform/master-data/medicines/{id}/history` | `medicinesApi.history` | `useMedicineHistory` | Paginated **Change history** section + `MedicineHistoryDetailDialog` inside `MedicineDetailView` (`/medicines/detail?id=…`); standalone `Medicine History` menu removed |
