import { describe, expect, it } from "vitest";

import { cosineSimilarity } from "@/server/retrieval/service";

describe("cosineSimilarity", () => {
  it("ranks aligned, orthogonal and opposite vectors", () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
    expect(cosineSimilarity([1, 0], [-1, 0])).toBeCloseTo(-1);
  });

  it("returns zero for a zero vector and rejects mismatched dimensions", () => {
    expect(cosineSimilarity([1, 0], [0, 0])).toBe(0);
    expect(() => cosineSimilarity([1], [1, 0])).toThrowError(/维度不一致/);
  });
});
