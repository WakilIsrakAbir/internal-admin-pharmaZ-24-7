import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "./runtime";

/** Keys allowed by the Rust `secure_store` commands (see src-tauri/src/commands/secure_store.rs). */
export type SecureKey = "refresh_token" | "platform_api_key";

// Browser-only development fallback: memory, never web storage.
const memory = new Map<SecureKey, string>();

/** Secrets in the OS credential vault (Windows Credential Manager) via Rust commands. */
export const secureStore = {
  async get(key: SecureKey): Promise<string | null> {
    if (!isTauri()) return memory.get(key) ?? null;
    return (await invoke<string | null>("secure_store_get", { key })) ?? null;
  },
  async set(key: SecureKey, value: string): Promise<void> {
    if (!isTauri()) {
      memory.set(key, value);
      return;
    }
    await invoke("secure_store_set", { key, value });
  },
  async remove(key: SecureKey): Promise<void> {
    if (!isTauri()) {
      memory.delete(key);
      return;
    }
    await invoke("secure_store_delete", { key });
  },
};
