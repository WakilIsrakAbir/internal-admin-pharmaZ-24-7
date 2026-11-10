"use client";

import { useState } from "react";
import { CheckIcon, ChevronDownIcon, KeyRoundIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { usePlatformKeyStatus } from "@/features/platform-key/platform-key";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/utils";
import { useCompanies } from "../hooks";

/**
 * Single-company filter with server search (GET /platform/companies?q=). The companies list
 * needs the platform API key; without it the picker explains how to enable it.
 */
export function CompanySelect({
  value,
  label,
  onChange,
  allLabel = "All companies",
  className,
  id,
}: {
  value?: string;
  label?: string;
  onChange: (company: { id: string; name: string } | null) => void;
  allLabel?: string;
  className?: string;
  id?: string;
}) {
  const keyStatus = usePlatformKeyStatus();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search, 300);
  const results = useCompanies({ page: 1, size: 20, search: term, status: "all" }, { enabled: open && keyStatus === "set" });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("w-full justify-between bg-background font-normal", !value && "text-muted-foreground", className)}
        >
          <span className="truncate">{value ? (label ?? "Selected company") : allLabel}</span>
          <ChevronDownIcon className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        {keyStatus === "missing" ? (
          <div className="flex flex-col items-center gap-2 p-5 text-center text-sm">
            <KeyRoundIcon className="size-5 text-muted-foreground" />
            <p className="text-muted-foreground">Filtering by company needs the platform API key.</p>
            <Button asChild size="sm" variant="outline">
              <Link href="/preferences">Open Preferences</Link>
            </Button>
          </div>
        ) : (
          <Command shouldFilter={false}>
            <CommandInput value={search} onValueChange={setSearch} placeholder="Search company name or tenant code…" />
            <CommandList>
              <CommandGroup>
                <CommandItem
                  value="__all__"
                  onSelect={() => {
                    onChange(null);
                    setOpen(false);
                  }}
                >
                  <CheckIcon className={cn(!value ? "opacity-100" : "opacity-0")} />
                  {allLabel}
                </CommandItem>
              </CommandGroup>
              {results.isFetching && !results.data ? (
                <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                  <Spinner /> Searching…
                </div>
              ) : (
                <>
                  <CommandEmpty>{results.isError ? "Couldn't load companies." : "No companies found."}</CommandEmpty>
                  <CommandGroup>
                    {results.data?.items.map((company) => (
                      <CommandItem
                        key={company.id}
                        value={company.id}
                        onSelect={() => {
                          onChange({ id: company.id, name: company.name });
                          setOpen(false);
                        }}
                      >
                        <CheckIcon className={cn(value === company.id ? "opacity-100" : "opacity-0")} />
                        <span className="truncate">{company.name}</span>
                        {company.tenantCode && (
                          <span className="ml-auto truncate font-mono text-[11px] text-muted-foreground">{company.tenantCode}</span>
                        )}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}
            </CommandList>
          </Command>
        )}
      </PopoverContent>
    </Popover>
  );
}
