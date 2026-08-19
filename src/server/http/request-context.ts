const requestIdPattern = /^[A-Za-z0-9._:-]{1,128}$/;

export interface RequestContext {
  requestId: string;
  startedAt: number;
}

export function getRequestId(request: Request): string {
  const incomingRequestId = request.headers.get("x-request-id")?.trim();

  if (incomingRequestId && requestIdPattern.test(incomingRequestId)) {
    return incomingRequestId;
  }

  return crypto.randomUUID();
}

export function createRequestContext(request: Request): RequestContext {
  return {
    requestId: getRequestId(request),
    startedAt: performance.now(),
  };
}

export function getDurationMs(context: RequestContext): number {
  return Math.round((performance.now() - context.startedAt) * 100) / 100;
}
