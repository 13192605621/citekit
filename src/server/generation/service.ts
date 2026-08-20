import { getChatEnvironment, type ChatEnvironment } from "@/server/env";
import { normalizeError } from "@/server/errors";
import { searchChunks, type SearchOptions } from "@/server/retrieval";
import type { ChatStreamEvent } from "@/types/chat";

import { validateCitations } from "./citation";
import { buildEvidenceContext } from "./context-builder";
import { LocalEvidenceChatProvider, type ChatProvider } from "./provider";

const refusalText = "知识库中没有足够证据回答这个问题。你可以补充相关文档后再试。";

export interface StreamAnswerOptions {
  question: string;
  documentIds?: string[];
  requestId: string;
  signal?: AbortSignal;
  provider?: ChatProvider;
  environment?: ChatEnvironment;
  search?: (options: SearchOptions) => ReturnType<typeof searchChunks>;
}

export async function* streamAnswer(options: StreamAnswerOptions): AsyncIterable<ChatStreamEvent> {
  const environment = options.environment ?? getChatEnvironment();
  const provider = options.provider ?? new LocalEvidenceChatProvider({
    model: environment.CHAT_MODEL,
    chunkDelayMs: environment.CHAT_STREAM_DELAY_MS,
  });
  const startedAt = performance.now();

  yield { type: "start", requestId: options.requestId, model: provider.model };

  try {
    const search = await (options.search ?? searchChunks)({
      query: options.question,
      topK: environment.CHAT_RETRIEVAL_TOP_K,
      threshold: environment.CHAT_RETRIEVAL_THRESHOLD,
      documentIds: options.documentIds,
    });
    const context = buildEvidenceContext(search.results, environment.CHAT_CONTEXT_MAX_TOKENS);

    if (context.sources.length === 0) {
      yield { type: "delta", text: refusalText };
      yield { type: "citations", citations: [] };
      yield { type: "done", model: provider.model, durationMs: Math.round(performance.now() - startedAt), refused: true };
      return;
    }

    const citationIds: string[] = [];
    for await (const chunk of provider.stream({
      question: options.question,
      context: context.text,
      sources: context.sources,
      signal: options.signal,
    })) {
      if (options.signal?.aborted) return;
      if (chunk.text) yield { type: "delta", text: chunk.text };
      if (chunk.citationIds) citationIds.push(...chunk.citationIds);
    }

    if (options.signal?.aborted) return;
    yield { type: "citations", citations: validateCitations(citationIds, context.sources) };
    yield { type: "done", model: provider.model, durationMs: Math.round(performance.now() - startedAt), refused: false };
  } catch (error) {
    const normalized = normalizeError(error);
    yield {
      type: "error",
      code: normalized.code,
      message: normalized.expose ? normalized.message : "回答生成失败，请稍后重试。",
      requestId: options.requestId,
    };
  }
}
