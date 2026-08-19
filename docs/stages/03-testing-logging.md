# 阶段 3：建立测试和日志基础

## 目标

在实现 RAG 前具备自动验证、统一错误响应、结构化日志和请求链路排错能力。

## 使用技术

- Vitest + V8 Coverage
- Pino + pino-pretty
- Zod
- Next.js Route Handlers
- 独立 PostgreSQL 测试数据库

## 阶段状态

已于 2026-08-18 完成：Vitest 分类与覆盖率、独立测试数据库保护、Pino 结构化日志、敏感字段脱敏、请求 ID、应用错误模型、统一 API 错误响应和健康接口测试均已配置并通过验收。

## 测试约定

- `tests/unit`：不访问网络和数据库的单元测试。
- `tests/api`：Route Handler 测试，外部依赖使用 mock。
- `tests/db`：连接真实本地测试数据库的集成测试。
- `.env.test.local`：只保存本机测试配置并由 Git 忽略。
- `.env.test.example`：可提交的测试配置模板。
- 测试启动时强制检查数据库名以 `_test` 结尾，避免误操作开发或生产数据库。

## 日志与请求链路

- 默认使用 Pino 输出结构化 JSON。
- 开发环境设置 `LOG_PRETTY=true` 后使用 pino-pretty 输出可读日志。
- 接受合法的 `x-request-id`，缺失或非法时生成 UUID。
- API 响应头和响应正文均返回同一个 `requestId`。
- 日志推荐字段包括 `requestId`、`operation`、`durationMs`、`documentId`、`conversationId`、`model` 和 `errorCode`。
- `authorization`、Cookie、API Key、密码和数据库连接字段会被替换为 `[REDACTED]`。

## 错误协议

API 错误响应格式固定为：

```json
{
  "error": {
    "code": "DATABASE_UNAVAILABLE",
    "message": "数据库暂时不可用。",
    "requestId": "request-id"
  }
}
```

- 已知 `AppError` 保留稳定状态码、错误码和可公开消息。
- 未知错误统一为 `INTERNAL_ERROR`。
- HTTP 响应不包含堆栈、SQL、密码、内部路径或底层异常信息。
- 完整错误只进入经过脱敏的服务端日志。

## 常用命令

- `pnpm test`：运行全部测试。
- `pnpm test:unit`：运行单元和 API 测试。
- `pnpm test:integration`：运行数据库集成测试。
- `pnpm test:coverage`：运行测试并生成 V8 覆盖率报告。
- `pnpm test:watch`：监听模式。

## 已完成任务

1. 配置 Vitest、`@/*` 路径别名和 Node 测试环境。
2. 区分单元、API 与数据库集成测试。
3. 创建独立 `citekit_test` 数据库并执行迁移。
4. 增加测试数据库名称安全检查。
5. 实现 Pino logger 和可选开发环境美化输出。
6. 实现请求 ID 透传、校验和自动生成。
7. 定义 `AppError`、稳定错误码和未知错误标准化。
8. 定义统一 API 错误响应。
9. 配置敏感日志字段脱敏。
10. 覆盖请求上下文、错误、日志、健康接口和数据库 schema 测试。

## 验收结果

- `pnpm lint` 通过。
- `pnpm typecheck` 通过。
- `pnpm test`：5 个测试文件、9 个用例通过。
- `pnpm test:coverage` 通过并生成报告。
- `pnpm build` 通过。
- API 错误响应包含稳定 `code`、公开 `message` 和 `requestId`。
- 测试确认 HTTP 响应不泄露密钥、SQL、堆栈或内部路径。
- 日志测试确认输出为 JSON，且敏感字段被替换为 `[REDACTED]`。

## 完成后进入

[阶段 4：文档上传与本地存储](./04-document-upload.md)
