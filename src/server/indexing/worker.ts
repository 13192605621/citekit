import { processDocument } from "@/server/documents";
import { embedDocument } from "@/server/embeddings";
import { logger } from "@/server/logging";

import { claimNextIndexJob, completeIndexJob, failIndexJob, recoverStaleIndexJobs, updateIndexJobProgress } from "./queue";

export async function processNextIndexJob(workerId: string): Promise<boolean> {
  const job = await claimNextIndexJob(workerId);
  if (!job) return false;

  try {
    await updateIndexJobProgress(job.id, 15);
    await processDocument(job.documentId);
    await updateIndexJobProgress(job.id, 55);
    await embedDocument(job.documentId);
    await updateIndexJobProgress(job.id, 95);
    await completeIndexJob(job.id);
    logger.info({ operation: "indexing.job.completed", jobId: job.id, documentId: job.documentId, attempts: job.attempts }, "Index job completed");
  } catch (error) {
    await failIndexJob(job, error);
    logger.error({ operation: "indexing.job.failed", jobId: job.id, documentId: job.documentId, attempts: job.attempts, error }, "Index job failed");
  }
  return true;
}

export async function runIndexWorker(options: { workerId: string; pollIntervalMs?: number; signal?: AbortSignal }) {
  const pollIntervalMs = options.pollIntervalMs ?? 1_000;
  await recoverStaleIndexJobs();
  while (!options.signal?.aborted) {
    const processed = await processNextIndexJob(options.workerId);
    if (!processed) await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }
}
