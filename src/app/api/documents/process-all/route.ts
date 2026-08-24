import { NextResponse } from "next/server";
import { z } from "zod";

import { enqueueIndexJobs } from "@/server/indexing";
import { AppError } from "@/server/errors";
import { apiErrorResponse, createRequestContext } from "@/server/http";

export const runtime = "nodejs";

const requestSchema = z.object({
  documentIds: z.array(z.string().uuid()).max(100).optional(),
});

export async function POST(request: Request) {
  const context = createRequestContext(request);
  try {
    const raw = await request.text();
    const parsed = requestSchema.safeParse(raw ? JSON.parse(raw) : {});
    if (!parsed.success) {
      throw new AppError({ code: "BAD_REQUEST", message: z.prettifyError(parsed.error), status: 400 });
    }
    const jobs = await enqueueIndexJobs(parsed.data.documentIds);
    const response = NextResponse.json({ jobs, queuedCount: jobs.length, requestId: context.requestId }, { status: 202 });
    response.headers.set("x-request-id", context.requestId);
    return response;
  } catch (error) {
    if (error instanceof SyntaxError) {
      return apiErrorResponse(new AppError({ code: "BAD_REQUEST", message: "请求体必须是有效 JSON。", status: 400 }), context.requestId);
    }
    return apiErrorResponse(error, context.requestId);
  }
}
