import { create } from "zustand";
import { useSessionStore } from "./session-store";

interface HistoryState<T> {
  entries: T[];
  add: (entry: T) => void;
  clear: () => void;
}

const MAX_ENTRIES = 50;

/**
 * In-memory log of actions taken during this session, for endpoints that have no history
 * API (doctor verification, notifications). Cleared automatically when the session ends.
 */
export function createSessionHistory<T>() {
  const store = create<HistoryState<T>>()((set) => ({
    entries: [],
    add: (entry) => set((state) => ({ entries: [entry, ...state.entries].slice(0, MAX_ENTRIES) })),
    clear: () => set({ entries: [] }),
  }));
  useSessionStore.subscribe((state, previous) => {
    if (previous.status === "authenticated" && state.status !== "authenticated") store.getState().clear();
  });
  return store;
}
