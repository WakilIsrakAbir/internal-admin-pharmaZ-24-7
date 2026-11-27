"use client";

import { useHotkey } from "@/hooks/use-hotkey";
import { usePreferences } from "@/stores/preferences-store";
import { OfflineBanner } from "./offline-banner";
import { MobileNav, Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const toggleSidebar = usePreferences((state) => state.toggleSidebar);
  useHotkey("mod+b", toggleSidebar);

  return (
    <div className="flex h-full">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <OfflineBanner />
        {/* `relative`: makes main the containing block of absolutely positioned descendants (e.g. the
            hidden inputs Radix renders for checkboxes and selects) so they scroll and clip inside
            it. Without it they stretch the document, and scrollIntoView/focus shift the whole shell. */}
        <main className="relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-canvas">
          {/* Padding must match PageHeader's sticky bleed (-mx/-mt). */}
          <div className="flex w-full grow shrink-0 flex-col px-4 pt-4 pb-2 sm:px-6 sm:pt-6 sm:pb-2.5 lg:px-8">{children}</div>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
