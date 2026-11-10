"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { queryKeys } from "@/lib/query/keys";
import type { ListParams } from "@/types/api";
import { adminsApi } from "./api";
import type { AdminFormValues, PlatformAdmin } from "./schemas";

export function useAdmins(params: ListParams) {
  return useQuery({
    queryKey: [...queryKeys.admins.list, params],
    queryFn: ({ signal }) => adminsApi.list(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useCreateAdmin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: AdminFormValues) => adminsApi.create(values),
    onSuccess: (_void, values) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admins.all });
      notify.success("Admin created", `${values.firstName} ${values.lastName} can now sign in with ${values.email}.`);
    },
  });
}

export function useDeactivateAdmin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (admin: PlatformAdmin) => adminsApi.deactivate(admin.id),
    onSuccess: (_void, admin) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admins.all });
      notify.success("Admin deactivated", `${admin.name} can no longer sign in.`);
    },
    onError: (error) => notify.error(error, "Couldn't deactivate the admin"),
  });
}
