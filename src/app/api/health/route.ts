import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/server/db";
import { AppError } from "@/server/errors";
import { apiErrorResponse, createRequestContext, getDurationMs } from "@/server/http";
import { logger } from "@/server/logging";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const context = createRequestContext(request);

  try {
    await db.execute(sql`select 1`);

    logger.info(
      {
        requestId: context.requestId,
        operation: "health.check",
        durationMs: getDurationMs(context),
        database: "ok",
      },
      "Health check completed",
    );

    const response = NextResponse.json({
      status: "ok",
      service: "citekit",
      database: "ok",
      requestId: context.requestId,
      timestamp: new Date().toISOString(),
    });

    response.headers.set("x-request-id", context.requestId);
    return response;
  } catch (error) {
    return apiErrorResponse(
      new AppError({
        code: "DATABASE_UNAVAILABLE",
        message: "数据库暂时不可用。",
        status: 503,
        cause: error,
      }),
      context.requestId,
    );
  }
}
