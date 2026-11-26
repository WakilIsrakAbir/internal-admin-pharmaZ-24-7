import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INITIAL_UPDATE_CHECK_DELAY_MS,
  UPDATE_CHECK_INTERVAL_MS,
  useUpdaterStore,
} from "./updater-store";
import { UpdateManager } from "./components/update-manager";

const mockCheck = vi.fn();
const mockIsTauri = vi.fn(() => true);
const mockToastError = vi.fn();
const mockToastSuccess = vi.fn();

vi.mock("@tauri-apps/plugin-updater", () => ({
  check: (...args: unknown[]) => mockCheck(...args),
}));

vi.mock("@tauri-apps/plugin-process", () => ({
  relaunch: vi.fn(),
}));

vi.mock("@/lib/tauri/runtime", () => ({
  isTauri: () => mockIsTauri(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
    info: vi.fn(),
  },
}));

function fakeUpdate(version: string) {
  return {
    available: true,
    currentVersion: "0.1.0",
    version,
    date: "2026-11-26T12:00:00Z",
    body: `Release v${version}`,
    rawJson: {},
    close: vi.fn().mockResolvedValue(undefined),
    download: vi.fn(),
    install: vi.fn(),
    downloadAndInstall: vi.fn(),
  };
}

function resetStore() {
  useUpdaterStore.setState({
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
  });
}

describe("UpdateManager periodic background checks", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-26T10:00:00Z"));
    mockIsTauri.mockReturnValue(true);
    mockCheck.mockReset().mockResolvedValue(null);
    mockToastError.mockReset();
    mockToastSuccess.mockReset();
    resetStore();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("checks once after launch delay and every 30 minutes while running", async () => {
    render(<UpdateManager />);

    expect(mockCheck).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(INITIAL_UPDATE_CHECK_DELAY_MS);
    expect(mockCheck).toHaveBeenCalledTimes(1);
    expect(useUpdaterStore.getState().lastCheckedAt).toBe(Date.now());

    await vi.advanceTimersByTimeAsync(UPDATE_CHECK_INTERVAL_MS);
    expect(mockCheck).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(UPDATE_CHECK_INTERVAL_MS);
    expect(mockCheck).toHaveBeenCalledTimes(3);
  });

  it("does not schedule update checks outside the Tauri desktop shell", async () => {
    mockIsTauri.mockReturnValue(false);
    render(<UpdateManager />);

    await vi.advanceTimersByTimeAsync(UPDATE_CHECK_INTERVAL_MS * 2);
    expect(mockCheck).not.toHaveBeenCalled();
  });

  it("checks when returning visible after sleep once 30 minutes have elapsed", async () => {
    const visibilitySpy = vi.spyOn(document, "visibilityState", "get");
    render(<UpdateManager />);

    await vi.advanceTimersByTimeAsync(INITIAL_UPDATE_CHECK_DELAY_MS);
    expect(mockCheck).toHaveBeenCalledTimes(1);

    visibilitySpy.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));

    // Simulate OS sleep past the 30-minute threshold without JS timers firing yet.
    const baseline = useUpdaterStore.getState().lastCheckedAt ?? Date.now();
    vi.setSystemTime(baseline + UPDATE_CHECK_INTERVAL_MS + 1_000);

    visibilitySpy.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);

    expect(mockCheck).toHaveBeenCalledTimes(2);
  });

  it("keeps a dismissed version hidden on background re-checks until a newer version arrives", async () => {
    mockCheck.mockResolvedValueOnce(fakeUpdate("0.1.1"));
    render(<UpdateManager />);

    await vi.advanceTimersByTimeAsync(INITIAL_UPDATE_CHECK_DELAY_MS);
    expect(useUpdaterStore.getState().dialogOpen).toBe(true);
    expect(useUpdaterStore.getState().availableVersion).toBe("0.1.1");

    useUpdaterStore.getState().dismissUpdate();
    expect(useUpdaterStore.getState().dialogOpen).toBe(false);

    mockCheck.mockResolvedValueOnce(fakeUpdate("0.1.1"));
    await vi.advanceTimersByTimeAsync(UPDATE_CHECK_INTERVAL_MS);
    expect(mockCheck).toHaveBeenCalledTimes(2);
    expect(useUpdaterStore.getState().dialogOpen).toBe(false);

    mockCheck.mockResolvedValueOnce(fakeUpdate("0.1.2"));
    await vi.advanceTimersByTimeAsync(UPDATE_CHECK_INTERVAL_MS);
    expect(mockCheck).toHaveBeenCalledTimes(3);
    expect(useUpdaterStore.getState().availableVersion).toBe("0.1.2");
    expect(useUpdaterStore.getState().dialogOpen).toBe(true);
  });
});
