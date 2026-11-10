# PharmaZ247 Internal Admin - Desktop Application Architecture & Implementation Plan

This document outlines the complete roadmap, technical stack, API mapping, and integration strategy for building the **PharmaZ247 Internal Admin Desktop Application** using **Tauri (Rust)** and **React (Next.js)**. 

---

## 1. Executive Summary & Strategy

Since you want to avoid hosting the internal admin dashboard publicly on the web for security reasons, packaging it as a native desktop application using **Tauri** is the ideal choice. 

* **Why Tauri over Electron?** Tauri uses system webviews (WebView2 on Windows, WebKit on macOS/Linux), resulting in a tiny bundle size, low memory footprint, and enhanced security via Rust-backed system commands.
* **Why Next.js with Tauri?** You mentioned your main application already uses Next.js and has existing pages. By configuring Next.js for **Static Export (`output: 'export'`)**, you can seamlessly bundle your Next.js frontend into Tauri without needing a running Node.js server on the client machine.
* **API Communication:** The desktop app will communicate directly with your backend API server (`/api/v1/...`) over HTTPS. Because it's a desktop app, CORS issues can be completely bypassed by using Tauri's Rust HTTP client or configuring proper Tauri CSP (Content Security Policy) headers.

---

## 2. API Mapping & Module Breakdown

Based on your provided controller endpoints, the desktop application will be structured into the following functional modules:

### A. Authentication Module (`PlatformAuthController`)
* `POST /api/v1/auth/platform/login` — Admin login (stores JWT securely).
* `POST /api/v1/auth/platform/refresh` — Refresh access token.
* `GET /api/v1/auth/platform/me` — Fetch logged-in admin profile.

### B. Admin Management Module (`PlatformAdminController`)
* `POST /api/v1/platform/admins` — Create a new platform admin.
* `GET /api/v1/platform/admins` — List all platform admins.
* `PATCH /api/v1/platform/admins/{id}/deactivate` — Deactivate an admin account.

### C. Company & Onboarding Module (`PlatformCompanyController`, `PlatformModuleController`)
* `POST /api/v1/platform/companies` — Onboard a new tenant/company.
* `GET /api/v1/platform/companies` — List companies with search/filters.
* `GET /api/v1/platform/companies/{id}` — Company detail view.
* `PUT /api/v1/platform/companies/{id}` — Update company information.
* `PATCH /api/v1/platform/companies/status` — Activate/Deactivate company.
* `GET /api/v1/platform/companies/{id}/modules` — View company's subscribed modules/add-ons.
* `PUT /api/v1/platform/companies/{id}/modules` — Update company modules.
* `GET /api/v1/platform/modules` — List all available system modules.

### D. Master Data & Lookups (`PlatformLookupAdminController`, `PlatformManufacturerAdminController`, `PlatformLabTestAdminController`, `PlatformBdGeographyController`)
* **Dosage Forms & Units:** CRUD operations via `/api/v1/platform/master-data/dosage-forms` and `/units`.
* **Manufacturers:** CRUD, search, status toggles via `/api/v1/platform/master-data/manufacturers`.
* **Lab Tests:** CRUD, status toggles via `/api/v1/platform/master-data/lab-tests`.
* **BD Geography:** Hierarchical selectors (Divisions $\rightarrow$ Districts $\rightarrow$ Cities) via `/api/v1/platform/master-data/bd/...`.

### E. Verification & Notifications (`PlatformDoctorVerifyController`, `PlatformNotificationController`)
* **Doctors:** Verify / unverify doctor profiles via `/api/v1/platform/doctors/{id}/verify` and `/unverify`.
* **Notifications:** Broadcast system notifications via `/api/v1/platform/notifications`.

---

## 3. Technology Stack

* **Core Desktop Wrapper:** Tauri v2 (Rust backend)
* **Frontend Framework:** Next.js (React) configured with Static HTML Export (`output: 'export'`)
* **Styling & UI Components:** Tailwind CSS, Shadcn UI / Radix primitives, Lucide React Icons
* **State Management & Data Fetching:** TanStack React Query (for server state caching, pagination, and mutations) + Zustand (for auth state and UI preferences)
* **HTTP Client:** Axios (configured with base URL pointing to your production/staging API server)
* **Secure Storage:** Tauri Plugin Store or Tauri Plugin Keyring for securely saving authentication JWT tokens locally.

---

## 4. Recommended Project Dependencies

### Frontend (`package.json`)
```json
{
  "dependencies": {
    "@tanstack/react-query": "^5.0.0",
    "axios": "^1.6.0",
    "clsx": "^2.1.0",
    "lucide-react": "^0.300.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "tailwind-merge": "^2.2.0",
    "zustand": "^4.5.0"
  },
  "devDependencies": {
    "@tauri-apps/cli": "^2.0.0",
    "@tauri-apps/api": "^2.0.0",
    "autoprefixer": "^10.4.18",
    "postcss": "^8.4.35",
    "tailwindcss": "^3.4.1",
    "typescript": "^5.3.3"
  }
}
```

### Rust Backend (`Cargo.toml` in `src-tauri`)
```toml
[package]
name = "pharmaz-internal-admin"
version = "0.1.0"
edition = "2021"

[dependencies]
tauri = { version = "2.0", features = [] }
tauri-plugin-store = "2.0"
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
reqwest = { version = "0.11", features = ["json"] }
tokio = { version = "1", features = ["full"] }
```

---

## 5. Step-by-Step Implementation & Integration Plan

### Step 1: Initialize the Tauri + Next.js Project
1. Create a Next.js project with Tailwind CSS.
2. Initialize Tauri inside the Next.js project directory:
   ```bash
   npm run tauri init
   ```
3. Configure `next.config.mjs` for static exports:
   ```javascript
   /** @type {import('next').NextConfig} */
   const nextConfig = {
     output: 'export',
     images: {
       unoptimized: true,
     },
   };
   export default nextConfig;
   ```
4. Update `tauri.conf.json` so Tauri knows where to load the built static files:
   * `frontendDist`: `../out` (or your Next.js export directory).
   * `devUrl`: `http://localhost:3000` (for live reloading during development).

### Step 2: Establish API Client & Authentication Layer
1. Create a centralized Axios instance (`lib/api.ts`) that attaches the stored JWT token to every request headers (`Authorization: Bearer <token>`).
2. Implement login flow in `app/login/page.tsx`:
   * Call `POST /api/v1/auth/platform/login`.
   * Save the returned token using Tauri's secure store or local storage.
   * Redirect to the dashboard (`/companies`).

### Step 3: Build the Dashboard UI Screens
* **Layout Structure (`app/layout.tsx`):** Persistent top navigation bar (matching your screenshots: *Companies*, *Modules*, *Audit Log*, *Settings*, *Event*) and language toggle.
* **Company Directory (`app/companies/page.tsx`):**
   * Data table fetching from `GET /api/v1/platform/companies`.
   * Modal dialog for "Onboard New Company" (`POST /api/v1/platform/companies`).
* **Settings & Master Data (`app/settings/...`):**
   * Tabs for Units of Measure, Manufacturers, and Dosage Forms using respective CRUD endpoints.
* **Doctor Verification & Notifications:**
   * Dedicated pages/modals to trigger doctor verification endpoints (`PATCH .../verify`) and send system notifications (`POST .../notifications`).

### Step 4: Distribution & Updates
* Build the production desktop installer (`.msi` for Windows, `.dmg` for macOS, `.AppImage` / `.deb` for Linux) using:
  ```bash
  npm run tauri build
  ```
* Distribute the installer securely to internal admins without ever needing to deploy the admin panel to a public web server.
