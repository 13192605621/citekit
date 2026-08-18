# 阶段 2：搭建 PostgreSQL + pgvector

## 目标

应用能够连接 PostgreSQL、启用 pgvector 并通过迁移管理数据结构。

## 使用技术

- Docker Compose
- PostgreSQL
- pgvector
- Drizzle ORM + drizzle-kit
- postgres.js 或 node-postgres（二选一）
- Zod
- Vitest

## 开发任务

1. 编写 `docker-compose.yml`，使用维护活跃的 PostgreSQL + pgvector 镜像。
2. 配置数据库用户、数据库、端口、健康检查和持久化数据卷。
3. 安装 Drizzle、drizzle-kit 和一个 PostgreSQL 驱动。
4. 使用 Zod 校验 `DATABASE_URL` 等环境变量。
5. 创建数据库客户端，避免 Next.js 开发热更新反复创建连接池。
6. 创建 `documents` 表：文件信息、哈希、状态、错误、模型和时间。
7. 创建 `document_chunks` 表：正文、章节、页码、顺序、Token、Embedding 和 metadata。
8. 执行 `CREATE EXTENSION IF NOT EXISTS vector`。
9. 根据阶段 0 的模型维度定义 `vector(n)`。
10. 为内容哈希、外键和 Chunk 顺序建立索引/约束。
11. 生成并执行迁移。
12. 扩展健康检查，验证数据库连接。
13. 编写插入、查询和级联删除集成测试。

## 关键约束

- `content_hash` 唯一，避免重复上传。
- `(document_id, chunk_index)` 唯一。
- 文档删除时 Chunk 级联删除。
- 只有 `ready` 文档可进入检索。
- 向量距离算法和索引类型必须与检索 SQL 一致。

## 验收标准

- `docker compose up -d` 后数据库健康。
- 空数据库能完整执行迁移。
- `vector` 扩展已启用。
- 应用能插入并读取测试文档。
- 能插入正确维度的测试向量。
- 删除文档会级联删除 Chunk。
- 重启容器后数据仍存在。

## 完成后进入

[阶段 3：建立测试和日志基础](./03-testing-logging.md)
