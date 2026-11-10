"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { queryKeys } from "@/lib/query/keys";
import type { ListParams } from "@/types/api";
import { companiesApi } from "./api";
import type { Company, CompanyUpdateValues, OnboardingValues } from "./schemas";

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

export function useUpdateCompanyModules(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (modules: string[]) => companiesApi.updateModules(id, modules),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.companies.modules(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.companies.detail(id) });
      notify.success("Modules saved");
    },
    onError: (error) => notify.error(error, "Couldn't save modules"),
  });
}
