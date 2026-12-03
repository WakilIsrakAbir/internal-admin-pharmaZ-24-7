/**
 * Every API endpoint the app calls: the single place to audit "only the given API".
 *
 * Matches the backend Internal Admin OpenAPI spec (`/api-docs/internal-admin`).
 */
const V1 = "/api/v1";
const PLATFORM = `${V1}/platform`;
const MASTER = `${PLATFORM}/master-data`;

const enc = (id: string) => encodeURIComponent(id);

export const endpoints = {
  // Internal Admin Authentication
  auth: {
    login: `${V1}/auth/platform/login`,
    refresh: `${V1}/auth/platform/refresh`,
    me: `${V1}/auth/platform/me`,
  },

  // Platform Admin Management (read-only: startup-seeded admins)
  admins: {
    collection: `${PLATFORM}/admins`, // GET list
  },

  // Platform Administration — Companies & Modules
  companies: {
    collection: `${PLATFORM}/companies`, // GET list, POST create
    item: (id: string) => `${PLATFORM}/companies/${enc(id)}`, // GET detail, PUT update
    status: `${PLATFORM}/companies/status`, // PATCH (company id(s) in the body)
    modules: (id: string) => `${PLATFORM}/companies/${enc(id)}/modules`, // GET, PUT
  },

  modules: {
    catalog: `${PLATFORM}/modules`, // GET
  },

  // Platform Administration — Audit Log
  audit: {
    collection: `${PLATFORM}/audit`, // GET paginated audit log
    actionTypes: `${PLATFORM}/audit/action-types`, // GET action type codes & labels
  },

  // Platform — Master Data Lookups / Manufacturers / Lab Tests
  masterData: {
    dosageForms: `${MASTER}/dosage-forms`,
    units: `${MASTER}/units`,
    manufacturers: `${MASTER}/manufacturers`,
    manufacturersSearch: `${MASTER}/manufacturers/search`,
    labTests: `${MASTER}/lab-tests`,
    /** {collection}/{id} or {collection}/{code}: GET detail, PUT update, DELETE. */
    item: (collection: string, key: string) => `${collection}/${enc(key)}`,
    /** PATCH {collection}/{id}/status. */
    status: (collection: string, id: string) => `${collection}/${enc(id)}/status`,
  },

  // Platform — Medicine Master (GET & PUT only)
  medicines: {
    collection: `${MASTER}/medicines`,
    item: (id: string) => `${MASTER}/medicines/${enc(id)}`,
    history: (id: string) => `${MASTER}/medicines/${enc(id)}/history`,
  },

  // Platform — BD Geography (read-only)
  geography: {
    divisions: `${MASTER}/bd/divisions`,
    districts: (divisionId: string) => `${MASTER}/bd/divisions/${enc(divisionId)}/districts`,
    cities: (divisionId: string, districtId: string) =>
      `${MASTER}/bd/divisions/${enc(divisionId)}/districts/${enc(districtId)}/cities`,
  },

  // Platform — Doctors, Onboarding & Verification
  doctors: {
    collection: `${PLATFORM}/doctors`, // GET list, POST create (multipart/form-data: doctor JSON + optional photo)
    chambers: (id: string) => `${PLATFORM}/doctors/${enc(id)}/chambers`, // POST
    verify: (id: string) => `${PLATFORM}/doctors/${enc(id)}/verify`, // PATCH
    unverify: (id: string) => `${PLATFORM}/doctors/${enc(id)}/unverify`, // PATCH
  },

  // Platform — POS Offline Events (Bearer, SYSTEM_ADMIN)
  posEvents: {
    collection: `${PLATFORM}/pos/offline-events`, // GET list (filters, paging)
    item: (id: string) => `${PLATFORM}/pos/offline-events/${enc(id)}`, // GET one, with payload
  },

  // Notifications (Internal)
  notifications: {
    broadcast: `${PLATFORM}/notifications`, // POST
  },
} as const;
