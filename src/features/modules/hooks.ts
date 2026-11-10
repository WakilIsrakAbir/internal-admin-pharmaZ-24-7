"use client";

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query/keys";
import { modulesApi } from "./api";

export function useModuleCatalog() {
  return useQuery({
    queryKey: queryKeys.modules.catalog,
    queryFn: ({ signal }) => modulesApi.catalog(signal),
    staleTime: 30 * 60_000,
  });
}
