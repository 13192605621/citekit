# 阶段 9：会话、反馈与 MVP 完成

## 目标

形成可连续使用和演示的完整应用闭环。

## 使用技术

- Next.js + React
- PostgreSQL + Drizzle ORM
- Zod
- Pino
- Vitest

## 开发任务

1. 创建 `conversations`、`messages`、`feedback` 表并生成迁移。
2. 实现新建、查看和删除会话。
3. 保存用户问题、助手回答和引用。
4. 保存模型、Token 和延迟信息。
5. 限制发给模型的历史长度，避免上下文无限增长。
6. 实现好评、差评和可选评论。
7. 完善文档、聊天和调试页面导航。
8. 完善空状态、加载状态、错误状态和重试体验。
9. 检查删除文档是否清理文件、Chunk 和向量。
10. 补齐 README 安装、环境变量、迁移和启动说明。
11. 执行安全和性能边界检查。
12. 运行 lint、类型检查、测试和生产构建。

## 数据表摘要

### `conversations`

- `id`
- `title`
- `created_at`
- `updated_at`

### `messages`

- `id`
- `conversation_id`
- `role`
- `content`
- `citations` JSONB
- `model`
- Token 统计
- `latency_ms`
- `created_at`

### `feedback`

- `id`
- `message_id`
- `rating`
- `comment`
- `created_at`

## MVP 完成定义

- 上传、索引、检索、问答、引用、反馈和删除闭环可用。
- 页面刷新后文档和会话仍存在。
- 文档状态准确。
- 无答案时拒答。
- 核心错误在界面有清晰提示。
- 测试覆盖解析、分块、向量检索、引用和删除。
- `pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm build` 全部通过。

## 完成后进入

[阶段 10：RAG 离线评测](./10-evaluation.md)
