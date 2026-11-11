import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { prefsStorage } from "@/lib/tauri/prefs";

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

/** Rows per page: a fixed number, or "auto" = as many as fit on screen without scrolling. */
export type PageSizeMode = number | "auto";

interface PreferencesState {
  sidebarCollapsed: boolean;
  pageSize: PageSizeMode;
  toggleSidebar: () => void;
  setPageSize: (size: PageSizeMode) => void;
}

/** Non-secret UI preferences, saved with the Tauri store plugin (localStorage in a browser). */
export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      pageSize: "auto",
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setPageSize: (pageSize) => set({ pageSize }),
    }),
    {
      name: "preferences",
      // v2: page size became screen-fitted ("auto") by default.
      version: 2,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<PreferencesState>;
        return version < 2 ? { ...state, pageSize: "auto" } : state;
      },
      storage: createJSONStorage(() => prefsStorage),
      partialize: ({ sidebarCollapsed, pageSize }) => ({ sidebarCollapsed, pageSize }),
    },
  ),
);

/** URL `size` value -> mode: missing = the preference, "auto", or a number. */
export function readSizeMode(value: string | null, preference: PageSizeMode): PageSizeMode {
  if (value === "auto") return "auto";
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? Math.min(n, 100) : preference;
}
