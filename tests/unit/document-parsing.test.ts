import { describe, expect, it } from "vitest";

import { chunkDocument, countTokens } from "@/server/documents/chunker";
import { parseMarkdown, parseText } from "@/server/documents/parser";

const longText = Array.from({ length: 220 }, (_, index) => `第${index + 1}条规定说明了审批条件和执行要求。`).join("");

describe("document parser", () => {
  it("inherits nested Markdown headings and preserves lists and code", () => {
    const parsed = parseMarkdown(`# 总则\n\n介绍。\n\n## 审批\n\n- 一级审批\n- 二级审批\n\n\`\`\`ts\nconst ok = true;\n\`\`\``);

    expect(parsed.sections.map((section) => section.title)).toEqual(["总则", "总则 > 审批"]);
    expect(parsed.sections[1].blocks[0].content).toContain("- 一级审批");
    expect(parsed.sections[1].blocks[1].content).toContain("```ts");
  });

  it("splits TXT on blank lines and rejects empty content", () => {
    expect(parseText("第一段。\n\n第二段。").sections[0].blocks).toHaveLength(2);
    expect(() => parseText(" \n\n ")).toThrowError(/没有可解析/);
  });
});

describe("structure-aware chunker", () => {
  it("keeps chunks within limits and does not overlap across sections", () => {
    const parsed = parseMarkdown(`# 第一章\n\n${longText}\n\n# 第二章\n\n独立章节内容。`);
    const chunks = chunkDocument(parsed, { targetTokens: 120, maxTokens: 160, overlapTokens: 20 });

    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks.every((chunk) => countTokens(chunk.content) <= 160)).toBe(true);
    expect(chunks.at(-1)).toMatchObject({ section: "第二章", content: "独立章节内容。" });
    expect(chunks.some((chunk) => chunk.content.includes("第1条规定"))).toBe(true);
    expect(chunks.some((chunk) => chunk.content.includes("第220条规定"))).toBe(true);
  });
});
