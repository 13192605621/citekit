# 阶段 1：初始化 Next.js 工程

## 目标

建立可运行、可检查、可测试的 TypeScript 全栈工程骨架。

## 使用技术

- TypeScript
- Node.js LTS
- pnpm
- Next.js App Router
- React
- Ant Design
- Ant Design Icons
- ESLint + Prettier

## 阶段状态

已于 2026-08-18 完成并通过初次验收，并于 2026-08-19 将前端统一迁移到 Ant Design：Next.js App Router、TypeScript、Ant Design、ESLint、Prettier、Vitest 脚本、基础页面与健康检查均已配置。

## 阶段状态

已完成（2026-08-18，组件库于 2026-08-19 迁移）：Next.js 工程、TypeScript、App Router、Ant Design、ESLint、Prettier、Vitest、导航页面骨架与健康检查均已配置并通过验收。

## 开发任务

1. 使用官方脚手架在 `D:\RAGProj` 初始化 Next.js。
2. 启用 TypeScript、App Router、ESLint 和 `src` 目录。
3. 配置路径别名。
4. 配置脚本：`dev`、`build`、`lint`、`typecheck`、`test`。
5. 配置 Prettier，避免与 ESLint 冲突。
6. 安装 Ant Design、Ant Design Icons 和官方 Next.js 样式注册器，优先复用组件库能力。
7. 创建 `src/server`、`src/schemas`、`src/types` 等目录。
8. 创建简洁首页和导航骨架。
9. 实现 `GET /api/health`。
10. 添加 `.gitignore`、`.env.example` 和基础 README。
11. 明确所有密钥只在服务端读取。

## 建议初始页面

- `/`：项目入口和状态摘要。
- `/documents`：后续文档管理。
- `/chat`：后续知识库问答。
- `/debug`：后续检索调试。

## 验收标准

- `pnpm dev` 可以启动应用。
- 首页和 `/api/health` 可访问。
- `pnpm lint` 通过。
- `pnpm typecheck` 通过。
- `pnpm build` 通过。
- 客户端构建中不包含服务端密钥。

## 完成后进入

[阶段 2：搭建本地 PostgreSQL（暂不启用 pgvector）](./02-database.md)
