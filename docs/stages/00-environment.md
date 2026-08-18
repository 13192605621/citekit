# 阶段 0：环境检查与方案确认

## 目标

确认本机环境和模型方案可以稳定支撑项目，避免建表后才发现 Embedding 维度或接口不兼容。

## 使用技术

- Node.js LTS
- pnpm
- PostgreSQL 17
- Git
- LangChain.js（`@langchain/core` + `@langchain/openai`）

## 已确认方案（2026-08-17）

| 决策项 | 方案 |
| --- | --- |
| Node.js | 24.9.0 LTS（由 NVM for Windows 1.2.2 管理） |
| 包管理器 | pnpm 10.33.0 |
| Chat Provider / Model | DeepSeek / `deepseek-v4-flash`，默认关闭思考模式 |
| Chat 接入 | LangChain.js `ChatOpenAI`，通过 DeepSeek OpenAI-compatible API；配置自定义 `baseURL` |
| RAG 编排 | 使用 LangChain Runnable、Prompt Template 和 Output Parser；Route Handler 仅负责 HTTP 与流转换 |
| Agent 演进 | MVP 阶段不引入 Agent；阶段 13 使用 LangGraph.js，在现有 LangChain RAG Service 上扩展 |
| Embedding Provider / Model | 阿里云百炼（华北 2 北京）/ `text-embedding-v4` |
| Embedding Dimensions | 1024，学习阶段存为 `real[]`；启用 pgvector 后迁移为 `vector(1024)` |
| Embedding 批量上限 | 每次最多 10 条；实现层还需遵守 Token 与速率限制 |
| 模型 Base URL | DeepSeek 固定官方地址；百炼使用北京地域 Workspace 专属地址 |
| 数据边界 | 文档片段和问题允许发送至中国大陆云 API |
| 数据库运行方式 | Windows 原生 PostgreSQL 17；学习阶段暂不启用 pgvector |
| 向量临时方案 | Embedding 保存为 PostgreSQL `real[]`，由 Next.js 计算余弦相似度；后续迁移到 `vector(1024)` |
| 应用与存储 | 应用端口 3000；数据库端口 5432；本地上传目录 `storage/uploads` |
| 密钥策略 | 真实密钥仅保存于 `.env.local`；仓库只提交 `.env.example` |
| 开发与部署 | 先完成本地 MVP；生产阶段迁移托管数据库、对象存储和 Secret Manager |

> DeepSeek 官方 API 不提供 Embedding 模型，因此生成与向量化使用不同供应商。更换 Embedding 模型或维度后必须重建全部向量。

## 当前环境检查

- Git 2.39.2.windows.1：可用。
- pnpm 10.33.0：可用。
- Node.js 24.9.0：已通过 NVM for Windows 1.2.2 安装并切换。
- PostgreSQL 17.11：已安装为 Windows 原生服务，可通过 `localhost:5432` 连接。
- pgvector：学习阶段暂不安装；Embedding 临时保存为 `real[]`，由应用层计算余弦相似度。
- Docker：当前流程不再依赖 Docker Desktop 或 WSL。
- DeepSeek 与阿里云百炼凭据：尚未开通，暂不能完成真实调用验收。

## 阶段状态

- 本机工具、PostgreSQL、端口、存储和模型方案：已完成。
- DeepSeek 与百炼真实调用：等待用户准备 API 凭据，推迟到阶段 6 前完成。
- 阶段 1 不依赖真实模型调用，可以继续。

## 开发任务

1. 检查 Node.js、pnpm、PostgreSQL 和 Git 版本及可用性。
2. 确认 Windows 原生 PostgreSQL 服务可连接。
3. 选择聊天模型供应商与模型。
4. 选择 Embedding 模型，确认中文能力、维度、批量限制、价格和速率限制。
5. 确认供应商能否通过 LangChain.js 官方集成接入；OpenAI-compatible 服务需验证自定义 `baseURL`、流式输出和结构化输出兼容性。
6. 凭据准备后进行一次聊天模型测试调用。
7. 凭据准备后进行一次 Embedding 测试调用，记录实际向量维度。
8. 确定应用端口、数据库端口和上传目录。
9. 规划 `.env.example`，不写入真实密钥。

## 需要记录的决策

- Node.js 版本
- 包管理器版本
- Chat Provider / Model
- Embedding Provider / Model / Dimensions
- 模型 Base URL 是否自定义
- 数据是否允许发送至云端

## 验收标准

- Node、pnpm、PostgreSQL、Git 均可用。
- PostgreSQL 本地服务可连接，项目账号具备读写权限。
- 聊天模型真实调用在凭据准备后验收。
- Embedding 固定为 1024 维，真实调用在凭据准备后验收。
- 已记录模型名称、维度和接口限制。
- 未在仓库中保存真实 API Key。

## 完成后进入

[阶段 1：初始化 Next.js 工程](./01-nextjs-init.md)
