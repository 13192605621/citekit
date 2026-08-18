# 阶段 2：搭建本地 PostgreSQL 数据层（暂不启用 pgvector）

## 目标

应用能够连接 Windows 原生 PostgreSQL，通过 Drizzle 迁移管理数据结构，并以 `real[]` 临时保存 Embedding。

## 使用技术

- Windows 原生 PostgreSQL 17
- Drizzle ORM + drizzle-kit
- postgres.js
- PostgreSQL `real[]`
- Zod
- Vitest

## 阶段状态

已于 2026-08-18 完成：数据库连接、环境变量校验、连接池复用、`documents`/`document_chunks` 表、首个迁移、数据库健康检查及集成测试均已配置并通过验收。

pgvector 按阶段 0 的决策暂不启用。后续迁移到 `vector(1024)` 时保持 Repository、Embedding Provider 和 Retrieval Service 接口不变。

## 已实现结构

### `documents`

- UUID 主键。
- 原始文件名、实际存储名、MIME、字节数和内容哈希。
- `pending / processing / ready / failed` 状态枚举。
- 错误信息、Embedding 模型和时间字段。
- 内容哈希与存储名唯一索引。
- 状态查询索引和非负文件大小约束。

### `document_chunks`

- UUID 主键和 `document_id` 外键。
- 正文、章节、页码、Chunk 顺序和 Token 数。
- `real[]` Embedding 与 JSONB metadata。
- `(document_id, chunk_index)` 唯一索引。
- 文档删除时 Chunk 级联删除。
- Chunk 顺序、Token 数和页码检查约束。

## 开发任务

1. 安装 Drizzle、drizzle-kit 和 postgres.js。
2. 使用 Zod 校验 `DATABASE_URL`。
3. 创建数据库客户端，并在 Next.js 开发热更新期间复用连接池。
4. 创建 `documents` 与 `document_chunks` schema。
5. 使用 `real[]` 保存 1024 维 Embedding。
6. 为内容哈希、存储名、状态、外键和 Chunk 顺序建立索引/约束。
7. 生成并执行迁移。
8. 扩展 `/api/health`，验证数据库连接。
9. 编写真实 PostgreSQL 集成测试，验证插入、查询、向量维度和级联删除。

## 常用命令

- `pnpm db:generate`：根据 Drizzle schema 生成 SQL 迁移。
- `pnpm db:migrate`：执行尚未应用的迁移。
- `pnpm db:studio`：打开 Drizzle Studio。
- `pnpm test`：运行包含数据库集成测试的测试集。

## 关键约束

- `content_hash` 唯一，避免重复上传。
- `(document_id, chunk_index)` 唯一。
- 文档删除时 Chunk 级联删除。
- 只有 `ready` 文档可进入检索。
- 学习阶段在应用层计算余弦相似度，不在 PostgreSQL 中建立向量索引。
- 启用 pgvector 后，距离算法和索引类型必须与检索 SQL 一致。

## 验收结果

- PostgreSQL 17.11 本地服务可连接，项目用户为 `citekit`。
- 空数据库迁移已成功执行。
- 能插入并读取测试文档。
- 能插入并读取 1024 维 `real[]` 测试向量。
- 删除文档后关联 Chunk 数为 0。
- `/api/health` 会执行 `select 1` 并报告数据库状态。
- `pnpm lint`、`pnpm typecheck`、`pnpm test` 和 `pnpm build` 通过后视为阶段完成。

## 完成后进入

[阶段 3：建立测试和日志基础](./03-testing-logging.md)
