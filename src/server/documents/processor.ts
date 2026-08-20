import { and, eq, ne } from "drizzle-orm";

import { db } from "@/server/db";
import { documentChunks, documents } from "@/server/db/schema";
import { AppError, normalizeError } from "@/server/errors";

import { chunkDocument } from "./chunker";
import { parseDocumentContent } from "./parser";
import { readStoredFile } from "./storage";

export async function processDocument(id: string) {
  const [document] = await db
    .update(documents)
    .set({ status: "processing", errorMessage: null, updatedAt: new Date() })
    .where(and(eq(documents.id, id), ne(documents.status, "processing")))
    .returning();

  if (!document) {
    const [existing] = await db.select({ status: documents.status }).from(documents).where(eq(documents.id, id)).limit(1);
    if (!existing) throw new AppError({ code: "NOT_FOUND", message: "文档不存在。", status: 404 });
    throw new AppError({ code: "CONFLICT", message: "文档正在处理中，请稍后刷新。", status: 409 });
  }

  try {
    const file = await readStoredFile(document.storageName);
    const parsed = parseDocumentContent(file.toString("utf-8"), document.mimeType, document.originalName);
    const chunks = chunkDocument(parsed);

    if (chunks.length === 0) {
      throw new AppError({ code: "INVALID_DOCUMENT_CONTENT", message: "文档没有可写入的有效分块。", status: 422 });
    }

    await db.transaction(async (transaction) => {
      await transaction.delete(documentChunks).where(eq(documentChunks.documentId, id));
      await transaction.insert(documentChunks).values(
        chunks.map((chunk, chunkIndex) => ({
          documentId: id,
          chunkIndex,
          content: chunk.content,
          section: chunk.section,
          tokenCount: chunk.tokenCount,
          metadata: {
            ...chunk.metadata,
            originalName: document.originalName,
          },
        })),
      );
      await transaction
        .update(documents)
        .set({ status: "ready", errorMessage: null, updatedAt: new Date() })
        .where(eq(documents.id, id));
    });

    return {
      documentId: id,
      status: "ready" as const,
      chunkCount: chunks.length,
      characterCount: parsed.characterCount,
      totalTokens: chunks.reduce((sum, chunk) => sum + chunk.tokenCount, 0),
    };
  } catch (error) {
    const normalized = normalizeError(error);
    await db
      .update(documents)
      .set({ status: "failed", errorMessage: normalized.message.slice(0, 500), updatedAt: new Date() })
      .where(eq(documents.id, id));
    throw error;
  }
}
