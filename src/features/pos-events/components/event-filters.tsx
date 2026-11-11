"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon, FilterXIcon, SlidersHorizontalIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { CompanySelect } from "@/features/companies/components/company-select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/utils";
import { EVENT_STATUSES, EVENT_TYPES, type FilterOption } from "../schemas";
import { isUuid, type EventFilters } from "../use-event-filters";

const ALL = "__all__";

function FilterField({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={htmlFor} className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
        {label}
      </Label>
      {children}
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Text input that reports its value after the user stops typing. */
function DebouncedInput({
  id,
  value,
  onCommit,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange"> & { value?: string; onCommit: (value: string) => void }) {
  const [text, setText] = useState(value ?? "");
  const debounced = useDebouncedValue(text, 350);
  const committed = useRef(value ?? "");
  useEffect(() => {
    if (debounced !== committed.current) {
      committed.current = debounced;
      onCommit(debounced);
    }
  }, [debounced, onCommit]);
  return <Input id={id} value={text} onChange={(e) => setText(e.target.value)} {...props} />;
}

function OptionSelect({
  id,
  value,
  options,
  allLabel,
  disabled,
  placeholder,
  onChange,
}: {
  id: string;
  value?: string;
  options: FilterOption[];
  allLabel: string;
  disabled?: boolean;
  placeholder?: string;
  onChange: (value: string | undefined) => void;
}) {
  return (
    <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)} disabled={disabled}>
      <SelectTrigger id={id} className="w-full bg-background">
        <SelectValue placeholder={placeholder ?? allLabel} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            {o.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Chips<T extends string>({
  label,
  values,
  selected,
  onToggle,
}: {
  label: string;
  values: readonly T[];
  selected: T[];
  onToggle: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      <span className="mr-1 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">{label}</span>
      {values.map((value) => {
        const on = selected.includes(value);
        return (
          <button
            key={value}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(value)}
            className={cn(
              "h-7 rounded-full border px-3 font-mono text-[11px] font-medium tracking-wide transition-colors",
              on ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {value}
          </button>
        );
      })}
    </div>
  );
}

export function EventFiltersCard({
  filters,
  options,
  activeCount,
  onChange,
  onClear,
}: {
  filters: EventFilters;
  options: { branches: FilterOption[]; cashiers: FilterOption[] } | null;
  activeCount: number;
  onChange: (patch: Partial<EventFilters>) => void;
  onClear: () => void;
}) {
  const hasCompany = Boolean(filters.companyId);
  const eventIdInvalid = Boolean(filters.eventId) && !isUuid(filters.eventId);
  const toggle = <T extends string>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  // Folded by default so the event table fits the screen; opens by itself when a filter is set.
  const [open, setOpen] = useState(activeCount > 0);

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="pos-event-filters"
          className="flex items-center gap-2 rounded-md text-sm font-medium"
        >
          <SlidersHorizontalIcon className="size-4 text-muted-foreground" />
          Filters
          {activeCount > 0 && (
            <span className="rounded-full bg-primary px-1.5 py-px text-[11px] font-semibold text-primary-foreground tabular-nums">
              {activeCount}
            </span>
          )}
          <ChevronDownIcon className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
        {activeCount > 0 && (
          <Button variant="ghost" size="sm" onClick={onClear}>
            <FilterXIcon data-icon="inline-start" />
            Clear filters
          </Button>
        )}
      </div>
      {/* Lives in the pinned page header: capped height so the table stays visible on short screens. */}
      {open && (
      <CardContent id="pos-event-filters" className="flex max-h-[45vh] flex-col gap-4 overflow-y-auto border-t p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
          <FilterField label="Company" htmlFor="ev-company">
            <CompanySelect
              id="ev-company"
              value={filters.companyId}
              label={filters.companyName}
              onChange={(company) => onChange({ companyId: company?.id, companyName: company?.name })}
            />
          </FilterField>
          <FilterField label="Branch" htmlFor="ev-branch">
            <OptionSelect
              id="ev-branch"
              value={filters.branchId}
              options={options?.branches ?? []}
              allLabel="All branches"
              disabled={!hasCompany}
              placeholder={hasCompany ? "All branches" : "Pick a company first"}
              onChange={(branchId) => onChange({ branchId })}
            />
          </FilterField>
          <FilterField label="Device name" htmlFor="ev-device">
            <DebouncedInput
              id="ev-device"
              key={`device-${filters.companyId ?? "none"}`}
              value={filters.deviceName}
              onCommit={(deviceName) => onChange({ deviceName: deviceName.trim() || undefined })}
              placeholder={hasCompany ? "e.g. Counter 2" : "Pick a company first"}
              disabled={!hasCompany}
              className="bg-background"
            />
          </FilterField>
          <FilterField label="Cashier" htmlFor="ev-cashier">
            <OptionSelect
              id="ev-cashier"
              value={filters.userId}
              options={options?.cashiers ?? []}
              allLabel="Anyone"
              disabled={!hasCompany}
              placeholder={hasCompany ? "Anyone" : "Pick a company first"}
              onChange={(userId) => onChange({ userId })}
            />
          </FilterField>
          <FilterField label="Event ID" htmlFor="ev-id" hint={eventIdInvalid ? "Enter the full event UUID." : undefined}>
            <DebouncedInput
              id="ev-id"
              value={filters.eventId}
              onCommit={(eventId) => onChange({ eventId: eventId.trim() || undefined })}
              placeholder="Terminal idempotency UUID"
              aria-invalid={eventIdInvalid}
              spellCheck={false}
              className="bg-background font-mono text-xs"
            />
          </FilterField>
          <FilterField label="From (BD date)" htmlFor="ev-from">
            <Input
              id="ev-from"
              type="date"
              value={filters.dateFrom ?? ""}
              max={filters.dateTo}
              onChange={(e) => onChange({ dateFrom: e.target.value || undefined })}
              className="bg-background"
            />
          </FilterField>
          <FilterField label="To (BD date)" htmlFor="ev-to">
            <Input
              id="ev-to"
              type="date"
              value={filters.dateTo ?? ""}
              min={filters.dateFrom}
              onChange={(e) => onChange({ dateTo: e.target.value || undefined })}
              className="bg-background"
            />
          </FilterField>
        </div>

        <Separator />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Chips label="Status" values={EVENT_STATUSES} selected={filters.status} onToggle={(v) => onChange({ status: toggle(filters.status, v) })} />
            <Chips label="Type" values={EVENT_TYPES} selected={filters.eventType} onToggle={(v) => onChange({ eventType: toggle(filters.eventType, v) })} />
          </div>
        </div>
      </CardContent>
      )}
    </Card>
  );
}
