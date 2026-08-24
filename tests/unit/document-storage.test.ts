import { describe, expect, it } from "vitest";

import { AppError } from "@/server/errors";
import { validateUpload } from "@/server/documents/storage";

async function expectUploadError(file: File, code: string) {
  try {
    await validateUpload(file);
    throw new Error("Expected upload validation to fail");
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe(code);
  }
}

describe("document upload validation", () => {
  it("accepts a non-empty UTF-8 Markdown file and calculates SHA-256", async () => {
    const upload = await validateUpload(new File(["# 测试制度\n\n有效内容"], "制度.md", { type: "text/markdown" }));

    expect(upload.originalName).toBe("制度.md");
    expect(upload.extension).toBe(".md");
    expect(upload.mimeType).toBe("text/markdown");
    expect(upload.contentHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("accepts PDF and DOCX without treating binary bytes as UTF-8", async () => {
    const pdf = await validateUpload(new File([new Uint8Array([0xff, 0xd8, 0x00])], "policy.pdf", { type: "application/pdf" }));
    const docx = await validateUpload(new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], "policy.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
    expect(pdf).toMatchObject({ extension: ".pdf", mimeType: "application/pdf" });
    expect(docx).toMatchObject({ extension: ".docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  });

  it("rejects path traversal filenames", async () => {
    await expectUploadError(new File(["content"], "../secret.md", { type: "text/markdown" }), "BAD_REQUEST");
  });

  it("rejects unsupported extensions and MIME types", async () => {
    await expectUploadError(new File(["content"], "policy.exe", { type: "application/octet-stream" }), "UNSUPPORTED_FILE_TYPE");
    await expectUploadError(new File(["content"], "policy.md", { type: "application/pdf" }), "UNSUPPORTED_FILE_TYPE");
  });

  it("rejects empty and whitespace-only files", async () => {
    await expectUploadError(new File([], "empty.txt", { type: "text/plain" }), "BAD_REQUEST");
    await expectUploadError(new File([" \n\t"], "blank.txt", { type: "text/plain" }), "BAD_REQUEST");
  });

  it("rejects invalid UTF-8 and files larger than the limit", async () => {
    await expectUploadError(
      new File([new Uint8Array([0xc3, 0x28])], "invalid.txt", { type: "text/plain" }),
      "INVALID_FILE_ENCODING",
    );
    await expectUploadError(
      new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.txt", { type: "text/plain" }),
      "FILE_TOO_LARGE",
    );
  });
});
