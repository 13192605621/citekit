import { AppError } from "@/server/errors";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const uploadAttempts = new Map<string, RateLimitEntry>();
const windowMs = 60_000;
const maxUploadsPerWindow = 10;

export function assertUploadRateLimit(identifier: string, now = Date.now()): void {
  const current = uploadAttempts.get(identifier);

  if (!current || now >= current.resetAt) {
    uploadAttempts.set(identifier, { count: 1, resetAt: now + windowMs });
    return;
  }

  if (current.count >= maxUploadsPerWindow) {
    throw new AppError({
      code: "TOO_MANY_REQUESTS",
      message: "上传过于频繁，请稍后重试。",
      status: 429,
    });
  }

  current.count += 1;
}

export function getClientIdentifier(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "local"
  );
}
