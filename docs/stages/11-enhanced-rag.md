# 阶段 11：PDF、DOCX 与增强检索

## 目标

扩展文档格式，并用混合检索和重排序提升编号、金额、专有名词等问题的召回质量。

## 使用技术

- unpdf
- Mammoth
- PostgreSQL Full Text Search
- pgvector
- RRF（Reciprocal Rank Fusion）
- Reranker API 或本地服务
- Vitest + 现有评测集

## 开发任务

1. 使用 unpdf 支持文本型 PDF。
2. 逐页提取文本并保留页码。
3. 检测扫描 PDF 或空文本，明确提示暂不支持 OCR。
4. 使用 Mammoth 支持 DOCX。
5. 保留 DOCX 标题和段落结构；引用使用章节而非不稳定页码。
6. 扩展上传校验和解析器路由。
7. 为 PostgreSQL 增加全文检索字段和 GIN 索引。
8. 实现关键词检索排名。
9. 使用 RRF 合并向量和关键词结果。
10. 评估并接入 Reranker，仅重排小规模候选集。
11. 对 PDF、DOCX、金额、编号和专有名词建立测试。
12. 使用阶段 10 的评测集比较增强前后效果、延迟和成本。

## 注意事项

- unpdf 不等于 OCR，也不能保证复杂双栏、表格和图片恢复。
- Mammoth 侧重语义结构，不保证 Word 视觉排版和精确页码。
- 混合检索引入后仍保留独立向量/关键词调试信息。
- Reranker 失败时应降级为 RRF 结果。

## 验收标准

- 文本型 PDF 可索引，引用显示页码。
- DOCX 可索引，引用显示章节。
- 扫描 PDF 不生成空索引。
- 金额、条款编号和专有名词问题优于纯向量基线。
- 增强检索未明显破坏原有 Markdown/TXT 效果。
- Reranker 异常时系统能安全降级。

## 完成后进入

[阶段 12：异步索引与生产化](./12-production.md)
