import { NextResponse } from "next/server";
import { z } from "zod";

import { embedDocument } from "@/server/embeddings";
import { AppError } from "@/server/errors";
import { apiErrorResponse, createRequestContext, getDurationMs } from "@/server/http";
import { logger } from "@/server/logging";

export const runtime = "nodejs";

const idSchema = z.string().uuid();
type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, routeContext: RouteContext) {
  const context = createRequestContext(request);

  try {
    const { id } = await routeContext.params;
    const result = idSchema.safeParse(id);
    if (!result.success) {
      throw new AppError({ code: "BAD_REQUEST", message: "文档 ID 无效。", status: 400, cause: result.error });
    }

    const embedding = await embedDocument(result.data);
    logger.info(
      {
        requestId: context.requestId,
        operation: "documents.embed.request",
        documentId: result.data,
        model: embedding.model,
        dimensions: embedding.dimensions,
        batchCount: embedding.batchCount,
        durationMs: getDurationMs(context),
      },
      "Document embedding request completed",
    );

    const response = NextResponse.json({ embedding, requestId: context.requestId });
    response.headers.set("x-request-id", context.requestId);
    return response;
  } catch (error) {
    return apiErrorResponse(error, context.requestId);
  }
}
