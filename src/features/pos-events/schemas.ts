import { extractArray, isRecord, readId, readNumber, readString, type Json } from "@/lib/http/normalize";

/** Event statuses in lifecycle order (PENDING → RESERVED → SYNCING → SYNCED | FAILED). */
export const EVENT_STATUSES = ["PENDING", "RESERVED", "SYNCING", "SYNCED", "FAILED"] as const;
export const EVENT_TYPES = ["OPEN_REGISTER", "CREATE_SELL", "CLOSE_REGISTER", "CREATE_REFUND"] as const;
/** FAILED is terminal after this many replay attempts. */
export const MAX_RETRIES = 5;

export type EventStatus = (typeof EVENT_STATUSES)[number];
export type EventType = (typeof EVENT_TYPES)[number];

/** PlatformPosOfflineEventResponse */
export interface PosEvent {
  id: string;
  eventId?: string;
  companyId?: string;
  branchId?: string;
  branchName?: string;
  deviceId?: string;
  deviceName?: string;
  userId?: string;
  userName?: string;
  eventType: string;
  status: string;
  retryCount: number;
  failureReason?: string;
  processedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  payloadSummary?: string;
  /** Raw body the terminal uploaded. Only on GET /{id}. */
  payload?: string;
}

export function parsePosEvent(item: Json): PosEvent {
  const payload = item.payload;
  return {
    id: readId(item),
    eventId: readString(item, ["eventId"]),
    companyId: readString(item, ["companyId"]),
    branchId: readString(item, ["branchId"]),
    branchName: readString(item, ["branchName"]),
    deviceId: readString(item, ["deviceId"]),
    deviceName: readString(item, ["deviceName"]),
    userId: readString(item, ["userId"]),
    userName: readString(item, ["userName"]),
    eventType: readString(item, ["eventType"]) ?? "",
    status: readString(item, ["status"]) ?? "",
    retryCount: readNumber(item, ["retryCount"]) ?? 0,
    failureReason: readString(item, ["failureReason"]),
    processedAt: readString(item, ["processedAt"]),
    createdAt: readString(item, ["createdAt"]),
    updatedAt: readString(item, ["updatedAt"]),
    payloadSummary: readString(item, ["payloadSummary"]),
    payload: typeof payload === "string" ? payload : payload != null ? JSON.stringify(payload) : undefined,
  };
}

export interface FilterOption {
  id: string;
  name: string;
}

/**
 * `page.summary.filterOptions` (only when the list is filtered by companyId): every branch
 * and cashier on that company's events, for the Branch and Cashier dropdowns.
 */
export function parseFilterOptions(page: unknown): { branches: FilterOption[]; cashiers: FilterOption[] } | null {
  if (!isRecord(page) || !isRecord(page.summary) || !isRecord(page.summary.filterOptions)) return null;
  const options = page.summary.filterOptions;
  const list = (value: unknown) =>
    (extractArray(value) ?? [])
      .filter(isRecord)
      .map((o) => ({ id: readId(o), name: readString(o, ["name"]) ?? readId(o) }))
      .filter((o) => o.id);
  return { branches: list(options.branches), cashiers: list(options.cashiers) };
}

/** Pretty-prints the payload when it is JSON; returns the raw text otherwise. */
export function formatPayload(payload: string | undefined): { text: string; isJson: boolean } {
  if (!payload) return { text: "", isJson: false };
  try {
    return { text: JSON.stringify(JSON.parse(payload), null, 2), isJson: true };
  } catch {
    return { text: payload, isJson: false };
  }
}

export const humanize = (value: string) =>
  value
    .toLowerCase()
    .split("_")
    .map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
