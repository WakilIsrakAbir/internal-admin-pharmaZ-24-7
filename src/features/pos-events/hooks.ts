"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { posEventsApi } from "./api";
import { isUuid, type EventFilters } from "./use-event-filters";

export function usePosEvents(filters: EventFilters, page: number, size: number) {
  // An Event ID that is not a UUID would be rejected by the API, so it is not sent.
  const effective: EventFilters = { ...filters, eventId: isUuid(filters.eventId) ? filters.eventId : undefined };
  return useQuery({
    queryKey: ["pos-events", "list", effective, page, size] as const,
    queryFn: ({ signal }) => posEventsApi.list(effective, page, size, signal),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}

export function usePosEvent(id: string | null, companyId?: string) {
  return useQuery({
    queryKey: ["pos-events", "detail", id, companyId] as const,
    queryFn: ({ signal }) => posEventsApi.get(id!, companyId, signal),
    enabled: Boolean(id),
  });
}
