import { http } from "@/lib/http/client";
import { endpoints } from "@/lib/http/endpoints";
import { normalizePage } from "@/lib/http/normalize";
import { applyClientPaging, includesTerm } from "@/lib/http/query";
import type { ListParams, Page } from "@/types/api";
import { parseAdmin, type PlatformAdmin } from "./schemas";

/** Platform Admin Management (Bearer platform JWT, read-only seeded admins). */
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
};
