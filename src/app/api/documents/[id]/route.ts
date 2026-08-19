import { NextResponse } from "next/server";
import { z } from "zod";

import { deleteDocument, getDocument } from "@/server/documents";
import { AppError } from "@/server/errors";
import { apiErrorResponse, createRequestContext, getDurationMs } from "@/server/http";
import { logger } from "@/server/logging";

export const runtime = "nodejs";

const idSchema = z.string().uuid();

type RouteContext = { params: Promise<{ id: string }> };

async function parseDocumentId(context: RouteContext): Promise<string> {
  const { id } = await context.params;
  const result = idSchema.safeParse(id);

  if (!result.success) {
    throw new AppError({ code: "BAD_REQUEST", message: "文档 ID 无效。", status: 400, cause: result.error });
  }

  return result.data;
}

function withRequestId(response: NextResponse, requestId: string): NextResponse {
  response.headers.set("x-request-id", requestId);
  return response;
}

export async function GET(request: Request, routeContext: RouteContext) {
  const context = createRequestContext(request);

  try {
    const id = await parseDocumentId(routeContext);
    const document = await getDocument(id);
    return withRequestId(NextResponse.json({ document, requestId: context.requestId }), context.requestId);
  } catch (error) {
    return apiErrorResponse(error, context.requestId);
  }
}

export async function DELETE(request: Request, routeContext: RouteContext) {
  const context = createRequestContext(request);

  try {
    const id = await parseDocumentId(routeContext);
    await deleteDocument(id);

    logger.info(
      {
        requestId: context.requestId,
        operation: "documents.delete",
        documentId: id,
        durationMs: getDurationMs(context),
      },
      "Document deleted",
    );

    return withRequestId(NextResponse.json({ deleted: true, requestId: context.requestId }), context.requestId);
  } catch (error) {
    return apiErrorResponse(error, context.requestId);
  }
}
