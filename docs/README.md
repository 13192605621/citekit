# DocPilot RAG 开发文档导航

> 项目目录：`D:\RAGProj`
>
> 项目目标：使用 TypeScript 构建支持文档上传、语义检索、流式问答、来源引用和无答案拒答的知识库系统；稳定后扩展为单 Agent。

## 技术栈

- TypeScript + Node.js LTS + pnpm
- Next.js App Router + React
- Tailwind CSS + shadcn/ui
- Vercel AI SDK
- PostgreSQL + pgvector
- Drizzle ORM + Zod
- unified + remark；后期增加 unpdf + Mammoth
- Pino + Vitest；后期增加 Playwright
- Docker Compose
- 后期按需增加 Redis + BullMQ、Langfuse/OpenTelemetry、S3/MinIO、Mastra

## 总体架构

```text
Browser
  ├── 文档管理页
  ├── 知识库问答页
  └── 检索调试页
       ↓
Next.js Route Handlers
       ↓
Document / Retrieval / Generation Service
       ↓
Repository（Drizzle）
       ↓
PostgreSQL + pgvector
```

## 开发原则

1. Route Handler 只处理 HTTP 和 Zod 校验，业务逻辑放在 Service。
2. RAG 核心模块不能依赖 React。
3. 外部输入和模型结构化输出均视为不可信输入。
4. 引用必须由服务端映射和验证。
5. 能用确定性代码处理的逻辑不交给模型。
6. 文档、Chunk、Embedding 模型和索引版本必须可追踪。
7. 每阶段完成后执行该文件中的验收标准。
8. 新依赖通过 pnpm 安装当前稳定版本，不手写猜测版本。
9. 未经明确要求不创建 Git commit、不推送远程。

## 阶段导航

1. [阶段 0：环境检查与方案确认](./stages/00-environment.md)
2. [阶段 1：初始化 Next.js 工程](./stages/01-nextjs-init.md)
3. [阶段 2：搭建 PostgreSQL + pgvector](./stages/02-database.md)
4. [阶段 3：建立测试和日志基础](./stages/03-testing-logging.md)
5. [阶段 4：文档上传与本地存储](./stages/04-document-upload.md)
6. [阶段 5：文档解析与结构化分块](./stages/05-parsing-chunking.md)
7. [阶段 6：Embedding 接入与向量入库](./stages/06-embedding.md)
8. [阶段 7：向量检索和调试页](./stages/07-retrieval.md)
9. [阶段 8：基于证据的流式问答](./stages/08-streaming-chat.md)
10. [阶段 9：会话、反馈与 MVP 完成](./stages/09-mvp.md)
11. [阶段 10：RAG 离线评测](./stages/10-evaluation.md)
12. [阶段 11：PDF、DOCX 与增强检索](./stages/11-enhanced-rag.md)
13. [阶段 12：异步索引与生产化](./stages/12-production.md)
14. [阶段 13：升级为单 Agent](./stages/13-agent.md)

## MVP 完成定义

- Markdown/TXT 可上传、解析、分块、向量化和检索。
- 文档状态准确反映处理结果。
- `/api/search` 能独立返回可解释的结果。
- 聊天支持流式回答、真实引用和无答案拒答。
- 删除文档同步清理文件、Chunk 和向量。
- 至少 30 条评测数据。
- 有单元测试和数据库集成测试。
- `pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm build` 全部通过。
- README 能让新开发者从空环境启动项目。

## 推荐目录

```text
D:\RAGProj\
├── docs\
│   ├── README.md
│   └── stages\
├── src\
│   ├── app\
│   ├── components\
│   ├── server\
│   │   ├── db\
│   │   ├── documents\
│   │   ├── chunking\
│   │   ├── embeddings\
│   │   ├── retrieval\
│   │   ├── generation\
│   │   └── evaluation\
│   ├── schemas\
│   └── types\
├── drizzle\
├── storage\uploads\
├── sample-data\
├── evals\
├── tests\
├── docker-compose.yml
├── Dockerfile
├── package.json
└── .env.example
```
