import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/server/db";
import { documentChunks, documents } from "@/server/db/schema";
import type { EmbeddingProvider } from "@/server/embeddings/provider";
import { searchChunks } from "@/server/retrieval/service";

const provider: EmbeddingProvider = {
  model: "retrieval-test-v1",
  dimensions: 3,
  embedQuery: async () => [1, 0, 0],
  embedDocuments: async () => [],
};

const documentNames = ["检索测试-请假制度.md", "检索测试-差旅制度.md", "检索测试-其他模型.md"];

async function cleanup() {
  for (const name of documentNames) await db.delete(documents).where(eq(documents.originalName, name));
}

async function insertDocument(name: string, model: string, chunks: Array<{ content: string; embedding: number[] }>) {
  const [document] = await db
    .insert(documents)
    .values({
      originalName: name,
      storageName: `${crypto.randomUUID()}.md`,
      mimeType: "text/markdown",
      sizeBytes: 100,
      contentHash: crypto.randomUUID().replaceAll("-", ""),
      status: "ready",
      embeddingModel: model,
    })
    .returning();

  await db.insert(documentChunks).values(
    chunks.map((chunk, chunkIndex) => ({
      documentId: document.id,
      chunkIndex,
      content: chunk.content,
      section: "测试章节",
      tokenCount: 10,
      embedding: chunk.embedding,
    })),
  );
  return document;
}

describe("application cosine retrieval", () => {
  beforeAll(async () => {
    await cleanup();
    await insertDocument(documentNames[0], provider.model, [
      { content: "员工请假需要提前提交申请。", embedding: [1, 0, 0] },
      { content: "员工销假后需要补充记录。", embedding: [0.9, 0.1, 0] },
    ]);
    await insertDocument(documentNames[1], provider.model, [
      { content: "差旅报销需要提供发票。", embedding: [0.3, 0.7, 0] },
    ]);
    await insertDocument(documentNames[2], "other-model", [
      { content: "不应参与本模型检索。", embedding: [1, 0, 0] },
    ]);
  });
  afterAll(cleanup);

  it("filters by model, threshold, document IDs and ranks by cosine similarity", async () => {
    const all = await searchChunks({ query: "如何请假", provider, topK: 5, threshold: 0.5 });
    expect(all.candidateCount).toBe(3);
    expect(all.results[0].content).toContain("请假");
    expect(all.results.every((result) => result.documentName !== documentNames[2])).toBe(true);
    expect(all.results.every((result) => result.similarity >= 0.5)).toBe(true);

    const [travel] = await db.select().from(documents).where(eq(documents.originalName, documentNames[1]));
    const filtered = await searchChunks({ query: "如何请假", provider, documentIds: [travel.id], threshold: -1 });
    expect(filtered.results).toHaveLength(1);
    expect(filtered.results[0].documentName).toBe(documentNames[1]);
  });
});
