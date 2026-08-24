import { describe, expect, it } from "vitest";

import { keywordScore, reciprocalRankFusion } from "@/server/retrieval/hybrid";

describe("hybrid retrieval", () => {
  it("boosts exact amounts, article numbers and section matches", () => {
    expect(keywordScore("住宿上限 650元", "上海住宿上限为每晚 650 元", "住宿标准"))
      .toBeGreaterThan(keywordScore("住宿上限 650元", "一般差旅住宿规定", null));
    expect(keywordScore("SEC-2026-01", "制度编号 SEC-2026-01", null)).toBeGreaterThan(0);
  });

  it("merges vector and keyword rankings with reciprocal rank fusion", () => {
    const result = reciprocalRankFusion([
      [{ chunkId: "vector-first" }, { chunkId: "shared" }],
      [{ chunkId: "shared" }, { chunkId: "keyword-second" }],
    ]);
    expect(result[0].chunkId).toBe("shared");
    expect(result[0].rrfScore).toBeGreaterThan(result[1].rrfScore);
  });
});
