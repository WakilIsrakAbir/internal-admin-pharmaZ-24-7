import { isRecord, pick } from "./normalize";

export interface ApiErrorInit {
  status: number;
  message: string;
  code?: string;
  fieldErrors?: Record<string, string>;
  body?: unknown;
  cause?: unknown;
}

/** Every failed API call surfaces as an ApiError. status 0 means the server was unreachable. */
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly fieldErrors: Record<string, string>;
  readonly body?: unknown;

  constructor(init: ApiErrorInit) {
    super(init.message, { cause: init.cause });
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.fieldErrors = init.fieldErrors ?? {};
    this.body = init.body;
  }

  get isNetworkError() {
    return this.status === 0;
  }
  get isUnauthorized() {
    return this.status === 401;
  }
  get isForbidden() {
    return this.status === 403;
  }
  get isNotFound() {
    return this.status === 404;
  }
  get hasFieldErrors() {
    return Object.keys(this.fieldErrors).length > 0;
  }
}

export const NETWORK_ERROR_MESSAGE =
  "Can't reach the PharmaZ247 server. Check your connection and try again.";

export function defaultMessageForStatus(status: number): string {
  if (status === 0) return NETWORK_ERROR_MESSAGE;
  if (status === 400) return "The request was not valid. Check the highlighted fields.";
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403) return "You don't have permission to do that.";
  if (status === 404) return "We couldn't find what you were looking for.";
  if (status === 409) return "This conflicts with existing data.";
  if (status === 422) return "Some fields need attention.";
  if (status === 429) return "Too many requests. Wait a moment and try again.";
  if (status >= 500) return "The server had a problem. Try again shortly.";
  return `Request failed (HTTP ${status}).`;
}

/**
 * Field errors in the formats Spring Boot and common APIs use:
 *   errors: [{ field, defaultMessage | message }]      (Spring BindingResult)
 *   fieldErrors: [{ field, message }] | { field: message }
 *   errors: { field: message | [message] }
 *   violations: [{ field | propertyPath, message }]   (Bean Validation)
 */
function extractFieldErrors(body: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  // PharmaZ247: { error: { code, fields: [{ field, value, message }], system: { domain, message } } }
  const nested = isRecord(body.error) ? body.error.fields : undefined;
  const candidates = [nested, body.fieldErrors, body.errors, body.violations, body.validationErrors];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      for (const item of candidate) {
        if (!isRecord(item)) continue;
        const field = pick<string>(item, ["field", "propertyPath", "name", "param", "path"]);
        const message = pick<string>(item, ["defaultMessage", "message", "msg", "reason"]);
        if (typeof field === "string" && typeof message === "string") {
          out[field.split(".").pop() ?? field] ??= message;
        }
      }
    } else if (isRecord(candidate)) {
      for (const [field, value] of Object.entries(candidate)) {
        const message = Array.isArray(value) ? value[0] : value;
        if (typeof message === "string") out[field] ??= message;
      }
    }
  }
  return out;
}

/** Builds an ApiError from a non-2xx (or success:false) response body. */
export function errorFromBody(status: number, body: unknown): ApiError {
  if (!isRecord(body)) {
    const text = typeof body === "string" && body.length > 0 && body.length < 300 ? body : undefined;
    return new ApiError({ status, message: text ?? defaultMessageForStatus(status), body });
  }
  const fieldErrors = extractFieldErrors(body);
  const nested = isRecord(body.error) ? body.error : undefined;
  const system = nested && isRecord(nested.system) ? nested.system : undefined;
  const rawMessage =
    pick<unknown>(body, ["message", "detail", "error_description", "title"]) ??
    (system ? system.message : undefined) ??
    (typeof body.error === "string" ? body.error : undefined);
  let message =
    typeof rawMessage === "string" && rawMessage.trim().length > 0
      ? rawMessage
      : defaultMessageForStatus(status);
  // Spring's default "error" field is just the reason phrase ("Bad Request"); prefer our wording.
  if (message === body.error && typeof body.message !== "string" && status !== 401) {
    message = defaultMessageForStatus(status);
  }
  const code = pick<unknown>(body, ["code", "errorCode", "error_code"]) ?? nested?.code;
  return new ApiError({
    status,
    message,
    code: typeof code === "string" || typeof code === "number" ? String(code) : undefined,
    fieldErrors,
    body,
  });
}

/**
 * Normalizes a failure thrown while sending a request (no HTTP response at all) to an
 * ApiError with status 0. Raw texts such as "Failed to fetch" or Tauri's "error sending
 * request" mean nothing to users, so they get a clear message; the original is kept as `cause`.
 */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (/scope|not allowed/i.test(raw)) {
    return new ApiError({
      status: 0,
      message:
        "The app is not allowed to call this API address. Rebuild with the correct NEXT_PUBLIC_API_BASE_URL.",
      cause: error,
    });
  }
  return new ApiError({ status: 0, message: NETWORK_ERROR_MESSAGE, cause: error });
}

export function errorMessage(error: unknown, fallback = "Something went wrong."): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
