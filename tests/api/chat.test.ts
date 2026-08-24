import { beforeEach, describe, expect, it, vi } from "vitest";

const { streamAnswerMock, saveChatTurnMock, infoMock, errorMock } = vi.hoisted(() => ({
  streamAnswerMock: vi.fn(),
  saveChatTurnMock: vi.fn(),
  infoMock: vi.fn(),
  errorMock: vi.fn(),
}));

vi.mock("@/server/generation", () => ({ streamAnswer: streamAnswerMock }));
vi.mock("@/server/conversations", () => ({ saveChatTurn: saveChatTurnMock }));
vi.mock("@/server/logging", () => ({ logger: { info: infoMock, error: errorMock } }));

import { POST } from "@/app/api/chat/route";

async function* successfulEvents() {
  yield { type: "start", requestId: "chat-request", model: "local" };
  yield { type: "delta", text: "答案" };
  yield { type: "citations", citations: [] };
  yield { type: "done", model: "local", durationMs: 1, refused: false };
}

describe("POST /api/chat", () => {
  beforeEach(() => {
    streamAnswerMock.mockReset();
    saveChatTurnMock.mockReset();
    saveChatTurnMock.mockResolvedValue({
      conversationId: "10000000-0000-4000-8000-000000000001",
      assistantMessage: { id: "20000000-0000-4000-8000-000000000002" },
    });
    infoMock.mockReset();
    errorMock.mockReset();
  });

  it("validates requests with the standard error shape", async () => {
    const response = await POST(new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-request-id": "bad-chat" },
      body: JSON.stringify({ question: "" }),
    }));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "BAD_REQUEST", requestId: "bad-chat" } });
  });

  it("streams NDJSON and propagates request ids", async () => {
    streamAnswerMock.mockReturnValue(successfulEvents());
    const response = await POST(new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-request-id": "chat-request" },
      body: JSON.stringify({ question: "住宿标准是多少" }),
    }));
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/x-ndjson");
    expect(response.headers.get("x-request-id")).toBe("chat-request");
    expect(body).toContain('"type":"delta"');
    expect(body).toContain('"type":"done"');
  });
});
