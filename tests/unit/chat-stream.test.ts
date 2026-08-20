import { describe, expect, it } from "vitest";

import { readChatStream } from "@/lib/chat-stream";

function fragmentedStream(parts: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const part of parts) controller.enqueue(encoder.encode(part));
      controller.close();
    },
  });
}

describe("readChatStream", () => {
  it("parses events split across arbitrary chunks", async () => {
    const events = [];
    const stream = fragmentedStream([
      '{"type":"delta","text":"中',
      '文"}\n{"type":"done","model":"local",',
      '"durationMs":1,"refused":false}',
    ]);
    for await (const event of readChatStream(stream)) events.push(event);

    expect(events).toEqual([
      { type: "delta", text: "中文" },
      { type: "done", model: "local", durationMs: 1, refused: false },
    ]);
  });
});
