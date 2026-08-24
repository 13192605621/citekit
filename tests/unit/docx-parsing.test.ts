import { beforeEach, describe, expect, it, vi } from "vitest";

const { convertToHtmlMock } = vi.hoisted(() => ({ convertToHtmlMock: vi.fn() }));
vi.mock("mammoth", () => ({ default: { convertToHtml: convertToHtmlMock } }));

import { parseDocx } from "@/server/documents/docx-parser";

describe("DOCX parser", () => {
  beforeEach(() => convertToHtmlMock.mockReset());

  it("keeps heading hierarchy and paragraph content", async () => {
    convertToHtmlMock.mockResolvedValue({ value: "<h1>差旅制度</h1><p>总则。</p><h2>住宿标准</h2><p>上海每晚 650 元。</p>", messages: [] });
    const parsed = await parseDocx(Buffer.from("docx"));
    expect(parsed.format).toBe("docx");
    expect(parsed.sections.map((section) => section.title)).toEqual(["差旅制度", "差旅制度 > 住宿标准"]);
    expect(parsed.sections[1].blocks[0].content).toContain("650 元");
  });

  it("rejects empty DOCX documents", async () => {
    convertToHtmlMock.mockResolvedValue({ value: "<p></p>", messages: [] });
    await expect(parseDocx(Buffer.from("empty"))).rejects.toThrow(/没有可解析/);
  });
});
