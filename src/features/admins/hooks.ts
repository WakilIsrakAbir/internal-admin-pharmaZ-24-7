"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query/keys";
import type { ListParams } from "@/types/api";
import { adminsApi } from "./api";

export function useAdmins(params: ListParams) {
  return useQuery({
    queryKey: [...queryKeys.admins.list, params],
    queryFn: ({ signal }) => adminsApi.list(params, signal),
    placeholderData: keepPreviousData,
  });
}
