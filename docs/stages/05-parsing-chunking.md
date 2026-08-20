# 阶段 5：文档解析与结构化分块

## 目标

将 Markdown/TXT 稳定转换为带来源元数据、适合检索的 Chunk。

## 使用技术

- TypeScript
- unified + remark-parse
- js-tiktoken 或模型对应 tokenizer
- Drizzle ORM
- Vitest

## 阶段状态

已于 2026-08-19 完成：Markdown AST 解析、TXT 段落解析、标题层级继承、列表与代码块保留、token 感知结构分块、章节内重叠、事务化 Chunk 写库、失败状态记录、重新解析、Ant Design 解析操作与 Chunk 详情预览均已实现并通过测试。

## 已实现流程

1. 读取本地上传文件并将文档状态原子更新为 `processing`。
2. Markdown 使用 unified + remark AST 提取标题、段落、列表、引用和代码块；TXT 按空行识别段落。
3. 使用 `cl100k_base` tokenizer 统计 token，目标约 550、最大 800、章节内重叠 75 tokens。
4. 超长内容按句子和 token 边界稳定拆分，不跨章节制造重叠。
5. 在数据库事务中替换旧 Chunk 并将状态更新为 `ready`；异常时标记为 `failed`。
6. `POST /api/documents/:id/process` 可首次解析或重新解析，详情接口返回 Chunk 顺序、章节、正文和 token 数。

## 开发任务

1. 定义 `ParsedDocument`、`ParsedSection` 和 `DocumentChunk` 类型。
2. 实现 TXT 解析器，按空行识别段落。
3. 使用 unified/remark 解析 Markdown AST。
4. 提取标题层级、段落、列表和代码块。
5. 实现 Token 估算器。
6. 实现结构感知 Chunker。
7. 同章节短段落合并，超长段落递归拆分。
8. 目标 Chunk 约 400～700 tokens，最大约 800。
9. 重叠约 50～100 tokens，但不跨明显章节边界。
10. 保存文档 ID、文件名、章节、Chunk 顺序和 Token 数。
11. 将 Chunk 写入数据库。
12. 增加解析预览或开发调试输出。
13. 为标题继承、超长段落、列表、代码块、空文档和异常编码编写测试。

## 分块质量要求

- 不丢失正文。
- 不产生大面积重复。
- Chunk 不超过最大 Token。
- 原始顺序可恢复。
- 标题元数据准确继承。
- 同一输入产生稳定结果。

## 验收标准

- Markdown 标题能正确映射到 Chunk。
- TXT 能按段落合理分块。
- 全部正文都能在 Chunk 集合中找到。
- Chunk Token 边界符合配置。
- 空文档得到清晰错误，不产生空索引。
- 解析和分块单元测试通过。

## 完成后进入

[阶段 6：Embedding 接入与向量入库](./06-embedding.md)
