import type { SearchResult } from "@/server/retrieval";
import type { ChatCitation } from "@/types/chat";

export interface EvidenceContext {
  text: string;
  sources: ChatCitation[];
  allowedSourceIds: Set<string>;
  usedTokenCount: number;
  truncated: boolean;
}

export function buildEvidenceContext(results: SearchResult[], maxTokens: number, maxSources = 6): EvidenceContext {
  const sources: ChatCitation[] = [];
  let usedTokenCount = 0;
  let truncated = false;

  for (const result of results) {
    if (sources.length >= maxSources || usedTokenCount + result.tokenCount > maxTokens) {
      truncated = true;
      continue;
    }

    sources.push({
      id: result.chunkId,
      documentId: result.documentId,
      documentName: result.documentName,
      section: result.section,
      pageNumber: result.pageNumber,
      content: result.content,
      similarity: result.similarity,
    });
    usedTokenCount += result.tokenCount;
  }

  return {
    text: sources
      .map(
        (source) =>
          `[SOURCE:${source.id}]\n文件：${source.documentName}\n章节：${source.section ?? "未标注"}\n页码：${source.pageNumber ?? "未标注"}\n内容：${source.content}`,
      )
      .join("\n\n"),
    sources,
    allowedSourceIds: new Set(sources.map((source) => source.id)),
    usedTokenCount,
    truncated,
  };
}
