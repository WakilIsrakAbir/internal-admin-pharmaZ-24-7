import type { LatLng } from "./coordinates";

export interface PlaceResult extends LatLng {
  label: string;
}

/**
 * Place search for the branch map pin, via OpenStreetMap Nominatim, the same open data
 * the map tiles come from. Called only when the admin presses Enter or clicks Search (never
 * as-you-type), following Nominatim's usage policy. Results are limited to Bangladesh.
 *
 * This is the app's only call outside the PharmaZ247 API; the Tauri CSP allows exactly
 * this host (tauri.conf.json → connect-src).
 */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceResult[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "6");
  url.searchParams.set("countrycodes", "bd");
  url.searchParams.set("q", query);
  const response = await fetch(url, { signal, headers: { Accept: "application/json", "Accept-Language": "en" } });
  if (!response.ok) throw new Error(`Place search failed (HTTP ${response.status}).`);
  const rows = (await response.json()) as { display_name?: string; lat?: string; lon?: string }[];
  return rows
    .map((row) => ({ label: row.display_name ?? "", lat: Number(row.lat), lng: Number(row.lon) }))
    .filter((row) => row.label && Number.isFinite(row.lat) && Number.isFinite(row.lng));
}
