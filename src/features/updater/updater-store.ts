"use client";

import type { Update } from "@tauri-apps/plugin-updater";
import { create } from "zustand";
import { notify } from "@/lib/notify";
import { isTauri } from "@/lib/tauri/runtime";

export const INITIAL_UPDATE_CHECK_DELAY_MS = 2_500;
export const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

export type UpdateStatus =
  | "idle"
  | "checking"
  | "available"
  | "up-to-date"
  | "downloading"
  | "installing"
  | "error";

interface UpdaterState {
  status: UpdateStatus;
  currentVersion: string | null;
  availableVersion: string | null;
  releaseDate: string | null;
  releaseNotes: string | null;
  downloadedBytes: number;
  totalBytes: number | null;
  errorMessage: string | null;
  lastCheckedAt: number | null;
  dialogOpen: boolean;
  dismissedVersion: string | null;
  setDialogOpen: (open: boolean) => void;
  dismissUpdate: () => void;
  checkForUpdates: (options?: { interactive?: boolean }) => Promise<void>;
  installUpdate: () => Promise<void>;
}

let pendingUpdate: Update | null = null;
let checkInFlight: Promise<void> | null = null;

async function replacePendingUpdate(next: Update | null) {
  const prev = pendingUpdate;
  pendingUpdate = next;
  if (prev && prev !== next) {
    try {
      await prev.close();
    } catch {
      // Ignore cleanup failures for already-released updater resources.
    }
  }
}

export const useUpdaterStore = create<UpdaterState>((set, get) => ({
  status: "idle",
  currentVersion: null,
  availableVersion: null,
  releaseDate: null,
  releaseNotes: null,
  downloadedBytes: 0,
  totalBytes: null,
  errorMessage: null,
  lastCheckedAt: null,
  dialogOpen: false,
  dismissedVersion: null,

  setDialogOpen(open) {
    set({ dialogOpen: open });
  },

  dismissUpdate() {
    const version = get().availableVersion;
    set({ dialogOpen: false, dismissedVersion: version });
  },

  async checkForUpdates(options = {}) {
    const interactive = options.interactive ?? false;
    if (!isTauri()) {
      if (interactive) {
        notify.error(new Error("Desktop updates are only available inside the installed Windows app."));
      }
      return;
    }
    if (get().status === "downloading" || get().status === "installing") {
      if (interactive) set({ dialogOpen: true });
      return;
    }
    if (!interactive && get().dialogOpen && get().status === "error") {
      return;
    }
    if (checkInFlight) return checkInFlight;

    checkInFlight = (async () => {
      set({ status: "checking", errorMessage: null });
      try {
        const { check } = await import("@tauri-apps/plugin-updater");
        const update = await check({ timeout: 15_000 });
        if (!update) {
          await replacePendingUpdate(null);
          set({
            status: "up-to-date",
            availableVersion: null,
            releaseDate: null,
            releaseNotes: null,
            downloadedBytes: 0,
            totalBytes: null,
          });
          if (interactive) {
            notify.success("You're up to date", "No newer version of PharmaZ247 Admin is available.");
          }
          return;
        }

        await replacePendingUpdate(update);
        const suppressed = !interactive && get().dismissedVersion === update.version;
        set({
          status: "available",
          currentVersion: update.currentVersion,
          availableVersion: update.version,
          releaseDate: update.date ?? null,
          releaseNotes: update.body ?? null,
          downloadedBytes: 0,
          totalBytes: null,
          dialogOpen: interactive ? true : suppressed ? get().dialogOpen : true,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not check for updates.";
        set({ status: "error", errorMessage: message });
        if (interactive) {
          notify.error(error, "Update check failed");
        }
      } finally {
        checkInFlight = null;
        set({ lastCheckedAt: Date.now() });
      }
    })();

    return checkInFlight;
  },

  async installUpdate() {
    const update = pendingUpdate;
    if (!update) return;
    if (get().status === "downloading" || get().status === "installing") return;

    set({ status: "downloading", downloadedBytes: 0, totalBytes: null, errorMessage: null });
    try {
      await update.downloadAndInstall(
        (event) => {
          if (event.event === "Started") {
            set({ totalBytes: event.data.contentLength ?? null });
          } else if (event.event === "Progress") {
            set((state) => ({ downloadedBytes: state.downloadedBytes + event.data.chunkLength }));
          } else if (event.event === "Finished") {
            set({ status: "installing" });
          }
        },
        { restartAfterInstall: true },
      );

      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not install the update.";
      set({ status: "error", errorMessage: message });
      notify.error(error, "Update installation failed");
    }
  },
}));
