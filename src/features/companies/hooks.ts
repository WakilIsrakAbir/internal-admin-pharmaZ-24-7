"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { queryKeys } from "@/lib/query/keys";
import type { ListParams } from "@/types/api";
import { companiesApi } from "./api";
import type { Company, CompanyModules, CompanyUpdateValues, OnboardingValues } from "./schemas";

export function useCompanies(params: ListParams, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.companies.list(params),
    queryFn: ({ signal }) => companiesApi.list(params, signal),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

export function useCompany(id: string | null) {
  return useQuery({
    queryKey: queryKeys.companies.detail(id ?? ""),
    queryFn: ({ signal }) => companiesApi.get(id!, signal),
    enabled: Boolean(id),
  });
}

export function useCompanyModules(id: string | null) {
  return useQuery({
    queryKey: queryKeys.companies.modules(id ?? ""),
    queryFn: ({ signal }) => companiesApi.modules(id!, signal),
    enabled: Boolean(id),
  });
}

export function useCreateCompany() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: OnboardingValues) => companiesApi.create(values),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
      notify.success(
        "Company onboarded",
        `${created.name} was created${created.tenantCode ? ` with tenant code ${created.tenantCode}` : ""}.`,
      );
    },
  });
}

export function useUpdateCompany() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ company, values }: { company: Company; values: CompanyUpdateValues }) =>
      companiesApi.update(company.id, values),
    onSuccess: (_void, { values }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
      notify.success("Company updated", `${values.name} has been saved.`);
    },
  });
}

export function useSetCompanyStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, active }: { ids: string[]; active: boolean; label: string }) =>
      companiesApi.setStatus(ids, active),
    onSuccess: (_void, { active, label }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
      notify.success(active ? "Activated" : "Deactivated", label);
    },
    onError: (error) => notify.error(error, "Couldn't change the status"),
  });
}

/**
 * Switches one module on or off: PUT /companies/{id}/modules with the full new set. The switch
 * moves at once (optimistic) and snaps back if the server refuses.
 */
export function useSwitchCompanyModule(id: string) {
  const queryClient = useQueryClient();
  const key = queryKeys.companies.modules(id);
  return useMutation({
    mutationFn: ({ modules }: { modules: string[]; label: string; on: boolean }) => companiesApi.updateModules(id, modules),
    onMutate: async ({ modules }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<CompanyModules>(key);
      if (previous) {
        queryClient.setQueryData<CompanyModules>(key, {
          granted: modules,
          inactive: previous.inactive.filter((k) => modules.includes(k)),
        });
      }
      return { previous };
    },
    onError: (error, { label }, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      notify.error(error, `Couldn't change ${label}`);
    },
    onSuccess: (_void, { label, on }) => notify.success(on ? `${label} turned on` : `${label} turned off`),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
      void queryClient.invalidateQueries({ queryKey: queryKeys.companies.detail(id) });
    },
  });
}
