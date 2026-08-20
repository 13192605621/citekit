import type { ChatStreamEvent } from "@/types/chat";

export async function* readChatStream(stream: ReadableStream<Uint8Array>): AsyncIterable<ChatStreamEvent> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (line.trim()) yield JSON.parse(line) as ChatStreamEvent;
      }

      if (done) break;
    }

    if (buffer.trim()) yield JSON.parse(buffer) as ChatStreamEvent;
  } finally {
    reader.releaseLock();
  }
}
