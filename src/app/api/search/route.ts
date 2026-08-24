import { NextResponse } from "next/server";
import { z } from "zod";

import { AppError } from "@/server/errors";
import { apiErrorResponse, createRequestContext, getDurationMs } from "@/server/http";
import { logger } from "@/server/logging";
import { searchChunks } from "@/server/retrieval";

export const runtime = "nodejs";

const searchSchema = z.object({
  query: z.string().trim().min(1, "请输入检索问题。").max(500, "检索问题不能超过 500 个字符。"),
  topK: z.coerce.number().int().min(1).max(50).default(10),
  threshold: z.coerce.number().min(-1).max(1).default(0),
  documentIds: z.array(z.string().uuid()).max(50).optional(),
  mode: z.enum(["vector", "keyword", "hybrid"]).default("hybrid"),
});

export async function POST(request: Request) {
  const context = createRequestContext(request);

  try {
    const parsed = searchSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new AppError({ code: "BAD_REQUEST", message: z.prettifyError(parsed.error), status: 400, cause: parsed.error });
    }

    const search = await searchChunks(parsed.data);
    logger.info(
      {
        requestId: context.requestId,
        operation: "search.hybrid",
        mode: search.mode,
        model: search.model,
        candidateCount: search.candidateCount,
        resultCount: search.resultCount,
        durationMs: getDurationMs(context),
      },
      "Vector search completed",
    );

    const response = NextResponse.json({ search, requestId: context.requestId });
    response.headers.set("x-request-id", context.requestId);
    return response;
  } catch (error) {
    if (error instanceof SyntaxError) {
      return apiErrorResponse(new AppError({ code: "BAD_REQUEST", message: "请求体必须是有效 JSON。", status: 400, cause: error }), context.requestId);
    }
    return apiErrorResponse(error, context.requestId);
  }
}
