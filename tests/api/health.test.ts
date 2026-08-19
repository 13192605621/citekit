import { beforeEach, describe, expect, it, vi } from "vitest";

const { executeMock, infoMock, errorMock } = vi.hoisted(() => ({
  executeMock: vi.fn(),
  infoMock: vi.fn(),
  errorMock: vi.fn(),
}));

vi.mock("@/server/db", () => ({
  db: { execute: executeMock },
}));

vi.mock("@/server/logging", () => ({
  logger: { info: infoMock, error: errorMock },
}));

import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  beforeEach(() => {
    executeMock.mockReset();
    infoMock.mockReset();
    errorMock.mockReset();
  });

  it("returns database health with a propagated request id", async () => {
    executeMock.mockResolvedValueOnce([]);
    const response = await GET(
      new Request("http://localhost/api/health", {
        headers: { "x-request-id": "health-request-123" },
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("x-request-id")).toBe("health-request-123");
    expect(body).toMatchObject({
      status: "ok",
      service: "citekit",
      database: "ok",
      requestId: "health-request-123",
    });
    expect(infoMock).toHaveBeenCalledOnce();
  });

  it("returns a safe standardized error when the database is unavailable", async () => {
    executeMock.mockRejectedValueOnce(new Error("password=secret; SQL connection failed at C:\\private"));
    const response = await GET(
      new Request("http://localhost/api/health", {
        headers: { "x-request-id": "failed-health-request" },
      }),
    );
    const body = await response.json();
    const serializedBody = JSON.stringify(body);

    expect(response.status).toBe(503);
    expect(response.headers.get("x-request-id")).toBe("failed-health-request");
    expect(body).toEqual({
      error: {
        code: "DATABASE_UNAVAILABLE",
        message: "数据库暂时不可用。",
        requestId: "failed-health-request",
      },
    });
    expect(serializedBody).not.toContain("secret");
    expect(serializedBody).not.toContain("SQL");
    expect(serializedBody).not.toContain("private");
    expect(errorMock).toHaveBeenCalledOnce();
  });
});
