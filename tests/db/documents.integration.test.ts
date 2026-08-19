import { createHash } from "node:crypto";
import { access, rm } from "node:fs/promises";
import path from "node:path";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/server/db";
import { documents } from "@/server/db/schema";
import { createDocument, deleteDocument, getDocument } from "@/server/documents/service";

const content = "# 阶段四集成测试\n\n这是一份唯一的上传与删除测试文档。";
const contentHash = createHash("sha256").update(content).digest("hex");

async function cleanup() {
  const existing = await db.select().from(documents).where(eq(documents.contentHash, contentHash));

  for (const document of existing) {
    await rm(path.resolve(process.cwd(), process.env.UPLOAD_DIR!, document.storageName), { force: true });
    await db.delete(documents).where(eq(documents.id, document.id));
  }
}

describe("document upload lifecycle", () => {
  beforeAll(cleanup);
  afterAll(cleanup);

  it("stores, previews, deduplicates and deletes a document with its local file", async () => {
    const file = new File([content], "阶段四测试.md", { type: "text/markdown" });
    const document = await createDocument(file);
    const [stored] = await db.select().from(documents).where(eq(documents.id, document.id));
    const filePath = path.resolve(process.cwd(), process.env.UPLOAD_DIR!, stored.storageName);

    await expect(access(filePath)).resolves.toBeUndefined();

    const detail = await getDocument(document.id);
    expect(detail.preview).toContain("唯一的上传与删除测试文档");
    expect(detail.status).toBe("pending");

    await expect(createDocument(file)).rejects.toMatchObject({ code: "DUPLICATE_DOCUMENT", status: 409 });

    await deleteDocument(document.id);

    expect(await db.select().from(documents).where(eq(documents.id, document.id))).toHaveLength(0);
    await expect(access(filePath)).rejects.toMatchObject({ code: "ENOENT" });
  });
});
