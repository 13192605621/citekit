import { NextResponse } from "next/server";
import { z } from "zod";

import { upsertFeedback } from "@/server/conversations";
import { AppError } from "@/server/errors";
import { apiErrorResponse, createRequestContext } from "@/server/http";

export const runtime = "nodejs";

const paramsSchema = z.object({ id: z.string().uuid() });
const feedbackSchema = z.object({
  rating: z.enum(["up", "down"]),
  comment: z.string().trim().max(500).optional(),
});

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const requestContext = createRequestContext(request);
  try {
    const params = paramsSchema.parse(await context.params);
    const parsed = feedbackSchema.safeParse(await request.json());
    if (!parsed.success) throw new AppError({ code: "BAD_REQUEST", message: z.prettifyError(parsed.error), status: 400 });
    return NextResponse.json({ feedback: await upsertFeedback(params.id, parsed.data.rating, parsed.data.comment), requestId: requestContext.requestId });
  } catch (error) {
    if (error instanceof SyntaxError) return apiErrorResponse(new AppError({ code: "BAD_REQUEST", message: "请求体必须是有效 JSON。", status: 400 }), requestContext.requestId);
    return apiErrorResponse(error, requestContext.requestId);
  }
}
