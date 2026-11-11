"use client";

import { useHotkey } from "@/hooks/use-hotkey";
import { usePreferences } from "@/stores/preferences-store";
import { CommandMenu } from "./command-menu";
import { OfflineBanner } from "./offline-banner";
import { Sidebar } from "./sidebar";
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
        <main className="relative min-h-0 flex-1 overflow-y-auto bg-canvas">
          <div className="mx-auto w-full max-w-[1440px] px-6 py-6 lg:px-8">{children}</div>
        </main>
      </div>
      <CommandMenu />
    </div>
  );
}
