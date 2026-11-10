import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildUrl,
  configureHttpApiKey,
  configureHttpAuth,
  http,
  PLATFORM_API_KEY_MISSING,
  PLATFORM_API_KEY_REJECTED,
  unwrapEnvelope,
} from "./client";
import { ApiError } from "./errors";

function json(status: number, body: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const authHeader = (call: unknown[]) => ((call[1] as RequestInit).headers as Record<string, string>).Authorization;

describe("unwrapEnvelope", () => {
  it("returns payload.data from the PharmaZ247 ApiResponse", () => {
    expect(unwrapEnvelope(200, { nonce: null, status: 200, message: "OK", error: null, payload: { count: 1, data: { id: 1 } }, page: null })).toEqual({ id: 1 });
  });

  it("returns the page object (data + paging metadata) for lists", () => {
    const page = { pageNo: 0, limit: 25, count: 3, pageCount: 1, data: [{ id: 1 }] };
    expect(unwrapEnvelope(200, { status: 200, payload: null, page })).toBe(page);
  });

  it("returns null for empty envelopes (e.g. ApiResponseVoid)", () => {
    expect(unwrapEnvelope(200, { status: 200, message: "Admin deactivated", payload: null, page: null })).toBeNull();
  });

  it("throws when the envelope carries an error status", () => {
    expect(() => unwrapEnvelope(200, { status: 409, message: "Duplicate", payload: null, page: null })).toThrow("Duplicate");
  });

  it("still unwraps generic { success, data } envelopes and leaves plain resources alone", () => {
    expect(unwrapEnvelope(200, { success: true, message: "ok", data: { id: 1 } })).toEqual({ id: 1 });
    const resource = { id: 1, data: "payload" };
    expect(unwrapEnvelope(200, resource)).toBe(resource);
  });
});

describe("buildUrl", () => {
  it("skips empty params, keeps booleans and repeats arrays", () => {
    const url = new URL(buildUrl("/api/v1/x", { page: 0, q: "", active: false, ids: ["a", "b"] }));
    expect(url.searchParams.get("page")).toBe("0");
    expect(url.searchParams.has("q")).toBe(false);
    expect(url.searchParams.get("active")).toBe("false");
    expect(url.searchParams.getAll("ids")).toEqual(["a", "b"]);
  });
});

describe("http client auth", () => {
  let token: string | null;
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    token = "old";
    fetchMock.mockReset();
    window.fetch = fetchMock;
    configureHttpApiKey(async () => null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the bearer token by default", async () => {
    configureHttpAuth({ getAccessToken: () => token, refresh: async () => false, onUnauthorized: () => {} });
    fetchMock.mockResolvedValueOnce(json(200, { ok: true }));
    await http.get("/api/v1/thing");
    expect(authHeader(fetchMock.mock.calls[0])).toBe("Bearer old");
  });

  it("sends `ApiKey <key>` for apiKey endpoints and never refreshes on their 401", async () => {
    const refresh = vi.fn(async () => true);
    configureHttpAuth({ getAccessToken: () => token, refresh, onUnauthorized: () => {} });
    configureHttpApiKey(async () => "k-123");
    fetchMock.mockResolvedValueOnce(json(200, { payload: { count: 0, data: [] }, page: null }));
    await http.get("/api/v1/platform/modules", { auth: "apiKey" });
    expect(authHeader(fetchMock.mock.calls[0])).toBe("ApiKey k-123");

    fetchMock.mockResolvedValueOnce(json(401, { error: "Invalid or missing platform credentials" }));
    await expect(http.get("/api/v1/platform/modules", { auth: "apiKey" })).rejects.toMatchObject({
      status: 401,
      code: PLATFORM_API_KEY_REJECTED,
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("fails fast with a clear error when the platform API key is not set", async () => {
    await expect(http.get("/api/v1/platform/companies", { auth: "apiKey" })).rejects.toMatchObject({
      code: PLATFORM_API_KEY_MISSING,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refreshes once for concurrent 401s, then retries each request", async () => {
    const refresh = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      token = "new";
      return true;
    });
    configureHttpAuth({ getAccessToken: () => token, refresh, onUnauthorized: () => {} });
    fetchMock.mockImplementation(async (_url, init) => {
      const auth = (init?.headers as Record<string, string>).Authorization;
      return auth === "Bearer new" ? json(200, { ok: true }) : json(401, { message: "expired" });
    });

    const results = await Promise.all([http.get("/a"), http.get("/b"), http.get("/c")]);

    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it("reports unauthorized when refresh fails", async () => {
    const onUnauthorized = vi.fn();
    configureHttpAuth({ getAccessToken: () => token, refresh: async () => false, onUnauthorized });
    fetchMock.mockResolvedValue(json(401, { message: "expired" }));

    await expect(http.get("/a")).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it("does not authenticate or refresh for auth: none (login)", async () => {
    const refresh = vi.fn(async () => true);
    configureHttpAuth({ getAccessToken: () => token, refresh, onUnauthorized: () => {} });
    fetchMock.mockResolvedValue(json(401, { message: "Invalid email or password" }));

    await expect(http.post("/login", {}, { auth: "none" })).rejects.toBeInstanceOf(ApiError);
    expect(refresh).not.toHaveBeenCalled();
    expect(authHeader(fetchMock.mock.calls[0])).toBeUndefined();
  });

  it("maps network failures to status 0", async () => {
    configureHttpAuth({ getAccessToken: () => null, refresh: async () => false, onUnauthorized: () => {} });
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(http.get("/a")).rejects.toMatchObject({ status: 0 });
  });

  it("returns null for 204 No Content", async () => {
    configureHttpAuth({ getAccessToken: () => null, refresh: async () => false, onUnauthorized: () => {} });
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(http.delete("/a")).resolves.toBeNull();
  });
});
