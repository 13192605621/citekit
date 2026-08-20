import { describe, expect, it } from "vitest";

import { calculateRecallAtK } from "@/server/retrieval/evaluation";

describe("calculateRecallAtK", () => {
  it("computes document-level recall and excludes no-answer cases", () => {
    const evaluation = calculateRecallAtK(
      [
        { query: "请假", expectedDocuments: ["请假.md"], retrievedDocuments: ["手册.md", "请假.md"] },
        { query: "安全", expectedDocuments: ["安全.md", "手册.md"], retrievedDocuments: ["安全.md", "其他.md"] },
        { query: "无答案", expectedDocuments: [], retrievedDocuments: [] },
      ],
      2,
    );

    expect(evaluation.evaluatedCases).toBe(2);
    expect(evaluation.recall).toBeCloseTo(0.75);
  });
});
