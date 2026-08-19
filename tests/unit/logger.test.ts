import { Writable } from "node:stream";
import { describe, expect, it } from "vitest";

import { createLogger } from "@/server/logging/logger";

describe("structured logger", () => {
  it("writes JSON and redacts sensitive fields", async () => {
    let output = "";
    const destination = new Writable({
      write(chunk, _encoding, callback) {
        output += chunk.toString();
        callback();
      },
    });
    const logger = createLogger({ level: "info" }, destination);

    logger.info(
      {
        requestId: "request-123",
        apiKey: "super-secret-key",
        password: "database-password",
        headers: { authorization: "Bearer secret-token" },
      },
      "redaction test",
    );

    await new Promise<void>((resolve) => destination.end(resolve));
    const entry = JSON.parse(output.trim()) as Record<string, unknown>;

    expect(entry.requestId).toBe("request-123");
    expect(entry.apiKey).toBe("[REDACTED]");
    expect(entry.password).toBe("[REDACTED]");
    expect(entry.headers).toEqual({ authorization: "[REDACTED]" });
    expect(output).not.toContain("super-secret-key");
    expect(output).not.toContain("database-password");
    expect(output).not.toContain("secret-token");
  });
});
