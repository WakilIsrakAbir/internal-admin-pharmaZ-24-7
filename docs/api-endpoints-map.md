# API Endpoints & Folder Map

Central endpoint definitions: [`src/lib/http/endpoints.ts`](../src/lib/http/endpoints.ts) · HTTP client: [`src/lib/http/client.ts`](../src/lib/http/client.ts)  
Total used: **50** PharmaZ247 Internal Admin endpoints (`100%` matching `/api-docs/internal-admin`) · **0** extra backend endpoints · **0** external network hosts.

---

## Internal Admin Authentication (`Internal Admin Authentication`)

Admin sign-in, token rotation, and profile check.

| Method | Path | Summary |
|---|---|---|
| `POST` | `/api/v1/auth/platform/login` | Internal admin login |
| `POST` | `/api/v1/auth/platform/refresh` | Refresh platform access token |
| `GET` | `/api/v1/auth/platform/me` | Get authenticated platform admin profile |

**Folder:** [`src/features/auth/`](../src/features/auth) · [`src/providers/`](../src/providers) · [`src/lib/http/`](../src/lib/http) · [`src/app/(auth)/login/`](../src/app/%28auth%29/login)

---

## Platform Admin Management (`Platform Admin Management`)

List startup-seeded internal system administrators (read-only). Requires platform JWT.

| Method | Path | Summary |
|---|---|---|
| `GET` | `/api/v1/platform/admins` | List all platform admins |

**Folder:** [`src/features/admins/`](../src/features/admins) · [`src/features/overview/`](../src/features/overview) · [`src/app/(console)/admins/`](../src/app/%28console%29/admins) · [`src/app/(console)/overview/`](../src/app/%28console%29/overview)

---

## Platform Administration — Companies, Modules & Audit (`Platform Administration`)

Tenant company onboarding, profile edits, status toggling, module subscriptions, and immutable platform audit logs. Requires platform JWT.

| Method | Path | Summary |
|---|---|---|
| `GET` | `/api/v1/platform/companies` | List all companies |
| `POST` | `/api/v1/platform/companies` | Onboard a new company (tenant) |
| `GET` | `/api/v1/platform/companies/{id}` | Get a single company |
| `PUT` | `/api/v1/platform/companies/{id}` | Update company information |
| `PATCH` | `/api/v1/platform/companies/status` | Activate or deactivate companies |
| `GET` | `/api/v1/platform/companies/{id}/modules` | Get company's subscribed modules |
| `PUT` | `/api/v1/platform/companies/{id}/modules` | Replace company module subscriptions |
| `GET` | `/api/v1/platform/modules` | List subscribable platform modules |
| `GET` | `/api/v1/platform/audit` | List platform audit log |
| `GET` | `/api/v1/platform/audit/action-types` | List platform audit action types |

**Folder:** [`src/features/companies/`](../src/features/companies) · [`src/features/modules/`](../src/features/modules) · [`src/features/audit/`](../src/features/audit) · [`src/features/overview/`](../src/features/overview) · [`src/app/(console)/companies/`](../src/app/%28console%29/companies) · [`src/app/(console)/audit-log/`](../src/app/%28console%29/audit-log) · [`src/app/(console)/overview/`](../src/app/%28console%29/overview)

---

## Doctors, Onboarding & Verification (`Platform — Doctors`, `Doctor Onboarding`, `Doctor Verification`)

List platform doctors, create doctor accounts, verify/unverify BMDC registrations, and create independent chambers. Requires platform JWT.

| Method | Path | Summary |
|---|---|---|
| `GET` | `/api/v1/platform/doctors` | List all doctors on the platform |
| `POST` | `/api/v1/platform/doctors` | Create a doctor — unverified (`multipart/form-data`) |
| `POST` | `/api/v1/platform/doctors/{id}/chambers` | Create the doctor's independent chamber (verified doctors) |
| `PATCH` | `/api/v1/platform/doctors/{id}/verify` | Verify a doctor's BMDC registration |
| `PATCH` | `/api/v1/platform/doctors/{id}/unverify` | Withdraw a doctor's BMDC verification |

**Folder:** [`src/features/doctors/`](../src/features/doctors) · [`src/app/(console)/doctors/`](../src/app/%28console%29/doctors) · [`src/app/(console)/doctor-verification/`](../src/app/%28console%29/doctor-verification) (`Soon`)

---

## Master Data Lookups (`Platform — Master Data Lookups`)

CRUD for global dosage-form and unit reference lists. Requires platform JWT.

| Method | Path | Summary |
|---|---|---|
| `GET` | `/api/v1/platform/master-data/dosage-forms` | List dosage forms |
| `POST` | `/api/v1/platform/master-data/dosage-forms` | Create dosage form |
| `PUT` | `/api/v1/platform/master-data/dosage-forms/{code}` | Update dosage form |
| `DELETE` | `/api/v1/platform/master-data/dosage-forms/{code}` | Soft-delete dosage form |
| `GET` | `/api/v1/platform/master-data/units` | List units of measure |
| `POST` | `/api/v1/platform/master-data/units` | Create unit of measure |
| `PUT` | `/api/v1/platform/master-data/units/{code}` | Update unit of measure |
| `DELETE` | `/api/v1/platform/master-data/units/{code}` | Soft-delete unit of measure |

**Folder:** [`src/features/master-data/`](../src/features/master-data) · [`src/app/(console)/master-data/dosage-forms/`](../src/app/%28console%29/master-data/dosage-forms) · [`src/app/(console)/master-data/units/`](../src/app/%28console%29/master-data/units)

---

## Master Data — Manufacturers (`Platform — Manufacturers`)

CRUD and typeahead search for pharmaceutical manufacturers. Requires platform JWT.

| Method | Path | Summary |
|---|---|---|
| `GET` | `/api/v1/platform/master-data/manufacturers` | List manufacturers |
| `GET` | `/api/v1/platform/master-data/manufacturers/search` | Quick-find search |
| `GET` | `/api/v1/platform/master-data/manufacturers/{id}` | Get manufacturer detail |
| `POST` | `/api/v1/platform/master-data/manufacturers` | Create manufacturer |
| `PUT` | `/api/v1/platform/master-data/manufacturers/{id}` | Update manufacturer |
| `PATCH` | `/api/v1/platform/master-data/manufacturers/{id}/status` | Toggle active status |
| `DELETE` | `/api/v1/platform/master-data/manufacturers/{id}` | Delete manufacturer |

**Folder:** [`src/features/master-data/`](../src/features/master-data) · [`src/app/(console)/master-data/manufacturers/`](../src/app/%28console%29/master-data/manufacturers)

---

## Master Data — Lab Tests (`Platform — Lab Tests`)

CRUD and status management for diagnostic lab tests. Requires platform JWT.

| Method | Path | Summary |
|---|---|---|
| `GET` | `/api/v1/platform/master-data/lab-tests` | List lab tests |
| `GET` | `/api/v1/platform/master-data/lab-tests/{id}` | Get lab test detail |
| `POST` | `/api/v1/platform/master-data/lab-tests` | Create lab test |
| `PUT` | `/api/v1/platform/master-data/lab-tests/{id}` | Update lab test |
| `PATCH` | `/api/v1/platform/master-data/lab-tests/{id}/status` | Toggle active status |
| `DELETE` | `/api/v1/platform/master-data/lab-tests/{id}` | Retire lab test |

**Folder:** [`src/features/master-data/`](../src/features/master-data) · [`src/app/(console)/master-data/lab-tests/`](../src/app/%28console%29/master-data/lab-tests)

---

## Master Data — BD Geography (`Platform — BD Geography`)

Read-only cascading Bangladesh divisions, districts, and cities. Requires platform JWT.

| Method | Path | Summary |
|---|---|---|
| `GET` | `/api/v1/platform/master-data/bd/divisions` | List BD divisions |
| `GET` | `/api/v1/platform/master-data/bd/divisions/{divisionId}/districts` | List districts under a BD division |
| `GET` | `/api/v1/platform/master-data/bd/divisions/{divisionId}/districts/{districtId}/cities` | List cities / upazilas under a BD district |

**Folder:** [`src/features/geography/`](../src/features/geography) · [`src/features/companies/`](../src/features/companies) · [`src/features/doctors/`](../src/features/doctors) · [`src/app/(console)/master-data/geography/`](../src/app/%28console%29/master-data/geography)

---

## POS Offline Events (`Platform — POS Offline Events`)

Internal-admin read access to the POS offline event queue. Requires platform JWT.

| Method | Path | Summary |
|---|---|---|
| `GET` | `/api/v1/platform/pos/offline-events` | List POS offline events |
| `GET` | `/api/v1/platform/pos/offline-events/{id}` | Get one POS offline event with its payload |

**Folder:** [`src/features/pos-events/`](../src/features/pos-events) · [`src/app/(console)/pos-events/`](../src/app/%28console%29/pos-events)

---

## Notifications (`Notifications (Internal)`)

Create notifications in the tenant inbox. Requires platform JWT.

| Method | Path | Summary |
|---|---|---|
| `POST` | `/api/v1/platform/notifications` | Create a notification (1 company per call) |

**Folder:** [`src/features/notifications/`](../src/features/notifications) · [`src/app/(console)/notifications/`](../src/app/%28console%29/notifications)

---

## Offline Location Coordinates

- **Offline location coordinates:** Pasted Google Maps links and `lat, lng` coordinates are parsed strictly offline (`parseCoordinates`) with zero external map or search API calls — [`src/components/forms/`](../src/components/forms) · [`src/lib/geo/`](../src/lib/geo)


### Platform — Medicine Master (`GET` & `PUT` only · 4 endpoints)

| Method | Path | Feature module / screen |
|---|---|---|
| `GET` | `/api/v1/platform/master-data/medicines` | `src/features/medicines` · **Tenants → Medicine** (`/medicines`) |
| `GET` | `/api/v1/platform/master-data/medicines/{id}` | `src/features/medicines` · **Medicine Detail** (`/medicines/detail?id=…`) & inline edit pre-fill |
| `PUT` | `/api/v1/platform/master-data/medicines/{id}` | `src/features/medicines` · Shared `MedicineEditSheet` (opened inline from list row or from detail page) |
| `GET` | `/api/v1/platform/master-data/medicines/{id}/history` | `src/features/medicines` · **Medicine Detail** (`/medicines/detail?id=…`) integrated paginated **Change history** section + diff modal |
