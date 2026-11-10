import { create } from "zustand";
import type { AdminProfile, AuthTokens } from "./schemas";

export type SessionStatus = "booting" | "authenticated" | "anonymous";

/** Why the last session ended; shown on the login screen. */
export type SessionEndReason = "signed-out" | "expired" | "unreachable" | null;

interface SessionState {
  status: SessionStatus;
  /** Lives only in memory. Never persisted. */
  accessToken: string | null;
  /** Kept in memory for this run; also in the OS vault when `remember` is on. */
  refreshToken: string | null;
  expiresAt: number | null;
  remember: boolean;
  profile: AdminProfile | null;
  endReason: SessionEndReason;

  setTokens: (tokens: AuthTokens, remember?: boolean) => void;
  setAuthenticated: (profile: AdminProfile) => void;
  setRemember: (remember: boolean) => void;
  end: (reason: SessionEndReason) => void;
}

export const useSessionStore = create<SessionState>()((set) => ({
  status: "booting",
  accessToken: null,
  refreshToken: null,
  expiresAt: null,
  remember: false,
  profile: null,
  endReason: null,

  setTokens: (tokens, remember) =>
    set((state) => ({
      accessToken: tokens.accessToken,
      // Keep the previous refresh token when the server does not rotate it.
      refreshToken: tokens.refreshToken ?? state.refreshToken,
      expiresAt: tokens.expiresAt,
      remember: remember ?? state.remember,
    })),

  setAuthenticated: (profile) => set({ status: "authenticated", profile, endReason: null }),

  setRemember: (remember) => set({ remember }),

  end: (reason) =>
    set({
      status: "anonymous",
      accessToken: null,
      refreshToken: null,
      expiresAt: null,
      remember: false,
      profile: null,
      endReason: reason,
    }),
}));
