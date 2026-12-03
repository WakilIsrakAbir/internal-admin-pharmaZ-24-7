"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { queryKeys } from "@/lib/query/keys";
import { medicinesApi, MEDICINE_HISTORY_DEFAULT_SIZE } from "./api";
import type { MedicineListFilters, MedicineUpdateValues } from "./schemas";

export function useMedicines(params: MedicineListFilters, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.medicines.list(params),
    queryFn: ({ signal }) => medicinesApi.list(params, signal),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

export function useMedicine(id: string | null | undefined, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.medicines.detail(id ?? ""),
    queryFn: ({ signal }) => medicinesApi.get(id!, signal),
    enabled: Boolean(id) && (options.enabled ?? true),
  });
}

export function useMedicineHistory(
  id: string | null | undefined,
  page = 1,
  size = MEDICINE_HISTORY_DEFAULT_SIZE,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: queryKeys.medicines.history(id ?? "", page, size),
    queryFn: ({ signal }) => medicinesApi.history(id!, page, size, signal),
    placeholderData: keepPreviousData,
    enabled: Boolean(id) && (options.enabled ?? true),
  });
}

export function useUpdateMedicine() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: MedicineUpdateValues }) => medicinesApi.update(id, values),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.medicines.all });
      if (!result.changed) {
        notify.info("No changes recorded", `${result.item.productName} already matched those values.`);
        return;
      }
      const repriced = result.change?.productsRepriced ?? 0;
      const summary =
        repriced > 0
          ? `${result.item.productName} saved · ${repriced} pharmacy product${repriced === 1 ? "" : "s"} re-priced.`
          : `${result.item.productName} saved.`;
      notify.success("Medicine updated", summary);
    },
  });
}
