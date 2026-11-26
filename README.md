# PharmaZ247 Admin (desktop)

Internal administration console for the PharmaZ247 platform, shipped as a Windows desktop app.
Platform admins use it to onboard tenant companies and manage their modules, maintain master data,
manage admin accounts, verify doctors and broadcast notifications.

- **Desktop shell:** Tauri 2 (Rust). Every API call is sent by Rust through `tauri-plugin-http`, so the backend needs no CORS changes and the app can only reach the configured API host.
- **UI:** Next.js 16 static export, React 19, Tailwind CSS 4, shadcn/ui (Radix), TanStack Query, Zustand, react-hook-form and zod.
- **API:** only the endpoints listed in [`src/lib/http/endpoints.ts`](src/lib/http/endpoints.ts), which come from the original plan.

The build plan is in [Plan.md](Plan.md). The request and response fields the app assumes are listed in [docs/api-contract.md](docs/api-contract.md).

---

## Status

| Area | State |
|---|---|
| Screens: login, overview, companies (list, onboarding, profile, modules), **doctors (live list, onboarding, profile, verification queue, independent chambers)**, manufacturers, lab tests, dosage forms, units, BD geography, **POS events**, **audit log**, notifications, platform admins (read-only), preferences | Built. Checked against the mock API, Vitest suites, and `next build`. |
| Module Catalog | Shows **"Coming soon"** with a back button (marked "Soon" in the sidebar), until management actions are defined (`GET /platform/modules` is live in Company onboarding & switches). |
| Company onboarding | One page with four sections (company and DGDA licence, super admin, main branch with offline coordinate / Google Maps URL parser, modules), a live checklist and a sticky Create bar. Fields follow the web admin's onboarding form. |
| Company page | One page, no tabs: company profile, main branch (with a one-line DGDA licence status), super admin, provisioning timeline, tenant status switch, audit log link, and switches for the 13 platform modules (on applies at once; off asks first). Edit opens a side panel with the five fields the API can change. |
| Doctors (**Tenants → Doctors** & **Operations → Doctor Verification**) | Live platform registry (`GET /platform/doctors`) with search, verification/account filters, BMDC Verification queue (`/doctor-verification`), Companies-style onboarding (`/doctors/new`, `multipart/form-data` with optional photo), profile (`/doctors/detail?id=`) with BMDC switch (`verify`/`unverify`), and independent chambers (`/doctors/chamber?id=`). |
| Lists and screen sizes | Lists show as many rows as fit on the screen ("Auto", the default; 10/25/50/100 can still be picked), so they don't scroll. Columns drop on narrow screens; the sidebar turns into icons below 1024px and a menu drawer below 768px. Page headers with a Back link or a list's search and filters stay pinned while the page scrolls. Checked at 1920×1080, 1366×768, 820×1180 and 390×844. |
| API layer, session, auto-updater, and token refresh | 113 automated tests pass, including updater scheduling and a full flow over HTTP against the mock API. |
| Endpoint compliance | All 46 Internal Admin OpenAPI endpoints are used, nothing else (`0` external map calls), each with the Bearer JWT (except login/refresh) (`src/test/endpoint-coverage.test.ts`). |
| `next build` static export (25 static pages), TypeScript, ESLint | Passing |
| Rust side: secure token storage, plugins, capabilities, CSP, icons | Compiles cleanly (`cargo check`, `clippy -D warnings`, `fmt`). Checked in both `tauri:dev` and the **release build**: sign-in goes through the Rust HTTP plugin, the token is saved to and restored from Windows Credential Manager, and the release CSP raised no errors. |
| Installers | `npm run tauri:build` produces an `.msi` (3.9 MB) and an NSIS `setup.exe` (3.1 MB). |
| Real backend | Connected to `https://api-dev.pharmaz247.com`. The DTOs, envelope, errors and per-endpoint authentication follow its OpenAPI spec ([docs/api-contract.md](docs/api-contract.md)). |

---

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | 22.9 or newer (24 recommended) | |
| Rust | stable, `x86_64-pc-windows-msvc` | `rustup default stable-msvc` |
| Visual Studio Build Tools | *Desktop development with C++* workload **including a Windows 11 SDK** | Without the SDK, Rust fails with "linker `link.exe` not found" or missing `kernel32.lib`. The standalone SDK also works: `winget install Microsoft.WindowsSDK.10.0.26100` (needs admin). |
| WebView2 Runtime | Any current version | Already installed on Windows 11. |

> **Windows Smart App Control.** When Smart App Control is **On**, Windows blocks unsigned programs that
> developer tools build or download. That includes the Rust build scripts Cargo compiles, `rustfmt`, and
> Next.js's native compiler. On such a PC:
> - The frontend still builds, because the scripts use webpack with Next's WebAssembly compiler (`--webpack`).
> - The Rust and Tauri build is blocked. Either turn Smart App Control off (Windows Security → App & browser control → Smart App Control) or build on another machine or in CI.
>
> Signed release installers are not affected once code signing is set up.

---

## Quick start

The app talks to the PharmaZ247 dev API at **https://api-dev.pharmaz247.com**. That address is set in `.env.development` and `.env.production`.

```powershell
npm install
npm run tauri:dev         # desktop window against the real dev API
# or: npm run dev         # same UI in a browser at http://localhost:3000 (the API allows this origin)
```

1. Sign in with your platform admin account. All authenticated endpoints use your Bearer JWT.

### Working offline with the mock API

`scripts/mock-api.mjs` reproduces the real contract: envelope, errors, and Bearer JWT authentication.

```powershell
"NEXT_PUBLIC_API_BASE_URL=http://localhost:4010" | Out-File -Encoding utf8 .env.development.local
npm run mock:api          # terminal 1: mock on http://localhost:4010
npm run dev               # terminal 2
```

- **Sign in:** **admin@pharmaz247.local / Admin@1234**
- **Doctor UUIDs:** printed when the mock starts

Delete `.env.development.local` to go back to the real API.

## Desktop app

```powershell
npm run tauri:dev         # opens the desktop window with hot reload (runs `npm run dev` itself)
npm run tauri:build       # installers in src-tauri/target/release/bundle/{msi,nsis}/
```

`tauri:build` uses `.env.production`. Set the real API URL there first.

---

## Configuration

Values are baked in at build time, so build **one installer per environment**.

| File | Used by | Variables |
|---|---|---|
| `.env.development` | `npm run dev`, `npm run tauri:dev` | `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_APP_ENV` |
| `.env.production` | `npm run build`, `npm run tauri:build` | same |
| `.env.example` | template (committed) | |

- `NEXT_PUBLIC_API_BASE_URL` is the API origin, without `/api/v1`, for example `https://api.pharmaz247.com`.
- `NEXT_PUBLIC_APP_ENV` is `development`, `staging` or `production`. It sets the coloured badge in the top bar.

`npm run dev` and `npm run build` first run `scripts/sync-http-scope.mjs`. That script writes
`src-tauri/capabilities/http-api.json` so the Tauri HTTP plugin can call **only** that origin.
The file is generated and not committed.

### API contract

Request and response shapes come from the backend's OpenAPI spec (`/api-docs`) and are documented in
[docs/api-contract.md](docs/api-contract.md). Paths live in [`src/lib/http/endpoints.ts`](src/lib/http/endpoints.ts).
Each feature's `schemas.ts` maps its DTOs and holds the form validation, which mirrors the spec's constraints.
`npm test` checks the envelope, error and paging parsing, every endpoint's path and authentication scheme,
and a full flow against the mock.

---

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Next.js dev server (webpack) on port 3000 |
| `npm run build` | Static export to `out/` |
| `npm run tauri:dev` / `tauri:build` | Desktop app in development / release installers |
| `npm run mock:api` | In-memory mock API on port 4010 (`MOCK_PORT`, `MOCK_DELAY`, `MOCK_ACCESS_TTL`) |
| `npm test` | Unit tests plus the API-flow test against the mock (Vitest) |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |

---

## Project structure

```
src/
  app/                  routes only: (auth)/login, (console)/... thin pages
  features/<module>/    api.ts · schemas.ts (DTO mapping + zod forms) · hooks.ts · components/
    auth  admins  audit  companies  modules  master-data  geography  doctors  pos-events  notifications  overview  preferences  updater
  components/
    ui/                 shadcn primitives (generated)
    layout/             app shell, sidebar (+ mobile drawer), top bar, page header
    data-table/         typed DataTable, toolbar, search, status filter, pagination
    forms/  feedback/  data-display/
  lib/
    http/               client (auth, refresh, envelope) · errors · normalize (tolerant DTO readers) · endpoints · query
    tauri/              runtime detection · secure-store (Rust commands) · prefs (store plugin)
    query/              QueryClient + query keys
  stores/               preferences (persisted) and UI state
  config/               env, navigation (sidebar + breadcrumbs)
src-tauri/
  src/lib.rs            plugins + command registration
  src/commands/secure_store.rs   refresh token in Windows Credential Manager (keyring)
  capabilities/         least-privilege permissions (+ generated http-api.json)
  tauri.conf.json       window, CSP, bundle (msi + nsis)
scripts/                sync-http-scope.mjs · mock-api.mjs
```

## How it works

- **Session.** The access token lives in memory only. With *Keep me signed in*, the refresh token goes to
  Windows Credential Manager through a Rust command, and only the `refresh_token` key is allowed.
  At start-up the app exchanges it for a new access token. A `401` triggers one shared refresh followed
  by a retry, and the app refreshes about a minute before the token expires. The API has no logout
  endpoint, so sign-out clears memory, the vault and the query cache locally.
- **Tolerant DTO mapping.** Until the contract is confirmed, `lib/http/normalize.ts` reads common
  spellings (`id`, `name`/`fullName`, `active`/`status`, Spring `Page` or plain arrays, `{ success, data }` envelopes).
  When an endpoint returns a plain array, lists page, search and filter locally so the UI behaves the same either way.
- **Master data** screens are driven by configuration ([`features/master-data/resources.ts`](src/features/master-data/resources.ts)).
  Changing a resource's fields updates its table, form, validation and request body together.
- **Safety.** Deactivating a company requires typing its name. Notifications and doctor
  verification withdrawal ask for confirmation. A coloured environment badge is always visible.
- **Auto-updates.** Desktop builds ship `tauri-plugin-updater` + `tauri-plugin-process` (`src/features/updater/`),
  checking `latest.json` silently 2.5s after launch, every 30 minutes while running (plus on window wake if overdue),
  and manually from **Preferences → About & Updates**. Pushing app
  changes to `main` triggers [`.github/workflows/release.yml`](.github/workflows/release.yml) to increment the
  SemVer patch version automatically (starting at `0.1.1`), compile & sign the Windows installer via
  `TAURI_SIGNING_PRIVATE_KEY`, and publish a GitHub Release with updater artifacts. *(Note: Add
  `TAURI_SIGNING_PRIVATE_KEY` in GitHub Secrets; to keep the source repo **Private**, set `RELEASE_REPO` var and
  `RELEASE_REPO_TOKEN` secret pointing to a public releases-only repo like `WakilIsrakAbir/internal-admin-pharmaZ-24-7-releases`
  with an initial branch, or host `latest.json` behind an authenticated backend/CDN endpoint.)*

## Troubleshooting

| Symptom | Fix |
|---|---|
| `linker link.exe not found`, or `kernel32.lib` missing | Install the Windows SDK (see Prerequisites). |
| `An Application Control policy has blocked this file` | Smart App Control is On (see the note above). |
| `Turbopack is not supported on this platform` | Use the npm scripts: they pass `--webpack`. |
| API calls fail with "not allowed to call this API address" | Rebuild after changing `NEXT_PUBLIC_API_BASE_URL`; the HTTP allowlist is generated at build time. |
| Blank window in a release build | Open DevTools in a debug build and check for CSP errors. Adjust `app.security.csp` in `tauri.conf.json`. |
| 404s for `…/__next.….__PAGE__.txt` | Next.js 16.4 writes segment-prefetch files as folders but requests flat names. `npm run build` runs `scripts/flatten-segment-prefetch.mjs` (postbuild) to add the flat copies. Build with `npm run build`, not `next build` directly. |
