# PharmaZ247 Internal Admin — Desktop App Build Plan

| | |
|---|---|
| **Status** | Approved and implemented (frontend complete and verified; Rust side written, compile pending: see §0) |
| **Date** | 2026-11-10 |
| **Based on** | [internal_admin_desktop_app_plan.md](internal_admin_desktop_app_plan.md) |
| **Stack** | Tauri 2 (Rust) · Next.js 16 static export · React 19 · Tailwind 4 · shadcn/ui · TanStack Query |
| **API rule** | The app calls **only** the endpoints listed in the original plan. Nothing else. |

---

## 0. Implementation status (2026-11-10)

| Phase | State | Evidence |
|---|---|---|
| 0: Setup | Done, except compiling Rust | npm and Cargo dependencies installed, Tauri initialised, plugins wired, icons generated |
| 1: Foundation | Done | Shell, theming, HTTP layer, single-flight refresh, session, secure-store commands |
| 2: Companies and Modules | Done | List, bulk status, single-page onboarding, profile edit, modules tab, catalog |
| 3: Master Data | Done | Manufacturers, lab tests, dosage forms, units (configuration-driven), BD Geography browser |
| 4: Admin and Operations | Done | Platform admins, doctor verification, notifications |
| 5: Polish and release | Done, except the release build | Overview, shortcuts, preferences, error boundary, offline banner, README (the Ctrl+K command menu was later removed) |

**Verified:** `next build` static export (17 routes), TypeScript, ESLint, 59 Vitest tests (including a full API flow over HTTP against `scripts/mock-api.mjs`), and a scripted click-through of every screen in Edge with zero console errors, in light and dark themes.

**Desktop build on this PC:**
1. **Windows SDK: installed** (10.0.26100, 2026-11-10). Rust now finds the MSVC linker.
2. **Smart App Control: turned Off by the owner** (2026-11-10). It had been blocking every build script Cargo compiles.
3. **Rust side verified:** `cargo check`, `cargo clippy -D warnings` and `cargo fmt --check` all pass.
4. **`npm run tauri:dev` verified in the real Tauri window**, driven through WebView2 remote debugging:
   - sign-in and data loading go through the Rust HTTP plugin;
   - the refresh token is written to Windows Credential Manager (`refresh_token.com.pharmaz247.admin`);
   - the session is restored from the vault after a reload;
   - sign-out deletes the credential;
   - the webview logged no errors.

5. **`npm run tauri:build` verified.** It produced `PharmaZ247 Admin_0.1.0_x64_en-US.msi` (3.9 MB) and `PharmaZ247 Admin_0.1.0_x64-setup.exe` (3.1 MB). The same desktop check passed 10/10 on the release binary with zero webview errors. That confirms the release CSP, static page resolution on reload, the Rust HTTP plugin and the Credential Manager commands. This test build pointed at the local mock API. Rebuild with the real `NEXT_PUBLIC_API_BASE_URL` before distributing.

6. **Connected to the real API** (`https://api-dev.pharmaz247.com`, 2026-11-10). Request and response DTOs, the `ApiResponse` envelope (`payload`/`page`), the error format and the authentication for each endpoint now come from the backend's OpenAPI spec (`/api-docs`) instead of assumptions; see [docs/api-contract.md](docs/api-contract.md). Companies and modules originally needed the server's `PLATFORM_API_KEY`, which admins entered in Preferences (stored in Windows Credential Manager). **Update (2026-11-25):** The backend removed `PLATFORM_API_KEY` / `ApiKey` auth and switched all `/api/v1/platform/**` endpoints to Bearer JWT; the frontend, mock API, tests and Rust vault key were updated to match ([docs/api-usage.md](docs/api-usage.md#completed-updates-2026-11-25)). In the release build, a made-up login reached the real server and got its 401 back, shown in the app as "Incorrect email or password".

7. **Requested changes (2026-11-10):**
   - The backend now generates the tenant code during onboarding.
   - New **Operations → POS Events** screen on `GET /platform/pos/offline-events` and `/{id}`, with filters, BD-time display and a payload JSON viewer.
   - **Doctor Verification** (`/doctor-verification`) and **Module Catalog** (`/modules`) show "Coming soon" with a back button until list/detail endpoints exist.
   - **Tenants → Doctors** (added 2026-11-25, right below **Companies**): implements `POST /platform/doctors` (`multipart/form-data`), `PATCH /platform/doctors/{id}/verify` & `/unverify`, and `POST /platform/doctors/{id}/chambers` (for verified doctors only) using a Companies-style list, sticky-checklist onboarding form, two-column detail page, and independent chamber creation form with BD geography, OpenStreetMap pin, fees, and availability sessions.
   - **Tenants → Medicine** (added 2026-12-03, consolidated with inline detail history): implements the **4 Platform — Medicine Master** endpoints (**`GET` & `PUT` only**; no `POST`, `PATCH`, or `DELETE`):
     - `GET /platform/master-data/medicines` — paginated national catalogue with `q`, `dosageForm`, `manufacturer`, `isActive` filters and sorting (default `sort` omitted on initial load / search to match the server's default order; explicit sorts use `property:direction`);
     - `GET /platform/master-data/medicines/{id}` — full medicine details (including reference MRP/strip/pack prices and `coldChainRequired`);
     - `PUT /platform/master-data/medicines/{id}` — full replacement edit of all master fields (handles EAN-13 `barcode`, `controlled` CD flag, `active` toggle, reference MRP propagation returning `changed` + `change`, and `400`/`404`/`409` server validation errors);
     - `GET /platform/master-data/medicines/{id}/history` — paginated platform-admin change history (`changedBy`, `changedByName`, `changedAt`, `productsRepriced`, and field-level `before`/`after` diffs).
     - **Current UX layout:**
       1. Sidebar menu **`Medicine`** (`/medicines`) under **`TENANTS`**, with inline same-page **`Edit`** button on every table row (`MedicineEditSheet`, staying on `/medicines`) plus direct **`Details`** / row-click navigation to **`/medicines/detail?id=...`**.
       2. **`/medicines/detail?id=...`** renders full catalogue, regulatory, pricing, and timestamp cards, an **`Edit medicine`** action sharing `MedicineEditSheet`, and the full paginated **Change history** log right inside the details page (`changedByName`, admin UUID, BD timestamp + relative time, `productsRepriced`, and clickable before/after field-diff dialog). *(A separate `Medicine History` sidebar menu under `ADMINISTRATION` was removed at owner request because change history is accessed directly on the Medicine Details page.)*
   - A postbuild step works around a Next.js 16.4 static-export prefetch-file naming mismatch.
   - **Company page redesigned** (2026-11-11) after the web admin's company page, keeping only what it shows: profile, main branch, super admin, provisioning timeline (facts the API returns only; there is no audit-log endpoint), tenant status and switches for the 13 platform modules. Removed: the Profile/Modules tabs, the separate DGDA card (now one line in Main branch), module keys and categories, the save-bar for modules. "Paid add-ons" were left out: no endpoint for them exists.
   - **Pinned list headers, no command menu** (2026-11-11): on list pages the title, actions and search/filter row stay pinned while a long list scrolls. The "Search or jump to…" command menu (Ctrl+K) was removed at the owner's request; `cmdk` stays for the company and manufacturer pickers.
   - **Paging fix for unpaged lists** (2026-11-11): on the real API, units, dosage forms and admins came back whole inside the `page`/`count` envelope, so they were shown unpaged (and unsearchable). They are now paged, searched and filtered in the app; the mock returns the same shape (21 units, 15 admins) and tests cover it.
   - **Lists fit the screen**: page size "Auto" (default) measures the space under the table; window minimum lowered to 800×600; sidebar collapses to icons below 1024px and to a drawer below 768px; pages with Back keep a pinned header.
   - **Onboarding is now one page** instead of the six-step stepper. Its fields follow the web admin's onboarding form: TIN, licence type, division/district/city and the super admin email are required; there is no confirm-password field; there is a password generator and an auto branch code. The branch location is set on an OpenStreetMap map by search, Google Maps link, click, drag or coordinates. The release CSP allows only `tile.openstreetmap.org` (images) and `nominatim.openstreetmap.org` (search) besides the app itself.

**Distribution note:** PCs that keep Smart App Control **On** block **unsigned** apps. Installers for other admins should be **code-signed**, for example with Azure Trusted Signing or an OV/EV certificate.

**Changes from this plan made during implementation:**

| Planned | Built | Why |
|---|---|---|
| `@tanstack/react-table` | Own typed `DataTable` | Version 9 has a new API, and the API already does paging, search and filtering. |
| Turbopack (Next default) | `--webpack` in scripts; Tailwind through `@tailwindcss/postcss` | Turbopack needs the native SWC binary that Smart App Control blocks. Webpack runs on the WASM fallback. |
| `keyring` 3 | `keyring` 4 (`v1` API) | The current release, with the same `Entry` API. |
| No mock | `scripts/mock-api.mjs` and `.env.development` pointing at it | No backend URL or DTOs yet. The mock documents the assumed contract ([docs/api-contract.md](docs/api-contract.md)). |
| `src/stores/` not listed | `stores/preferences-store.ts`, `stores/ui-store.ts` | Persisted UI preferences and command-menu state. |
| HTTP scope edited by hand | Generated from `NEXT_PUBLIC_API_BASE_URL` (`scripts/sync-http-scope.mjs`) | One source of truth for the allowed API host. |

**Current module count:** `50` official API endpoints (including **Platform — Medicine Master** added **2026-12-03**), built as a Tauri 2 + Next.js static export desktop app.

**Endpoint list confirmed (2026-11-10) + Medicine Master confirmed (2026-12-03).** The backend team originally supplied 41 methods and paths; Doctors (`4`), Audit Log (`2`), POS Offline Events (`2`), and Platform Medicine Master (`4`) bring the active verified surface to 50 endpoints (including `4` previously unpaged lookups). Aligning with the master-data list changed four things:
- dosage forms and units are keyed by `{code}`;
- manufacturers use `GET /search`;
- manufacturers and lab tests gained `GET /{id}` (used before editing) and `DELETE /{id}`;
- the cities path is `/bd/divisions/{divisionId}/districts/{districtId}/cities`.

`src/test/endpoint-coverage.test.ts` checks that the app calls every listed endpoint and nothing else.

Open questions from §13 still apply to request and response **bodies**. Every assumed DTO field is marked `ASSUMED` in code and listed in [docs/api-contract.md](docs/api-contract.md).

---

## 1. Summary

We will build a Windows desktop app (installer: `.msi` and `setup.exe`) that internal admins use to manage tenant companies, their modules, master data, platform admins, doctor verification and broadcast notifications. The UI is a Next.js app exported to static files and loaded in a Tauri window. All API calls go through Tauri's Rust HTTP client, so the backend needs **no CORS changes** and the admin panel is never hosted on the public web.

Key decisions (details in §3):

1. HTTP goes through `@tauri-apps/plugin-http` (Rust), not Axios in the webview.
2. The access token lives only in memory. The refresh token is kept in the **Windows Credential Manager**, not in a plain JSON file or localStorage.
3. Detail pages use query strings (`/companies/detail?id=42`) because static export can't prerender unknown IDs.
4. A collapsible **left sidebar** replaces the top bar, and *Audit Log* and *Event* are left out because no API was given for them.

---

## 2. Environment check (this PC)

| Requirement | Found | Status |
|---|---|---|
| Rust toolchain | rustc 1.99.1, `stable-x86_64-pc-windows-msvc` | Ready |
| C++ build tools (MSVC) | Visual Studio 18 Community, VC tools | Ready |
| WebView2 runtime | 157.0.4341.42 | Ready |
| Node.js / npm | 24.21.0 / 11.19.0 | Ready |
| Next.js / React / Tailwind | 16.4.6 / 19.3.0 / 4.3.3 (already in `package.json`) | Ready |
| Tauri CLI, plugins, UI libraries | — | **Install in Phase 0** |
| WiX / NSIS (installers) | — | Downloaded automatically by the Tauri bundler on first build |

No system-level installs are needed, only project dependencies (§8).

---

## 3. Changes from the original plan

| Topic | Original plan | This plan | Why |
|---|---|---|---|
| React | 18 | 19.3 (already installed) | The scaffold is already on React 19. |
| Tailwind | v3 + PostCSS + autoprefixer | v4.3 via `@tailwindcss/turbopack` (already configured) | v4 needs no autoprefixer; it's already wired up. |
| HTTP client | Axios in the webview | Small typed `fetch` wrapper on top of `@tauri-apps/plugin-http` | Requests leave from Rust, so there's no CORS. The host allowlist is enforced by Tauri. Axios would add nothing. |
| Rust HTTP | `reqwest 0.11` + `tokio` | Not needed | The HTTP plugin already wraps reqwest. Less custom Rust to maintain. |
| Token storage | Plugin Store or localStorage | Access token in memory; refresh token in the OS credential vault (`keyring` crate) | Plugin Store writes plain JSON to disk, which isn't secure for tokens. |
| Detail routes | `/companies/[id]` | `/companies/detail?id=…` | Static export fails on dynamic routes without `generateStaticParams()` (Next docs: *Static Exports → Unsupported Features*). |
| `next.config.ts` | Add `output: 'export'` | Also remove `cacheComponents` and `partialPrefetching` | Cache Components "requires the Node.js runtime", and a desktop app has no server. |
| Navigation | Top bar: Companies, Modules, Audit Log, Settings, Event | Left sidebar grouped by module; *Audit Log* and *Event* omitted | No endpoints were given for those two. A sidebar scales better to 12 screens. |
| Forms / tables | — | react-hook-form + zod; TanStack Table | Validation, server-error mapping, server-side pagination. |

---

## 4. Architecture

```
┌──────────────────────── Tauri window (WebView2) ────────────────────────┐
│  Next.js static export (out/)                                           │
│                                                                         │
│  app/ routes ──► features/* hooks (TanStack Query) ──► lib/http client  │
│      │                                                     │            │
│  Zustand: session (in memory), UI prefs                    │ IPC        │
└────────────────────────────────────────────────────────────┼────────────┘
                                                             │
┌──────────────────────── Rust core (src-tauri) ─────────────┼────────────┐
│  tauri-plugin-http  ───────── HTTPS ──────────────────────►│ PharmaZ247 │
│     (scope: API host only)                                 │ /api/v1/*  │
│  commands::secure_store ──► Windows Credential Manager     └────────────│
│  plugin-store (non-secret prefs) · window-state · single-instance · log │
└─────────────────────────────────────────────────────────────────────────┘
```

**Request path:** a page calls a feature hook (`useCompanies(params)`). The hook calls the feature API function (`companiesApi.list(params)`), which calls `lib/http/client`. The client adds the `Authorization: Bearer` header and unwraps the response envelope. The Tauri HTTP plugin then sends the request from Rust.

**Rules that keep it maintainable**

- `app/` holds **routes only**: thin pages that compose feature components.
- Each API module is a self-contained folder under `features/` with `api.ts`, `schemas.ts`, `hooks.ts` and `components/`.
- Response shapes are defined once, as **zod schemas**, at the API boundary. When the real DTOs are confirmed, only `schemas.ts` changes.
- The response envelope, pagination shape and error format are handled in one place (`lib/http`).

---

## 5. Folder structure

```
internal-admin-desktop/
├── Plan.md                               # this file
├── internal_admin_desktop_app_plan.md    # original plan (reference)
├── .env.example                          # NEXT_PUBLIC_API_BASE_URL, NEXT_PUBLIC_APP_ENV
├── next.config.ts                        # output: 'export'
├── components.json                       # shadcn/ui config
├── docs/
│   └── api-contract.md                   # confirmed request/response shapes per endpoint
├── public/                               # logo, static assets
│
├── src/
│   ├── app/                              # ROUTES ONLY
│   │   ├── layout.tsx                    # <html>, fonts, <AppProviders>
│   │   ├── page.tsx                      # boot screen → /overview or /login
│   │   ├── not-found.tsx
│   │   ├── globals.css                   # Tailwind v4 + design tokens (light/dark)
│   │   ├── (auth)/
│   │   │   └── login/page.tsx
│   │   └── (console)/
│   │       ├── layout.tsx                # <AuthGate><AppShell>…</AppShell></AuthGate>
│   │       ├── overview/page.tsx
│   │       ├── companies/page.tsx
│   │       ├── companies/new/page.tsx
│   │       ├── companies/detail/page.tsx # ?id=…&tab=profile|modules
│   │       ├── modules/page.tsx
│   │       ├── master-data/
│   │       │   ├── manufacturers/page.tsx
│   │       │   ├── lab-tests/page.tsx
│   │       │   ├── dosage-forms/page.tsx
│   │       │   ├── units/page.tsx
│   │       │   └── geography/page.tsx
│   │       ├── doctors/page.tsx
│   │       ├── notifications/page.tsx
│   │       ├── admins/page.tsx
│   │       └── preferences/page.tsx      # local app settings (no API)
│   │
│   ├── features/                         # one folder per API module
│   │   ├── auth/
│   │   │   ├── api.ts                    # login(), refresh(), me()
│   │   │   ├── schemas.ts                # zod: LoginRequest, TokenResponse, AdminProfile
│   │   │   ├── session-store.ts          # Zustand: access token + profile (memory only)
│   │   │   ├── hooks.ts                  # useLogin, useMe, useLogout
│   │   │   └── components/               # LoginForm, AuthGate, UserMenu
│   │   ├── companies/                    # api · schemas · hooks · keys · components/
│   │   ├── modules/
│   │   ├── admins/
│   │   ├── master-data/
│   │   │   ├── manufacturers/
│   │   │   ├── lab-tests/
│   │   │   ├── dosage-forms/
│   │   │   ├── units/
│   │   │   └── geography/                # also exports <GeoCascadeSelect/>
│   │   ├── doctors/
│   │   └── notifications/
│   │
│   ├── components/
│   │   ├── ui/                           # shadcn primitives (button, dialog, sheet, table…)
│   │   ├── layout/                       # AppShell, Sidebar, Topbar, Breadcrumbs, PageHeader, CommandMenu
│   │   ├── data-table/                   # DataTable, Toolbar, Pagination, ColumnToggle, RowActions
│   │   ├── forms/                        # Field wrappers, SubmitBar, UnsavedChangesGuard
│   │   └── feedback/                     # ConfirmDialog, EmptyState, ErrorState, StatusBadge, Skeletons
│   │
│   ├── lib/
│   │   ├── http/
│   │   │   ├── transport.ts              # Tauri plugin-http fetch (browser fetch fallback)
│   │   │   ├── client.ts                 # get/post/put/patch, auth header, envelope unwrap
│   │   │   ├── refresh.ts                # single-flight 401 → refresh → retry once
│   │   │   └── errors.ts                 # ApiError, normalizeError(), field-error mapping
│   │   ├── tauri/
│   │   │   ├── runtime.ts                # isTauri()
│   │   │   ├── secure-store.ts           # invoke('secure_store_*')
│   │   │   └── prefs.ts                  # plugin-store wrapper (theme, density…)
│   │   ├── query/
│   │   │   ├── client.ts                 # QueryClient defaults
│   │   │   └── keys.ts                   # query-key factory
│   │   └── utils/                        # cn(), formatters
│   ├── providers/AppProviders.tsx        # Query, Theme, Toaster, Tooltip
│   ├── hooks/                            # useDebouncedValue, useUrlState, useHotkeys
│   ├── config/
│   │   ├── env.ts                        # validated NEXT_PUBLIC_* variables
│   │   └── navigation.ts                 # single source for sidebar + command menu
│   └── types/api.ts                      # ApiEnvelope<T>, Page<T>, ApiErrorBody
│
└── src-tauri/
    ├── Cargo.toml
    ├── build.rs
    ├── tauri.conf.json
    ├── capabilities/default.json         # least-privilege permissions + HTTP host scope
    ├── icons/                            # generated by `tauri icon`
    └── src/
        ├── main.rs                       # thin: calls app_lib::run()
        ├── lib.rs                        # builder, plugins, command registration
        ├── error.rs                      # AppError (thiserror), serialized to the UI
        └── commands/
            ├── mod.rs
            └── secure_store.rs           # save / load / clear refresh token
```

**Import direction:** `app` → `features` → `components`, `lib`. Features talk to each other only through the feature's `index.ts`. For example, `companies` uses `geography`'s `<GeoCascadeSelect/>` and `modules`' catalog query.

---

## 6. API analysis: how the UI uses each endpoint

All paths below sit under `/api/v1`. "Assumed" marks a detail the original plan doesn't specify; it gets confirmed in §13.

### A. Authentication (`PlatformAuthController`)

| Endpoint | UI surface | Called when | Behaviour |
|---|---|---|---|
| `POST /auth/platform/login` | Login screen | The user submits the form | Access token goes to memory. Refresh token goes to the credential vault if *Keep me signed in* is ticked. Then calls `/me` and routes to Overview. Wrong credentials show an inline error (no toast). |
| `POST /auth/platform/refresh` | Invisible | (1) App start, if a stored refresh token exists. (2) Any `401`. (3) About 60 s before expiry, if `expiresIn` is returned. | **Single-flight**: parallel 401s share one refresh, then each request retries once. If the refresh fails, the session is cleared and the user returns to Login with "Session expired". |
| `GET /auth/platform/me` | Top-bar user menu, Preferences, role gating | After login or refresh; cached for the session | Supplies the name and initials, hides screens by role (if roles exist), and prevents an admin from deactivating themself. |

There's no logout endpoint, so **Sign out is local**: it clears memory and the credential vault, and resets the query cache.

### B. Platform Admins (`PlatformAdminController`)

| Endpoint | UI surface | Behaviour |
|---|---|---|
| `GET /platform/admins` | Administration → **Platform Admins** table | Columns: name, email, role, status, created. Search and filtering are client-side if the endpoint isn't paginated (assumed). |
| `POST /platform/admins` | *Add admin* dialog | zod validation; server field errors shown inline; the list refreshes on success. |
| `PATCH /platform/admins/{id}/deactivate` | Row action *Deactivate* → confirm dialog | Hidden for your own account and for rows already inactive. The confirm text warns that **this app can't reactivate** an admin, because no endpoint exists for that. |

### C. Companies and Modules (`PlatformCompanyController`, `PlatformModuleController`)

| Endpoint | UI surface | Behaviour |
|---|---|---|
| `GET /platform/companies` | **Companies** list | Debounced search (300 ms), status filter, server pagination and sort. State lives in the URL (`?q=&status=&page=`) so Back and Forward work and filters survive navigation. |
| `POST /platform/companies` | *Onboard company* page (stepper) | Steps: **1 Company info** → **2 Address** (BD Geography cascade) → **3 Review**. On success it opens *Company detail → Modules* so modules are assigned immediately. |
| `GET /platform/companies/{id}` | Company detail → **Profile** tab | Read view with an *Edit* button. |
| `PUT /platform/companies/{id}` | Profile → Edit → Save | PUT is a full replace, so the form starts from the full detail object and sends every field, so hidden fields are never wiped. An unsaved-changes guard warns before leaving. |
| `PATCH /platform/companies/status` | Detail header button, list row action, and a **bulk** action on selected rows (if the body accepts several IDs) | The ID is in the **body**, not the path. Deactivation requires typing the company name to confirm. The list and detail refresh afterwards. |
| `GET /platform/companies/{id}/modules` | Detail → **Modules** tab | Merged with the catalog to show every module with an on/off switch. |
| `PUT /platform/companies/{id}/modules` | Modules tab → *Save changes* | A sticky save bar shows the diff ("+2 enabled, −1 disabled"). Sends the **complete** selected set (PUT). *Discard* resets. |
| `GET /platform/modules` | **Module Catalog** page (read-only) and the source list for the Modules tab | Cached for 30 min; the catalog rarely changes. |

### D. Master Data (`PlatformLookupAdminController`, `PlatformManufacturerAdminController`, `PlatformLabTestAdminController`, `PlatformBdGeographyController`)

| Resource | Endpoints (exact methods assumed) | UI surface | Behaviour |
|---|---|---|---|
| Manufacturers | `…/master-data/manufacturers`: list with search, create, update, status toggle | Table + create/edit side **sheet** | Search and status filter. The status switch in each row updates optimistically and rolls back with a toast if the request fails. |
| Lab tests | `…/master-data/lab-tests`: list, create, update, status toggle | Same pattern as Manufacturers | — |
| Dosage forms | `…/master-data/dosage-forms`: CRUD | Compact lookup table + dialog | Delete (if the API supports it) needs confirmation. |
| Units | `…/master-data/units`: CRUD | Compact lookup table + dialog | Same as Dosage forms. |
| BD Geography | `…/master-data/bd/…`: divisions → districts → cities (read-only, assumed) | (1) **Geography** browser: three linked columns. (2) `<GeoCascadeSelect/>` in the company address forms. | `staleTime: Infinity`. Districts load when a division is picked, and cities when a district is picked. |

### E. Operations (`PlatformDoctorVerifyController`, `PlatformNotificationController`)

| Endpoint | UI surface | Behaviour |
|---|---|---|
| `PATCH /platform/doctors/{id}/verify` and `…/unverify` | **Doctor Verification** panel | There's **no doctor list or detail endpoint**, so the panel is ID-based: enter a doctor ID, choose *Verify* or *Unverify*, confirm, and see the result card. A history of actions taken in this session is kept locally and cleared on sign-out. |
| `POST /platform/notifications` | **Notifications → Compose** | Title, message (with a character counter) and audience fields per the DTO, plus a live preview card. *Send* opens a confirm dialog that summarises the audience, then shows a toast. There's no history endpoint, so this session's sends are listed locally. |

### F. Overview (no new API)

The Overview page is built only from the list endpoints above:

- KPI cards: total, active and inactive companies; platform admins; catalog modules.
- Recently onboarded companies.
- Quick actions: *Onboard company*, *Send notification*, *Verify doctor*.

The KPIs read the pagination totals with `size=1`. If list responses don't include totals, the cards are dropped and Overview keeps only the recent companies and quick actions.

### Cache and invalidation policy

| Query key | Stale time | Invalidated by |
|---|---|---|
| `['auth','me']` | session | login, refresh, sign-out |
| `['companies','list',params]` | 30 s | create, update, status |
| `['companies','detail',id]` | 30 s | update, status |
| `['companies',id,'modules']` | 30 s | PUT modules |
| `['modules','catalog']` | 30 min | — |
| `['admins','list']` | 30 s | create, deactivate |
| `['master',resource,'list',params]` | 60 s | that resource's create, update, status or delete |
| `['geo',level,parentId]` | ∞ | — |

### Gaps found in the API (the UI works around them; it never invents endpoints)

1. **Doctors:** verify and unverify only, with no list, search or detail. The UI uses an ID-based panel.
2. **Admins:** deactivate only, with no reactivate, update or detail. Inactive admins are shown, but no action is offered.
3. **Notifications:** send only, with no history. The session history is kept locally.
4. **Auth:** no logout endpoint. Sign-out is local.
5. **Company status:** the ID is in the body, so bulk activate/deactivate is possible if the API accepts a list.
6. **Audit Log and Event** (seen in the screenshots): no endpoints were provided, so these are **left out**.

---

## 7. UI/UX design

### Visual direction: calm, dense, trustworthy

- **Palette:** neutral zinc surfaces, one brand accent (teal, a fit for healthcare), and semantic colours for success, warning, danger and info. All colours are tokens in `globals.css` with a light and a dark set; the theme follows Windows by default and can be overridden.
- **Type:** Geist Sans (already in the scaffold). Base size 14 px and tables 13 px, for desktop density. Tabular numbers in tables.
- **Shape:** 8 px radius, 1 px borders, minimal shadows (popovers and dialogs only).
- **Components:** shadcn/ui on Radix primitives (accessible by default) with Lucide icons.
- **Window:** 1440×900 by default, minimum 1200×760. Size and position are remembered, and only one instance can run.

### App shell

```
┌─────────────────┬──────────────────────────────────────────────────────────────┐
│ ◆ PharmaZ247    │ Tenants / Companies           [STAGING]  Ctrl K   ◐   AR ▾   │
│   Admin         ├──────────────────────────────────────────────────────────────┤
│                 │ Companies                                [+ Onboard company] │
│ ▣ Overview      │ Manage tenant companies, their status and modules.           │
│                 │                                                              │
│ TENANTS         │ [ Search name, code…        ] [Status: All ▾]   [Columns ▾]  │
│ ▸ Companies     │ ┌──┬──────────────────┬──────────┬────────┬────────────┬───┐ │
│   Module Catalog│ │☐ │ Company          │ District │ Modules│ Status     │   │ │
│                 │ ├──┼──────────────────┼──────────┼────────┼────────────┼───┤ │
│ MASTER DATA     │ │☐ │ Acme Pharma Ltd  │ Dhaka    │ 4      │ ● Active   │ ⋯ │ │
│   Manufacturers │ │☐ │ Rahman Pharma    │ Sylhet   │ 2      │ ○ Inactive │ ⋯ │ │
│   Lab Tests     │ └──┴──────────────────┴──────────┴────────┴────────────┴───┘ │
│   Dosage Forms  │ 2 selected: [Activate] [Deactivate]     ‹ 1 2 3 … 12 ›  25 ▾ │
│   Units         │                                                              │
│   BD Geography  │                                                              │
│ OPERATIONS      │                                                              │
│   Doctor Verify │                                                              │
│   Notifications │                                                              │
│ ADMINISTRATION  │                                                              │
│   Admins        │                                                              │
│ ─────────────── │                                                              │
│ ⚙ Preferences   │                                                              │
└─────────────────┴──────────────────────────────────────────────────────────────┘
```

- The **sidebar** is 240 px and collapses to a 64 px icon rail (`Ctrl+B`). Screens the role can't use are hidden.
- The **top bar** shows breadcrumbs and an **environment badge** (amber `STAGING`, red `PRODUCTION`) so nobody edits production by mistake. It also has the command menu (`Ctrl+K`), the theme toggle and the user menu.
- Table columns above are illustrative and are finalised once the DTOs are confirmed.

### Company detail

```
Tenants / Companies / Acme Pharma Ltd
┌────────────────────────────────────────────────────────────────────────┐
│ Acme Pharma Ltd   ● Active                     [Edit]   [Deactivate]   │
│ Dhaka · Onboarded 12 Mar 2026                                          │
├────────────────────────────────────────────────────────────────────────┤
│  Profile   [Modules]                                                   │
│                                                                        │
│  Modules from the catalog                             3 of 7 enabled   │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ Inventory        Stock, batches and expiry            [ ●━━ ] On │  │
│  │ Prescriptions    Doctor prescriptions                 [ ━━○ ] Off│  │
│  │ …                                                                │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│ ────────────────────────────────────────────────────────────────────── │
│  Unsaved: +1 enabled, −1 disabled             [Discard] [Save changes] │
└────────────────────────────────────────────────────────────────────────┘
```

### Login

```
┌────────────────────────────────────────────────────────────┐
│                                                            │
│                ◆  PharmaZ247 Internal Admin                │
│                                                            │
│             ┌────────────────────────────────────┐         │
│             │ Sign in                            │         │
│             │ Email     [                      ] │         │
│             │ Password  [                   (o)] │         │
│             │ [x] Keep me signed in on this PC   │         │
│             │ [            Sign in             ] │         │
│             └────────────────────────────────────┘         │
│                     Staging · v0.1.0                       │
└────────────────────────────────────────────────────────────┘
```

### Interaction patterns (applied on every screen)

| Situation | Pattern |
|---|---|
| List page | `PageHeader` (title, description, primary action) + `DataTable` (search, filters, column toggle, server pagination, sticky header, row action menu) |
| Create or edit a small record | Side **sheet** (master data) or **dialog** (admins, lookups) |
| Create or edit a large record | Full page (company onboarding stepper, company profile) |
| Destructive action | `ConfirmDialog`. High-impact actions (deactivating a company) require typing the name. |
| Loading | Skeleton rows and cards, never a blank screen |
| Empty | `EmptyState` with a short explanation and the primary action |
| Error | `ErrorState` with *Retry*. Form field errors from the server appear inline. An offline banner shows when the network drops. |
| Success | `sonner` toast, with the affected queries invalidated |
| Keyboard | `Ctrl+K` command menu, `Ctrl+B` sidebar, `/` focuses search, `Esc` closes, `Enter` submits |
| Accessibility | Radix focus management, visible focus rings, WCAG AA contrast in both themes |

---

## 8. Dependencies to install (Phase 0)

### Frontend (npm)

| Purpose | Packages |
|---|---|
| Tauri | `@tauri-apps/cli` (dev), `@tauri-apps/api`, `@tauri-apps/plugin-http`, `@tauri-apps/plugin-store`, `@tauri-apps/plugin-log` |
| Server state | `@tanstack/react-query`, `@tanstack/react-query-devtools` (dev) |
| Tables | `@tanstack/react-table` |
| Client state | `zustand` |
| Forms and validation | `react-hook-form`, `@hookform/resolvers`, `zod` |
| UI | shadcn/ui (via `npx shadcn@latest init`), `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority`, `sonner`, `next-themes`, `cmdk`, `date-fns` |
| Tests | `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` (dev) |

### Rust (`src-tauri/Cargo.toml`)

| Crate | Purpose |
|---|---|
| `tauri` 2, `tauri-build` 2 | Core |
| `tauri-plugin-http` | API calls from Rust with a host allowlist |
| `tauri-plugin-store` | Non-secret preferences (theme, density, sidebar state) |
| `tauri-plugin-window-state` | Remembers window size and position |
| `tauri-plugin-single-instance` | Prevents a second copy from launching |
| `tauri-plugin-log` | File logging for support (tokens are never logged) |
| `keyring` 3 | Refresh token in Windows Credential Manager (with macOS and Linux backends too) |
| `serde`, `serde_json`, `thiserror`, `log` | Serialization and error types |

### Commands (Phase 0 runs these)

```powershell
npm i -D @tauri-apps/cli@^2
npx tauri init            # app name, window title, frontendDist ../out, devUrl http://localhost:3000,
                          # beforeDevCommand "npm run dev", beforeBuildCommand "npm run build"
npx tauri add http        # each `tauri add` wires Cargo.toml, npm, lib.rs and capabilities
npx tauri add store
npx tauri add window-state
npx tauri add single-instance
npx tauri add log
cd src-tauri; cargo add keyring serde_json thiserror log; cargo add serde --features derive; cd ..

npm i @tanstack/react-query @tanstack/react-table zustand zod react-hook-form @hookform/resolvers `
      lucide-react clsx tailwind-merge class-variance-authority sonner next-themes cmdk date-fns
npm i -D @tanstack/react-query-devtools vitest @testing-library/react @testing-library/jest-dom jsdom
npx shadcn@latest init
npx shadcn@latest add button input label textarea select checkbox switch dialog sheet `
      dropdown-menu table tabs badge card skeleton tooltip separator avatar command popover form
npx tauri icon public/app-icon.png
```

The exact `keyring` feature flags for each OS's native backend are checked against the crate docs at install time.

---

## 9. Key configuration

**`next.config.ts`**

```ts
const nextConfig: NextConfig = {
  output: "export",                 // static files in out/ for Tauri
  images: { unoptimized: true },    // the default image loader needs a server
  reactCompiler: true,
  experimental: { agentFeedback: true },
  turbopack: { /* existing Tailwind rule, unchanged */ },
  // removed: cacheComponents, partialPrefetching (they need a Node server)
};
```

**`src-tauri/tauri.conf.json`** (essentials)

```jsonc
{
  "productName": "PharmaZ247 Admin",
  "identifier": "com.pharmaz247.admin",
  "build": {
    "beforeDevCommand": "npm run dev",
    "devUrl": "http://localhost:3000",
    "beforeBuildCommand": "npm run build",
    "frontendDist": "../out"
  },
  "app": {
    "windows": [{ "label": "main", "title": "PharmaZ247 Admin",
                  "width": 1440, "height": 900, "minWidth": 1200, "minHeight": 760, "center": true }],
    "security": { "csp": "default-src 'self'; connect-src ipc: http://ipc.localhost; img-src 'self' data:; style-src 'self' 'unsafe-inline'" }
  },
  "bundle": { "active": true, "targets": ["msi", "nsis"] }
}
```

API traffic goes over IPC, so the CSP never needs to allow the API host. Phase 0 checks the CSP against Next's inline hydration scripts; Tauri hashes the bundled inline scripts at build time.

**`src-tauri/capabilities/default.json`** (least privilege)

```json
{
  "identifier": "default",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "store:default",
    "window-state:default",
    "log:default",
    { "identifier": "http:default", "allow": [{ "url": "https://<api-host>/api/v1/*" }] }
  ]
}
```

**Environments:** `.env.development` and `.env.production` set `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_APP_ENV`. They are baked in at build time, so **one installer is built per environment** (staging, production). The HTTP scope lists exactly those hosts.

**Scripts:** `dev`, `build`, `lint`, `typecheck`, `test`, `tauri`, `tauri:dev`, `tauri:build`.

---

## 10. Implementation phases

Each phase ends with something you can run and check.

### Phase 0: Setup and skeleton
- Install every dependency in §8, run `tauri init`, add the plugins, and write the configs from §9.
- Create the folder skeleton from §5 and generate the icons.
- **Done when:** `npm run tauri:dev` opens the window with a placeholder shell, `next build` writes `out/` with no static-export errors, and `npm run tauri:build` produces `.msi` and `setup.exe`.

### Phase 1: Foundation (shell and auth)
- Design tokens, light and dark themes, the shadcn primitives, and the AppShell (sidebar, top bar, breadcrumbs, environment badge, toasts).
- HTTP layer: transport, client, envelope and page types, `ApiError`, and single-flight refresh. Also the QueryClient and the key factory.
- Rust `secure_store` commands and the preferences store.
- Login page, `AuthGate` boot flow, `/me`, sign-out.
- Shared `DataTable`, `ConfirmDialog`, `EmptyState`, `ErrorState` and form wrappers.
- **Done when:** sign-in, the shell and sign-out work against the real API. Restarting the app keeps you signed in when *Keep me signed in* was ticked. An expired access token refreshes without the user noticing.

### Phase 2: Companies and Modules
- Companies list (search, filter, pagination, URL state, status actions, bulk if supported).
- Onboarding stepper with the geography cascade.
- Company detail: Profile (view and edit), Modules tab (diff and save), status actions.
- Module Catalog page.
- **Done when:** all eight company and module endpoints are called from the UI and checked against the real API.

### Phase 3: Master Data
- Manufacturers and Lab Tests (search, status switches, create and edit sheets).
- Dosage Forms and Units (lookup CRUD).
- BD Geography browser.
- **Done when:** every master-data endpoint is exercised from the UI.

### Phase 4: Administration and Operations
- Platform Admins (list, create, deactivate).
- Doctor Verification panel.
- Notifications compose.
- Role-based navigation from `/me`.
- **Done when:** the admin, doctor and notification endpoints are exercised, and the role gating is checked.

### F-ext. Platform — Medicine Master (`PlatformMedicineMasterController`, updated 2026-12-03)

Uses **only** the four Swagger endpoints documented in [docs/api-contract.md](docs/api-contract.md):

| Endpoint | UI surface | Behaviour |
|---|---|---|
| `GET /platform/master-data/medicines` | **Tenants → Medicine** (`/medicines`) | Paginated list (`page=0` base; omits `sort` for default `productName` order / relevance search, and uses `property:direction` for explicit sort choices). Filters: debounced search `q` (brand/generic), `dosageForm`, `manufacturer`, `isActive` status, sort order. Every row exposes an inline **Edit** action on the same page (`MedicineEditSheet`) and **Details** / row navigation to **Medicine Detail** (`/medicines/detail?id=…`). |
| `GET /platform/master-data/medicines/{id}` | **Medicine Detail** (`/medicines/detail?id=…`) & edit sheet pre-fill | Fetches all master fields so full-replacement `PUT` never clears omitted optional fields and renders complete catalogue facts alongside pricing and regulatory metadata. |
| `PUT /platform/master-data/medicines/{id}` | Shared **`MedicineEditSheet`** opened inline from `/medicines` rows OR from `/medicines/detail` header | Full replacement of all 14 editable catalogue fields (`category`, `productName`, `manufacturer`, `genericName`, `strength`, `dosageForm`, `packSize`, `darNo`, `barcode`, `maximumRetailPrice`, `stripPrice`, `packPrice`, `active`, `controlled`). Displays MRP propagation warning when reference MRP changes, maps `400`/`409` field errors inline (`barcode`, `productName`, etc.), inspects `{ changed, change }` in response, and invalidates list, detail, and history queries. |
| `GET /platform/master-data/medicines/{id}/history` | **Medicine Detail** (`/medicines/detail?id=…`) → **Change history** section | Paginated change history card right on the Medicine Details page (`size=10`, Previous/Next navigation): BD timestamp, relative time, `changedByName` & admin UUID (`changedBy`), `productsRepriced` badge, inline before/after pills, and clickable diff modal (`MedicineHistoryDetailDialog`). *(No standalone `/medicine-history` sidebar menu or route.)* |

**Medicine query keys & invalidation:**
- `['medicines', 'list', params]` (`staleTime` default 30 s) — invalidated on `PUT`
- `['medicines', 'detail', id]` — invalidated on `PUT`
- `['medicines', 'history', id, page, size]` — invalidated on `PUT`

### Phase 5: Overview, polish and release
- Overview page, command menu, keyboard shortcuts, Preferences page.
- Error boundary, offline banner, contrast and focus pass, file logging.
- Release builds for each environment, a README (setup, dev, build, release) and versioning.
- **Done when:** the QA checklist (§11) passes on a clean Windows machine using the installer.

---

## 11. Quality and testing

| Layer | How |
|---|---|
| Types and lint | TypeScript `strict`, ESLint, `cargo clippy -- -D warnings`, `cargo fmt --check` |
| Unit tests (Vitest) | HTTP client (envelope unwrap, error normalisation, **single-flight refresh and retry**), zod schemas, the URL-state hook |
| Contract check | If you share a Postman collection or OpenAPI spec, the response shapes are checked against staging before each module's UI is built (the Postman CLI is already installed) |
| Manual QA checklist per screen | Happy path, validation error, 401 → refresh, 403, 404, network down, empty list, very long names |
| Release check | Install the `.msi` on a clean machine, sign in, restart, check that you stay signed in, uninstall |

---

## 12. Security checklist

- [ ] Nothing is hosted publicly. The app talks to the API over HTTPS only.
- [ ] The access token stays in memory only. The refresh token is in the Windows Credential Manager. Nothing is in localStorage.
- [ ] The HTTP plugin scope allows only the configured API host(s). The CSP blocks all other origins.
- [ ] DevTools are off in release builds. Only one instance can run.
- [ ] Every destructive action needs confirmation; company deactivation needs the name typed.
- [ ] Logs never contain tokens, passwords or personal data.
- [ ] Optional: auto-lock after N minutes idle (set in Preferences).

---

## 13. Open questions (needed before or during development)

My default is in brackets. Development can start with the defaults, and the answers adjust the details.

1. **API base URLs** for development, staging and production? *[One installer per environment]*
2. **API spec:** can you share an OpenAPI or Swagger file (for Spring Boot with springdoc, usually `/v3/api-docs`) or a Postman collection? This gives the exact request and response fields for every screen. *[Otherwise, sample JSON for each endpoint]*
3. **Response format:** is there a common envelope (`{ success, data, message }`)? What does pagination look like (`content`, `totalElements`, `page`, `size`)? What does a validation error look like?
4. **Login:** which fields (email or username)? Is the refresh token in the response body or in a cookie? Is `expiresIn` returned?
5. **Roles:** does `/me` return a role, and should some screens be limited (for example, only a super-admin manages admins)? *[All screens for all admins]*
6. **Master data methods:** do dosage forms and units have DELETE? Are manufacturers and lab tests updated with PUT or PATCH? What are the exact geography sub-paths?
7. **Doctors:** is there a list or search endpoint for doctors? *[No: ID-based panel]*
8. **Navigation:** left sidebar or a top bar like your screenshots? *[Left sidebar]*
9. **Language toggle:** English only to start, or English and Bangla from day one? *[English only, with all text kept in one place so Bangla can be added]*
10. **Audit Log and Event** from the screenshots: confirm they're out of scope because no API was given. *[Out of scope]*
11. **App name and identifier:** "PharmaZ247 Admin" / `com.pharmaz247.admin`? *[Yes]*
12. **Target OS:** Windows only, or macOS and Linux too? Those need their own build machines or CI. *[Windows only]*

---

## 14. Out of scope (for this plan)

- Any endpoint not listed in the original plan, including Audit Log, Events, doctor search and notification history.
- An auto-updater and buying a code-signing certificate. These can follow as a later phase (`tauri-plugin-updater` with signed releases).
- Mobile builds, offline editing, multi-window.

---

**Next step:** reply **"start development"** (and answer any open questions you can). I'll begin with Phase 0. Until then, no code or dependency changes are made.
