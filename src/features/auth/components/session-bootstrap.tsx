"use client";

import { useEffect } from "react";
import { refreshAccessToken } from "@/lib/http/client";
import { bootstrapSession } from "../session";
import { useSessionStore } from "../session-store";

const REFRESH_LEAD_MS = 60_000;
const MIN_DELAY_MS = 5_000;

/** Restores a remembered session at start-up and refreshes the access token before it expires. */
export function SessionBootstrap() {
  const status = useSessionStore((state) => state.status);
  const expiresAt = useSessionStore((state) => state.expiresAt);

  useEffect(() => {
    void bootstrapSession();
  }, []);

  useEffect(() => {
    if (status !== "authenticated" || !expiresAt) return;
    const delay = Math.max(MIN_DELAY_MS, expiresAt - Date.now() - REFRESH_LEAD_MS);
    const timer = window.setTimeout(() => void refreshAccessToken(), delay);
    return () => window.clearTimeout(timer);
  }, [status, expiresAt]);

  return null;
}
