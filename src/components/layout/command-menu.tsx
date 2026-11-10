"use client";

import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { ActivityIcon, Building2Icon, LogOutIcon, MegaphoneIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { canSee, navigation, preferencesItem } from "@/config/navigation";
import { signOut } from "@/features/auth/session";
import { useSessionStore } from "@/features/auth/session-store";
import { useHotkey } from "@/hooks/use-hotkey";
import { useUiStore } from "@/stores/ui-store";

export function CommandMenu() {
  const router = useRouter();
  const { setTheme } = useTheme();
  const open = useUiStore((state) => state.commandOpen);
  const setOpen = useUiStore((state) => state.setCommandOpen);
  const roles = useSessionStore((state) => state.profile?.roles);

  useHotkey("mod+k", () => setOpen(!open));

  function run(action: () => void) {
    setOpen(false);
    action();
  }

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Command menu" description="Jump to a page or run an action">
      <Command>
      <CommandInput placeholder="Type a page or action…" />
      <CommandList>
        <CommandEmpty>No results.</CommandEmpty>
        <CommandGroup heading="Quick actions">
          <CommandItem onSelect={() => run(() => router.push("/companies/new"))}>
            <Building2Icon /> Onboard a company
          </CommandItem>
          <CommandItem onSelect={() => run(() => router.push("/notifications"))}>
            <MegaphoneIcon /> Send a notification
          </CommandItem>
          <CommandItem onSelect={() => run(() => router.push("/pos-events?status=FAILED"))}>
            <ActivityIcon /> Review failed POS events
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        {navigation.map((group, index) => {
          const items = group.items.filter((item) => canSee(item, roles));
          if (!items.length) return null;
          return (
            <CommandGroup key={group.label ?? index} heading={group.label ?? "Go to"}>
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <CommandItem
                    key={item.href}
                    value={`${item.title} ${item.keywords?.join(" ") ?? ""}`}
                    onSelect={() => run(() => router.push(item.href))}
                  >
                    <Icon />
                    {item.title}
                    <span className="ml-auto truncate text-xs text-muted-foreground">{item.description}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          );
        })}
        <CommandSeparator />
        <CommandGroup heading="Preferences">
          <CommandItem onSelect={() => run(() => router.push(preferencesItem.href))}>
            <preferencesItem.icon /> Open preferences
          </CommandItem>
          <CommandItem onSelect={() => run(() => setTheme("light"))}>
            <SunIcon /> Light theme
          </CommandItem>
          <CommandItem onSelect={() => run(() => setTheme("dark"))}>
            <MoonIcon /> Dark theme
          </CommandItem>
          <CommandItem onSelect={() => run(() => setTheme("system"))}>
            <MonitorIcon /> Match Windows theme
          </CommandItem>
          <CommandItem onSelect={() => run(() => void signOut())}>
            <LogOutIcon /> Sign out
          </CommandItem>
        </CommandGroup>
      </CommandList>
      </Command>
    </CommandDialog>
  );
}
