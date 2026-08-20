import type { ChatCitation } from "@/types/chat";

export function validateCitations(candidateIds: string[], sources: ChatCitation[]): ChatCitation[] {
  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const seen = new Set<string>();
  const citations: ChatCitation[] = [];

  for (const id of candidateIds) {
    if (seen.has(id)) continue;
    const source = sourceById.get(id);
    if (!source) continue;
    seen.add(id);
    citations.push(source);
  }

  return citations;
}
