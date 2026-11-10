"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { SplashScreen } from "@/components/layout/splash-screen";
import { useSessionStore } from "../session-store";

/** Gate for the console: shows a splash while booting, sends anonymous users to /login. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const status = useSessionStore((state) => state.status);
  const router = useRouter();

  useEffect(() => {
    if (status === "anonymous") router.replace("/login");
  }, [status, router]);

  if (status === "authenticated") return children;
  return <SplashScreen message={status === "booting" ? "Restoring your session…" : "Redirecting to sign in…"} />;
}

/** Root route: decide where to go once the session state is known. */
export function BootRedirect() {
  const status = useSessionStore((state) => state.status);
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") router.replace("/overview");
    if (status === "anonymous") router.replace("/login");
  }, [status, router]);

  return <SplashScreen message="Starting PharmaZ247 Admin…" />;
}
