/**
 * PLATFORM_API_KEY: the server secret (`pharmacare.platform.api-key`) that the companies
 * and modules endpoints require as `Authorization: ApiKey <key>`, and that onboarding
 * sends as `apiKey` in its body.
 *
 * It is never baked into the build (anyone with the installer could extract it). An admin
 * enters it once in Preferences; it is kept in Windows Credential Manager on this PC.
 */
import { useEffect } from "react";
import { create } from "zustand";
import { configureHttpApiKey } from "@/lib/http/client";
import { secureStore } from "@/lib/tauri/secure-store";

const VAULT_KEY = "platform_api_key";

interface PlatformKeyState {
  status: "unknown" | "set" | "missing";
}

export const usePlatformKeyStore = create<PlatformKeyState>()(() => ({ status: "unknown" }));

let cached: string | null | undefined;

export async function getPlatformApiKey(): Promise<string | null> {
  if (cached === undefined) {
    try {
      cached = (await secureStore.get(VAULT_KEY))?.trim() || null;
    } catch {
      cached = null;
    }
    usePlatformKeyStore.setState({ status: cached ? "set" : "missing" });
  }
  return cached;
}

export async function savePlatformApiKey(key: string) {
  const value = key.trim();
  await secureStore.set(VAULT_KEY, value);
  cached = value;
  usePlatformKeyStore.setState({ status: "set" });
}

export async function clearPlatformApiKey() {
  await secureStore.remove(VAULT_KEY);
  cached = null;
  usePlatformKeyStore.setState({ status: "missing" });
}

/** "set" | "missing" once the vault has been read (triggers the read on first use). */
export function usePlatformKeyStatus() {
  const status = usePlatformKeyStore((state) => state.status);
  useEffect(() => {
    if (status === "unknown") void getPlatformApiKey();
  }, [status]);
  return status;
}

configureHttpApiKey(getPlatformApiKey);
