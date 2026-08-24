import { z } from "zod";

import { saveChatTurn } from "@/server/conversations";
import { AppError, normalizeError } from "@/server/errors";
import { streamAnswer } from "@/server/generation";
import { apiErrorResponse, createRequestContext, getDurationMs } from "@/server/http";
import { logger } from "@/server/logging";
import type { ChatStreamEvent } from "@/types/chat";

export const runtime = "nodejs";

const chatSchema = z.object({
  question: z.string().trim().min(1, "请输入问题。").max(1_000, "问题不能超过 1000 个字符。"),
  documentIds: z.array(z.string().uuid()).max(50).optional(),
  conversationId: z.string().uuid().optional(),
});

function encodeEvent(event: ChatStreamEvent): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify(event)}\n`);
}

export async function POST(request: Request) {
  const context = createRequestContext(request);

  try {
    const parsed = chatSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new AppError({ code: "BAD_REQUEST", message: z.prettifyError(parsed.error), status: 400, cause: parsed.error });
    }

    const events = streamAnswer({
      ...parsed.data,
      requestId: context.requestId,
      signal: request.signal,
    });

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let answer = "";
        let citations: Extract<ChatStreamEvent, { type: "citations" }>["citations"] = [];
        try {
          for await (const event of events) {
            if (request.signal.aborted) break;
            if (event.type === "delta") answer += event.text;
            if (event.type === "citations") citations = event.citations;
            if (event.type === "done") {
              const saved = await saveChatTurn({
                conversationId: parsed.data.conversationId,
                question: parsed.data.question,
                answer,
                citations,
                model: event.model,
                latencyMs: event.durationMs,
              });
              controller.enqueue(encodeEvent({
                ...event,
                conversationId: saved.conversationId,
                messageId: saved.assistantMessage.id,
              }));
            } else {
              controller.enqueue(encodeEvent(event));
            }
          }
        } catch (error) {
          const normalized = normalizeError(error);
          controller.enqueue(encodeEvent({
            type: "error",
            code: normalized.code,
            message: normalized.expose ? normalized.message : "保存回答失败，请稍后重试。",
            requestId: context.requestId,
          }));
        } finally {
          controller.close();
          logger.info(
            {
              requestId: context.requestId,
              operation: "chat.stream",
              aborted: request.signal.aborted,
              durationMs: getDurationMs(context),
            },
            "Chat stream finished",
          );
        }
      },
      cancel() {
        logger.info({ requestId: context.requestId, operation: "chat.cancel" }, "Chat stream cancelled");
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Content-Type-Options": "nosniff",
        "x-request-id": context.requestId,
      },
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return apiErrorResponse(
        new AppError({ code: "BAD_REQUEST", message: "请求体必须是有效 JSON。", status: 400, cause: error }),
        context.requestId,
      );
    }
    return apiErrorResponse(error, context.requestId);
  }
}
