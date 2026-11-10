import { http } from "@/lib/http/client";
import { endpoints } from "@/lib/http/endpoints";
import { extractArray, isRecord } from "@/lib/http/normalize";
import { parseGeoOption, sortByName, type GeoOption } from "./schemas";

function toOptions(raw: unknown): GeoOption[] {
  return sortByName((extractArray(raw) ?? []).filter(isRecord).map(parseGeoOption));
}

/** PlatformBdGeographyController (read-only). */
export const geographyApi = {
  divisions: async (signal?: AbortSignal) => toOptions(await http.get(endpoints.geography.divisions, { signal })),
  districts: async (divisionId: string, signal?: AbortSignal) =>
    toOptions(await http.get(endpoints.geography.districts(divisionId), { signal })),
  cities: async (divisionId: string, districtId: string, signal?: AbortSignal) =>
    toOptions(await http.get(endpoints.geography.cities(divisionId, districtId), { signal })),
};
