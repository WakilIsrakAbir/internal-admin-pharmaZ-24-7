import { create } from "zustand";

interface UiState {
  /** Navigation drawer on narrow windows (below the md breakpoint). */
  navOpen: boolean;
  setNavOpen: (open: boolean) => void;
}

/** Transient UI state that is not worth persisting. */
export const useUiStore = create<UiState>()((set) => ({
  navOpen: false,
  setNavOpen: (navOpen) => set({ navOpen }),
}));
