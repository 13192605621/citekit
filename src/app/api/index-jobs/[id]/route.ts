import { NextResponse } from "next/server";
import { z } from "zod";

import { AppError } from "@/server/errors";
import { apiErrorResponse, createRequestContext } from "@/server/http";
import { getIndexJob } from "@/server/indexing";

export const runtime = "nodejs";
const idSchema = z.string().uuid();
type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, routeContext: RouteContext) {
  const context = createRequestContext(request);
  try {
    const { id } = await routeContext.params;
    const parsed = idSchema.safeParse(id);
    if (!parsed.success) throw new AppError({ code: "BAD_REQUEST", message: "任务 ID 无效。", status: 400 });
    const job = await getIndexJob(parsed.data);
    const response = NextResponse.json({ job, requestId: context.requestId });
    response.headers.set("x-request-id", context.requestId);
    return response;
  } catch (error) {
    return apiErrorResponse(error, context.requestId);
  }
}
