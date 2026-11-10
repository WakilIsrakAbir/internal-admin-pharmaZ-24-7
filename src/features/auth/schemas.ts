import { z } from "zod";
import { isRecord, pick, readId, readNumber, readString, type Json } from "@/lib/http/normalize";

// ---------------------------------------------------------------------------
// Forms
// ---------------------------------------------------------------------------

export const loginFormSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your email."),
  password: z.string().min(1, "Enter your password."),
  remember: z.boolean(),
});
export type LoginFormValues = z.infer<typeof loginFormSchema>;

// ---------------------------------------------------------------------------
// Tokens: POST /auth/platform/login and /auth/platform/refresh
// ---------------------------------------------------------------------------

export interface AuthTokens {
  accessToken: string;
  refreshToken: string | null;
  /** Epoch milliseconds when the access token expires, when known. */
  expiresAt: number | null;
}

function jwtExpiry(token: string): number | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as unknown;
    return isRecord(json) && typeof json.exp === "number" ? json.exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * Reads tokens from the usual spellings (accessToken / access_token / token, refreshToken,
 * expiresIn in seconds or ms, expiresAt). The JWT `exp` claim wins when present.
 */
export function parseTokens(raw: unknown): AuthTokens {
  if (!isRecord(raw)) throw new Error("Unexpected response from the sign-in service.");
  const src: Json = isRecord(raw.tokens) ? raw.tokens : raw;
  const accessToken = readString(src, ["accessToken", "access_token", "token", "jwt", "idToken"]);
  if (!accessToken) throw new Error("The server did not return an access token.");

  let expiresAt = jwtExpiry(accessToken);
  if (expiresAt === null) {
    const expiresIn = readNumber(src, ["expiresIn", "expires_in", "accessTokenExpiresIn", "expiresInSeconds"]);
    if (expiresIn !== undefined) {
      // > 7 days in seconds is almost certainly milliseconds.
      expiresAt = Date.now() + (expiresIn > 604_800 ? expiresIn : expiresIn * 1000);
    } else {
      const at = pick<unknown>(src, ["expiresAt", "accessTokenExpiresAt", "expiry"]);
      const parsed = typeof at === "number" ? at : typeof at === "string" ? Date.parse(at) : NaN;
      expiresAt = Number.isFinite(parsed) ? parsed : null;
    }
  }

  return {
    accessToken,
    refreshToken: readString(src, ["refreshToken", "refresh_token"]) ?? null,
    expiresAt,
  };
}

// ---------------------------------------------------------------------------
// Profile: GET /auth/platform/me
// ---------------------------------------------------------------------------

export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  roles: string[];
  raw: Json;
}

function readRoles(src: Json): string[] {
  const value = pick<unknown>(src, ["roles", "authorities", "role", "permissions"]);
  const list = Array.isArray(value) ? value : value !== undefined ? [value] : [];
  return list
    .map((item) =>
      typeof item === "string" ? item : isRecord(item) ? readString(item, ["name", "authority", "role", "code"]) : undefined,
    )
    .filter((role): role is string => Boolean(role))
    .map((role) => role.replace(/^ROLE_/, ""));
}

export function parseProfile(raw: unknown): AdminProfile {
  const outer: Json = isRecord(raw) ? raw : {};
  const src: Json = isRecord(outer.admin) ? outer.admin : isRecord(outer.user) ? outer.user : outer;
  const email = readString(src, ["email", "emailAddress", "username"]) ?? "";
  const first = readString(src, ["firstName", "givenName"]);
  const last = readString(src, ["lastName", "familyName"]);
  const name =
    readString(src, ["fullName", "name", "displayName"]) ||
    [first, last].filter(Boolean).join(" ") ||
    email ||
    "Administrator";
  return { id: readId(src), name, email, roles: readRoles(src), raw: src };
}
