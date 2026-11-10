import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/http/errors";

function shouldRetry(failureCount: number, error: unknown) {
  // Never retry client errors (4xx); retry network/server errors once.
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
  return failureCount < 1;
}

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: shouldRetry,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

/**
 * The app is a client-only SPA (static export), so one client for the app's lifetime is
 * safe. Exported so sign-out can clear every cached response.
 */
export const queryClient = makeQueryClient();
