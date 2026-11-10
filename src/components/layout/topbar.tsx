"use client";

import { usePathname } from "next/navigation";
import { SearchIcon } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { findNavEntry } from "@/config/navigation";
import { UserMenu } from "@/features/auth/components/user-menu";
import { useUiStore } from "@/stores/ui-store";
import { EnvironmentBadge } from "./environment-badge";
import { ThemeToggle } from "./theme-toggle";

export function Topbar() {
  const pathname = usePathname();
  const entry = findNavEntry(pathname);
  const setCommandOpen = useUiStore((state) => state.setCommandOpen);

  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b bg-background px-5">
      <Breadcrumb>
        <BreadcrumbList>
          {entry?.group.label && (
            <>
              <BreadcrumbItem className="text-muted-foreground">{entry.group.label}</BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          )}
          <BreadcrumbItem>
            <BreadcrumbPage className="font-medium">{entry?.item.title ?? "PharmaZ247 Admin"}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="ml-auto flex items-center gap-2">
        <EnvironmentBadge />
        <Button
          variant="outline"
          size="sm"
          className="w-60 justify-start font-normal text-muted-foreground"
          onClick={() => setCommandOpen(true)}
        >
          <SearchIcon data-icon="inline-start" />
          Search or jump to…
          <Kbd className="ml-auto">Ctrl K</Kbd>
        </Button>
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
