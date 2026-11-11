"use client";

import { useSyncExternalStore } from "react";

/** True while the CSS media query matches (false during prerender). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Below Tailwind's lg breakpoint (1024px): the sidebar shows icons only. */
export const NARROW_QUERY = "(max-width: 1023.98px)";
