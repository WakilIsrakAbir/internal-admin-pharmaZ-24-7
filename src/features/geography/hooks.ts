"use client";

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query/keys";
import { geographyApi } from "./api";

// Geography rarely changes: cache for the whole session.
const STATIC = { staleTime: Infinity, gcTime: Infinity } as const;

export function useDivisions() {
  return useQuery({
    queryKey: queryKeys.geography.divisions,
    queryFn: ({ signal }) => geographyApi.divisions(signal),
    ...STATIC,
  });
}

export function useDistricts(divisionId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.geography.districts(divisionId ?? ""),
    queryFn: ({ signal }) => geographyApi.districts(divisionId!, signal),
    enabled: Boolean(divisionId),
    ...STATIC,
  });
}

/** Resolves geography ids (as stored on a branch) to display names. */
export function useGeoNames(divisionId?: string, districtId?: string, cityId?: string) {
  const divisions = useDivisions();
  const districts = useDistricts(divisionId);
  const cities = useCities(divisionId, districtId);
  const find = (list: { id: string; name: string }[] | undefined, id?: string) =>
    id ? (list?.find((item) => item.id === id)?.name ?? undefined) : undefined;
  return {
    division: find(divisions.data, divisionId),
    district: find(districts.data, districtId),
    city: find(cities.data, cityId),
    isLoading: divisions.isLoading || districts.isLoading || cities.isLoading,
  };
}

/** Cities are nested under both: /bd/divisions/{divisionId}/districts/{districtId}/cities */
export function useCities(divisionId: string | undefined, districtId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.geography.cities(divisionId ?? "", districtId ?? ""),
    queryFn: ({ signal }) => geographyApi.cities(divisionId!, districtId!, signal),
    enabled: Boolean(divisionId && districtId),
    ...STATIC,
  });
}
