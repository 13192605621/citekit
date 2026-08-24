import { randomUUID } from "node:crypto";

import { and, asc, eq, inArray, lte, sql } from "drizzle-orm";

import { db } from "@/server/db";
import { documents, indexJobs, type IndexJob } from "@/server/db/schema";
import { AppError, normalizeError } from "@/server/errors";

export async function enqueueIndexJob(documentId: string): Promise<IndexJob> {
  const [document] = await db.select({ id: documents.id, contentHash: documents.contentHash }).from(documents).where(eq(documents.id, documentId)).limit(1);
  if (!document) throw new AppError({ code: "NOT_FOUND", message: "文档不存在。", status: 404 });

  const idempotencyKey = `index:${document.id}:${document.contentHash}`;
  const inserted = await db
    .insert(indexJobs)
    .values({ documentId, idempotencyKey })
    .onConflictDoNothing({ target: indexJobs.idempotencyKey })
    .returning();
  if (inserted[0]) return inserted[0];

  const [existing] = await db.select().from(indexJobs).where(eq(indexJobs.idempotencyKey, idempotencyKey)).limit(1);
  if (!existing) throw new AppError({ code: "CONFLICT", message: "索引任务并发创建失败，请重试。", status: 409 });
  if (existing.status === "pending" || existing.status === "processing") return existing;

  const [requeued] = await db
    .update(indexJobs)
    .set({
      status: "pending",
      progress: 0,
      attempts: 0,
      errorMessage: null,
      availableAt: new Date(),
      startedAt: null,
      completedAt: null,
      lockedBy: null,
      updatedAt: new Date(),
    })
    .where(and(eq(indexJobs.id, existing.id), inArray(indexJobs.status, ["completed", "failed", "cancelled"])))
    .returning();
  return requeued ?? existing;
}

export async function enqueueIndexJobs(documentIds?: string[]) {
  const selected = documentIds?.length
    ? await db.select({ id: documents.id }).from(documents).where(inArray(documents.id, documentIds))
    : await db.select({ id: documents.id }).from(documents);
  return Promise.all(selected.map((document) => enqueueIndexJob(document.id)));
}

export async function claimNextIndexJob(workerId: string = randomUUID()): Promise<IndexJob | null> {
  return db.transaction(async (transaction) => {
    const [candidate] = await transaction
      .select({ id: indexJobs.id })
      .from(indexJobs)
      .where(and(eq(indexJobs.status, "pending"), lte(indexJobs.availableAt, new Date())))
      .orderBy(asc(indexJobs.createdAt))
      .limit(1)
      .for("update", { skipLocked: true });
    if (!candidate) return null;
    const [job] = await transaction
      .update(indexJobs)
      .set({ status: "processing", attempts: sql`${indexJobs.attempts} + 1`, progress: 5, startedAt: new Date(), lockedBy: workerId, updatedAt: new Date() })
      .where(and(eq(indexJobs.id, candidate.id), eq(indexJobs.status, "pending")))
      .returning();
    return job ?? null;
  });
}

export async function recoverStaleIndexJobs(staleAfterMs = 5 * 60_000): Promise<number> {
  const recovered = await db
    .update(indexJobs)
    .set({ status: "pending", progress: 0, lockedBy: null, availableAt: new Date(), errorMessage: "Worker 中断，任务已自动重新排队。", updatedAt: new Date() })
    .where(and(eq(indexJobs.status, "processing"), lte(indexJobs.updatedAt, new Date(Date.now() - staleAfterMs))))
    .returning({ id: indexJobs.id });
  return recovered.length;
}

export async function updateIndexJobProgress(jobId: string, progress: number): Promise<void> {
  await db.update(indexJobs).set({ progress: Math.max(0, Math.min(100, Math.round(progress))), updatedAt: new Date() }).where(and(eq(indexJobs.id, jobId), eq(indexJobs.status, "processing")));
}

export async function completeIndexJob(jobId: string): Promise<void> {
  await db.update(indexJobs).set({ status: "completed", progress: 100, completedAt: new Date(), lockedBy: null, errorMessage: null, updatedAt: new Date() }).where(eq(indexJobs.id, jobId));
}

export async function failIndexJob(job: IndexJob, error: unknown): Promise<void> {
  const normalized = normalizeError(error);
  const retryable = normalized.status >= 500 && job.attempts < job.maxAttempts;
  await db.update(indexJobs).set({
    status: retryable ? "pending" : "failed",
    progress: retryable ? 0 : job.progress,
    errorMessage: normalized.message.slice(0, 500),
    availableAt: retryable ? new Date(Date.now() + 1_000 * 2 ** Math.max(0, job.attempts - 1)) : job.availableAt,
    completedAt: retryable ? null : new Date(),
    lockedBy: null,
    updatedAt: new Date(),
  }).where(eq(indexJobs.id, job.id));
}

export async function getIndexJob(id: string) {
  const [job] = await db.select().from(indexJobs).where(eq(indexJobs.id, id)).limit(1);
  if (!job) throw new AppError({ code: "NOT_FOUND", message: "索引任务不存在。", status: 404 });
  return job;
}

export async function getLatestDocumentIndexJob(documentId: string) {
  const [job] = await db.select().from(indexJobs).where(eq(indexJobs.documentId, documentId)).orderBy(sql`${indexJobs.createdAt} DESC`).limit(1);
  return job ?? null;
}

export async function cancelDocumentIndexJobs(documentId: string): Promise<void> {
  await db.update(indexJobs).set({ status: "cancelled", lockedBy: null, completedAt: new Date(), updatedAt: new Date() }).where(and(eq(indexJobs.documentId, documentId), inArray(indexJobs.status, ["pending", "processing"])));
}
