import { beforeEach, describe, expect, it, vi } from "vitest";

const { extractTextMock } = vi.hoisted(() => ({ extractTextMock: vi.fn() }));
vi.mock("unpdf", () => ({ extractText: extractTextMock }));

import { chunkDocument } from "@/server/documents/chunker";
import { parsePdf } from "@/server/documents/pdf-parser";

describe("PDF parser", () => {
  beforeEach(() => extractTextMock.mockReset());

  it("preserves page numbers through chunking", async () => {
    extractTextMock.mockResolvedValue({ totalPages: 2, text: ["第一页住宿标准为 650 元。", "第二页报销期限为 10 个工作日。"] });
    const parsed = await parsePdf(Buffer.from("pdf"));
    const chunks = chunkDocument(parsed);
    expect(parsed.format).toBe("pdf");
    expect(chunks).toHaveLength(2);
    expect(chunks.map((chunk) => chunk.metadata.pageNumber)).toEqual([1, 2]);
  });

  it("rejects scanned or empty PDFs instead of creating empty chunks", async () => {
    extractTextMock.mockResolvedValue({ totalPages: 2, text: ["", " "] });
    await expect(parsePdf(Buffer.from("scan"))).rejects.toThrow(/不支持 OCR/);
  });
});
