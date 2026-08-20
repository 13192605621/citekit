import { and, asc, eq, ne } from "drizzle-orm";

import { db } from "@/server/db";
import { documentChunks, documents } from "@/server/db/schema";
import { getEmbeddingRuntimeEnvironment } from "@/server/env";
import { AppError, normalizeError } from "@/server/errors";
import { logger } from "@/server/logging";

import { getConfiguredEmbeddingProvider, type EmbeddingProvider } from "./provider";

export interface EmbedDocumentOptions {
  provider?: EmbeddingProvider;
  batchSize?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
}

/** 确认供应商返回的向量维度正确且不含 NaN/Infinity。 */
function validateEmbedding(vector: number[], dimensions: number, index: number): void {
  if (vector.length !== dimensions) {
    throw new AppError({
      code: "INVALID_EMBEDDING",
      message: `第 ${index + 1} 个向量维度为 ${vector.length}，预期为 ${dimensions}。`,
      status: 502,
    });
  }
  if (vector.some((value) => !Number.isFinite(value))) {
    throw new AppError({ code: "INVALID_EMBEDDING", message: `第 ${index + 1} 个向量包含非法数值。`, status: 502 });
  }
}

/**
 * 调用单个 Embedding 批次，并在瞬时网络/供应商错误时进行有限指数退避。
 *
 * 重试只发生在内存阶段；达到上限后转换为稳定的 EMBEDDING_FAILED 错误，
 * 不会写入任何当前批次或之前批次的向量。
 */
async function embedBatchWithRetry(
  provider: EmbeddingProvider,
  texts: string[],
  maxRetries: number,
  retryBaseDelayMs: number,
): Promise<number[][]> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await provider.embedDocuments(texts);
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries) break;
      await new Promise((resolve) => setTimeout(resolve, retryBaseDelayMs * 2 ** attempt));
    }
  }

  throw new AppError({
    code: "EMBEDDING_FAILED",
    message: "Embedding 服务调用失败，请稍后重试。",
    status: 502,
    cause: lastError,
  });
}

/**
 * 为一个已分块文档批量生成 Embedding，并以全有或全无方式写入 PostgreSQL。
 *
 * 核心流程：抢占 processing 状态 → 读取有序 Chunk → 分批调用 Provider →
 * 在内存中校验全部向量 → 单事务写入 real[] 并记录模型。任一步失败都会清空
 * 该文档的向量和模型标记并置为 failed，避免检索到半成品数据。
 *
 * options 允许测试注入 Fake Provider 和更小批次，生产默认读取环境配置。
 */
export async function embedDocument(id: string, options: EmbedDocumentOptions = {}) {
  const provider = options.provider ?? getConfiguredEmbeddingProvider();
  const environment = options.provider ? undefined : getEmbeddingRuntimeEnvironment();
  const batchSize = options.batchSize ?? environment?.EMBEDDING_BATCH_SIZE ?? 10;
  const maxRetries = options.maxRetries ?? environment?.EMBEDDING_MAX_RETRIES ?? 2;
  const retryBaseDelayMs = options.retryBaseDelayMs ?? 250;
  const startedAt = performance.now();

  const [document] = await db
    .update(documents)
    .set({ status: "processing", errorMessage: null, updatedAt: new Date() })
    .where(and(eq(documents.id, id), ne(documents.status, "processing")))
    .returning({ id: documents.id, originalName: documents.originalName });

  if (!document) {
    const [existing] = await db.select({ status: documents.status }).from(documents).where(eq(documents.id, id)).limit(1);
    if (!existing) throw new AppError({ code: "NOT_FOUND", message: "文档不存在。", status: 404 });
    throw new AppError({ code: "CONFLICT", message: "文档正在处理中，请稍后刷新。", status: 409 });
  }

  try {
    const chunks = await db
      .select({ id: documentChunks.id, content: documentChunks.content })
      .from(documentChunks)
      .where(eq(documentChunks.documentId, id))
      .orderBy(asc(documentChunks.chunkIndex));

    if (chunks.length === 0) {
      throw new AppError({ code: "CONFLICT", message: "请先解析文档并生成分块，再执行向量化。", status: 409 });
    }

    const vectors: number[][] = [];
    let batchCount = 0;

    for (let offset = 0; offset < chunks.length; offset += batchSize) {
      const batch = chunks.slice(offset, offset + batchSize);
      const embedded = await embedBatchWithRetry(provider, batch.map((chunk) => chunk.content), maxRetries, retryBaseDelayMs);
      if (embedded.length !== batch.length) {
        throw new AppError({ code: "INVALID_EMBEDDING", message: "Embedding 返回的向量数量与分块数量不一致。", status: 502 });
      }
      embedded.forEach((vector, index) => validateEmbedding(vector, provider.dimensions, offset + index));
      vectors.push(...embedded);
      batchCount += 1;
    }

    await db.transaction(async (transaction) => {
      for (let index = 0; index < chunks.length; index += 1) {
        await transaction
          .update(documentChunks)
          .set({ embedding: vectors[index] })
          .where(and(eq(documentChunks.id, chunks[index].id), eq(documentChunks.documentId, id)));
      }
      await transaction
        .update(documents)
        .set({ status: "ready", errorMessage: null, embeddingModel: provider.model, updatedAt: new Date() })
        .where(eq(documents.id, id));
    });

    const result = {
      documentId: id,
      status: "ready" as const,
      model: provider.model,
      dimensions: provider.dimensions,
      chunkCount: chunks.length,
      batchCount,
      durationMs: Math.round(performance.now() - startedAt),
    };
    logger.info({ operation: "documents.embed", ...result }, "Document embeddings stored");
    return result;
  } catch (error) {
    const normalized = normalizeError(error);
    await db.transaction(async (transaction) => {
      await transaction.update(documentChunks).set({ embedding: null }).where(eq(documentChunks.documentId, id));
      await transaction
        .update(documents)
        .set({ status: "failed", errorMessage: normalized.message.slice(0, 500), embeddingModel: null, updatedAt: new Date() })
        .where(eq(documents.id, id));
    });
    throw error;
  }
}
