import { extractText } from "unpdf";

import { AppError } from "@/server/errors";

import type { ParsedBlock, ParsedDocument } from "./parser";

function normalizePage(value: string): string {
  return value.replace(/\r\n?/g, "\n").replace(/[\t ]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export async function parsePdf(bytes: Buffer): Promise<ParsedDocument> {
  let extracted: Awaited<ReturnType<typeof extractText>>;
  try {
    extracted = await extractText(new Uint8Array(bytes), { mergePages: false });
  } catch (error) {
    throw new AppError({ code: "INVALID_DOCUMENT_CONTENT", message: "PDF 文件损坏或无法解析。", status: 422, cause: error });
  }

  const pages = Array.isArray(extracted.text) ? extracted.text : [extracted.text];
  const sections = pages.flatMap((page, index) => {
    const content = normalizePage(page);
    if (!content) return [];
    const pageNumber = index + 1;
    const blocks = content
      .split(/\n\s*\n/)
      .map(normalizePage)
      .filter(Boolean)
      .map((paragraph): ParsedBlock => ({ content: paragraph, section: null, pageNumber, kind: "paragraph" }));
    return [{ title: null, level: 0, pageNumber, blocks }];
  });

  const characterCount = sections.reduce(
    (sum, section) => sum + section.blocks.reduce((blockSum, block) => blockSum + block.content.length, 0),
    0,
  );
  if (characterCount < 10) {
    throw new AppError({
      code: "INVALID_DOCUMENT_CONTENT",
      message: "PDF 未提取到有效文本，可能是扫描件；当前暂不支持 OCR。",
      status: 422,
    });
  }

  return { format: "pdf", sections, characterCount };
}
