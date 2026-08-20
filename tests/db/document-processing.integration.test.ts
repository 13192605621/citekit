import { createHash } from "node:crypto";
import { rm } from "node:fs/promises";
import path from "node:path";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/server/db";
import { documentChunks, documents } from "@/server/db/schema";
import { createDocument, getDocument } from "@/server/documents/service";
import { processDocument } from "@/server/documents/processor";

const content = "# 审批制度\n\n## 金额标准\n\n五千元以下由部门负责人审批。\n\n- 五千至一万元：总监审批\n- 一万元以上：总经理审批";
const contentHash = createHash("sha256").update(content).digest("hex");

async function cleanup() {
  const existing = await db.select().from(documents).where(eq(documents.contentHash, contentHash));
  for (const document of existing) {
    await rm(path.resolve(process.cwd(), process.env.UPLOAD_DIR!, document.storageName), { force: true });
    await db.delete(documents).where(eq(documents.id, document.id));
  }
}

describe("document processing lifecycle", () => {
  beforeAll(cleanup);
  afterAll(cleanup);

  it("parses a stored document, replaces chunks and marks it ready", async () => {
    const document = await createDocument(new File([content], "审批制度.md", { type: "text/markdown" }));

    const first = await processDocument(document.id);
    expect(first).toMatchObject({ documentId: document.id, status: "ready", chunkCount: 1 });

    const chunks = await db.select().from(documentChunks).where(eq(documentChunks.documentId, document.id));
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({ chunkIndex: 0, section: "审批制度 > 金额标准" });
    expect(chunks[0].content).toContain("总经理审批");
    expect(chunks[0].tokenCount).toBeGreaterThan(0);

    const second = await processDocument(document.id);
    expect(second.chunkCount).toBe(1);
    expect(await db.select().from(documentChunks).where(eq(documentChunks.documentId, document.id))).toHaveLength(1);

    const detail = await getDocument(document.id);
    expect(detail.status).toBe("ready");
    expect(detail.chunks).toHaveLength(1);
  });
});
