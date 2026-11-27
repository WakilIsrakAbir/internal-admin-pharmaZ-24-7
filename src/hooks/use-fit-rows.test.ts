import { describe, expect, it } from "vitest";
import { formatBdDateTimeLong } from "@/lib/format";
import { currencyLabel } from "@/features/companies/schemas";
import { readSizeMode } from "@/stores/preferences-store";
import { fitRows } from "./use-fit-rows";

describe("fitRows", () => {
  it("fits whole rows into the space left for the table body", () => {
    expect(fitRows(450, 45)).toBe(10);
    expect(fitRows(470, 45)).toBe(10);
    expect(fitRows(810, 53)).toBe(15);
  });
  it("never goes below 5 or above 100 rows", () => {
    expect(fitRows(60, 45)).toBe(5);
    expect(fitRows(-200, 45)).toBe(5);
    expect(fitRows(99_999, 45)).toBe(100);
    expect(fitRows(Number.NaN, 45)).toBe(5);
    expect(fitRows(200, 61, 6, 12)).toBe(6);
    expect(fitRows(9999, 61, 6, 12)).toBe(12);
  });
});

describe("readSizeMode", () => {
  it("reads auto, a number, or falls back to the preference", () => {
    expect(readSizeMode("auto", 25)).toBe("auto");
    expect(readSizeMode("50", "auto")).toBe(50);
    expect(readSizeMode("500", "auto")).toBe(100);
    expect(readSizeMode(null, "auto")).toBe("auto");
    expect(readSizeMode("abc", 25)).toBe(25);
  });
});

describe("company detail formatting", () => {
  it("shows onboarding time in Bangladesh time", () => {
    expect(formatBdDateTimeLong("2026-11-11T08:22:59Z")).toBe("11 Nov 2026 · 14:22 BDT");
    expect(formatBdDateTimeLong(undefined)).toBe("—");
  });
  it("names the currency", () => {
    expect(currencyLabel("BDT")).toBe("BDT · Bangladeshi Taka");
    expect(currencyLabel("JPY")).toBe("JPY");
    expect(currencyLabel(undefined)).toBeUndefined();
  });
});
