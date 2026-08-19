import { NextResponse } from "next/server";

import { normalizeError } from "@/server/errors/app-error";
import { logger } from "@/server/logging";

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    requestId: string;
  };
}

export function apiErrorResponse(error: unknown, requestId: string): NextResponse<ApiErrorBody> {
  const appError = normalizeError(error);

  logger.error(
    {
      err: error,
      requestId,
      errorCode: appError.code,
      status: appError.status,
    },
    "API request failed",
  );

  const response = NextResponse.json<ApiErrorBody>(
    {
      error: {
        code: appError.code,
        message: appError.expose ? appError.message : "服务暂时不可用，请稍后重试。",
        requestId,
      },
    },
    { status: appError.status },
  );

  response.headers.set("x-request-id", requestId);
  return response;
}
