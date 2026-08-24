import { describe, expect, it } from "vitest";

import { evaluateCase, summarizeEvaluation, type RagEvaluationObservation } from "@/server/evaluation";

function observation(overrides: Partial<RagEvaluationObservation> = {}): RagEvaluationObservation {
  return {
    testCase: {
      id: "case-1",
      category: "direct",
      question: "住宿上限？",
      expectedDocuments: ["差旅.md"],
      expectedSections: ["住宿标准"],
      expectedKeywords: ["650元"],
      answerable: true,
    },
    retrievedDocuments: ["差旅.md"],
    retrievedSections: ["住宿标准"],
    answer: "上海住宿上限为650元。",
    citations: [{ id: "chunk-1", documentId: "doc-1", documentName: "差旅.md", section: "住宿标准", pageNumber: null, content: "650元", similarity: 0.9 }],
    refused: false,
    retrievalDurationMs: 10,
    generationDurationMs: 20,
    ...overrides,
  };
}

describe("RAG evaluation metrics", () => {
  it("scores a fully correct answer", () => {
    const result = evaluateCase(observation());
    expect(result).toMatchObject({ retrievalRecall: 1, citationPrecision: 1, refusalCorrect: true, keywordHitRate: 1, failureTypes: [] });
  });

  it("distinguishes retrieval and refusal failures", () => {
    const result = evaluateCase(observation({
      retrievedDocuments: [],
      citations: [],
      answer: "没有答案",
      refused: true,
    }));
    expect(result.failureTypes).toEqual(["retrieval", "refusal"]);
  });

  it("summarizes answerable and unanswerable cases", () => {
    const answerable = evaluateCase(observation());
    const unanswerable = evaluateCase(observation({
      testCase: { ...observation().testCase, id: "case-2", category: "unanswerable", expectedDocuments: [], expectedKeywords: [], answerable: false },
      retrievedDocuments: [],
      citations: [],
      answer: "知识库证据不足",
      refused: true,
    }));
    expect(summarizeEvaluation([answerable, unanswerable])).toMatchObject({ caseCount: 2, refusalAccuracy: 1, failures: 0 });
  });
});
