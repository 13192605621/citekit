import { NextResponse } from "next/server";
import { z } from "zod";

import { deleteConversation, getConversation } from "@/server/conversations";
import { apiErrorResponse, createRequestContext } from "@/server/http";

export const runtime = "nodejs";

const paramsSchema = z.object({ id: z.string().uuid() });

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const requestContext = createRequestContext(request);
  try {
    const params = paramsSchema.parse(await context.params);
    return NextResponse.json({ ...(await getConversation(params.id)), requestId: requestContext.requestId });
  } catch (error) {
    return apiErrorResponse(error, requestContext.requestId);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const requestContext = createRequestContext(request);
  try {
    const params = paramsSchema.parse(await context.params);
    await deleteConversation(params.id);
    return new NextResponse(null, { status: 204, headers: { "x-request-id": requestContext.requestId } });
  } catch (error) {
    return apiErrorResponse(error, requestContext.requestId);
  }
}
