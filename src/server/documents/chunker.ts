import { getEncoding } from "js-tiktoken";

import type { ParsedBlock, ParsedDocument } from "./parser";

const encoder = getEncoding("cl100k_base");

export interface ChunkingOptions {
  targetTokens?: number;
  maxTokens?: number;
  overlapTokens?: number;
}

export interface PreparedChunk {
  content: string;
  section: string | null;
  tokenCount: number;
  metadata: {
    format: ParsedDocument["format"];
    blockKinds: ParsedBlock["kind"][];
    pageNumber?: number;
  };
}

/** 使用与 Embedding 模型兼容的 tokenizer 估算文本 token 数。 */
export function countTokens(content: string): number {
  return encoder.encode(content).length;
}

function splitByTokens(content: string, maxTokens: number): string[] {
  const tokens = encoder.encode(content);
  const parts: string[] = [];
  for (let offset = 0; offset < tokens.length; offset += maxTokens) {
    parts.push(encoder.decode(tokens.slice(offset, offset + maxTokens)).trim());
  }
  return parts.filter(Boolean);
}

function splitOversizedBlock(block: ParsedBlock, maxTokens: number): ParsedBlock[] {
  if (countTokens(block.content) <= maxTokens) return [block];

  const sentences = block.content.split(/(?<=[。！？.!?])\s*|\n+/).filter(Boolean);
  const parts: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    const candidate = current ? `${current}\n${sentence}` : sentence;
    if (countTokens(candidate) <= maxTokens) {
      current = candidate;
      continue;
    }
    if (current) parts.push(current);
    if (countTokens(sentence) > maxTokens) parts.push(...splitByTokens(sentence, maxTokens));
    else current = sentence;
    if (countTokens(sentence) > maxTokens) current = "";
  }
  if (current) parts.push(current);

  return parts.map((content) => ({ ...block, content }));
}

function overlapTail(content: string, overlapTokens: number): string {
  if (overlapTokens <= 0) return "";
  const tokens = encoder.encode(content);
  return encoder.decode(tokens.slice(Math.max(0, tokens.length - overlapTokens))).trim();
}

/**
 * 将解析后的章节转换为适合向量检索的稳定 Chunk。
 *
 * 处理原则：
 * - 只在同一章节内合并 Block，不跨标题边界制造上下文；
 * - 超长 Block 优先按句子拆分，仍超限时才按 token 硬拆；
 * - 相邻 Chunk 保留少量尾部重叠，降低边界信息丢失；
 * - 每个结果记录章节、token 数和包含的 Block 类型。
 */
export function chunkDocument(document: ParsedDocument, options: ChunkingOptions = {}): PreparedChunk[] {
  const targetTokens = options.targetTokens ?? 550;
  const maxTokens = options.maxTokens ?? 800;
  const overlapTokens = options.overlapTokens ?? 75;

  if (targetTokens <= 0 || maxTokens < targetTokens || overlapTokens < 0 || overlapTokens >= targetTokens) {
    throw new Error("Invalid chunking options");
  }

  const chunks: PreparedChunk[] = [];

  for (const section of document.sections) {
    const blocks = section.blocks.flatMap((block) => splitOversizedBlock(block, maxTokens));
    let current: ParsedBlock[] = [];

    const flush = () => {
      if (current.length === 0) return;
      const content = current.map((block) => block.content).join("\n\n").trim();
      chunks.push({
        content,
        section: section.title,
        tokenCount: countTokens(content),
        metadata: {
          format: document.format,
          blockKinds: [...new Set(current.map((block) => block.kind))],
          ...(section.pageNumber ? { pageNumber: section.pageNumber } : {}),
        },
      });
      current = [];
    };

    for (const block of blocks) {
      const candidate = [...current, block].map((item) => item.content).join("\n\n");
      if (current.length > 0 && countTokens(candidate) > targetTokens) {
        const previousContent = current.map((item) => item.content).join("\n\n");
        flush();
        const overlap = overlapTail(previousContent, overlapTokens);
        if (overlap && countTokens(`${overlap}\n\n${block.content}`) <= maxTokens) {
          current.push({ content: overlap, section: block.section, kind: "paragraph" });
        }
      }
      current.push(block);
      if (countTokens(current.map((item) => item.content).join("\n\n")) >= targetTokens) flush();
    }
    flush();
  }

  return chunks;
}
