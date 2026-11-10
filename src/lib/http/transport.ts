import { isTauri } from "@/lib/tauri/runtime";

type FetchFn = typeof fetch;

let tauriFetch: Promise<FetchFn> | null = null;

/**
 * Inside Tauri, requests go through `@tauri-apps/plugin-http` (sent by Rust, so no CORS,
 * and only to hosts in the capability allowlist). In a plain browser during development
 * we fall back to window.fetch.
 */
export function getFetch(): Promise<FetchFn> {
  if (isTauri()) {
    tauriFetch ??= import("@tauri-apps/plugin-http").then((mod) => mod.fetch as FetchFn);
    return tauriFetch;
  }
  return Promise.resolve(window.fetch.bind(window));
}
