# 阶段 4：文档上传与本地存储

## 目标

安全上传、记录、展示、预览和删除 UTF-8 Markdown/TXT 文档，并提供可直接用于后续 RAG 阶段的模拟语料。

## 使用技术

- Next.js Route Handlers + Server Components
- React + Ant Design
- Node.js Crypto / File System API
- Zod
- Drizzle ORM
- Pino
- Vitest

## 阶段状态

已于 2026-08-19 完成：安全上传、本地 UUID 文件存储、SHA-256 去重、数据库记录、分页列表、详情预览、文件与数据库一致删除、上传限流、文档管理 UI、自动测试和 6 份中文模拟语料均已实现并通过验收。

## 上传规则

- 仅支持 `.md` 和 `.txt`。
- 文件必须为有效 UTF-8，且不能是空文件或仅包含空白。
- 默认单文件上限为 5 MB，由 `MAX_UPLOAD_SIZE_BYTES` 配置。
- 同时校验扩展名和 MIME，但不信任浏览器 MIME 作为唯一依据。
- 原始文件名只存入数据库，磁盘文件名使用 UUID 与受控扩展名。
- 使用原始字节的 SHA-256 作为 `content_hash`，相同内容返回 `DUPLICATE_DOCUMENT`。
- 当前进程内按客户端标识限制每分钟最多 10 次上传；生产部署需替换为 Redis 或网关限流。

## 数据一致性

- 文件先以 `wx` 模式写入，防止覆盖已有文件。
- 数据库插入失败时自动删除刚写入的文件。
- 删除时先保留文件内容，数据库删除失败则尝试恢复文件。
- 文档数据库记录删除后，未来生成的 Chunk 会通过外键级联删除。
- API 错误不返回本地绝对路径或底层数据库错误。

## API

- `POST /api/documents`：multipart 单文件上传，字段名为 `file`。
- `GET /api/documents?page=1&pageSize=20`：分页列表，`pageSize` 最大 50。
- `GET /api/documents/:id`：文档详情和前 4,000 字符预览。
- `DELETE /api/documents/:id`：删除数据库记录与本地文件。

所有 API 均透传或生成 `requestId`，并通过响应头 `x-request-id` 返回。

## 文档管理页

`/documents` 支持：

- 多选 Markdown/TXT 并逐个上传。
- 显示每个文件的成功或失败原因。
- 展示文件名、大小、状态和上传时间。
- 刷新和分页。
- 内容预览。
- 删除前确认，并同时清理本地文件。

## 模拟语料

仓库内的 `sample-data/company-policies` 包含：

1. 员工手册。
2. 请假管理制度。
3. 差旅报销制度。
4. 采购审批制度。
5. 信息安全规范。
6. 新员工入职指南。

语料包含金额、时间、审批层级、例外条件和跨文档概念，适合阶段 5～10 的分块、Embedding、检索、问答和评测。6 份文件已通过真实上传 API 导入本地开发数据库，当前状态为 `pending`，将在阶段 5 解析。

## 验收结果

- `.md` 和 `.txt` 上传通过。
- 路径穿越、非法扩展/MIME、空文件、空白文件、非法 UTF-8 和超大文件测试通过。
- 相同内容第二次上传返回 HTTP 409。
- 真实测试数据库验证文件落盘、预览、去重和删除无残留。
- 真实开发 API 列表返回 6 份模拟文档。
- `pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm test:coverage` 和 `pnpm build` 通过后视为阶段完成。

## 完成后进入

[阶段 5：文档解析与结构化分块](./05-parsing-chunking.md)
