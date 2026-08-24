import { NextResponse } from "next/server";
import { z } from "zod";

import {
  assertUploadRateLimit,
  createDocument,
  getClientIdentifier,
  listDocuments,
} from "@/server/documents";
import { AppError } from "@/server/errors";
import { apiErrorResponse, createRequestContext, getDurationMs } from "@/server/http";
import { logger } from "@/server/logging";
import { enqueueIndexJob } from "@/server/indexing";

export const runtime = "nodejs";

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

function withRequestId(response: NextResponse, requestId: string): NextResponse {
  response.headers.set("x-request-id", requestId);
  return response;
}

export async function GET(request: Request) {
  const context = createRequestContext(request);

  try {
    const url = new URL(request.url);
    const query = listQuerySchema.parse({
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
    });
    const result = await listDocuments(query);

    return withRequestId(NextResponse.json({ ...result, requestId: context.requestId }), context.requestId);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiErrorResponse(
        new AppError({ code: "BAD_REQUEST", message: "分页参数无效。", status: 400, cause: error }),
        context.requestId,
      );
    }

    return apiErrorResponse(error, context.requestId);
  }
}

export async function POST(request: Request) {
  const context = createRequestContext(request);

  try {
    assertUploadRateLimit(getClientIdentifier(request));
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new AppError({ code: "BAD_REQUEST", message: "请选择要上传的文件。", status: 400 });
    }

    const document = await createDocument(file);
    const job = await enqueueIndexJob(document.id);

    logger.info(
      {
        requestId: context.requestId,
        operation: "documents.upload",
        documentId: document.id,
        jobId: job.id,
        durationMs: getDurationMs(context),
        sizeBytes: document.sizeBytes,
      },
      "Document uploaded",
    );

    return withRequestId(
      NextResponse.json({ document, job, requestId: context.requestId }, { status: 201 }),
      context.requestId,
    );
  } catch (error) {
    return apiErrorResponse(error, context.requestId);
  }
}
