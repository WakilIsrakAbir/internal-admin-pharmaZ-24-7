/**
 * Every API endpoint the app calls: the single place to audit "only the given API".
 *
 * Paths marked ASSUMED are not spelled out in the original plan (it lists those
 * resources as "CRUD" / "status toggles"). Confirm them against the backend and
 * adjust here only.
 */
const V1 = "/api/v1";
const PLATFORM = `${V1}/platform`;
const MASTER = `${PLATFORM}/master-data`;

const enc = (id: string) => encodeURIComponent(id);

export const endpoints = {
  // PlatformAuthController
  auth: {
    login: `${V1}/auth/platform/login`,
    refresh: `${V1}/auth/platform/refresh`,
    me: `${V1}/auth/platform/me`,
  },

  // PlatformAdminController
  admins: {
    collection: `${PLATFORM}/admins`, // GET list, POST create
    deactivate: (id: string) => `${PLATFORM}/admins/${enc(id)}/deactivate`, // PATCH
  },

  // PlatformCompanyController
  companies: {
    collection: `${PLATFORM}/companies`, // GET list, POST create
    item: (id: string) => `${PLATFORM}/companies/${enc(id)}`, // GET detail, PUT update
    status: `${PLATFORM}/companies/status`, // PATCH (company id(s) in the body)
    modules: (id: string) => `${PLATFORM}/companies/${enc(id)}/modules`, // GET, PUT
  },

  // PlatformModuleController
  modules: {
    catalog: `${PLATFORM}/modules`, // GET
  },

  // PlatformLookupAdminController:        GET/POST {collection}, PUT/DELETE {collection}/{code}
  // PlatformManufacturerAdminController:  GET/POST {collection}, GET {collection}/search,
  //                                       GET/PUT/DELETE {collection}/{id}, PATCH {collection}/{id}/status
  // PlatformLabTestAdminController:       GET/POST {collection}, GET/PUT/DELETE {collection}/{id},
  //                                       PATCH {collection}/{id}/status
  masterData: {
    dosageForms: `${MASTER}/dosage-forms`,
    units: `${MASTER}/units`,
    manufacturers: `${MASTER}/manufacturers`,
    manufacturersSearch: `${MASTER}/manufacturers/search`,
    labTests: `${MASTER}/lab-tests`,
    /** {collection}/{id} or {collection}/{code}: GET detail, PUT update, DELETE. */
    item: (collection: string, key: string) => `${collection}/${enc(key)}`,
    /** PATCH {collection}/{id}/status. ASSUMED body: { active: boolean }. */
    status: (collection: string, id: string) => `${collection}/${enc(id)}/status`,
  },

  // PlatformBdGeographyController (read-only)
  geography: {
    divisions: `${MASTER}/bd/divisions`,
    districts: (divisionId: string) => `${MASTER}/bd/divisions/${enc(divisionId)}/districts`,
    cities: (divisionId: string, districtId: string) =>
      `${MASTER}/bd/divisions/${enc(divisionId)}/districts/${enc(districtId)}/cities`,
  },

  // PlatformDoctorOnboardingController & PlatformDoctorVerifyController
  doctors: {
    collection: `${PLATFORM}/doctors`, // POST (multipart/form-data: doctor JSON + optional photo)
    chambers: (id: string) => `${PLATFORM}/doctors/${enc(id)}/chambers`, // POST
    verify: (id: string) => `${PLATFORM}/doctors/${enc(id)}/verify`, // PATCH
    unverify: (id: string) => `${PLATFORM}/doctors/${enc(id)}/unverify`, // PATCH
  },

  // Platform — POS Offline Events (Bearer, SYSTEM_ADMIN)
  posEvents: {
    collection: `${PLATFORM}/pos/offline-events`, // GET list (filters, paging)
    item: (id: string) => `${PLATFORM}/pos/offline-events/${enc(id)}`, // GET one, with payload
  },

  // PlatformNotificationController
  notifications: {
    broadcast: `${PLATFORM}/notifications`, // POST
  },
} as const;
