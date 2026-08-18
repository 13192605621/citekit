# 阶段 6：Embedding 接入与向量入库

## 目标

为 Chunk 批量生成 Embedding，并以一致、可恢复的方式写入 pgvector。

## 使用技术

- Vercel AI SDK Provider 或模型供应商官方 SDK
- TypeScript Provider 抽象
- PostgreSQL + pgvector
- Drizzle ORM
- Pino
- Vitest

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
