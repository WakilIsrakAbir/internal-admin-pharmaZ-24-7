"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SessionBootstrap } from "@/features/auth/components/session-bootstrap";
// Registers the PLATFORM_API_KEY provider with the HTTP client.
import "@/features/platform-key/platform-key";
import { queryClient } from "@/lib/query/client";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={300}>
          <SessionBootstrap />
          {children}
          {/* Lifted above sticky action bars (e.g. onboarding's Create company) so toasts never cover them. */}
          <Toaster position="bottom-right" closeButton offset={{ bottom: 96, right: 24 }} />
        </TooltipProvider>
        <ReactQueryDevtools buttonPosition="bottom-left" initialIsOpen={false} />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
