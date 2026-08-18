import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const documentStatus = pgEnum("document_status", [
  "pending",
  "processing",
  "ready",
  "failed",
]);

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    originalName: text("original_name").notNull(),
    storageName: text("storage_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    contentHash: text("content_hash").notNull(),
    status: documentStatus("status").notNull().default("pending"),
    errorMessage: text("error_message"),
    embeddingModel: text("embedding_model"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("documents_content_hash_unique").on(table.contentHash),
    uniqueIndex("documents_storage_name_unique").on(table.storageName),
    index("documents_status_idx").on(table.status),
    check("documents_size_bytes_nonnegative", sql`${table.sizeBytes} >= 0`),
  ],
);

export const documentChunks = pgTable(
  "document_chunks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    chunkIndex: integer("chunk_index").notNull(),
    content: text("content").notNull(),
    section: text("section"),
    pageNumber: integer("page_number"),
    tokenCount: integer("token_count").notNull(),
    embedding: real("embedding").array(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("document_chunks_document_index_unique").on(table.documentId, table.chunkIndex),
    index("document_chunks_document_id_idx").on(table.documentId),
    check("document_chunks_chunk_index_nonnegative", sql`${table.chunkIndex} >= 0`),
    check("document_chunks_token_count_nonnegative", sql`${table.tokenCount} >= 0`),
    check("document_chunks_page_number_positive", sql`${table.pageNumber} IS NULL OR ${table.pageNumber} > 0`),
  ],
);

export type Document = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;
export type DocumentChunk = typeof documentChunks.$inferSelect;
export type NewDocumentChunk = typeof documentChunks.$inferInsert;
