# 阶段 10：RAG 离线评测

## 目标

使用可复现的数据衡量检索、引用和拒答质量，不依赖主观试玩。

## 使用技术

- TypeScript
- Vitest 或独立 Node.js 脚本
- PostgreSQL + pgvector
- JSONL 评测数据

## 阶段状态

已于 2026-08-24 完成评测工程并固化首份本地基线：`evals/rag-cases.jsonl` 提供 32 条直接、同义、多文档、无答案和注入问题；`pnpm eval:rag` 输出临时报告，`pnpm eval:baseline` 将版本化报告保存到 `evals/baselines/local-v1.json`。本地 `local-hashing-v1` + `local-evidence-v1` 基线为 Recall@6 96.2%、引用准确率 50.0%、拒答准确率 81.3%、关键词命中率 15.4%。高召回说明混合检索有效，较低的引用和关键词指标反映确定性本地回答器的能力边界，不等同于真实 LLM 效果。

## 评测输出

- 输入：`evals/rag-cases.jsonl`，每行包含问题、类型、预期文档/章节、关键词和 `answerable`。
- 输出：`evals/results/latest.json` 为临时报告，`evals/baselines/local-v1.json` 为已提交基线。
- 普通测试只验证指标公式与工程稳定性；`pnpm eval:rag` 才读取本地数据库执行完整评测。
- 第一份可复现基线使用 `local-hashing-v1`、`local-evidence-v1` 和当前 Chunk 参数；切换真实模型后需另存基线并解释变化。

## 开发任务

1. 在 `evals` 创建 JSONL 评测集。
2. 每条数据包含问题、预期文档、预期章节、关键词和 `answerable`。
3. 准备至少 30 条问题：
   - 直接查找
   - 同义表达
   - 多片段组合
   - 文档无答案
   - 干扰或注入问题
4. 实现 Recall@K。
5. 实现引用准确率。
6. 实现拒答准确率。
7. 实现必要关键词命中率。
8. 分别记录检索和生成延迟。
9. 记录 Chat 模型、Embedding 模型、Chunk 参数和检索参数。
10. 输出机器可读 JSON 和终端摘要。
11. 固定第一套基线，后续变更与基线对比。
12. 明确区分召回错误和生成错误。

## 示例评测项

```json
{
  "question": "上海出差住宿上限是多少？",
  "expectedDocument": "差旅报销制度.md",
  "expectedSection": "住宿标准",
  "expectedKeywords": ["600元"],
  "answerable": true
}
```

## 评测原则

- Fake Provider 用于工程测试，不用于模型效果评测。
- 真实模型评测单独执行，避免普通测试产生费用。
- 修改 Prompt 不能掩盖召回失败。
- 参数和模型版本必须随结果保存。

## 验收标准

- 评测可通过单条 pnpm 命令运行。
- 同配置下结果可复现。
- 输出包含指标和配置版本。
- 能定位每条失败属于检索、引用、拒答还是生成。
- 后续改动若退化，必须有明确解释。

## 完成后进入

[阶段 11：PDF、DOCX 与增强检索](./11-enhanced-rag.md)
