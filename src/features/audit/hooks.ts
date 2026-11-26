"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query/keys";
import { auditApi } from "./api";
import type { AuditFilters } from "./schemas";

export function useAuditActionTypes() {
  return useQuery({
    queryKey: queryKeys.audit.actionTypes,
    queryFn: ({ signal }) => auditApi.actionTypes(signal),
    staleTime: 10 * 60_000,
  });
}

export function useAuditLogs(filters: AuditFilters, page: number, size: number) {
  return useQuery({
    queryKey: queryKeys.audit.list({ filters, page, size }),
    queryFn: ({ signal }) => auditApi.list(filters, page, size, signal),
    placeholderData: keepPreviousData,
  });
}
