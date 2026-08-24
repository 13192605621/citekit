import { NextResponse } from "next/server";
import { z } from "zod";

import { createConversation, listConversations } from "@/server/conversations";
import { AppError } from "@/server/errors";
import { apiErrorResponse, createRequestContext } from "@/server/http";

export const runtime = "nodejs";

const createSchema = z.object({ title: z.string().trim().max(100).optional() });

export async function GET(request: Request) {
  const context = createRequestContext(request);
  try {
    return NextResponse.json({ conversations: await listConversations(), requestId: context.requestId });
  } catch (error) {
    return apiErrorResponse(error, context.requestId);
  }
}

export async function POST(request: Request) {
  const context = createRequestContext(request);
  try {
    const raw = await request.text();
    const parsed = createSchema.safeParse(raw ? JSON.parse(raw) : {});
    if (!parsed.success) throw new AppError({ code: "BAD_REQUEST", message: z.prettifyError(parsed.error), status: 400 });
    return NextResponse.json({ conversation: await createConversation(parsed.data.title), requestId: context.requestId }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return apiErrorResponse(new AppError({ code: "BAD_REQUEST", message: "请求体必须是有效 JSON。", status: 400 }), context.requestId);
    return apiErrorResponse(error, context.requestId);
  }
}
