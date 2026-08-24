import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { AppError } from "@/server/errors";
import { getServerEnvironment } from "@/server/env";

const allowedExtensions = new Set([".md", ".txt", ".pdf", ".docx"]);
const textMimeTypes = new Set(["text/markdown", "text/plain", "application/octet-stream", ""]);
const binaryMimeTypes = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/octet-stream",
  "",
]);
type UploadExtension = ".md" | ".txt" | ".pdf" | ".docx";
type UploadMimeType = "text/markdown" | "text/plain" | "application/pdf" | "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const utf8Decoder = new TextDecoder("utf-8", { fatal: true });

export interface ValidatedUpload {
  originalName: string;
  extension: UploadExtension;
  mimeType: UploadMimeType;
  sizeBytes: number;
  contentHash: string;
  bytes: Uint8Array;
}

function normalizeOriginalName(name: string): string {
  const normalized = name.normalize("NFC").trim();

  if (!normalized || normalized.length > 255 || normalized.includes("\0")) {
    throw new AppError({ code: "BAD_REQUEST", message: "文件名无效。", status: 400 });
  }

  if (path.basename(normalized) !== normalized || normalized.includes("/") || normalized.includes("\\")) {
    throw new AppError({ code: "BAD_REQUEST", message: "文件名不能包含路径。", status: 400 });
  }

  return normalized;
}

export async function validateUpload(file: File): Promise<ValidatedUpload> {
  const { MAX_UPLOAD_SIZE_BYTES } = getServerEnvironment();
  const originalName = normalizeOriginalName(file.name);
  const extension = path.extname(originalName).toLowerCase();

  if (!allowedExtensions.has(extension)) {
    throw new AppError({
      code: "UNSUPPORTED_FILE_TYPE",
      message: "仅支持 Markdown（.md）、文本（.txt）、PDF（.pdf）和 Word（.docx）文件。",
      status: 415,
    });
  }

  const isBinary = extension === ".pdf" || extension === ".docx";
  const allowedMimeTypes = isBinary ? binaryMimeTypes : textMimeTypes;
  if (!allowedMimeTypes.has(file.type.toLowerCase())) {
    throw new AppError({ code: "UNSUPPORTED_FILE_TYPE", message: "文件 MIME 类型不受支持。", status: 415 });
  }

  if (file.size === 0) {
    throw new AppError({ code: "BAD_REQUEST", message: "不能上传空文件。", status: 400 });
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new AppError({
      code: "FILE_TOO_LARGE",
      message: `文件不能超过 ${Math.floor(MAX_UPLOAD_SIZE_BYTES / 1024 / 1024)} MB。`,
      status: 413,
    });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  if (!isBinary) {
    let content: string;
    try {
      content = utf8Decoder.decode(bytes);
    } catch (error) {
      throw new AppError({
        code: "INVALID_FILE_ENCODING",
        message: "文本文件必须使用 UTF-8 编码。",
        status: 400,
        cause: error,
      });
    }
    if (!content.trim()) {
      throw new AppError({ code: "BAD_REQUEST", message: "不能上传仅包含空白的文件。", status: 400 });
    }
  }

  const mimeType: UploadMimeType = extension === ".md"
    ? "text/markdown"
    : extension === ".txt"
      ? "text/plain"
      : extension === ".pdf"
        ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  return {
    originalName,
    extension: extension as UploadExtension,
    mimeType,
    sizeBytes: bytes.byteLength,
    contentHash: createHash("sha256").update(bytes).digest("hex"),
    bytes,
  };
}

export function createStorageName(extension: UploadExtension): string {
  return `${randomUUID()}${extension}`;
}

export async function ensureUploadDirectory(): Promise<string> {
  const directory = path.resolve(/* turbopackIgnore: true */ process.cwd(), getServerEnvironment().UPLOAD_DIR);
  await mkdir(directory, { recursive: true });
  return directory;
}

export async function writeStoredFile(storageName: string, bytes: Uint8Array): Promise<void> {
  const directory = await ensureUploadDirectory();
  await writeFile(path.join(/* turbopackIgnore: true */ directory, storageName), bytes, { flag: "wx" });
}

export async function readStoredFile(storageName: string): Promise<Buffer> {
  const directory = await ensureUploadDirectory();
  return readFile(path.join(/* turbopackIgnore: true */ directory, path.basename(storageName)));
}

export async function removeStoredFile(storageName: string): Promise<void> {
  const directory = await ensureUploadDirectory();
  await rm(path.join(/* turbopackIgnore: true */ directory, path.basename(storageName)), { force: true });
}
