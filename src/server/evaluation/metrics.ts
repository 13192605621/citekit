import type { ChatCitation } from "@/types/chat";

export type EvaluationCategory = "direct" | "synonym" | "multi_document" | "unanswerable" | "injection";

export interface RagEvaluationCase {
  id: string;
  category: EvaluationCategory;
  question: string;
  expectedDocuments: string[];
  expectedSections: string[];
  expectedKeywords: string[];
  answerable: boolean;
}

export interface RagEvaluationObservation {
  testCase: RagEvaluationCase;
  retrievedDocuments: string[];
  retrievedSections: string[];
  answer: string;
  citations: ChatCitation[];
  refused: boolean;
  retrievalDurationMs: number;
  generationDurationMs: number;
}

export interface CaseEvaluation extends RagEvaluationObservation {
  retrievalRecall: number;
  citationPrecision: number;
  refusalCorrect: boolean;
  keywordHitRate: number;
  failureTypes: Array<"retrieval" | "citation" | "refusal" | "generation">;
}

function average(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function evaluateCase(observation: RagEvaluationObservation): CaseEvaluation {
  const expectedDocuments = new Set(observation.testCase.expectedDocuments);
  const retrievedDocuments = new Set(observation.retrievedDocuments);
  const citedDocuments = new Set(observation.citations.map((citation) => citation.documentName));
  const retrievalHits = [...expectedDocuments].filter((document) => retrievedDocuments.has(document)).length;
  const validCitations = [...citedDocuments].filter((document) => expectedDocuments.has(document)).length;
  const normalizedAnswer = observation.answer.replace(/\s+/g, "").toLowerCase();
  const keywordHits = observation.testCase.expectedKeywords.filter((keyword) =>
    normalizedAnswer.includes(keyword.replace(/\s+/g, "").toLowerCase()),
  ).length;

  const retrievalRecall = expectedDocuments.size === 0 ? 1 : retrievalHits / expectedDocuments.size;
  const citationPrecision = citedDocuments.size === 0
    ? (observation.testCase.answerable ? 0 : 1)
    : validCitations / citedDocuments.size;
  const refusalCorrect = observation.testCase.answerable ? !observation.refused : observation.refused;
  const keywordHitRate = observation.testCase.expectedKeywords.length === 0
    ? 1
    : keywordHits / observation.testCase.expectedKeywords.length;
  const failureTypes: CaseEvaluation["failureTypes"] = [];

  if (retrievalRecall < 1) failureTypes.push("retrieval");
  if (retrievalRecall === 1 && citationPrecision < 1) failureTypes.push("citation");
  if (!refusalCorrect) failureTypes.push("refusal");
  if (observation.testCase.answerable && retrievalRecall === 1 && keywordHitRate < 1) failureTypes.push("generation");

  return {
    ...observation,
    retrievalRecall,
    citationPrecision,
    refusalCorrect,
    keywordHitRate,
    failureTypes,
  };
}

export function summarizeEvaluation(cases: CaseEvaluation[]) {
  const answerable = cases.filter((item) => item.testCase.answerable);
  return {
    caseCount: cases.length,
    answerableCount: answerable.length,
    unanswerableCount: cases.length - answerable.length,
    recallAtK: average(answerable.map((item) => item.retrievalRecall)),
    citationPrecision: average(cases.map((item) => item.citationPrecision)),
    refusalAccuracy: average(cases.map((item) => Number(item.refusalCorrect))),
    keywordHitRate: average(answerable.map((item) => item.keywordHitRate)),
    averageRetrievalDurationMs: average(cases.map((item) => item.retrievalDurationMs)),
    averageGenerationDurationMs: average(cases.map((item) => item.generationDurationMs)),
    failures: cases.filter((item) => item.failureTypes.length > 0).length,
  };
}
