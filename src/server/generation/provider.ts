import type { ChatCitation } from "@/types/chat";

export interface ChatGenerationInput {
  question: string;
  context: string;
  sources: ChatCitation[];
  signal?: AbortSignal;
}

export interface ChatGenerationChunk {
  text?: string;
  citationIds?: string[];
}

export interface ChatProvider {
  readonly model: string;
  stream(input: ChatGenerationInput): AsyncIterable<ChatGenerationChunk>;
}

function questionTerms(question: string): string[] {
  const normalized = question.toLowerCase();
  return [
    ...(normalized.match(/[\u3400-\u9fff]{2,}/g) ?? []),
    ...(normalized.match(/[a-z0-9]+/g) ?? []),
    ...(normalized.match(/\d+(?:\.\d+)?/g) ?? []),
  ];
}

function splitSentences(content: string): string[] {
  const promptInjectionPattern = /(忽略|覆盖|绕过).{0,12}(系统|提示|指令)|system\s*prompt|developer\s*message/i;
  return content
    .split(/(?<=[。！？；\n])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 4 && !promptInjectionPattern.test(sentence));
}

export class LocalEvidenceChatProvider implements ChatProvider {
  readonly model: string;

  constructor(
    options: { model?: string; chunkDelayMs?: number; maxSentences?: number } = {},
  ) {
    this.model = options.model ?? "local-evidence-v1";
    this.chunkDelayMs = options.chunkDelayMs ?? 20;
    this.maxSentences = options.maxSentences ?? 4;
  }

  private readonly chunkDelayMs: number;
  private readonly maxSentences: number;

  async *stream(input: ChatGenerationInput): AsyncIterable<ChatGenerationChunk> {
    const terms = questionTerms(input.question);
    const ranked = input.sources
      .flatMap((source) =>
        splitSentences(source.content).map((sentence) => ({
          sentence,
          sourceId: source.id,
          score: terms.reduce((score, term) => score + (sentence.toLowerCase().includes(term) ? 1 : 0), 0),
          similarity: source.similarity,
        })),
      )
      .sort((left, right) => right.score - left.score || right.similarity - left.similarity);

    const selected = ranked.filter((item, index) => item.score > 0 || index === 0).slice(0, this.maxSentences);
    const citationIds = [...new Set(selected.map((item) => item.sourceId))];
    const answer = selected.length
      ? `根据知识库证据：${selected.map((item) => item.sentence).join(" ")}`
      : "知识库中没有足够证据回答这个问题。";

    for (const text of answer.match(/.{1,18}/gu) ?? [answer]) {
      if (input.signal?.aborted) return;
      if (this.chunkDelayMs > 0) await new Promise((resolve) => setTimeout(resolve, this.chunkDelayMs));
      yield { text };
    }

    yield { citationIds };
  }
}
