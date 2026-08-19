import { describe, expect, it, vi } from "vitest";

import { createRequestContext, getDurationMs, getRequestId } from "@/server/http/request-context";

describe("request context", () => {
  it("accepts a valid incoming request id", () => {
    const request = new Request("http://localhost/api/health", {
      headers: { "x-request-id": "client-request_123" },
    });

    expect(getRequestId(request)).toBe("client-request_123");
  });

  it("replaces an invalid incoming request id", () => {
    const request = new Request("http://localhost/api/health", {
      headers: { "x-request-id": "invalid request id with spaces" },
    });

    expect(getRequestId(request)).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("measures request duration", () => {
    const performanceSpy = vi.spyOn(performance, "now").mockReturnValueOnce(100).mockReturnValueOnce(112.345);
    const context = createRequestContext(new Request("http://localhost/api/health"));

    expect(getDurationMs(context)).toBe(12.35);
    performanceSpy.mockRestore();
  });
});
