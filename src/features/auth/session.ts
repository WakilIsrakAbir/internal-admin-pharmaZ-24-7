/**
 * Session lifecycle (framework-free so the HTTP client can call into it):
 *
 *  boot      -> refresh token in OS vault? -> POST /refresh -> GET /me -> authenticated
 *  sign in   -> POST /login -> (vault if "keep me signed in") -> GET /me -> authenticated
 *  401       -> single-flight POST /refresh -> retry once -> else end session ("expired")
 *  sign out  -> local only (the API has no logout endpoint): clear memory, vault and cache
 */
import { configureHttpAuth } from "@/lib/http/client";
import { ApiError } from "@/lib/http/errors";
import { queryClient } from "@/lib/query/client";
import { secureStore } from "@/lib/tauri/secure-store";
import { authApi } from "./api";
import { useSessionStore } from "./session-store";

const VAULT_KEY = "refresh_token";

async function rememberRefreshToken(token: string | null) {
  try {
    if (token) await secureStore.set(VAULT_KEY, token);
  } catch (error) {
    console.warn("Could not save the session to the credential vault", error);
  }
}

async function forgetRefreshToken() {
  try {
    await secureStore.remove(VAULT_KEY);
  } catch (error) {
    console.warn("Could not clear the credential vault", error);
  }
}

export async function signIn(input: { identifier: string; password: string; remember: boolean }) {
  const store = useSessionStore.getState();
  const { tokens, roles } = await authApi.login(input.identifier, input.password, input.remember);
  store.setTokens(tokens, input.remember);
  if (input.remember) await rememberRefreshToken(tokens.refreshToken);
  else await forgetRefreshToken();
  try {
    const profile = await authApi.me();
    // GET /me has no role; the login response carries `roleName`.
    useSessionStore.getState().setAuthenticated({ ...profile, roles: profile.roles.length ? profile.roles : roles });
  } catch (error) {
    useSessionStore.getState().end(null);
    throw error;
  }
}

/** Exchanges the refresh token for a new access token. Resolves false when that is impossible. */
export async function refreshSession(): Promise<boolean> {
  const { refreshToken, remember } = useSessionStore.getState();
  if (!refreshToken) return false;
  try {
    const tokens = await authApi.refresh(refreshToken);
    useSessionStore.getState().setTokens(tokens);
    if (remember && tokens.refreshToken && tokens.refreshToken !== refreshToken) {
      await rememberRefreshToken(tokens.refreshToken);
    }
    return true;
  } catch (error) {
    // A rejected refresh token is useless; a network failure is not the token's fault.
    if (error instanceof ApiError && !error.isNetworkError) await forgetRefreshToken();
    return false;
  }
}

let booting: Promise<void> | null = null;

/** Restores a remembered session at app start. Safe to call more than once. */
export function bootstrapSession(): Promise<void> {
  booting ??= (async () => {
    const store = useSessionStore.getState();
    if (store.status !== "booting") return;

    let stored: string | null = null;
    try {
      stored = await secureStore.get(VAULT_KEY);
    } catch (error) {
      console.warn("Could not read the credential vault", error);
    }
    if (!stored) {
      store.end(null);
      return;
    }

    store.setTokens({ accessToken: "", refreshToken: stored, expiresAt: null }, true);
    try {
      const tokens = await authApi.refresh(stored);
      useSessionStore.getState().setTokens(tokens, true);
      if (tokens.refreshToken && tokens.refreshToken !== stored) await rememberRefreshToken(tokens.refreshToken);
      const profile = await authApi.me();
      useSessionStore.getState().setAuthenticated(profile);
    } catch (error) {
      const unreachable = error instanceof ApiError && error.isNetworkError;
      if (!unreachable) await forgetRefreshToken();
      useSessionStore.getState().end(unreachable ? "unreachable" : null);
    }
  })().finally(() => {
    booting = null;
  });
  return booting;
}

/** Removes the remembered session from the OS vault but keeps the current session running. */
export async function forgetThisDevice() {
  await forgetRefreshToken();
  useSessionStore.getState().setRemember(false);
}

export async function signOut(reason: "signed-out" | "expired" = "signed-out") {
  await forgetRefreshToken();
  useSessionStore.getState().end(reason);
  queryClient.clear();
}

configureHttpAuth({
  getAccessToken: () => useSessionStore.getState().accessToken || null,
  refresh: refreshSession,
  onUnauthorized: () => {
    if (useSessionStore.getState().status === "authenticated") void signOut("expired");
  },
});
