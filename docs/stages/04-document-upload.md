# 阶段 4：文档上传与本地存储

## 目标

安全上传、记录、展示和删除 Markdown/TXT 文档。

## 使用技术

- Next.js Route Handlers
- React + shadcn/ui
- Node.js File / Crypto / File System API
- Zod
- Drizzle ORM
- Pino
- Vitest

## 开发任务

1. 实现 `/documents` 文档管理页。
2. 实现 `POST /api/documents` multipart 上传。
3. MVP 仅允许 `.md`、`.txt`。
4. 校验文件名、后缀、MIME、大小、空文件和编码异常。
5. 使用 SHA-256 计算内容哈希并阻止重复上传。
6. 实际存储名使用 UUID，原始文件名只作为元数据。
7. 将文件写入 `storage/uploads`。
8. 创建 `documents` 记录，初始状态为 `pending`。
9. 实现文档列表、详情和分页。
10. 实现删除操作，清理数据库记录和原始文件。
11. 为路径穿越、非法类型、超大文件、重复上传编写测试。
12. 将上传目录加入 `.gitignore`。

## API

- `POST /api/documents`
- `GET /api/documents`
- `GET /api/documents/:id`
- `DELETE /api/documents/:id`

## 安全要求

- 不信任浏览器发送的 MIME。
- 不直接使用原始文件名拼接路径。
- 限制单文件大小和请求频率。
- 错误响应不暴露本地绝对路径。
- 文件写入与数据库记录失败时要补偿清理。

## 验收标准

- 可上传 Markdown/TXT。
- 非法、空白和超大文件被拒绝。
- 相同内容不会重复入库。
- 页面展示文件名、大小、状态和时间。
- 删除后数据库和文件系统均无残留。

## 完成后进入

[阶段 5：文档解析与结构化分块](./05-parsing-chunking.md)
