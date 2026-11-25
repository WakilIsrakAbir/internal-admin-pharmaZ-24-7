import { http } from "@/lib/http/client";
import { endpoints } from "@/lib/http/endpoints";
import { extractArray, isRecord } from "@/lib/http/normalize";
import { parseModule, sortModules, type ModuleItem } from "./schemas";

/** PlatformModuleController */
export const modulesApi = {
  /** GET /api/v1/platform/modules */
  async catalog(signal?: AbortSignal): Promise<ModuleItem[]> {
    const raw = await http.get(endpoints.modules.catalog, { signal });
    return sortModules((extractArray(raw) ?? []).filter(isRecord).map(parseModule).filter((m) => m.key));
  },
};
