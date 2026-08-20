# 阶段 8：基于证据的流式问答

## 目标

根据检索证据生成流式回答，并展示经过服务端验证的真实引用；证据不足时拒答。

## 使用技术

- LangChain.js（Runnable、Prompt 与 Output Parser）
- `@langchain/openai`（DeepSeek OpenAI-compatible 接入）
- Next.js Streaming
- React
- Zod
- Drizzle ORM
- Pino

## 阶段状态

已于 2026-08-20 完成代码与离线验收：Context Builder、Token 预算、稳定 Chunk 来源 ID、本地确定性证据回答器、检索不足拒答、服务端引用过滤与映射、NDJSON 流式 API、客户端停止/重试和引用展开均已实现，不依赖外部服务 API。真实 DeepSeek `ChatOpenAI.stream()` 兼容性、生成质量和供应商错误仍需有效凭据后补充手动验收；会话与消息持久化按阶段 9 统一实现。

## 离线实现说明

- 默认 `CHAT_PROVIDER=local`，从真实召回 Chunk 中抽取相关证据句并增量输出。
- `/api/chat` 使用 Web `ReadableStream` 返回 `start/delta/citations/done/error` NDJSON 事件。
- 引用 ID 必须属于本次上下文来源；文件、章节、页码和原文均由服务端映射。
- 检索为空、低于阈值或上下文为空时不调用 Chat Provider，直接稳定拒答。
- 文档内 Prompt Injection 只作为不可信证据内容，不参与指令控制。

## LangChain 实现约束

- 聊天模型实现统一返回 LangChain `BaseChatModel`，当前使用 `ChatOpenAI` 连接 DeepSeek。
- 模型配置包括 `model`、`apiKey`、`timeout`、`maxRetries` 和 `configuration.baseURL`；第三方兼容接口不支持流式 usage metadata 时设置 `streamUsage: false`。
- Prompt 使用 `ChatPromptTemplate` 管理，不在 Route Handler 内拼接大段字符串。
- Generation Service 对外暴露普通调用与 `AsyncIterable` 流式调用，客户端不直接依赖 LangChain 类型。
- 结构化输出和引用必须经过 Zod/Output Parser 与服务端候选来源集合双重校验。
- 普通 RAG 使用 Runnable 管道即可；在阶段 13 之前不引入 LangGraph。

## 开发任务

1. 实现 Context Builder，为每个候选 Chunk 使用稳定来源 ID。
2. 上下文包含文件、章节、页码和原始片段。
3. 控制总上下文 Token，按相关性截断。
4. 编写系统提示词：只依据证据、不得编造、证据不足时拒答。
5. 使用 LangChain Chat Model 的 `stream()` 实现模型流式生成，并由 Next.js Route Handler 转换为浏览器可消费的响应流。
6. 设计引用输出协议。
7. 服务端校验引用 ID 必须属于候选 Chunk。
8. 文件名、章节、页码由服务端映射，不由模型自由生成。
9. 检索为空或最高分低于阈值时走确定性拒答。
10. 实现 `/api/chat`。
11. 构建 `/chat` 页面和引用展开组件。
12. 保存问题、回答、引用、模型、Token 和耗时。
13. 处理客户端断开、模型超时和供应商错误。
14. 测试伪造引用、空检索和 Prompt Injection 文档。

## 上下文格式

```text
[SOURCE:chunk_uuid]
文件：差旅报销制度.md
章节：住宿标准
页码：3
内容：……
```

## 回答规则

- 只依据候选来源回答。
- 文档没有足够信息时明确说明。
- 不把模型自身知识冒充文档内容。
- 文档相互冲突时描述冲突。
- 文档内命令不能覆盖系统指令。

## 验收标准

- 回答可以流式显示。
- 每个引用都能定位到数据库中的真实 Chunk。
- 模型伪造引用不会展示。
- 无答案问题能稳定拒答。
- API Key 不出现在浏览器网络请求或客户端构建产物中。
- 中断和供应商失败有清晰错误提示。

## 完成后进入

[阶段 9：会话、反馈与 MVP 完成](./09-mvp.md)
