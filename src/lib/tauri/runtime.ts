import { isTauri as coreIsTauri } from "@tauri-apps/api/core";

/** True inside the Tauri desktop window; false in a plain browser (e.g. `next dev` only). */
export function isTauri(): boolean {
  return typeof window !== "undefined" && coreIsTauri();
}
