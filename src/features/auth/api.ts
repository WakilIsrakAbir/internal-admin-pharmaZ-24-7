import { http } from "@/lib/http/client";
import { endpoints } from "@/lib/http/endpoints";
import { isRecord, readString } from "@/lib/http/normalize";
import { parseProfile, parseTokens } from "./schemas";

export const authApi = {
  /**
   * POST /api/v1/auth/platform/login
   * body PlatformLoginRequest { email, password, rememberMe }
   * payload.data PlatformLoginResponse { tokens, user, roleName }
   */
  async login(email: string, password: string, rememberMe: boolean) {
    const raw = await http.post(endpoints.auth.login, { email, password, rememberMe }, { auth: "none" });
    const roleName = isRecord(raw) ? readString(raw, ["roleName"]) : undefined;
    return { tokens: parseTokens(raw), roles: roleName ? [roleName] : [] };
  },

  /** POST /api/v1/auth/platform/refresh, body TokenRefreshRequest { refreshToken } */
  async refresh(refreshToken: string) {
    const raw = await http.post(endpoints.auth.refresh, { refreshToken }, { auth: "none" });
    return parseTokens(raw);
  },

  /** GET /api/v1/auth/platform/me -> PlatformAdminResponse { id, email, firstName, lastName, isActive, createdAt } */
  async me() {
    return parseProfile(await http.get(endpoints.auth.me));
  },
};
