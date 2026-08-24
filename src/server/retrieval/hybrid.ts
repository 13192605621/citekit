export interface RankedItem {
  chunkId: string;
}

export function reciprocalRankFusion<T extends RankedItem>(rankings: T[][], constant = 60): Array<T & { rrfScore: number }> {
  const scores = new Map<string, { item: T; score: number }>();
  for (const ranking of rankings) {
    ranking.forEach((item, index) => {
      const existing = scores.get(item.chunkId);
      scores.set(item.chunkId, {
        item: existing?.item ?? item,
        score: (existing?.score ?? 0) + 1 / (constant + index + 1),
      });
    });
  }
  return [...scores.values()]
    .sort((left, right) => right.score - left.score)
    .map(({ item, score }) => ({ ...item, rrfScore: score }));
}

function queryTerms(query: string): string[] {
  const normalized = query.toLowerCase();
  const words = normalized.match(/[a-z0-9]+(?:[._-][a-z0-9]+)*|\d+(?:\.\d+)?%?|[\u3400-\u9fff]{2,}/g) ?? [];
  const chineseBigrams = words.flatMap((word) => {
    if (!/^[\u3400-\u9fff]+$/.test(word) || word.length <= 2) return [];
    return Array.from({ length: word.length - 1 }, (_, index) => word.slice(index, index + 2));
  });
  return [...new Set([...words, ...chineseBigrams])];
}

export function keywordScore(query: string, content: string, section: string | null): number {
  const terms = queryTerms(query);
  if (terms.length === 0) return 0;
  const normalizedContent = content.toLowerCase();
  const normalizedSection = section?.toLowerCase() ?? "";
  return terms.reduce((score, term) => {
    const occurrences = normalizedContent.split(term).length - 1;
    return score + Math.min(occurrences, 3) + (normalizedSection.includes(term) ? 2 : 0);
  }, 0) / terms.length;
}
