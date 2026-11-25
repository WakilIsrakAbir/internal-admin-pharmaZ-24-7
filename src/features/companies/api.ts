import { http } from "@/lib/http/client";
import { endpoints } from "@/lib/http/endpoints";
import { isRecord, normalizePage, readString } from "@/lib/http/normalize";
import { applyClientPaging, includesTerm, toListQuery } from "@/lib/http/query";
import type { ListParams, Page } from "@/types/api";
import {
  parseCompany,
  parseCompanyModules,
  toOnboardingPayload,
  toUpdatePayload,
  type Company,
  type CompanyModules,
  type CompanyUpdateValues,
  type OnboardingValues,
} from "./schemas";

function toCompany(raw: unknown): Company {
  if (!isRecord(raw)) throw new Error("The server returned an unexpected company record.");
  return parseCompany(raw);
}

/**
 * PlatformCompanyController. Authenticates with `Authorization: Bearer <platform JWT>`.
 */
export const companiesApi = {
  /** GET /api/v1/platform/companies?q&active&page&size */
  async list(params: ListParams, signal?: AbortSignal): Promise<Page<Company>> {
    const raw = await http.get(endpoints.companies.collection, {
      query: toListQuery(params, { search: "q", status: "active" }),
      signal,
    });
    return applyClientPaging(normalizePage(raw, parseCompany, params), params, {
      matches: (c, term) => includesTerm(term, c.name, c.tenantCode),
      isActive: (c) => c.active,
    });
  },

  /** GET /api/v1/platform/companies/{id} */
  async get(id: string, signal?: AbortSignal): Promise<Company> {
    return toCompany(await http.get(endpoints.companies.item(id), { signal }));
  },

  /**
   * POST /api/v1/platform/companies (OnboardingRequest).
   * Returns the new company's id, name and the tenant code the backend generated (OnboardingResponse).
   */
  async create(values: OnboardingValues): Promise<{ id: string; name: string; tenantCode?: string }> {
    const raw = await http.post(endpoints.companies.collection, toOnboardingPayload(values));
    const data = isRecord(raw) ? raw : {};
    return {
      id: readString(data, ["companyId", "id"]) ?? "",
      name: readString(data, ["companyName", "name"]) ?? values.companyName,
      tenantCode: readString(data, ["tenantCode"]),
    };
  },

  /** PUT /api/v1/platform/companies/{id} (UpdateCompanyRequest) */
  async update(id: string, values: CompanyUpdateValues): Promise<void> {
    await http.put(endpoints.companies.item(id), toUpdatePayload(values));
  },

  /** PATCH /api/v1/platform/companies/status, body { ids, active } (all or nothing) */
  async setStatus(ids: string[], active: boolean): Promise<void> {
    await http.patch(endpoints.companies.status, { ids, active });
  },

  /** GET /api/v1/platform/companies/{id}/modules */
  async modules(id: string, signal?: AbortSignal): Promise<CompanyModules> {
    return parseCompanyModules(await http.get(endpoints.companies.modules(id), { signal }));
  },

  /** PUT /api/v1/platform/companies/{id}/modules, body { modules: [key] } (replaces the set) */
  async updateModules(id: string, modules: string[]): Promise<void> {
    await http.put(endpoints.companies.modules(id), { modules });
  },
};
