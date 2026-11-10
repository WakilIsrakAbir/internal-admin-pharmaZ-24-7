import { describe, expect, it, vi } from "vitest";
import { parseProfile, parseTokens } from "./schemas";

function jwt(payload: object) {
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  return `${encode({ alg: "HS256" })}.${encode(payload)}.signature`;
}

describe("parseTokens", () => {
  it("prefers the JWT exp claim", () => {
    const token = jwt({ sub: "1", exp: 2_000_000_000 });
    expect(parseTokens({ accessToken: token, refreshToken: "r", expiresIn: 60 })).toEqual({
      accessToken: token,
      refreshToken: "r",
      expiresAt: 2_000_000_000_000,
    });
  });

  it("falls back to expiresIn seconds for opaque tokens", () => {
    vi.spyOn(Date, "now").mockReturnValue(1_000);
    expect(parseTokens({ access_token: "opaque", expires_in: 900 }).expiresAt).toBe(901_000);
  });

  it("reads tokens nested under `tokens`", () => {
    expect(parseTokens({ tokens: { token: "abc" } }).accessToken).toBe("abc");
  });

  it("rejects responses without an access token", () => {
    expect(() => parseTokens({ refreshToken: "x" })).toThrow(/access token/);
  });
});

describe("parseProfile", () => {
  it("normalizes name, email and roles", () => {
    expect(
      parseProfile({ admin: { id: 5, firstName: "Ayesha", lastName: "Rahman", email: "a@x.com", roles: ["ROLE_SUPER_ADMIN"] } }),
    ).toMatchObject({ id: "5", name: "Ayesha Rahman", email: "a@x.com", roles: ["SUPER_ADMIN"] });
  });

  it("accepts role objects and a single role string", () => {
    expect(parseProfile({ name: "X", authorities: [{ authority: "ROLE_ADMIN" }] }).roles).toEqual(["ADMIN"]);
    expect(parseProfile({ name: "X", role: "ADMIN" }).roles).toEqual(["ADMIN"]);
  });
});
