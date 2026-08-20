# 阶段 7：向量检索和调试页

## 目标

不经过聊天模型，独立验证向量检索是否能召回正确证据。

## 使用技术

- PostgreSQL `real[]`（学习阶段）
- 应用层余弦相似度（学习阶段）
- 后续迁移 pgvector 参数化 SQL
- Embedding Provider
- Next.js + React + Ant Design
- Zod
- Vitest

## 阶段状态

已于 2026-08-20 完成代码与离线验收：Query Embedding、应用层余弦相似度、模型/状态/维度安全过滤、TopK、阈值、文档范围过滤、相邻高重叠去重、`POST /api/search`、Ant Design 检索调试页、22 个中文评测问题和 Recall@K 计算工具均已实现。真实 Recall@5 需在 6 份语料全部使用真实百炼模型完成向量化后运行评测。

## 已实现检索边界

- 只读取 `status=ready`、`embedding_model` 与 Query Provider 相同且 Chunk 向量非空的数据。
- Query 向量必须与 Provider 配置维度一致，非法数值直接拒绝。
- 当前从 PostgreSQL 读取 `real[]` 候选并在 Node.js 计算余弦相似度；未来迁移 pgvector 时保持 `searchChunks` 接口不变。
- 同一文档相邻且正文高度重叠的结果只保留相似度最高项。
- `/api/search` 对 query、topK、threshold 和 documentIds 进行 Zod 范围限制，不调用聊天模型。
- `/debug` 展示候选数、结果数、耗时、维度、来源文档、章节、Chunk、token 和相似度。
- `sample-data/evaluation/retrieval-cases.json` 提供 22 个直接问题、跨文档问题和无答案问题。

## 开发任务

1. 使用与建库相同的模型生成 Query Embedding。
2. 学习阶段从 PostgreSQL 读取候选 `real[]` 并在服务端实现余弦相似度排序；启用 pgvector 后替换为参数化 SQL，保持 Retrieval Service 接口不变。
3. 只检索状态为 `ready` 的文档。
4. 支持 `topK`、最低相似度和 `documentIds` 过滤。
5. 将所有用户参数限制在安全范围。
6. 对相邻、高度重叠结果进行去重或合并。
7. 实现 `POST /api/search`，该接口不调用聊天模型。
8. 构建 `/debug` 检索调试页。
9. 展示 Chunk、文件名、章节、页码、相似度和耗时。
10. 创建 6 份虚拟公司制度数据。
11. 准备至少 20 个检索问题。
12. 实现 Recall@K 基础评测。

## 示例数据

- 员工手册
- 请假管理制度
- 差旅报销制度
- 采购审批制度
- 信息安全规范
- 新员工入职指南

数据应包含金额、时间、审批层级、条件、例外和无答案问题。

## API 请求建议

- `query`：非空且有最大长度。
- `topK`：默认 10，范围 1～50。
- `threshold`：可选，由服务端限制范围。
- `documentIds`：可选。

## 验收标准

- 直接问题的正确 Chunk 大多数进入 Top 5。
- 金额、制度名和条款问题有可解释结果。
- `/api/search` 不调用聊天模型。
- 调试页可查看完整检索证据和耗时。
- 能明确区分“检索没找到”和“后续生成错误”。

## 完成后进入

[阶段 8：基于证据的流式问答](./08-streaming-chat.md)
