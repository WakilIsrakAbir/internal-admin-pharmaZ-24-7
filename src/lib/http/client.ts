import { env } from "@/config/env";
import { ApiError, errorFromBody, toApiError } from "./errors";
import { isRecord } from "./normalize";
import { getFetch } from "./transport";

type QueryValue = string | number | boolean | null | undefined;

/**
 * How a request authenticates (from the PharmaZ247 OpenAPI spec):
 * - "bearer": `Authorization: Bearer <platform JWT>`, refreshed on 401 (default)
 * - "apiKey": `Authorization: ApiKey <PLATFORM_API_KEY>`: companies & modules endpoints
 * - "none":   no Authorization header (login, refresh)
 */
export type AuthMode = "bearer" | "apiKey" | "none";

export interface RequestOptions {
  query?: Record<string, QueryValue | QueryValue[]>;
  body?: unknown;
  signal?: AbortSignal;
  auth?: AuthMode;
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface AuthHooks {
  getAccessToken: () => string | null;
  /** Obtain a new access token. Resolve true on success. */
  refresh: () => Promise<boolean>;
  /** Called when a request is still unauthorized after a refresh attempt. */
  onUnauthorized: () => void;
}

let authHooks: AuthHooks = {
  getAccessToken: () => null,
  refresh: async () => false,
  onUnauthorized: () => {},
};

let apiKeyGetter: () => Promise<string | null> = async () => null;

/** Wired once by the auth feature (avoids an import cycle between http and auth). */
export function configureHttpAuth(hooks: AuthHooks) {
  authHooks = hooks;
}

/** Wired once by the platform-key feature: returns the stored PLATFORM_API_KEY. */
export function configureHttpApiKey(getter: () => Promise<string | null>) {
  apiKeyGetter = getter;
}

export const PLATFORM_API_KEY_MISSING = "PLATFORM_API_KEY_MISSING";
export const PLATFORM_API_KEY_REJECTED = "PLATFORM_API_KEY_REJECTED";

let refreshInFlight: Promise<boolean> | null = null;

/** Single-flight refresh: concurrent 401s share one refresh request. */
export function refreshAccessToken(): Promise<boolean> {
  refreshInFlight ??= authHooks
    .refresh()
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

export function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const url = new URL(env.apiBaseUrl + path);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      const values = Array.isArray(value) ? value : [value];
      for (const v of values) {
        if (v !== undefined && v !== null && v !== "") url.searchParams.append(key, String(v));
      }
    }
  }
  return url.toString();
}

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const ENVELOPE_MARKERS = ["success", "message", "status", "code", "timestamp", "error", "errors", "meta"];

/**
 * Unwraps response envelopes.
 *
 * PharmaZ247 `ApiResponse<T>`:
 *   { nonce, status, message, error, payload: { count, data }, page: { pageNo, limit, count, pageCount, data } }
 * returns `page` (list + paging metadata) when present, otherwise `payload.data`.
 *
 * Generic `{ success, message, data }` envelopes are also understood. `success: false` or an
 * error `status` on a 2xx response is turned into an error.
 */
export function unwrapEnvelope(status: number, body: unknown): unknown {
  if (!isRecord(body)) return body;
  if (body.success === false) throw errorFromBody(status >= 400 ? status : 400, body);

  if ("payload" in body || "page" in body) {
    if (typeof body.status === "number" && body.status >= 400) throw errorFromBody(body.status, body);
    if (isRecord(body.page)) return body.page;
    if (isRecord(body.payload)) return body.payload.data ?? null;
    return null;
  }

  const isEnvelope = "data" in body && ENVELOPE_MARKERS.some((key) => key in body);
  if (!isEnvelope) return body;
  // Paginated envelopes keep their metadata next to `data`.
  if (Array.isArray(body.data) && ("meta" in body || "pagination" in body || "total" in body)) return body;
  return body.data;
}

function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

async function authorizationHeader(mode: AuthMode): Promise<string | null> {
  if (mode === "none") return null;
  if (mode === "bearer") {
    const token = authHooks.getAccessToken();
    return token ? `Bearer ${token}` : null;
  }
  const key = await apiKeyGetter();
  if (!key) {
    throw new ApiError({
      status: 401,
      code: PLATFORM_API_KEY_MISSING,
      message: "This section needs the platform API key. Add it in Preferences → Platform API key.",
    });
  }
  return `ApiKey ${key}`;
}

async function send(method: Method, path: string, options: RequestOptions, isRetry: boolean): Promise<unknown> {
  const mode = options.auth ?? "bearer";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  const authorization = await authorizationHeader(mode);
  if (authorization) headers.Authorization = authorization;

  let response: Response;
  try {
    const fetchImpl = await getFetch();
    response = await fetchImpl(buildUrl(path, options.query), {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw toApiError(error);
  }

  if (response.status === 401 && mode === "bearer" && !isRetry) {
    if (await refreshAccessToken()) return send(method, path, options, true);
    authHooks.onUnauthorized();
  }

  const body = await readBody(response);
  if (!response.ok) {
    const error = errorFromBody(response.status, body);
    if (response.status === 401 && mode === "apiKey") {
      throw new ApiError({
        status: 401,
        code: PLATFORM_API_KEY_REJECTED,
        message: "The server rejected the platform API key. Check it in Preferences → Platform API key.",
        body,
        cause: error,
      });
    }
    throw error;
  }
  return unwrapEnvelope(response.status, body);
}

/** Low-level API client. Returns the unwrapped JSON payload as `unknown`; features map it. */
export const http = {
  get: (path: string, options: RequestOptions = {}) => send("GET", path, options, false),
  post: (path: string, body?: unknown, options: RequestOptions = {}) =>
    send("POST", path, { ...options, body }, false),
  put: (path: string, body?: unknown, options: RequestOptions = {}) =>
    send("PUT", path, { ...options, body }, false),
  patch: (path: string, body?: unknown, options: RequestOptions = {}) =>
    send("PATCH", path, { ...options, body }, false),
  delete: (path: string, options: RequestOptions = {}) => send("DELETE", path, options, false),
};

export { ApiError };
