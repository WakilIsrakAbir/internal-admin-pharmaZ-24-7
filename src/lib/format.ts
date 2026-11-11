import { format, formatDistanceToNow, isValid, parseISO } from "date-fns";

function toDate(value: string | number | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : typeof value === "number" ? new Date(value) : parseISO(value);
  return isValid(date) ? date : null;
}

/** 12 Mar 2026 */
export function formatDate(value: string | number | Date | null | undefined, fallback = "—") {
  const date = toDate(value);
  return date ? format(date, "d MMM yyyy") : fallback;
}

/** 12 Mar 2026, 14:05 */
export function formatDateTime(value: string | number | Date | null | undefined, fallback = "—") {
  const date = toDate(value);
  return date ? format(date, "d MMM yyyy, HH:mm") : fallback;
}

const BD_DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

const BD_DATE_TIME_LONG = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** "11 Nov 2026 · 14:22 BDT" in Bangladesh time (company onboarding and account creation). */
export function formatBdDateTimeLong(value: string | number | Date | null | undefined, fallback = "—") {
  const date = toDate(value);
  if (!date) return fallback;
  const parts = Object.fromEntries(BD_DATE_TIME_LONG.formatToParts(date).map((p) => [p.type, p.value]));
  return `${parts.day} ${parts.month} ${parts.year} · ${parts.hour}:${parts.minute} BDT`;
}

/** "10 Nov, 20:42:46" in Bangladesh time (POS events and their filters use BD calendar days). */
export function formatBdDateTime(value: string | number | Date | null | undefined, fallback = "—") {
  const date = toDate(value);
  if (!date) return fallback;
  const parts = Object.fromEntries(BD_DATE_TIME.formatToParts(date).map((p) => [p.type, p.value]));
  return `${parts.day} ${parts.month}, ${parts.hour}:${parts.minute}:${parts.second}`;
}

/** "3 minutes ago" */
export function formatRelative(value: string | number | Date | null | undefined, fallback = "—") {
  const date = toDate(value);
  return date ? formatDistanceToNow(date, { addSuffix: true }) : fallback;
}

export function formatNumber(value: number | null | undefined, fallback = "—") {
  return typeof value === "number" ? new Intl.NumberFormat("en-US").format(value) : fallback;
}

/** "Acme Pharma Ltd" -> "AP" */
export function initials(name: string | undefined | null) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toUpperCase() || "?";
}

export function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}
