import type { Root, RootContent, List, ListItem } from "mdast";
import { toString } from "mdast-util-to-string";
import remarkParse from "remark-parse";
import { unified } from "unified";

import { AppError } from "@/server/errors";

export interface ParsedBlock {
  content: string;
  section: string | null;
  kind: "paragraph" | "list" | "code" | "quote";
}

export interface ParsedSection {
  title: string | null;
  level: number;
  blocks: ParsedBlock[];
}

export interface ParsedDocument {
  format: "markdown" | "text";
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

export function parseDocumentContent(content: string, mimeType: string, originalName: string): ParsedDocument {
  return mimeType === "text/markdown" || originalName.toLowerCase().endsWith(".md")
    ? parseMarkdown(content)
    : parseText(content);
}
