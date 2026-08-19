import { describe, expect, it } from "vitest";

import { AppError, normalizeError } from "@/server/errors/app-error";

describe("application errors", () => {
  it("keeps known application errors stable", () => {
    const error = new AppError({ code: "BAD_REQUEST", message: "请求无效。", status: 400 });

    expect(normalizeError(error)).toBe(error);
  });

  it("normalizes unknown errors without exposing internals", () => {
    const error = normalizeError(new Error("password=secret; select * from private_table"));

    expect(error.code).toBe("INTERNAL_ERROR");
    expect(error.status).toBe(500);
    expect(error.expose).toBe(false);
    expect(error.message).not.toContain("secret");
    expect(error.message).not.toContain("select");
  });
});
