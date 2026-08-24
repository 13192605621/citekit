import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { getChatEnvironment, getEmbeddingRuntimeEnvironment } from "@/server/env";
import { LocalEvidenceChatProvider } from "@/server/generation";
import { searchChunks } from "@/server/retrieval";

import { evaluateCase, summarizeEvaluation, type RagEvaluationCase } from "./metrics";

export async function loadEvaluationCases(filePath: string): Promise<RagEvaluationCase[]> {
  const content = await readFile(filePath, "utf-8");
  return content
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line, index) => {
      try {
        return JSON.parse(line) as RagEvaluationCase;
      } catch (error) {
        throw new Error(`评测集第 ${index + 1} 行不是有效 JSON`, { cause: error });
      }
    });
}

export async function runRagEvaluation(options: { casesPath: string; outputPath: string }) {
  const testCases = await loadEvaluationCases(options.casesPath);
  const chat = getChatEnvironment();
  const embedding = getEmbeddingRuntimeEnvironment();
  const provider = new LocalEvidenceChatProvider({ model: chat.CHAT_MODEL, chunkDelayMs: 0 });
  const evaluated = [];
  let maximumCandidateCount = 0;

  for (const testCase of testCases) {
    const search = await searchChunks({
      query: testCase.question,
      topK: chat.CHAT_RETRIEVAL_TOP_K,
      threshold: chat.CHAT_RETRIEVAL_THRESHOLD,
    });
    maximumCandidateCount = Math.max(maximumCandidateCount, search.candidateCount);
    const generationStartedAt = performance.now();
    let answer = "";
    let citationIds: string[] = [];
    let refused = search.results.length === 0;

    if (!refused) {
      const sources = search.results.map((result) => ({
        id: result.chunkId,
        documentId: result.documentId,
        documentName: result.documentName,
        section: result.section,
        pageNumber: result.pageNumber,
        content: result.content,
        similarity: result.similarity,
      }));
      for await (const chunk of provider.stream({ question: testCase.question, context: "", sources })) {
        answer += chunk.text ?? "";
        citationIds = chunk.citationIds ?? citationIds;
      }
      refused = answer.includes("没有足够证据");
    } else {
      answer = "知识库中没有足够证据回答这个问题。";
    }

    const citations = search.results
      .filter((result) => citationIds.includes(result.chunkId))
      .map((result) => ({
        id: result.chunkId,
        documentId: result.documentId,
        documentName: result.documentName,
        section: result.section,
        pageNumber: result.pageNumber,
        content: result.content,
        similarity: result.similarity,
      }));

    evaluated.push(evaluateCase({
      testCase,
      retrievedDocuments: [...new Set(search.results.map((result) => result.documentName))],
      retrievedSections: [...new Set(search.results.flatMap((result) => result.section ? [result.section] : []))],
      answer,
      citations,
      refused,
      retrievalDurationMs: search.durationMs,
      generationDurationMs: Math.round(performance.now() - generationStartedAt),
    }));
  }

  if (maximumCandidateCount === 0) {
    throw new Error(
      `没有可评测的 Chunk。请先处理知识库，并确认当前 ${embedding.EMBEDDING_MODEL}/${embedding.EMBEDDING_DIMENSIONS} 与建库配置一致。`,
    );
  }

  const report = {
    generatedAt: new Date().toISOString(),
    configuration: {
      chatProvider: chat.CHAT_PROVIDER,
      chatModel: chat.CHAT_MODEL,
      embeddingProvider: embedding.EMBEDDING_PROVIDER,
      embeddingModel: embedding.EMBEDDING_MODEL,
      embeddingDimensions: embedding.EMBEDDING_DIMENSIONS,
      topK: chat.CHAT_RETRIEVAL_TOP_K,
      threshold: chat.CHAT_RETRIEVAL_THRESHOLD,
      contextMaxTokens: chat.CHAT_CONTEXT_MAX_TOKENS,
      chunkTargetTokens: 500,
      chunkMaxTokens: 700,
    },
    summary: summarizeEvaluation(evaluated),
    cases: evaluated,
  };

  await mkdir(path.dirname(options.outputPath), { recursive: true });
  await writeFile(options.outputPath, `${JSON.stringify(report, null, 2)}\n`, "utf-8");
  return report;
}
