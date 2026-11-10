"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Building2Icon, ClockIcon, ShieldCheckIcon, WifiOffIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { BrandMark } from "@/components/layout/brand-mark";
import { EnvironmentBadge } from "@/components/layout/environment-badge";
import { SplashScreen } from "@/components/layout/splash-screen";
import { env } from "@/config/env";
import { useSessionStore, type SessionEndReason } from "../session-store";
import { LoginForm } from "./login-form";

const endReasonMessage: Partial<Record<NonNullable<SessionEndReason>, { icon: typeof ClockIcon; text: string }>> = {
  expired: { icon: ClockIcon, text: "Your session expired. Please sign in again." },
  unreachable: {
    icon: WifiOffIcon,
    text: "Couldn't reach the server to restore your session. Check your connection and sign in.",
  },
};

const highlights = [
  { icon: Building2Icon, text: "Onboard tenant companies and manage their modules" },
  { icon: ShieldCheckIcon, text: "Maintain platform master data and admin access" },
];

export function LoginScreen() {
  const status = useSessionStore((state) => state.status);
  const endReason = useSessionStore((state) => state.endReason);
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") router.replace("/overview");
  }, [status, router]);

  if (status === "booting") return <SplashScreen message="Restoring your session…" />;

  const notice = endReason ? endReasonMessage[endReason] : undefined;

  return (
    <div className="grid h-full lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)",
            backgroundSize: "22px 22px",
          }}
        />
        <div className="relative flex items-center gap-3">
          <div className="rounded-lg bg-primary-foreground/10 p-1.5">
            <BrandMark className="size-8 [&_path]:fill-primary [&_rect]:fill-primary-foreground" />
          </div>
          <div className="leading-tight">
            <p className="text-base font-semibold">PharmaZ247</p>
            <p className="text-xs opacity-80">Internal Admin</p>
          </div>
        </div>

        <div className="relative flex max-w-md flex-col gap-6">
          <h2 className="font-heading text-3xl leading-tight font-semibold tracking-tight">
            The control room for the PharmaZ247 platform.
          </h2>
          <ul className="flex flex-col gap-3 text-sm opacity-90">
            {highlights.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex size-7 items-center justify-center rounded-md bg-primary-foreground/10">
                  <Icon className="size-4" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs opacity-70">For authorised PharmaZ247 staff only. Activity may be audited.</p>
      </aside>

      {/* Form panel */}
      <main className="flex flex-col bg-background">
        <div className="flex justify-end p-5">
          <EnvironmentBadge />
        </div>
        <div className="flex flex-1 items-center justify-center px-6 pb-16">
          <div className="flex w-full max-w-sm flex-col gap-6">
            <div className="flex flex-col gap-1.5">
              <BrandMark className="mb-3 size-10 lg:hidden" />
              <h1 className="font-heading text-2xl font-semibold tracking-tight">Sign in</h1>
              <p className="text-sm text-muted-foreground">Use your platform administrator account.</p>
            </div>

            {notice && (
              <Alert>
                <notice.icon />
                <AlertDescription>{notice.text}</AlertDescription>
              </Alert>
            )}

            <LoginForm />
          </div>
        </div>
        <p className="p-5 text-center text-xs text-muted-foreground tabular-nums">
          PharmaZ247 Admin v{env.appVersion}
        </p>
      </main>
    </div>
  );
}
