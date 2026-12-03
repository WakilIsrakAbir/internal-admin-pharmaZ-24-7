import type { ListParams } from "@/types/api";

/** Query-key factory. Invalidate by prefix, e.g. queryKeys.companies.all. */
export const queryKeys = {
  me: ["auth", "me"] as const,
  companies: {
    all: ["companies"] as const,
    list: (params: ListParams) => ["companies", "list", params] as const,
    detail: (id: string) => ["companies", "detail", id] as const,
    modules: (id: string) => ["companies", "modules", id] as const,
  },
  modules: {
    catalog: ["modules", "catalog"] as const,
  },
  admins: {
    all: ["admins"] as const,
    list: ["admins", "list"] as const,
  },
  doctors: {
    all: ["doctors"] as const,
    list: (params: unknown) => ["doctors", "list", params] as const,
  },
  audit: {
    all: ["audit"] as const,
    actionTypes: ["audit", "action-types"] as const,
    list: (params: unknown) => ["audit", "list", params] as const,
  },
  masterData: {
    all: (resource: string) => ["master-data", resource] as const,
    list: (resource: string, params: ListParams) => ["master-data", resource, "list", params] as const,
    detail: (resource: string, key: string) => ["master-data", resource, "detail", key] as const,
  },
  medicines: {
    all: ["medicines"] as const,
    list: (params: unknown) => ["medicines", "list", params] as const,
    detail: (id: string) => ["medicines", "detail", id] as const,
    history: (id: string, page: number, size: number) => ["medicines", "history", id, page, size] as const,
  },
  geography: {
    divisions: ["geography", "divisions"] as const,
    districts: (divisionId: string) => ["geography", "districts", divisionId] as const,
    cities: (divisionId: string, districtId: string) => ["geography", "cities", divisionId, districtId] as const,
  },
} as const;
