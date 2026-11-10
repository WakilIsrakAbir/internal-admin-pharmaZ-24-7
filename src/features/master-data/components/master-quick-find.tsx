"use client";

import { useState } from "react";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useMasterTypeahead } from "../hooks";
import type { MasterResource } from "../types";

/** "Quick find" over the resource's typeahead endpoint; picking a result opens its editor. */
export function MasterQuickFind({
  resource,
  onPick,
}: {
  resource: MasterResource;
  onPick: (hit: { id: string; name: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const term = useDebouncedValue(text, 250);
  const results = useMasterTypeahead(resource, term, open);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          <SearchIcon data-icon="inline-start" />
          Quick find
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <Command shouldFilter={false}>
          <CommandInput value={text} onValueChange={setText} placeholder={`Type a ${resource.singular} name…`} />
          <CommandList>
            {results.isFetching && !results.data ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Spinner /> Searching…
              </div>
            ) : (
              <>
                <CommandEmpty>{term.trim() ? "No matches." : "Start typing to search."}</CommandEmpty>
                <CommandGroup>
                  {results.data?.map((hit) => (
                    <CommandItem
                      key={hit.id}
                      value={hit.id}
                      onSelect={() => {
                        setOpen(false);
                        setText("");
                        onPick(hit);
                      }}
                    >
                      {hit.name}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
