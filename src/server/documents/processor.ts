import { and, eq, ne } from "drizzle-orm";

import { db } from "@/server/db";
import { documentChunks, documents } from "@/server/db/schema";
import { AppError, normalizeError } from "@/server/errors";

import { chunkDocument } from "./chunker";
import { parseDocumentContent } from "./parser";
import { readStoredFile } from "./storage";

/**
 * 读取本地原文件，完成解析、结构化分块并替换数据库中的旧 Chunk。
 *
 * 状态会先原子切换为 processing，避免同一文档被并发处理。Chunk 替换与
 * ready 状态更新位于同一事务；重新解析会清空 embeddingModel，因为新 Chunk
 * 必须重新生成向量。失败时记录安全错误摘要并将文档标记为 failed。
 */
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
    const parsed = await parseDocumentContent(file, document.mimeType, document.originalName);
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
          pageNumber: typeof chunk.metadata.pageNumber === "number" ? chunk.metadata.pageNumber : null,
          tokenCount: chunk.tokenCount,
          metadata: {
            ...chunk.metadata,
            originalName: document.originalName,
          },
        })),
      );
      await transaction
        .update(documents)
        .set({ status: "ready", errorMessage: null, embeddingModel: null, updatedAt: new Date() })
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
