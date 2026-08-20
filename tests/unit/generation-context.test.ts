import { describe, expect, it } from "vitest";

import { validateCitations } from "@/server/generation/citation";
import { buildEvidenceContext } from "@/server/generation/context-builder";
import type { SearchResult } from "@/server/retrieval";

const result = (overrides: Partial<SearchResult> = {}): SearchResult => ({
  chunkId: crypto.randomUUID(),
  documentId: crypto.randomUUID(),
  documentName: "制度.md",
  chunkIndex: 0,
  content: "差旅住宿标准为每晚 500 元。",
  section: "住宿标准",
  pageNumber: null,
  tokenCount: 20,
  similarity: 0.8,
  ...overrides,
});

describe("generation context and citations", () => {
  it("builds stable source blocks within the token budget", () => {
    const first = result();
    const second = result({ tokenCount: 30 });
    const context = buildEvidenceContext([first, second], 25);

    expect(context.sources).toHaveLength(1);
    expect(context.text).toContain(`[SOURCE:${first.chunkId}]`);
    expect(context.text).toContain("差旅住宿标准");
    expect(context.truncated).toBe(true);
  });

  it("filters forged and duplicate citations", () => {
    const source = buildEvidenceContext([result()], 100).sources[0];
    expect(validateCitations([source.id, crypto.randomUUID(), source.id], [source])).toEqual([source]);
  });
});
