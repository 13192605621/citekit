import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { db, postgresClient } from "@/server/db";
import { documents, indexJobs } from "@/server/db/schema";
import { claimNextIndexJob, enqueueIndexJob, recoverStaleIndexJobs } from "@/server/indexing";

const documentId = crypto.randomUUID();

async function cleanup() {
  await db.delete(indexJobs).where(eq(indexJobs.documentId, documentId));
  await db.delete(documents).where(eq(documents.id, documentId));
}

describe("PostgreSQL index queue", () => {
  beforeAll(async () => {
    await cleanup();
    await db.insert(documents).values({
      id: documentId,
      originalName: "queue-test.md",
      storageName: `${documentId}.md`,
      mimeType: "text/markdown",
      sizeBytes: 10,
      contentHash: "queue-test-hash",
      status: "pending",
    });
  });
  afterAll(async () => { await cleanup(); await postgresClient.end(); });

  it("enqueues idempotently and claims only once", async () => {
    const first = await enqueueIndexJob(documentId);
    const second = await enqueueIndexJob(documentId);
    expect(second.id).toBe(first.id);

    const claimed = await claimNextIndexJob("worker-a");
    const duplicateWhileProcessing = await enqueueIndexJob(documentId);
    const none = await claimNextIndexJob("worker-b");
    expect(claimed).toMatchObject({ id: first.id, status: "processing", attempts: 1, lockedBy: "worker-a" });
    expect(duplicateWhileProcessing).toMatchObject({ id: first.id, status: "processing", lockedBy: "worker-a" });
    expect(none).toBeNull();
  });

  it("recovers stale processing jobs after a worker interruption", async () => {
    const [job] = await db.update(indexJobs).set({ status: "processing", updatedAt: new Date(0), lockedBy: "dead-worker" }).where(eq(indexJobs.documentId, documentId)).returning();
    expect(await recoverStaleIndexJobs(1)).toBe(1);
    const [recovered] = await db.select().from(indexJobs).where(eq(indexJobs.id, job.id));
    expect(recovered).toMatchObject({ status: "pending", progress: 0, lockedBy: null });
  });
});
