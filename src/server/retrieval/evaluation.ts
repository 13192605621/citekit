export interface RetrievalEvaluationCase {
  query: string;
  expectedDocuments: string[];
}

export interface RetrievalEvaluationResult extends RetrievalEvaluationCase {
  retrievedDocuments: string[];
}

/**
 * 计算文档级 Recall@K：期望来源中有多少比例出现在前 K 个去重检索来源中。
 * 无答案问题不进入 Recall 分母，应单独检查是否错误召回高分结果。
 */
export function calculateRecallAtK(results: RetrievalEvaluationResult[], k: number) {
  const answerable = results.filter((result) => result.expectedDocuments.length > 0);
  const perCase = answerable.map((result) => {
    const retrieved = new Set(result.retrievedDocuments.slice(0, k));
    const hits = result.expectedDocuments.filter((document) => retrieved.has(document)).length;
    return { query: result.query, recall: hits / result.expectedDocuments.length, hits, expected: result.expectedDocuments.length };
  });

  return {
    k,
    evaluatedCases: perCase.length,
    recall: perCase.length === 0 ? 0 : perCase.reduce((sum, result) => sum + result.recall, 0) / perCase.length,
    perCase,
  };
}
