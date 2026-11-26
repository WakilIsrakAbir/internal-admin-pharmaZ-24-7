"use client";

import { useState } from "react";
import { CheckIcon, ExternalLinkIcon, Link2Icon, MapPinIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { StatusBadge } from "@/components/feedback/status-badge";
import { formatCoordinate, parseCoordinates } from "@/lib/geo/coordinates";
import { cn } from "@/lib/utils";

/**
 * Offline coordinate & Google Maps URL parser. Extracts latitude and longitude from a pasted
 * Google Maps share link or `lat, lng` coordinate text with zero external network calls.
 */
export function LocationPicker({
  lat,
  lng,
  invalid,
  hint = "Paste a Google Maps link or type coordinates to fill latitude & longitude.",
  searchAriaLabel = "Paste a Google Maps link or coordinates",
  onChange,
}: {
  lat: string;
  lng: string;
  invalid?: boolean;
  hint?: string;
  searchAriaLabel?: string;
  onChange: (lat: string, lng: string) => void;
}) {
  const [input, setInput] = useState("");
  const [parseError, setParseError] = useState<string | null>(null);
  const [appliedFlash, setAppliedFlash] = useState(false);

  const latNum = Number(lat);
  const lngNum = Number(lng);
  const hasPin =
    lat.trim() !== "" &&
    lng.trim() !== "" &&
    Math.abs(latNum) <= 90 &&
    Math.abs(lngNum) <= 180 &&
    Number.isFinite(latNum) &&
    Number.isFinite(lngNum);

  function applyInput(rawText: string) {
    setParseError(null);
    const trimmed = rawText.trim();
    if (!trimmed) {
      setParseError("Paste a Google Maps link or enter coordinates like 23.7465, 90.3760.");
      return;
    }
    const coords = parseCoordinates(trimmed);
    if (!coords) {
      setParseError("Could not read coordinates. Paste a Google Maps pin URL or enter \"lat, lng\" numbers.");
      return;
    }
    onChange(formatCoordinate(coords.lat), formatCoordinate(coords.lng));
    setAppliedFlash(true);
    window.setTimeout(() => setAppliedFlash(false), 1500);
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-lg border bg-muted/30 p-3.5",
        invalid && "border-destructive ring-3 ring-destructive/20",
      )}
    >
      <InputGroup>
        <InputGroupAddon>
          <Link2Icon />
        </InputGroupAddon>
        <InputGroupInput
          value={input}
          onChange={(event) => {
            const next = event.target.value;
            setInput(next);
            if (parseError) setParseError(null);
            // Auto-apply immediately when a valid Google Maps link or coordinate pair is pasted.
            const auto = parseCoordinates(next);
            if (auto && (next.includes("http") || next.includes(","))) {
              onChange(formatCoordinate(auto.lat), formatCoordinate(auto.lng));
              setAppliedFlash(true);
              window.setTimeout(() => setAppliedFlash(false), 1500);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              applyInput(input);
            }
          }}
          placeholder="Paste a Google Maps URL or coordinates (e.g. 23.7465, 90.3760)"
          aria-label={searchAriaLabel}
        />
        <InputGroupAddon align="inline-end">
          {input && (
            <InputGroupButton
              size="icon-xs"
              aria-label="Clear link input"
              onClick={() => {
                setInput("");
                setParseError(null);
              }}
            >
              <XIcon />
            </InputGroupButton>
          )}
          <InputGroupButton size="xs" variant="secondary" onClick={() => applyInput(input)}>
            {appliedFlash ? <CheckIcon /> : "Apply"}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>

      {parseError && <p className="text-xs text-destructive">{parseError}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-2">
          {hasPin ? (
            <StatusBadge tone="success">
              <MapPinIcon className="mr-1 size-3" />
              {formatCoordinate(latNum)}, {formatCoordinate(lngNum)}
            </StatusBadge>
          ) : (
            <span>{hint}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <a
            href={hasPin ? `https://www.google.com/maps?q=${latNum},${lngNum}` : "https://www.google.com/maps"}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-primary hover:underline"
          >
            {hasPin ? "Open in Maps" : "Pick on Google Maps"}
            <ExternalLinkIcon className="size-3" />
          </a>
          {hasPin && (
            <Button type="button" variant="ghost" size="xs" onClick={() => onChange("", "")}>
              <XIcon data-icon="inline-start" />
              Clear
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
