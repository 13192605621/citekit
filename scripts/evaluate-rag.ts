import { config } from "dotenv";
import path from "node:path";

async function main() {
  config({ path: ".env.local", quiet: true });
  const { runRagEvaluation } = await import("../src/server/evaluation/runner");
  const baseline = process.argv.includes("--baseline");
  const outputPath = baseline ? "evals/baselines/local-v1.json" : "evals/results/latest.json";
  const report = await runRagEvaluation({
    casesPath: path.resolve("evals/rag-cases.jsonl"),
    outputPath: path.resolve(outputPath),
  });

  console.log("CiteKit RAG 离线评测");
  console.log(`样本：${report.summary.caseCount}（可回答 ${report.summary.answerableCount} / 拒答 ${report.summary.unanswerableCount}）`);
  console.log(`Recall@${report.configuration.topK}：${(report.summary.recallAtK * 100).toFixed(1)}%`);
  console.log(`引用准确率：${(report.summary.citationPrecision * 100).toFixed(1)}%`);
  console.log(`拒答准确率：${(report.summary.refusalAccuracy * 100).toFixed(1)}%`);
  console.log(`关键词命中率：${(report.summary.keywordHitRate * 100).toFixed(1)}%`);
  console.log(`平均延迟：检索 ${report.summary.averageRetrievalDurationMs.toFixed(1)}ms / 生成 ${report.summary.averageGenerationDurationMs.toFixed(1)}ms`);
  console.log(`失败样本：${report.summary.failures}`);
  console.log(`机器可读报告：${outputPath}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
