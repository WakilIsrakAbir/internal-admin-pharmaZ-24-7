import { describe, expect, it } from "vitest";
import { ApiError, errorFromBody, NETWORK_ERROR_MESSAGE, toApiError } from "./errors";

describe("errorFromBody (PharmaZ247 ApiResponse)", () => {
  it("maps error.fields to field errors and keeps the top message and code", () => {
    const error = errorFromBody(400, {
      nonce: null,
      status: 400,
      message: "Validation error",
      error: {
        code: "VALIDATION_ERROR",
        fields: [
          { field: "email", value: "", message: "Email is required." },
          { field: "password", value: "", message: "Password is required" },
        ],
        system: null,
      },
      payload: null,
      page: null,
    });
    expect(error.message).toBe("Validation error");
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.fieldErrors).toEqual({ email: "Email is required.", password: "Password is required" });
  });

  it("reads 401 messages and codes", () => {
    const error = errorFromBody(401, {
      status: 401,
      message: "Invalid email or password",
      error: { code: "AUTH_INVALID_CREDENTIALS", fields: null, system: { domain: "Auth", message: "Invalid email or password" } },
    });
    expect(error).toMatchObject({ status: 401, code: "AUTH_INVALID_CREDENTIALS", message: "Invalid email or password" });
  });

  it("reads the platform filter's plain { error } body", () => {
    expect(errorFromBody(401, { error: "Invalid or missing platform credentials" }).message).toBe(
      "Invalid or missing platform credentials",
    );
  });
});

describe("errorFromBody", () => {
  it("maps Spring BindingResult errors to field errors", () => {
    const error = errorFromBody(400, {
      status: 400,
      error: "Bad Request",
      message: "Validation failed",
      errors: [
        { field: "email", defaultMessage: "must be a well-formed email address" },
        { field: "address.cityId", defaultMessage: "must not be null" },
      ],
    });
    expect(error.status).toBe(400);
    expect(error.message).toBe("Validation failed");
    expect(error.fieldErrors).toEqual({
      email: "must be a well-formed email address",
      cityId: "must not be null",
    });
  });

  it("maps { fieldErrors: { field: message } }", () => {
    const error = errorFromBody(422, { message: "Invalid", fieldErrors: { name: ["Name is taken"] } });
    expect(error.fieldErrors).toEqual({ name: "Name is taken" });
  });

  it("uses friendly wording when only Spring's reason phrase is present", () => {
    const error = errorFromBody(403, { status: 403, error: "Forbidden", path: "/api/v1/platform/admins" });
    expect(error.message).toBe("You don't have permission to do that.");
  });

  it("handles non-JSON bodies", () => {
    expect(errorFromBody(502, "<html>Bad gateway</html>").message).toBe("<html>Bad gateway</html>");
    expect(errorFromBody(500, null).message).toBe("The server had a problem. Try again shortly.");
  });
});

describe("toApiError", () => {
  it("passes ApiError through", () => {
    const original = new ApiError({ status: 404, message: "Nope" });
    expect(toApiError(original)).toBe(original);
  });

  it("explains Tauri HTTP scope rejections", () => {
    const error = toApiError("url not allowed on the configured scope: https://evil.test");
    expect(error.isNetworkError).toBe(true);
    expect(error.message).toMatch(/not allowed to call this API address/);
  });

  it("turns fetch failures into network errors with a readable message", () => {
    const error = toApiError(new TypeError("Failed to fetch"));
    expect(error.status).toBe(0);
    expect(error.message).toBe(NETWORK_ERROR_MESSAGE);
    expect((error.cause as Error).message).toBe("Failed to fetch");
  });

  it("explains Tauri 'error sending request' failures the same way", () => {
    expect(toApiError("error sending request for url (http://localhost:4010/api/v1/x)").message).toBe(
      NETWORK_ERROR_MESSAGE,
    );
  });
});
