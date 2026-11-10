import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { prefsStorage } from "@/lib/tauri/prefs";

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

interface PreferencesState {
  sidebarCollapsed: boolean;
  pageSize: number;
  toggleSidebar: () => void;
  setPageSize: (size: number) => void;
}

/** Non-secret UI preferences, saved with the Tauri store plugin (localStorage in a browser). */
export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      pageSize: 25,
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setPageSize: (pageSize) => set({ pageSize }),
    }),
    {
      name: "preferences",
      version: 1,
      storage: createJSONStorage(() => prefsStorage),
      partialize: ({ sidebarCollapsed, pageSize }) => ({ sidebarCollapsed, pageSize }),
    },
  ),
);
