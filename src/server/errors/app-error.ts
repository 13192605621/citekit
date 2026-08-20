export type ErrorCode =
  | "BAD_REQUEST"
  | "UNSUPPORTED_FILE_TYPE"
  | "FILE_TOO_LARGE"
  | "INVALID_FILE_ENCODING"
  | "INVALID_DOCUMENT_CONTENT"
  | "EMBEDDING_NOT_CONFIGURED"
  | "EMBEDDING_FAILED"
  | "INVALID_EMBEDDING"
  | "DUPLICATE_DOCUMENT"
  | "TOO_MANY_REQUESTS"
  | "NOT_FOUND"
  | "CONFLICT"
  | "DATABASE_UNAVAILABLE"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly expose: boolean;

  constructor(options: {
    code: ErrorCode;
    message: string;
    status: number;
    expose?: boolean;
    cause?: unknown;
  }) {
    super(options.message, { cause: options.cause });
    this.name = "AppError";
    this.code = options.code;
    this.status = options.status;
    this.expose = options.expose ?? true;
  }
}

export function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  return new AppError({
    code: "INTERNAL_ERROR",
    message: "服务暂时不可用，请稍后重试。",
    status: 500,
    expose: false,
    cause: error,
  });
}
