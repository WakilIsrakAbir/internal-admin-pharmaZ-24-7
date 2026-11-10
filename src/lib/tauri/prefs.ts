import type { StateStorage } from "zustand/middleware";
import type { Store } from "@tauri-apps/plugin-store";
import { isTauri } from "./runtime";

let storePromise: Promise<Store> | null = null;

function getStore(): Promise<Store> {
  storePromise ??= import("@tauri-apps/plugin-store").then((mod) =>
    mod.load("preferences.json", { defaults: {}, autoSave: 200 }),
  );
  return storePromise;
}

function local(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Storage for non-secret preferences (theme, sidebar, page size). Uses the Tauri store
 * plugin (a JSON file in the app data folder) on desktop and localStorage in a browser.
 * Plugs into zustand's `persist` middleware.
 */
export const prefsStorage: StateStorage = {
  async getItem(name) {
    if (!isTauri()) return local()?.getItem(name) ?? null;
    const store = await getStore();
    return (await store.get<string>(name)) ?? null;
  },
  async setItem(name, value) {
    if (!isTauri()) {
      local()?.setItem(name, value);
      return;
    }
    const store = await getStore();
    await store.set(name, value);
  },
  async removeItem(name) {
    if (!isTauri()) {
      local()?.removeItem(name);
      return;
    }
    const store = await getStore();
    await store.delete(name);
  },
};
