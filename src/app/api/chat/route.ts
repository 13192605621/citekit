import { z } from "zod";

import { AppError } from "@/server/errors";
import { streamAnswer } from "@/server/generation";
import { apiErrorResponse, createRequestContext, getDurationMs } from "@/server/http";
import { logger } from "@/server/logging";
import type { ChatStreamEvent } from "@/types/chat";

export const runtime = "nodejs";

const chatSchema = z.object({
  question: z.string().trim().min(1, "请输入问题。").max(1_000, "问题不能超过 1000 个字符。"),
  documentIds: z.array(z.string().uuid()).max(50).optional(),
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
        try {
          for await (const event of events) {
            if (request.signal.aborted) break;
            controller.enqueue(encodeEvent(event));
          }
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
