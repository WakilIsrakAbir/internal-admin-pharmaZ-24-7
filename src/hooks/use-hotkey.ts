"use client";

import { useEffect, useEffectEvent } from "react";

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/**
 * Global keyboard shortcut. `combo` is "mod+k" (Ctrl on Windows/Linux, Cmd on macOS),
 * "mod+b" or a single key like "/". Single keys are ignored while typing in a field.
 */
export function useHotkey(combo: string, handler: (event: KeyboardEvent) => void, enabled = true) {
  const onKey = useEffectEvent(handler);

  useEffect(() => {
    if (!enabled) return;
    const parts = combo.toLowerCase().split("+");
    const key = parts[parts.length - 1];
    const needsMod = parts.includes("mod");

    function listener(event: KeyboardEvent) {
      const mod = event.ctrlKey || event.metaKey;
      if (needsMod !== mod) return;
      if (event.key.toLowerCase() !== key) return;
      if (!needsMod && isTypingTarget(event.target)) return;
      event.preventDefault();
      onKey(event);
    }

    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [combo, enabled]);
}
