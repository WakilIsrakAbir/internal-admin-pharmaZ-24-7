import { http } from "@/lib/http/client";
import { endpoints } from "@/lib/http/endpoints";
import { API_PAGE_BASE, normalizePage } from "@/lib/http/normalize";
import type { Page } from "@/types/api";
import { parseAuditActionTypes, parseAuditEntry, type AuditActionTypeItem, type AuditFilters, type AuditLogEntry } from "./schemas";

export const AUDIT_MIN_SIZE = 1;
export const AUDIT_MAX_SIZE = 2000;

/** Platform Administration — Audit Log (Bearer platform JWT, SYSTEM_ADMIN). */
export const auditApi = {
  /**
   * GET /api/v1/platform/audit?companyId&actionType&from&to&page&size&sort
   * Dates are Asia/Dhaka calendar days (yyyy-MM-dd). Valid sort properties: createdAt, companyName.
   */
  async list(filters: AuditFilters, page: number, size: number, signal?: AbortSignal): Promise<Page<AuditLogEntry>> {
    const pageSize = Math.max(AUDIT_MIN_SIZE, Math.min(AUDIT_MAX_SIZE, size));
    const raw = await http.get(endpoints.audit.collection, {
      signal,
      query: {
        companyId: filters.companyId || undefined,
        actionType: filters.actionType || undefined,
        from: filters.from || undefined,
        to: filters.to || undefined,
        page: page - 1 + API_PAGE_BASE,
        size: pageSize,
        sort: filters.sort || "createdAt:desc",
      },
    });
    return normalizePage(raw, parseAuditEntry, { page, size: pageSize });
  },

  /** GET /api/v1/platform/audit/action-types */
  async actionTypes(signal?: AbortSignal): Promise<AuditActionTypeItem[]> {
    return parseAuditActionTypes(await http.get(endpoints.audit.actionTypes, { signal }));
  },
};
