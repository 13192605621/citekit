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

## Embedding 配置

阶段 6 已支持通过 LangChain 连接阿里云百炼 OpenAI-compatible Embedding API。填写 `.env.local` 中的 `DASHSCOPE_API_KEY`、`DASHSCOPE_BASE_URL`、`EMBEDDING_MODEL` 和维度后，可在 `/documents` 页面先“解析分块”，再“生成向量”。未配置凭据不会影响应用其他功能或自动测试。

## 检索调试

阶段 7 提供 `/debug` 页面和 `POST /api/search`，可独立验证向量召回，不调用聊天模型。`sample-data/evaluation/retrieval-cases.json` 包含 22 个中文检索问题；需要先为相关文档生成真实向量。

## 离线流式问答

阶段 8 提供 `/chat` 和 `POST /api/chat`。默认 `CHAT_PROVIDER=local`，使用检索到的真实 Chunk 进行确定性证据回答，通过 NDJSON 流式返回文本与服务端验证引用，无需 DeepSeek 或其他外部 API。真实 DeepSeek 生成质量将在配置有效凭据后补充验收。

## 会话与反馈

阶段 9 将问答保存到 PostgreSQL。`/chat` 支持新建、恢复和删除历史会话；助手回答保存真实引用、模型、Token 估算和延迟，并可提交好评、差评及可选评论。首次启用前需运行 `pnpm db:migrate`。

## 模拟语料

`sample-data/company-policies` 提供 6 份虚构的中文公司制度文件，可在 `/documents` 页面一次多选上传。当前本地开发数据库已经导入这些文件，后续阶段会继续用于解析、检索和问答测试。

## RAG 离线评测

阶段 10 提供 32 条 JSONL 评测数据与 `pnpm eval:rag`。命令使用当前本地知识库输出 Recall@K、引用准确率、拒答准确率、关键词命中率、检索/生成延迟及失败归因，机器可读报告写入 `evals/results/latest.json`。

## 检查命令

- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `pnpm test:unit`
- `pnpm test:integration`
- `pnpm test:coverage`
- `pnpm eval:rag`
- `pnpm build`

真实数据库密码和模型 API Key 只能保存在被 Git 忽略的 `.env.local` 中。
