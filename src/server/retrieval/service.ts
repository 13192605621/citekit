import { and, eq, inArray, isNotNull } from "drizzle-orm";

import { db } from "@/server/db";
import { documentChunks, documents } from "@/server/db/schema";
import { AppError } from "@/server/errors";
import { getConfiguredEmbeddingProvider, type EmbeddingProvider } from "@/server/embeddings";

import { keywordScore, reciprocalRankFusion } from "./hybrid";

export interface SearchOptions {
  query: string;
  topK?: number;
  threshold?: number;
  documentIds?: string[];
  provider?: EmbeddingProvider;
  mode?: "vector" | "keyword" | "hybrid";
  candidateLimit?: number;
}

export interface SearchResult {
  chunkId: string;
  documentId: string;
  documentName: string;
  chunkIndex: number;
  content: string;
  section: string | null;
  pageNumber: number | null;
  tokenCount: number;
  similarity: number;
  keywordScore?: number;
  rrfScore?: number;
}

/** 计算两个同维向量的余弦相似度，返回范围约为 -1～1。 */
export function cosineSimilarity(left: number[], right: number[]): number {
  if (left.length === 0 || left.length !== right.length) {
    throw new AppError({ code: "INVALID_EMBEDDING", message: "检索向量维度不一致。", status: 500, expose: false });
  }

  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] * left[index];
    rightNorm += right[index] * right[index];
  }

  if (leftNorm === 0 || rightNorm === 0) return 0;
  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}

function contentOverlap(left: string, right: string): number {
  const leftParts = new Set(left.split(/\s+|(?<=[。！？])/).filter((part) => part.length >= 2));
  const rightParts = new Set(right.split(/\s+|(?<=[。！？])/).filter((part) => part.length >= 2));
  if (leftParts.size === 0 || rightParts.size === 0) return 0;
  const common = [...leftParts].filter((part) => rightParts.has(part)).length;
  return common / Math.min(leftParts.size, rightParts.size);
}

function deduplicateResults(results: SearchResult[], topK: number): SearchResult[] {
  const selected: SearchResult[] = [];
  for (const result of results) {
    const duplicate = selected.some(
      (existing) =>
        existing.documentId === result.documentId &&
        Math.abs(existing.chunkIndex - result.chunkIndex) <= 1 &&
        contentOverlap(existing.content, result.content) >= 0.8,
    );
    if (!duplicate) selected.push(result);
    if (selected.length >= topK) break;
  }
  return selected;
}

/**
 * 使用与建库相同的 Provider 生成 Query Embedding，并在应用层排序 real[] 候选。
 *
 * 只有 ready、模型匹配且向量非空的 Chunk 会参与计算。该函数不调用聊天模型；
 * 返回值保留完整来源信息，供调试页和后续 RAG 上下文构建复用。
 */
export async function searchChunks(options: SearchOptions) {
  const provider = options.provider ?? getConfiguredEmbeddingProvider();
  const topK = options.topK ?? 10;
  const threshold = options.threshold ?? 0;
  const mode = options.mode ?? "hybrid";
  const candidateLimit = options.candidateLimit ?? Math.max(topK * 4, 20);
  const startedAt = performance.now();
  const queryEmbedding = mode === "keyword" ? null : await provider.embedQuery(options.query);

  if (queryEmbedding && (queryEmbedding.length !== provider.dimensions || queryEmbedding.some((value) => !Number.isFinite(value)))) {
    throw new AppError({ code: "INVALID_EMBEDDING", message: "查询向量无效或维度不正确。", status: 502 });
  }

  const conditions = [
    eq(documents.status, "ready"),
    ...(mode === "keyword" ? [] : [eq(documents.embeddingModel, provider.model), isNotNull(documentChunks.embedding)]),
  ];
  if (options.documentIds?.length) conditions.push(inArray(documents.id, options.documentIds));

  const candidates = await db
    .select({
      chunkId: documentChunks.id,
      documentId: documents.id,
      documentName: documents.originalName,
      chunkIndex: documentChunks.chunkIndex,
      content: documentChunks.content,
      section: documentChunks.section,
      pageNumber: documentChunks.pageNumber,
      tokenCount: documentChunks.tokenCount,
      embedding: documentChunks.embedding,
    })
    .from(documentChunks)
    .innerJoin(documents, eq(documentChunks.documentId, documents.id))
    .where(and(...conditions));

  const vectorRanked = queryEmbedding
    ? candidates
      .filter((candidate): candidate is typeof candidate & { embedding: number[] } => candidate.embedding !== null)
      .filter((candidate) => candidate.embedding.length === provider.dimensions)
      .map(({ embedding, ...candidate }) => ({ ...candidate, similarity: cosineSimilarity(queryEmbedding, embedding) }))
      .filter((result) => result.similarity >= threshold)
      .sort((left, right) => right.similarity - left.similarity)
      .slice(0, candidateLimit)
    : [];
  const keywordRanked = candidates
    .map((candidate) => ({
      chunkId: candidate.chunkId,
      documentId: candidate.documentId,
      documentName: candidate.documentName,
      chunkIndex: candidate.chunkIndex,
      content: candidate.content,
      section: candidate.section,
      pageNumber: candidate.pageNumber,
      tokenCount: candidate.tokenCount,
      similarity: 0,
      keywordScore: keywordScore(options.query, candidate.content, candidate.section),
    }))
    .filter((result) => result.keywordScore > 0)
    .sort((left, right) => right.keywordScore - left.keywordScore)
    .slice(0, candidateLimit);
  const ranked = mode === "vector"
    ? vectorRanked
    : mode === "keyword"
      ? keywordRanked
      : reciprocalRankFusion([vectorRanked, keywordRanked]);

  const results = deduplicateResults(ranked, topK);
  return {
    query: options.query,
    model: provider.model,
    mode: mode as "vector" | "keyword" | "hybrid",
    dimensions: provider.dimensions,
    candidateCount: candidates.length,
    vectorCandidateCount: vectorRanked.length,
    keywordCandidateCount: keywordRanked.length,
    resultCount: results.length,
    durationMs: Math.round(performance.now() - startedAt),
    results,
  };
}
