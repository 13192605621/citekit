# CiteKit

CiteKit 是一个用于学习完整 RAG 流程的本地全栈项目，目标是让生成答案能够引用并追溯到原始文档片段。

## 本地环境

- Node.js 24
- pnpm 10
- Next.js 16（App Router）
- LangChain.js（`@langchain/core` + `@langchain/openai`）
- PostgreSQL 17
- DeepSeek（OpenAI-compatible Chat Model）
- 阿里云百炼 Embedding
- Embedding 暂存为 PostgreSQL `real[]`，后续迁移至 pgvector

## 启动

1. 复制 `.env.example` 为 `.env.local` 并填写本地配置。
2. 安装依赖：`pnpm install`
3. 执行数据库迁移：`pnpm db:migrate`
4. 启动开发服务：`pnpm dev`
5. 打开 `http://localhost:3000`
6. 健康检查：`http://localhost:3000/api/health`（同时检查 PostgreSQL）

## 检查命令

- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `pnpm test:unit`
- `pnpm test:integration`
- `pnpm test:coverage`
- `pnpm build`

真实数据库密码和模型 API Key 只能保存在被 Git 忽略的 `.env.local` 中。
