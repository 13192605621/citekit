import { NextResponse } from "next/server";
import { z } from "zod";

import { enqueueIndexJob } from "@/server/indexing";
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

    const job = await enqueueIndexJob(result.data);
    logger.info(
      {
        requestId: context.requestId,
        operation: "indexing.enqueue",
        documentId: result.data,
        jobId: job.id,
        durationMs: getDurationMs(context),
      },
      "Document index job enqueued",
    );

    const response = NextResponse.json({ job, requestId: context.requestId }, { status: 202 });
    response.headers.set("x-request-id", context.requestId);
    return response;
  } catch (error) {
    return apiErrorResponse(error, context.requestId);
  }
}
