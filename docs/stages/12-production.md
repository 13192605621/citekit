# 阶段 12：异步索引与生产化

## 目标

让大文档索引不阻塞 Web 请求，并补齐 CI、容器、观测、存储和可靠性能力。

## 使用技术

- Redis + BullMQ
- 独立 Node.js Worker
- Docker + Docker Compose
- GitHub Actions
- Langfuse 或 OpenTelemetry
- S3 / MinIO
- Playwright

## 开发任务

1. 引入 Redis 和 BullMQ。
2. 创建独立 Worker 执行解析、分块和 Embedding。
3. 创建 `index_jobs` 表或等价任务状态记录。
4. 上传接口快速返回文档和任务 ID。
5. 实现任务进度、有限重试和失败状态。
6. 为不可重试错误和重试耗尽设置明确处理方式。
7. 通过轮询或 SSE 展示索引进度。
8. 将原始文件迁移到 S3/MinIO。
9. 构建 Next.js 生产 Docker 镜像。
10. 生产容器以非 root 用户运行。
11. 添加 GitHub Actions：lint、typecheck、test、build。
12. 添加 Playwright 端到端测试。
13. 接入 Langfuse 或 OpenTelemetry，记录检索、模型、Token、费用和错误。
14. 增加请求限流、模型预算和超时。
15. 验证 Worker 重启、Redis 重启和任务重复投递时的幂等性。

## 可靠性要求

- 每个索引任务有幂等键。
- 重试不得重复产生 Chunk。
- 失败任务保留可读错误。
- Web 和 Worker 使用相同 Schema/Service 包。
- 上传文件先成功保存，再入队。
- 删除文档时取消或忽略对应未完成任务。

## 验收标准

- 大文档上传不会长时间占用 HTTP 请求。
- 页面能展示索引进度和失败原因。
- Worker 重启后任务不会静默丢失。
- 重复任务不会生成重复 Chunk。
- CI 每次提交执行完整质量检查。
- 可追踪一次问答的检索、模型、Token、成本和错误。
- 生产镜像可以从空环境启动。

## 完成后进入

[阶段 13：升级为单 Agent](./13-agent.md)
