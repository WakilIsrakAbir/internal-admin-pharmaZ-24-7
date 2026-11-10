"use client";

import { useState } from "react";
import { CheckIcon, PlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/utils";
import { useCompanies } from "../hooks";

export interface PickedCompany {
  id: string;
  name: string;
}

/** Multi-select of companies, searched on the server (GET /platform/companies?search=). */
export function CompanyPicker({
  value,
  onChange,
  invalid,
}: {
  value: PickedCompany[];
  onChange: (value: PickedCompany[]) => void;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search, 300);
  const results = useCompanies({ page: 1, size: 20, search: term, status: "active" }, { enabled: open });
  const selectedIds = new Set(value.map((c) => c.id));

  function toggle(company: PickedCompany) {
    onChange(selectedIds.has(company.id) ? value.filter((c) => c.id !== company.id) : [...value, company]);
  }

  return (
    <div className="flex flex-col gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            aria-invalid={invalid}
            className={cn("w-fit", invalid && "border-destructive")}
          >
            <PlusIcon data-icon="inline-start" />
            {value.length ? "Add more companies" : "Choose companies"}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 p-0">
          <Command shouldFilter={false}>
            <CommandInput value={search} onValueChange={setSearch} placeholder="Search active companies…" />
            <CommandList>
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
                        onSelect={() => toggle({ id: company.id, name: company.name })}
                      >
                        <CheckIcon className={cn(selectedIds.has(company.id) ? "opacity-100" : "opacity-0")} />
                        <span className="truncate">{company.name}</span>
                        {company.tenantCode && (
                          <span className="ml-auto font-mono text-xs text-muted-foreground">{company.tenantCode}</span>
                        )}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Selected companies">
          {value.map((company) => (
            <li
              key={company.id}
              className="inline-flex h-7 items-center gap-1 rounded-md border bg-muted/50 pr-1 pl-2.5 text-xs font-medium"
            >
              {company.name}
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Remove ${company.name}`}
                onClick={() => toggle(company)}
              >
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
