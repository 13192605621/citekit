# 阶段 6：Embedding 接入与向量入库

## 目标

为 Chunk 批量生成 Embedding，并以一致、可恢复的方式写入 PostgreSQL `real[]`；后续启用 pgvector 时保持 Provider 接口不变。

## 使用技术

- LangChain.js `Embeddings` 抽象
- `@langchain/openai` 或供应商适配器
- PostgreSQL `real[]`（学习阶段）
- 后续迁移 PostgreSQL + pgvector
- Drizzle ORM
- Pino
- Vitest

## LangChain Embedding 边界

- 业务层只依赖 LangChain `Embeddings` 的 `embedQuery` 与 `embedDocuments` 语义。
- 若百炼可通过 OpenAI-compatible Embedding API 稳定调用，则配置 `OpenAIEmbeddings` 的自定义 `baseURL`；否则实现继承 `Embeddings` 的百炼适配器并在内部调用官方 SDK。
- 批量上限、超时、重试、维度校验和日志由适配器统一处理。
- 测试使用确定性的 Fake Embeddings，不调用真实收费接口。

## 阶段状态

已于 2026-08-20 完成代码与离线验收：LangChain `OpenAIEmbeddings` 百炼兼容适配、延迟配置校验、确定性 Fake Provider、批处理、有限重试与指数退避、向量数量/维度/有限数值校验、PostgreSQL `real[]` 事务入库、失败清理、模型记录、向量化 API 和 Ant Design 管理交互均已实现。真实百炼调用需在 `.env.local` 填入有效凭据后手动验收。

## 已实现流程

1. `POST /api/documents/:id/embed` 只处理已经生成 Chunk 的文档。
2. 业务层依赖统一 `EmbeddingProvider`，真实实现使用 LangChain `OpenAIEmbeddings` 和自定义 `baseURL`。
3. Chunk 按 `EMBEDDING_BATCH_SIZE` 批量调用，单批失败按指数退避进行有限重试。
4. 所有批次先在内存中完成并校验数量、维度和数值；全部成功后才在单一数据库事务中写入。
5. 失败时清空该文档全部 Chunk 的向量与 `embedding_model`，状态标记为 `failed`，不留下可检索半成品。
6. 重新解析会替换 Chunk 并清空旧模型标记，必须重新生成向量。
7. 文档页显示模型、已向量化分块数量和每个 Chunk 的向量维度。

## 配置

- `DASHSCOPE_API_KEY`
- `DASHSCOPE_BASE_URL`
- `EMBEDDING_MODEL`（默认 `text-embedding-v4`）
- `EMBEDDING_DIMENSIONS`（默认 `1024`）
- `EMBEDDING_BATCH_SIZE`（默认 `10`）
- `EMBEDDING_MAX_CONCURRENCY`（默认 `2`）
- `EMBEDDING_TIMEOUT_MS`（默认 `30000`）
- `EMBEDDING_MAX_RETRIES`（默认 `2`）

Embedding 配置只在执行向量化时校验；未配置凭据不会阻止应用、上传、解析和测试启动。

## 开发任务

1. 定义 `EmbeddingProvider` 接口。
2. 提供 `embedQuery` 和 `embedDocuments` 方法。
3. 实现选定供应商适配器，不让业务代码依赖厂商细节。
4. 实现批处理和并发限制。
5. 设置调用超时、有限重试和指数退避。
6. 校验向量数量、数值合法性和维度。
7. 启动时检查配置维度与数据库列一致。
8. 保存 `embedding_model`，为未来重建索引提供依据。
9. 通过事务或清理补偿保证失败时没有可检索半成品。
10. 维护 `pending → processing → ready/failed` 状态。
11. 记录批次数、耗时、模型和安全错误摘要。
12. 创建 Fake Embedding Provider，供测试使用。
13. 测试超时、部分批次失败、维度错误和重试耗尽。

## 关键规则

- 文档与查询使用同一 Embedding 模型。
- 更换模型或维度后必须重建全部向量。
- 不逐个 Chunk 串行调用 Embedding API。
- 普通自动测试不调用收费模型。
- 只有状态为 `ready` 的文档可检索。

## 验收标准

- 所有 Chunk 都有正确维度的向量。
- 状态转换准确。
- API 失败或维度错误不留下可检索半成品。
- Fake Provider 测试稳定可复现。
- 日志不包含 API Key 和完整文档内容。

## 完成后进入

[阶段 7：向量检索和调试页](./07-retrieval.md)
