# CiteKit

CiteKit 是一个用于学习完整 RAG 流程的本地全栈项目，目标是让生成答案能够引用并追溯到原始文档片段。

## 本地环境

- Node.js 24
- pnpm 10
- Next.js 16（App Router）
- PostgreSQL 17
- Embedding 暂存为 PostgreSQL `real[]`，后续迁移至 pgvector

## 启动

1. 复制 `.env.example` 为 `.env.local` 并填写本地配置。
2. 安装依赖：`pnpm install`
3. 启动开发服务：`pnpm dev`
4. 打开 `http://localhost:3000`
5. 健康检查：`http://localhost:3000/api/health`

## 检查命令

- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`

真实数据库密码和模型 API Key 只能保存在被 Git 忽略的 `.env.local` 中。
