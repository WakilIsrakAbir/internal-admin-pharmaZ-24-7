"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftCloseIcon, PanelLeftOpenIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { canSee, navigation, preferencesItem, type NavItem } from "@/config/navigation";
import { env } from "@/config/env";
import { useSessionStore } from "@/features/auth/session-store";
import { cn } from "@/lib/utils";
import { usePreferences } from "@/stores/preferences-store";
import { BrandMark } from "./brand-mark";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({ item, active, collapsed }: { item: NavItem; active: boolean; collapsed: boolean }) {
  const Icon = item.icon;
  const link = (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium text-sidebar-foreground transition-colors",
        "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        "focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none",
        active && "bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary",
        collapsed && "justify-center px-0",
      )}
    >
      <Icon className="size-4 shrink-0" />
      {!collapsed && <span className="truncate">{item.title}</span>}
      {!collapsed && item.badge && (
        <span className="ml-auto rounded-full bg-muted px-1.5 py-px text-[10px] font-medium text-muted-foreground">
          {item.badge}
        </span>
      )}
    </Link>
  );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.title}</TooltipContent>
    </Tooltip>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const collapsed = usePreferences((state) => state.sidebarCollapsed);
  const toggleSidebar = usePreferences((state) => state.toggleSidebar);
  const roles = useSessionStore((state) => state.profile?.roles);

  return (
    <aside
      className={cn(
        "flex h-full shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-out",
        collapsed ? "w-16" : "w-60",
      )}
    >
      <div className={cn("flex h-12 shrink-0 items-center gap-2.5 border-b border-sidebar-border", collapsed ? "justify-center" : "px-4")}>
        <BrandMark />
        {!collapsed && (
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold text-foreground">PharmaZ247</p>
            <p className="truncate text-[11px] text-muted-foreground">Internal Admin</p>
          </div>
        )}
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <nav aria-label="Main" className="flex flex-col gap-5 p-2.5">
          {navigation.map((group, index) => {
            const items = group.items.filter((item) => canSee(item, roles));
            if (!items.length) return null;
            return (
              <div key={group.label ?? index} className="flex flex-col gap-0.5">
                {group.label &&
                  (collapsed ? (
                    <div className="mx-auto mb-1 h-px w-6 bg-sidebar-border" />
                  ) : (
                    <p className="px-2.5 pb-1 text-[11px] font-medium tracking-wider text-muted-foreground/80 uppercase">
                      {group.label}
                    </p>
                  ))}
                {items.map((item) => (
                  <NavLink key={item.href} item={item} active={isActive(pathname, item.href)} collapsed={collapsed} />
                ))}
              </div>
            );
          })}
        </nav>
      </ScrollArea>

      <div className="flex shrink-0 flex-col gap-0.5 border-t border-sidebar-border p-2.5">
        <NavLink item={preferencesItem} active={isActive(pathname, preferencesItem.href)} collapsed={collapsed} />
        <div className={cn("flex items-center", collapsed ? "justify-center" : "justify-between pl-2.5")}>
          {!collapsed && <span className="text-[11px] text-muted-foreground tabular-nums">v{env.appVersion}</span>}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={toggleSidebar}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {collapsed ? <PanelLeftOpenIcon /> : <PanelLeftCloseIcon />}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {collapsed ? "Expand" : "Collapse"} sidebar <span className="ml-1 opacity-70">Ctrl+B</span>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </aside>
  );
}
