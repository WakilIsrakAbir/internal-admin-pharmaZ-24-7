export type AppEnvironment = "development" | "staging" | "production";

const KNOWN_ENVS: AppEnvironment[] = ["development", "staging", "production"];

function readAppEnv(value: string | undefined): AppEnvironment {
  return KNOWN_ENVS.includes(value as AppEnvironment) ? (value as AppEnvironment) : "development";
}

/**
 * Build-time configuration. NEXT_PUBLIC_* values are inlined by `next build`, so each
 * installer is bound to one environment. Reference them literally (no dynamic keys).
 */
export const env = {
  apiBaseUrl: (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4010").replace(/\/+$/, ""),
  appEnv: readAppEnv(process.env.NEXT_PUBLIC_APP_ENV),
  appVersion: process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0",
} as const;
