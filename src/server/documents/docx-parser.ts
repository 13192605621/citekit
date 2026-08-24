import mammoth from "mammoth";

import { AppError } from "@/server/errors";

import { parseMarkdown, type ParsedDocument } from "./parser";

function decodeHtml(value: string): string {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)));
}

function htmlToStructuredMarkdown(html: string): string {
  return decodeHtml(html)
    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level: string, content: string) => `${"#".repeat(Number(level))} ${content}\n\n`)
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "- $1\n")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/(p|div|table|tr|ul|ol)>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/[\t ]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function parseDocx(bytes: Buffer): Promise<ParsedDocument> {
  try {
    const result = await mammoth.convertToHtml({ buffer: bytes });
    const markdown = htmlToStructuredMarkdown(result.value);
    if (!markdown) {
      throw new AppError({ code: "INVALID_DOCUMENT_CONTENT", message: "DOCX 没有可解析的正文内容。", status: 422 });
    }
    const parsed = parseMarkdown(markdown);
    return { ...parsed, format: "docx" };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError({ code: "INVALID_DOCUMENT_CONTENT", message: "DOCX 文件损坏或无法解析。", status: 422, cause: error });
  }
}
