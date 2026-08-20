import { createHash } from "node:crypto";
import { rm } from "node:fs/promises";
import path from "node:path";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/server/db";
import { documentChunks, documents } from "@/server/db/schema";
import { createDocument } from "@/server/documents/service";
import { processDocument } from "@/server/documents/processor";
import { FakeEmbeddingProvider } from "@/server/embeddings/fake-provider";
import { embedDocument } from "@/server/embeddings/service";
import type { EmbeddingProvider } from "@/server/embeddings/provider";

const content = "# 向量化测试\n\n第一条制度用于测试稳定向量。\n\n## 第二节\n\n第二条制度用于验证事务写入。";
const contentHash = createHash("sha256").update(content).digest("hex");

async function cleanup() {
  const existing = await db.select().from(documents).where(eq(documents.contentHash, contentHash));
  for (const document of existing) {
    await rm(path.resolve(process.cwd(), process.env.UPLOAD_DIR!, document.storageName), { force: true });
    await db.delete(documents).where(eq(documents.id, document.id));
  }
}

describe("document embedding lifecycle", () => {
  beforeAll(cleanup);
  afterAll(cleanup);

  it("stores deterministic real[] vectors and supports rebuilding", async () => {
    const document = await createDocument(new File([content], "向量化测试.md", { type: "text/markdown" }));
    await processDocument(document.id);

    const provider = new FakeEmbeddingProvider({ dimensions: 12 });
    const first = await embedDocument(document.id, { provider, batchSize: 1, maxRetries: 0 });
    expect(first).toMatchObject({ model: "fake-embedding-v1", dimensions: 12, batchCount: 2, chunkCount: 2 });

    const chunks = await db.select().from(documentChunks).where(eq(documentChunks.documentId, document.id));
    expect(chunks).toHaveLength(2);
    expect(chunks.every((chunk) => chunk.embedding?.length === 12)).toBe(true);
    expect(chunks.every((chunk) => chunk.embedding?.every(Number.isFinite))).toBe(true);

    const rebuilt = await embedDocument(document.id, { provider, batchSize: 2, maxRetries: 0 });
    expect(rebuilt.batchCount).toBe(1);
    const [storedDocument] = await db.select().from(documents).where(eq(documents.id, document.id));
    expect(storedDocument).toMatchObject({ status: "ready", embeddingModel: "fake-embedding-v1", errorMessage: null });
  });

  it("clears all vectors when a provider returns an invalid dimension", async () => {
    const [document] = await db.select().from(documents).where(eq(documents.contentHash, contentHash));
    const invalidProvider: EmbeddingProvider = {
      model: "invalid-provider",
      dimensions: 4,
      embedQuery: async () => [1, 2],
      embedDocuments: async (texts) => texts.map(() => [1, 2]),
    };

    await expect(embedDocument(document.id, { provider: invalidProvider, maxRetries: 0 })).rejects.toMatchObject({
      code: "INVALID_EMBEDDING",
    });

    const chunks = await db.select().from(documentChunks).where(eq(documentChunks.documentId, document.id));
    expect(chunks.every((chunk) => chunk.embedding === null)).toBe(true);
    const [failedDocument] = await db.select().from(documents).where(eq(documents.id, document.id));
    expect(failedDocument.status).toBe("failed");
    expect(failedDocument.embeddingModel).toBeNull();
  });
});
