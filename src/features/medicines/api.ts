import { http } from "@/lib/http/client";
import { endpoints } from "@/lib/http/endpoints";
import { API_PAGE_BASE, isRecord, normalizePage } from "@/lib/http/normalize";
import type { Page } from "@/types/api";
import {
  DEFAULT_MEDICINE_SORT,
  parseMedicine,
  parseMedicineChangeEntry,
  parseMedicineUpdateResult,
  toMedicineUpdatePayload,
  type Medicine,
  type MedicineChangeEntry,
  type MedicineListFilters,
  type MedicineUpdateResult,
  type MedicineUpdateValues,
} from "./schemas";

export const MEDICINE_HISTORY_DEFAULT_SIZE = 20;

/**
 * Platform — Medicine Master API client (Bearer platform JWT, SYSTEM_ADMIN).
 * Strictly uses the 4 GET / PUT endpoints exposed by PlatformMedicineMasterController.
 */
export const medicinesApi = {
  /** GET /api/v1/platform/master-data/medicines */
  async list(params: MedicineListFilters, signal?: AbortSignal): Promise<Page<Medicine>> {
    const isActive = params.status === "all" ? undefined : params.status === "active";
    const raw = await http.get(endpoints.medicines.collection, {
      signal,
      query: {
        q: params.search?.trim() || undefined,
        dosageForm: params.dosageForm?.trim() || undefined,
        manufacturer: params.manufacturer?.trim() || undefined,
        isActive,
        page: Math.max(0, params.page - 1) + API_PAGE_BASE,
        size: params.size,
        // Server defaults to productName ascending (and relevance when q is set);
        // PharmaZ247 endpoints expect property:direction (colon), not comma.
        sort: params.sort && params.sort !== DEFAULT_MEDICINE_SORT && !params.search?.trim() ? params.sort : undefined,
      },
    });
    return normalizePage(raw, parseMedicine, { page: params.page, size: params.size });
  },

  /** GET /api/v1/platform/master-data/medicines/{id} */
  async get(id: string, signal?: AbortSignal): Promise<Medicine> {
    const raw = await http.get(endpoints.medicines.item(id), { signal });
    if (!isRecord(raw)) throw new Error("The server returned an unexpected medicine record.");
    return parseMedicine(raw);
  },

  /** PUT /api/v1/platform/master-data/medicines/{id} (full replacement of all master fields) */
  async update(id: string, values: MedicineUpdateValues): Promise<MedicineUpdateResult> {
    const raw = await http.put(endpoints.medicines.item(id), toMedicineUpdatePayload(values));
    return parseMedicineUpdateResult(raw);
  },

  /** GET /api/v1/platform/master-data/medicines/{id}/history */
  async history(id: string, page = 1, size = MEDICINE_HISTORY_DEFAULT_SIZE, signal?: AbortSignal): Promise<Page<MedicineChangeEntry>> {
    const raw = await http.get(endpoints.medicines.history(id), {
      signal,
      query: {
        page: Math.max(0, page - 1) + API_PAGE_BASE,
        size,
      },
    });
    return normalizePage(raw, parseMedicineChangeEntry, { page, size });
  },
};
