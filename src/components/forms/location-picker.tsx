"use client";

import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { MapPinIcon, SearchIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { BANGLADESH_CENTER, formatCoordinate, parseCoordinates } from "@/lib/geo/coordinates";
import { searchPlaces, type PlaceResult } from "@/lib/geo/place-search";
import { cn } from "@/lib/utils";

const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const PIN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 32" width="30" height="40"><path d="M12 0C5.4 0 0 5.3 0 11.9 0 20.8 12 32 12 32s12-11.2 12-20.1C24 5.3 18.6 0 12 0z" fill="#0f766e" stroke="#ffffff" stroke-width="1.5"/><circle cx="12" cy="12" r="4.5" fill="#ffffff"/></svg>';

/**
 * Location picker on OpenStreetMap via Leaflet. Click the map or drag the pin; search a place or
 * paste a Google Maps link; or type coordinates in the latitude/longitude fields (`lat`/`lng`).
 * Leaflet touches `window` when it loads, so it is imported on the client only.
 */
export function LocationPicker({
  lat,
  lng,
  onChange,
  invalid,
  hint = "Click the map or drag the pin to the exact location.",
  searchAriaLabel = "Search for location",
}: {
  lat: string;
  lng: string;
  onChange: (lat: string, lng: string) => void;
  invalid?: boolean;
  hint?: string;
  searchAriaLabel?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<typeof Leaflet | null>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const markerRef = useRef<Leaflet.Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const latNum = Number(lat);
  const lngNum = Number(lng);
  const hasPin =
    lat.trim() !== "" &&
    lng.trim() !== "" &&
    Math.abs(latNum) <= 90 &&
    Math.abs(lngNum) <= 180 &&
    Number.isFinite(latNum) &&
    Number.isFinite(lngNum);

  /** For event handlers (search results, coordinates typed in the search box). */
  const place = (nextLat: number, nextLng: number) => onChange(formatCoordinate(nextLat), formatCoordinate(nextLng));
  /** For Leaflet's listeners, registered once in an effect but always calling the latest `onChange`. */
  const emit = useEffectEvent(place);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | undefined;
    void import("leaflet").then((module) => {
      const L = (module as unknown as { default?: typeof Leaflet }).default ?? (module as unknown as typeof Leaflet);
      if (cancelled || !containerRef.current) return;
      leafletRef.current = L;
      const map = L.map(containerRef.current, { center: [BANGLADESH_CENTER.lat, BANGLADESH_CENTER.lng], zoom: 7 });
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
      map.on("click", (event: Leaflet.LeafletMouseEvent) => emit(event.latlng.lat, event.latlng.lng));
      observer = new ResizeObserver(() => map.invalidateSize());
      observer.observe(containerRef.current);
      mapRef.current = map;
      setReady(true);
    });
    return () => {
      cancelled = true;
      observer?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Keep the pin in sync with the latitude/longitude values.
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;
    if (!hasPin) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    if (!markerRef.current) {
      const icon = L.divIcon({ className: "", html: PIN_SVG, iconSize: [30, 40], iconAnchor: [15, 39] });
      const marker = L.marker([latNum, lngNum], { draggable: true, icon, keyboard: false }).addTo(map);
      marker.on("dragend", () => {
        const position = marker.getLatLng();
        emit(position.lat, position.lng);
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([latNum, lngNum]);
    }
    if (map.getZoom() < 15 || !map.getBounds().contains([latNum, lngNum])) {
      map.setView([latNum, lngNum], Math.max(map.getZoom(), 16));
    }
  }, [ready, hasPin, latNum, lngNum]);

  async function runSearch() {
    setSearchError(null);
    const coordinates = parseCoordinates(query);
    if (coordinates) {
      place(coordinates.lat, coordinates.lng);
      setResults(null);
      return;
    }
    if (query.trim().length < 3) {
      setSearchError("Type at least 3 characters, or paste coordinates or a Google Maps link.");
      return;
    }
    setSearching(true);
    try {
      const found = await searchPlaces(query.trim());
      setResults(found);
      if (found.length === 0) setSearchError("No places found. Try a nearby landmark or paste a Google Maps link.");
    } catch {
      setSearchError("Place search is unavailable right now. Click the map or type the coordinates instead.");
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <InputGroup>
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void runSearch();
              }
              if (event.key === "Escape") setResults(null);
            }}
            placeholder="Search a place, or paste a Google Maps link or coordinates"
            aria-label={searchAriaLabel}
          />
          <InputGroupAddon align="inline-end">
            {query && (
              <InputGroupButton
                size="icon-xs"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  setResults(null);
                  setSearchError(null);
                }}
              >
                <XIcon />
              </InputGroupButton>
            )}
            <InputGroupButton size="xs" variant="secondary" onClick={() => void runSearch()} disabled={searching}>
              {searching ? <Spinner /> : "Search"}
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        {results && results.length > 0 && (
          <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-lg border bg-popover p-1 shadow-lg" role="listbox">
            {results.map((result) => (
              <li key={`${result.lat},${result.lng}`}>
                <button
                  type="button"
                  className="flex w-full items-start gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-accent"
                  onClick={() => {
                    place(result.lat, result.lng);
                    setResults(null);
                  }}
                >
                  <MapPinIcon className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span className="line-clamp-2">{result.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {searchError && <p className="text-xs text-muted-foreground">{searchError}</p>}

      {/* `isolate` keeps Leaflet's high z-indexes below dialogs and the sticky bar. Leaflet adds its
          own classes to the inner div, so that div's className must never change on re-render. */}
      <div
        className={cn(
          "isolate h-80 w-full overflow-hidden rounded-lg border bg-muted",
          invalid && "border-destructive ring-3 ring-destructive/20",
        )}
      >
        <div ref={containerRef} className="size-full" aria-label="Map: click to place the pin" />
      </div>
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>{hint}</span>
        {hasPin && (
          <Button type="button" variant="ghost" size="xs" onClick={() => onChange("", "")}>
            <XIcon data-icon="inline-start" />
            Clear pin
          </Button>
        )}
      </div>
    </div>
  );
}
