"use client";

import { useState } from "react";
import { ChevronRightIcon, MapPinIcon, SearchIcon } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { PageHeader } from "@/components/layout/page-header";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCities, useDistricts, useDivisions } from "../hooks";
import type { GeoOption } from "../schemas";

interface ColumnProps {
  title: string;
  options: GeoOption[] | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  selectedId?: string;
  onSelect?: (id: string) => void;
  placeholder?: string;
}

function GeoColumn({ title, options, isLoading, error, onRetry, selectedId, onSelect, placeholder }: ColumnProps) {
  const [filter, setFilter] = useState("");
  const term = filter.trim().toLowerCase();
  const visible = (options ?? []).filter(
    (o) => !term || o.name.toLowerCase().includes(term) || o.nameBn?.includes(filter.trim()),
  );

  return (
    <section className="flex min-h-0 flex-col overflow-hidden rounded-lg border bg-card">
      <header className="flex flex-col gap-2.5 border-b p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">{title}</h2>
          {options && <span className="text-xs text-muted-foreground tabular-nums">{formatNumber(options.length)}</span>}
        </div>
        <InputGroup className="h-7">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder={`Filter ${title.toLowerCase()}…`}
            disabled={!options?.length}
          />
        </InputGroup>
      </header>

      <ScrollArea className="min-h-0 flex-1">
        {placeholder ? (
          <p className="p-6 text-center text-xs text-muted-foreground">{placeholder}</p>
        ) : isLoading ? (
          <div className="flex flex-col gap-1.5 p-2">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-8" />
            ))}
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={onRetry} className="py-6" />
        ) : visible.length === 0 ? (
          <p className="p-6 text-center text-xs text-muted-foreground">Nothing found.</p>
        ) : (
          <ul className="flex flex-col p-1.5">
            {visible.map((option) => {
              const selected = option.id === selectedId;
              const content = (
                <>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate">{option.name}</span>
                    {option.nameBn && <span className="truncate text-xs text-muted-foreground">{option.nameBn}</span>}
                  </span>
                  {onSelect && <ChevronRightIcon className="size-3.5 shrink-0 opacity-50" />}
                </>
              );
              return (
                <li key={option.id}>
                  {onSelect ? (
                    <button
                      type="button"
                      onClick={() => onSelect(option.id)}
                      aria-pressed={selected}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-accent",
                        selected && "bg-primary/10 text-primary hover:bg-primary/10",
                      )}
                    >
                      {content}
                    </button>
                  ) : (
                    <div className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-sm">{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </ScrollArea>
    </section>
  );
}

export function GeographyBrowser() {
  const [divisionId, setDivisionId] = useState<string>();
  const [districtId, setDistrictId] = useState<string>();
  const divisions = useDivisions();
  const districts = useDistricts(divisionId);
  const cities = useCities(divisionId, districtId);

  return (
    <div className="flex h-[calc(100vh-8.5rem)] min-h-[480px] flex-col">
      <PageHeader
        title="BD Geography"
        description="Bangladesh divisions, districts and cities used for company addresses. Read-only reference data."
      />
      {divisions.data?.length === 0 ? (
        <EmptyState icon={MapPinIcon} title="No geography data" description="The API returned no divisions." />
      ) : (
        <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-3">
          <GeoColumn
            title="Divisions"
            options={divisions.data}
            isLoading={divisions.isLoading}
            error={divisions.error}
            onRetry={() => void divisions.refetch()}
            selectedId={divisionId}
            onSelect={(id) => {
              setDivisionId(id);
              setDistrictId(undefined);
            }}
          />
          <GeoColumn
            title="Districts"
            options={districts.data}
            isLoading={districts.isLoading}
            error={districts.error}
            onRetry={() => void districts.refetch()}
            selectedId={districtId}
            onSelect={setDistrictId}
            placeholder={divisionId ? undefined : "Select a division to see its districts."}
          />
          <GeoColumn
            title="Cities"
            options={cities.data}
            isLoading={cities.isLoading}
            error={cities.error}
            onRetry={() => void cities.refetch()}
            placeholder={districtId ? undefined : "Select a district to see its cities."}
          />
        </div>
      )}
    </div>
  );
}
