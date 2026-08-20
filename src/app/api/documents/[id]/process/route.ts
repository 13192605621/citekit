import { NextResponse } from "next/server";
import { z } from "zod";

import { processDocument } from "@/server/documents";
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

    const processing = await processDocument(result.data);
    logger.info(
      {
        requestId: context.requestId,
        operation: "documents.process",
        documentId: result.data,
        chunkCount: processing.chunkCount,
        totalTokens: processing.totalTokens,
        durationMs: getDurationMs(context),
      },
      "Document processed",
    );

    const response = NextResponse.json({ processing, requestId: context.requestId });
    response.headers.set("x-request-id", context.requestId);
    return response;
  } catch (error) {
    return apiErrorResponse(error, context.requestId);
  }
}
