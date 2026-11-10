import { readId, readString, type Json } from "@/lib/http/normalize";

export interface GeoOption {
  id: string;
  name: string;
  /** Bangla name, when the API provides one. */
  nameBn?: string;
}

export type GeoLevel = "division" | "district" | "city";

export function parseGeoOption(item: Json): GeoOption {
  return {
    id: readId(item, ["id", "code", "divisionId", "districtId", "cityId", "upazilaId"]),
    name: readString(item, ["name", "nameEn", "englishName", "title"]) ?? "Unnamed",
    nameBn: readString(item, ["nameBn", "bnName", "banglaName", "bengaliName", "nameBangla"]),
  };
}

export function sortByName(options: GeoOption[]) {
  return [...options].sort((a, b) => a.name.localeCompare(b.name));
}
