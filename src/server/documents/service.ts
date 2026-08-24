import { and, count, desc, eq, sql } from "drizzle-orm";

import { db } from "@/server/db";
import { documentChunks, documents } from "@/server/db/schema";
import { AppError } from "@/server/errors";

import { cancelDocumentIndexJobs } from "@/server/indexing/queue";

import {
  createStorageName,
  readStoredFile,
  removeStoredFile,
  validateUpload,
  writeStoredFile,
} from "./storage";

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

export const documentListFields = {
  id: documents.id,
  originalName: documents.originalName,
  mimeType: documents.mimeType,
  sizeBytes: documents.sizeBytes,
  status: documents.status,
  errorMessage: documents.errorMessage,
  embeddingModel: documents.embeddingModel,
  createdAt: documents.createdAt,
  updatedAt: documents.updatedAt,
};

export interface DocumentPageOptions {
  page: number;
  pageSize: number;
}

export async function createDocument(file: File) {
  const upload = await validateUpload(file);
  const storageName = createStorageName(upload.extension);

  const [duplicate] = await db
    .select({ id: documents.id })
    .from(documents)
    .where(eq(documents.contentHash, upload.contentHash))
    .limit(1);

  if (duplicate) {
    throw new AppError({ code: "DUPLICATE_DOCUMENT", message: "相同内容的文档已经上传。", status: 409 });
  }

  await writeStoredFile(storageName, upload.bytes);

  try {
    const [document] = await db
      .insert(documents)
      .values({
        originalName: upload.originalName,
        storageName,
        mimeType: upload.mimeType,
        sizeBytes: upload.sizeBytes,
        contentHash: upload.contentHash,
        status: "pending",
      })
      .returning(documentListFields);

    return document;
  } catch (error) {
    await removeStoredFile(storageName);

    if (isUniqueViolation(error)) {
      throw new AppError({
        code: "DUPLICATE_DOCUMENT",
        message: "相同内容的文档已经上传。",
        status: 409,
        cause: error,
      });
    }

    throw error;
  }
}

export async function listDocuments({ page, pageSize }: DocumentPageOptions) {
  const offset = (page - 1) * pageSize;
  const [items, [{ total }]] = await Promise.all([
    db.select(documentListFields).from(documents).orderBy(desc(documents.createdAt)).limit(pageSize).offset(offset),
    db.select({ total: count() }).from(documents),
  ]);

  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function getDocument(id: string) {
  const [document] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);

  if (!document) {
    throw new AppError({ code: "NOT_FOUND", message: "文档不存在。", status: 404 });
  }

  const [content, chunks] = await Promise.all([
    readStoredFile(document.storageName),
    db
      .select({
        chunkIndex: documentChunks.chunkIndex,
        content: documentChunks.content,
        section: documentChunks.section,
        tokenCount: documentChunks.tokenCount,
        embedded: sql<boolean>`${documentChunks.embedding} IS NOT NULL`,
        embeddingDimensions: sql<number | null>`array_length(${documentChunks.embedding}, 1)`,
      })
      .from(documentChunks)
      .where(eq(documentChunks.documentId, id))
      .orderBy(documentChunks.chunkIndex),
  ]);

  const binaryDocument = document.mimeType === "application/pdf" || document.mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return {
    ...document,
    preview: binaryDocument ? chunks.map((chunk) => chunk.content).join("\n\n").slice(0, 4_000) : content.toString("utf-8").slice(0, 4_000),
    previewTruncated: binaryDocument ? chunks.reduce((sum, chunk) => sum + chunk.content.length, 0) > 4_000 : content.byteLength > 4_000,
    chunks,
  };
}

export async function deleteDocument(id: string): Promise<void> {
  const [document] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);

  if (!document) {
    throw new AppError({ code: "NOT_FOUND", message: "文档不存在。", status: 404 });
  }

  const file = await readStoredFile(document.storageName);
  await cancelDocumentIndexJobs(id);
  await removeStoredFile(document.storageName);

  try {
    const deleted = await db
      .delete(documents)
      .where(and(eq(documents.id, id), eq(documents.storageName, document.storageName)))
      .returning({ id: documents.id });

    if (deleted.length === 0) {
      await writeStoredFile(document.storageName, file);
      throw new AppError({ code: "CONFLICT", message: "文档状态已变化，请刷新后重试。", status: 409 });
    }
  } catch (error) {
    await writeStoredFile(document.storageName, file).catch(() => undefined);
    throw error;
  }
}
