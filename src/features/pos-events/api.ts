import { http } from "@/lib/http/client";
import { endpoints } from "@/lib/http/endpoints";
import { isRecord, normalizePage } from "@/lib/http/normalize";
import type { Page } from "@/types/api";
import { parseFilterOptions, parsePosEvent, type FilterOption, type PosEvent } from "./schemas";
import type { EventFilters } from "./use-event-filters";

export const POS_EVENTS_MAX_PAGE_SIZE = 100;

export interface PosEventsPage extends Page<PosEvent> {
  /** Branch and cashier options for the selected company (null without a company filter). */
  filterOptions: { branches: FilterOption[]; cashiers: FilterOption[] } | null;
}

/** Platform — POS Offline Events (Bearer platform JWT, SYSTEM_ADMIN). */
export const posEventsApi = {
  /**
   * GET /api/v1/platform/pos/offline-events
   * companyId, branchId, deviceName (needs companyId), userId, eventId, status[], eventType[],
   * dateFrom/dateTo (BD calendar days), page (0-based), size (≤100). Newest first.
   */
  async list(filters: EventFilters, page: number, size: number, signal?: AbortSignal): Promise<PosEventsPage> {
    const pageSize = Math.min(size, POS_EVENTS_MAX_PAGE_SIZE);
    const raw = await http.get(endpoints.posEvents.collection, {
      signal,
      query: {
        companyId: filters.companyId,
        branchId: filters.companyId ? filters.branchId : undefined,
        deviceName: filters.companyId ? filters.deviceName?.trim() : undefined,
        userId: filters.companyId ? filters.userId : undefined,
        eventId: filters.eventId?.trim(),
        status: filters.status,
        eventType: filters.eventType,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        page: page - 1,
        size: pageSize,
      },
    });
    return {
      ...normalizePage(raw, parsePosEvent, { page, size: pageSize }),
      filterOptions: parseFilterOptions(raw),
    };
  },

  /** GET /api/v1/platform/pos/offline-events/{id}?companyId: the event with its payload. */
  async get(id: string, companyId?: string, signal?: AbortSignal): Promise<PosEvent> {
    const raw = await http.get(endpoints.posEvents.item(id), { signal, query: { companyId } });
    if (!isRecord(raw)) throw new Error("The server returned an unexpected event record.");
    return parsePosEvent(raw);
  },
};
