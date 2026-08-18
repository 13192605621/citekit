# 阶段 3：建立测试和日志基础

## 目标

在实现 RAG 前先具备自动验证、统一错误和链路排错能力。

## 使用技术

- Vitest
- Pino
- Zod
- Next.js Route Handlers

## 开发任务

1. 配置 Vitest、路径别名和测试目录。
2. 区分单元测试与数据库集成测试。
3. 配置测试环境变量，不使用生产数据库。
4. 实现 Pino logger 和开发环境可读输出。
5. 为每个请求生成或透传 `requestId`。
6. 定义应用错误基类和稳定错误码。
7. 定义统一 API 错误响应：`code`、`message`、`requestId`。
8. 对 Authorization、API Key、数据库密码等字段脱敏。
9. 添加基础单元测试、健康接口测试和数据库连接测试。
10. 确保生产错误响应不包含堆栈、SQL 和内部路径。

## 推荐日志字段

- `requestId`
- `documentId`
- `conversationId`
- `operation`
- `durationMs`
- `model`
- `chunkIds`
- `errorCode`

不记录真实密钥和完整敏感文档。

## 验收标准

- `pnpm test` 通过。
- 错误响应始终包含 `code` 和 `requestId`。
- 服务端日志为结构化 JSON。
- 日志可按请求串联处理步骤。
- 日志和 HTTP 响应均不泄露密钥或堆栈。

## 完成后进入

[阶段 4：文档上传与本地存储](./04-document-upload.md)
