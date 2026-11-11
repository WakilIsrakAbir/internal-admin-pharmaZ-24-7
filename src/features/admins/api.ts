import { http } from "@/lib/http/client";
import { endpoints } from "@/lib/http/endpoints";
import { normalizePage } from "@/lib/http/normalize";
import { applyClientPaging, includesTerm } from "@/lib/http/query";
import type { ListParams, Page } from "@/types/api";
import { parseAdmin, toAdminPayload, type AdminFormValues, type PlatformAdmin } from "./schemas";

/** PlatformAdminController (Bearer platform JWT) */
export const adminsApi = {
  /** GET /api/v1/platform/admins: all admins, no query parameters; searched and paged locally. */
  async list(params: ListParams, signal?: AbortSignal): Promise<Page<PlatformAdmin>> {
    const raw = await http.get(endpoints.admins.collection, { signal });
    return applyClientPaging(normalizePage(raw, parseAdmin, params), params, {
      matches: (a, term) => includesTerm(term, a.name, a.email),
      isActive: (a) => a.active,
      clientSide: true,
    });
  },

  /** POST /api/v1/platform/admins, body CreatePlatformAdminRequest */
  async create(values: AdminFormValues) {
    await http.post(endpoints.admins.collection, toAdminPayload(values));
  },

  /** PATCH /api/v1/platform/admins/{id}/deactivate */
  async deactivate(id: string) {
    await http.patch(endpoints.admins.deactivate(id));
  },
};
