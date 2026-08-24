import type { Root, RootContent, List, ListItem } from "mdast";
import { toString } from "mdast-util-to-string";
import remarkParse from "remark-parse";
import { unified } from "unified";

import { AppError } from "@/server/errors";

export interface ParsedBlock {
  content: string;
  section: string | null;
  pageNumber?: number;
  kind: "paragraph" | "list" | "code" | "quote";
}

export interface ParsedSection {
  title: string | null;
  level: number;
  pageNumber?: number;
  blocks: ParsedBlock[];
}

export interface ParsedDocument {
  format: "markdown" | "text" | "pdf" | "docx";
  sections: ParsedSection[];
  characterCount: number;
}

function normalizeText(value: string): string {
  return value.replace(/\r\n?/g, "\n").replace(/[\t ]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function sectionLabel(headings: Array<string | undefined>): string | null {
  const parts = headings.filter((heading): heading is string => Boolean(heading));
  return parts.length > 0 ? parts.join(" > ") : null;
}

function renderListItem(item: ListItem, marker: string): string {
  const lines = item.children
    .map((child) => {
      if (child.type === "list") return renderList(child);
      return normalizeText(toString(child));
    })
    .filter(Boolean);
  return lines.map((line, index) => (index === 0 ? `${marker} ${line}` : `  ${line}`)).join("\n");
}

function renderList(list: List): string {
  return list.children
    .map((item, index) => renderListItem(item, list.ordered ? `${(list.start ?? 1) + index}.` : "-"))
    .join("\n");
}

function renderBlock(node: RootContent): ParsedBlock["kind"] | null {
  if (node.type === "paragraph") return "paragraph";
  if (node.type === "list") return "list";
  if (node.type === "code") return "code";
  if (node.type === "blockquote") return "quote";
  return null;
}

function blockContent(node: RootContent): string {
  if (node.type === "list") return renderList(node);
  if (node.type === "code") {
    const fence = node.lang ? `\`\`\`${node.lang}` : "```";
    return `${fence}\n${node.value}\n\`\`\``;
  }
  return normalizeText(toString(node));
}

function ensureContent(content: string): string {
  const normalized = normalizeText(content);
  if (!normalized) {
    throw new AppError({
      code: "INVALID_DOCUMENT_CONTENT",
      message: "文档没有可解析的正文内容。",
      status: 422,
    });
  }
  return normalized;
}

/**
 * 将 Markdown AST 转换为按标题路径组织的结构化章节。
 *
 * 标题本身作为章节元数据，不重复写入正文；段落、列表、引用和代码块
 * 会保留为独立 Block，供后续 Chunker 在章节边界内组合。
 * 空文档或只有标题而没有正文时会抛出 INVALID_DOCUMENT_CONTENT。
 */
export function parseMarkdown(content: string): ParsedDocument {
  const normalized = ensureContent(content);
  const tree = unified().use(remarkParse).parse(normalized) as Root;
  const headings: Array<string | undefined> = [];
  const sections = new Map<string, ParsedSection>();

  for (const node of tree.children) {
    if (node.type === "heading") {
      const title = normalizeText(toString(node));
      headings.length = node.depth;
      headings[node.depth - 1] = title;
      continue;
    }

    const kind = renderBlock(node);
    if (!kind) continue;
    const contentValue = blockContent(node);
    if (!contentValue) continue;
    const title = sectionLabel(headings);
    const key = title ?? "__root__";
    const section = sections.get(key) ?? { title, level: headings.filter(Boolean).length, blocks: [] };
    section.blocks.push({ content: contentValue, section: title, kind });
    sections.set(key, section);
  }

  const parsedSections = [...sections.values()].filter((section) => section.blocks.length > 0);
  if (parsedSections.length === 0) ensureContent("");
  return { format: "markdown", sections: parsedSections, characterCount: normalized.length };
}

/**
 * 将纯文本按空行拆成段落，并统一换行与多余空白。
 *
 * TXT 没有标题结构，因此所有段落归入同一个无标题章节，原始顺序保持不变。
 */
export function parseText(content: string): ParsedDocument {
  const normalized = ensureContent(content);
  const blocks = normalized
    .split(/\n\s*\n/)
    .map(normalizeText)
    .filter(Boolean)
    .map((paragraph): ParsedBlock => ({ content: paragraph, section: null, kind: "paragraph" }));

  return {
    format: "text",
    sections: [{ title: null, level: 0, blocks }],
    characterCount: normalized.length,
  };
}

/**
 * 根据可信 MIME 和文件扩展名选择 Markdown 或 TXT 解析器。
 *
 * 这是文件存储层进入解析层的统一入口，调用方无需了解具体解析实现。
 */
export async function parseDocumentContent(bytes: Buffer, mimeType: string, originalName: string): Promise<ParsedDocument> {
  const normalizedName = originalName.toLowerCase();
  if (mimeType === "application/pdf" || normalizedName.endsWith(".pdf")) {
    const { parsePdf } = await import("./pdf-parser");
    return parsePdf(bytes);
  }
  if (mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || normalizedName.endsWith(".docx")) {
    const { parseDocx } = await import("./docx-parser");
    return parseDocx(bytes);
  }
  const content = bytes.toString("utf-8");
  return mimeType === "text/markdown" || normalizedName.endsWith(".md")
    ? parseMarkdown(content)
    : parseText(content);
}
