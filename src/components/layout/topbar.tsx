"use client";

import { usePathname } from "next/navigation";
import { MenuIcon } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { findNavEntry } from "@/config/navigation";
import { UserMenu } from "@/features/auth/components/user-menu";
import { useUiStore } from "@/stores/ui-store";
import { EnvironmentBadge } from "./environment-badge";
import { ThemeToggle } from "./theme-toggle";

export function Topbar() {
  const pathname = usePathname();
  const entry = findNavEntry(pathname);
  const setNavOpen = useUiStore((state) => state.setNavOpen);

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b bg-background px-3 sm:gap-3 sm:px-5">
      <Button variant="ghost" size="icon-sm" className="md:hidden" aria-label="Open navigation" onClick={() => setNavOpen(true)}>
        <MenuIcon />
      </Button>

      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="flex-nowrap">
          {entry?.group.label && (
            <>
              <BreadcrumbItem className="hidden text-muted-foreground sm:inline-flex">{entry.group.label}</BreadcrumbItem>
              <BreadcrumbSeparator className="hidden sm:inline-flex" />
            </>
          )}
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="truncate font-medium">{entry?.item.title ?? "PharmaZ247 Admin"}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
        <span className="hidden sm:contents">
          <EnvironmentBadge />
        </span>
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
