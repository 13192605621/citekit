import { inArray } from "drizzle-orm";

import { db } from "@/server/db";
import { documents } from "@/server/db/schema";
import { embedDocument } from "@/server/embeddings";
import { normalizeError } from "@/server/errors";

import { processDocument } from "./processor";

export interface ProcessKnowledgeBaseOptions {
  documentIds?: string[];
}

export async function processKnowledgeBase(options: ProcessKnowledgeBaseOptions = {}) {
  const selected = options.documentIds?.length
    ? await db
        .select({ id: documents.id, originalName: documents.originalName })
        .from(documents)
        .where(inArray(documents.id, options.documentIds))
    : await db.select({ id: documents.id, originalName: documents.originalName }).from(documents);

  const results: Array<{
    documentId: string;
    documentName: string;
    status: "ready" | "failed";
    chunkCount?: number;
    model?: string;
    error?: string;
  }> = [];

  for (const document of selected) {
    try {
      const processing = await processDocument(document.id);
      const embedding = await embedDocument(document.id);
      results.push({
        documentId: document.id,
        documentName: document.originalName,
        status: "ready",
        chunkCount: processing.chunkCount,
        model: embedding.model,
      });
    } catch (error) {
      results.push({
        documentId: document.id,
        documentName: document.originalName,
        status: "failed",
        error: normalizeError(error).message,
      });
    }
  }

  return {
    requestedCount: options.documentIds?.length ?? selected.length,
    processedCount: selected.length,
    succeededCount: results.filter((result) => result.status === "ready").length,
    failedCount: results.filter((result) => result.status === "failed").length,
    results,
  };
}
