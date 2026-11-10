"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { queryKeys } from "@/lib/query/keys";
import type { ListParams, Page } from "@/types/api";
import { masterDataApi } from "./api";
import { displayName, type MasterFormValues } from "./schemas";
import type { MasterItem, MasterResource } from "./types";

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function useMasterList(resource: MasterResource, params: ListParams) {
  return useQuery({
    queryKey: queryKeys.masterData.list(resource.key, params),
    queryFn: ({ signal }) => masterDataApi.list(resource, params, signal),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

/** Full record for the edit sheet (GET {collection}/{id}), when the resource has a detail endpoint. */
export function useMasterDetail(resource: MasterResource, key: string | undefined) {
  return useQuery({
    queryKey: queryKeys.masterData.detail(resource.key, key ?? ""),
    queryFn: ({ signal }) => masterDataApi.get(resource, key!, signal),
    enabled: resource.supportsDetail && Boolean(key),
    staleTime: 0,
  });
}

export function useMasterTypeahead(resource: MasterResource, term: string, enabled: boolean) {
  return useQuery({
    queryKey: [...queryKeys.masterData.all(resource.key), "typeahead", term] as const,
    queryFn: ({ signal }) => masterDataApi.typeahead(resource, term, signal),
    enabled: enabled && Boolean(resource.typeahead) && term.trim().length > 0,
    staleTime: 30_000,
  });
}

export function useMasterMutations(resource: MasterResource) {
  const queryClient = useQueryClient();
  const allKey = queryKeys.masterData.all(resource.key);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: allKey });

  const save = useMutation({
    mutationFn: ({ item, values, changed }: { item: MasterItem | null; values: MasterFormValues; changed: string[] }) =>
      item ? masterDataApi.update(resource, item, values, changed) : masterDataApi.create(resource, values),
    onSuccess: (_void, { item, values }) => {
      void invalidate();
      const name = String(values[resource.fields[0].name] ?? "");
      notify.success(item ? `${capitalize(resource.singular)} updated` : `${capitalize(resource.singular)} added`, name);
    },
  });

  // Optimistic: flip the switch immediately, roll back if the API refuses.
  const setStatus = useMutation({
    mutationFn: ({ item, active }: { item: MasterItem; active: boolean }) => masterDataApi.setStatus(resource, item, active),
    onMutate: async ({ item, active }) => {
      await queryClient.cancelQueries({ queryKey: allKey });
      const snapshot = queryClient.getQueriesData<Page<MasterItem>>({ queryKey: allKey });
      queryClient.setQueriesData<Page<MasterItem>>({ queryKey: allKey }, (page) =>
        page && "items" in page ? { ...page, items: page.items.map((i) => (i.id === item.id ? { ...i, active } : i)) } : page,
      );
      return { snapshot };
    },
    onError: (error, { item }, context) => {
      context?.snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data));
      notify.error(error, `Couldn't change ${displayName(resource, item)}`);
    },
    onSuccess: (_void, { item, active }) =>
      notify.success(active ? "Activated" : "Deactivated", displayName(resource, item)),
    onSettled: () => void invalidate(),
  });

  const remove = useMutation({
    mutationFn: (item: MasterItem) => masterDataApi.remove(resource, item.id),
    onSuccess: (_void, item) => {
      void invalidate();
      notify.success(`${capitalize(resource.singular)} deleted`, displayName(resource, item));
    },
    onError: (error) => notify.error(error, `Couldn't delete the ${resource.singular}`),
  });

  return { save, setStatus, remove };
}
