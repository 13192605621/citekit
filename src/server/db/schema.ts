import { type SQL, sql } from "drizzle-orm";
import {
  check,
  customType,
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

import type { ChatCitation } from "@/types/chat";

const tsVector = customType<{ data: string }>({ dataType: () => "tsvector" });

export const documentStatus = pgEnum("document_status", [
  "pending",
  "processing",
  "ready",
  "failed",
]);
export const messageRole = pgEnum("message_role", ["user", "assistant"]);
export const feedbackRating = pgEnum("feedback_rating", ["up", "down"]);
export const indexJobStatus = pgEnum("index_job_status", ["pending", "processing", "completed", "failed", "cancelled"]);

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
    searchVector: tsVector("search_vector").generatedAlwaysAs(
      (): SQL => sql`to_tsvector('simple', coalesce(${documentChunks.section}, '') || ' ' || ${documentChunks.content})`,
    ),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("document_chunks_document_index_unique").on(table.documentId, table.chunkIndex),
    index("document_chunks_document_id_idx").on(table.documentId),
    index("document_chunks_search_vector_idx").using("gin", table.searchVector),
    check("document_chunks_chunk_index_nonnegative", sql`${table.chunkIndex} >= 0`),
    check("document_chunks_token_count_nonnegative", sql`${table.tokenCount} >= 0`),
    check("document_chunks_page_number_positive", sql`${table.pageNumber} IS NULL OR ${table.pageNumber} > 0`),
  ],
);

export const indexJobs = pgTable(
  "index_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    status: indexJobStatus("status").notNull().default("pending"),
    progress: integer("progress").notNull().default(0),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    idempotencyKey: text("idempotency_key").notNull(),
    errorMessage: text("error_message"),
    availableAt: timestamp("available_at", { withTimezone: true }).notNull().defaultNow(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    lockedBy: text("locked_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("index_jobs_idempotency_key_unique").on(table.idempotencyKey),
    index("index_jobs_claim_idx").on(table.status, table.availableAt, table.createdAt),
    index("index_jobs_document_id_idx").on(table.documentId),
    check("index_jobs_progress_range", sql`${table.progress} >= 0 AND ${table.progress} <= 100`),
    check("index_jobs_attempts_nonnegative", sql`${table.attempts} >= 0`),
    check("index_jobs_max_attempts_positive", sql`${table.maxAttempts} > 0`),
  ],
);

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("conversations_updated_at_idx").on(table.updatedAt)],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: messageRole("role").notNull(),
    content: text("content").notNull(),
    citations: jsonb("citations").$type<ChatCitation[]>().notNull().default([]),
    model: text("model"),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    latencyMs: integer("latency_ms"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("messages_conversation_id_idx").on(table.conversationId),
    check("messages_input_tokens_nonnegative", sql`${table.inputTokens} IS NULL OR ${table.inputTokens} >= 0`),
    check("messages_output_tokens_nonnegative", sql`${table.outputTokens} IS NULL OR ${table.outputTokens} >= 0`),
    check("messages_latency_ms_nonnegative", sql`${table.latencyMs} IS NULL OR ${table.latencyMs} >= 0`),
  ],
);

export const feedback = pgTable(
  "feedback",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messageId: uuid("message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    rating: feedbackRating("rating").notNull(),
    comment: text("comment"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("feedback_message_id_unique").on(table.messageId)],
);

export type Document = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;
export type DocumentChunk = typeof documentChunks.$inferSelect;
export type NewDocumentChunk = typeof documentChunks.$inferInsert;
export type IndexJob = typeof indexJobs.$inferSelect;
export type NewIndexJob = typeof indexJobs.$inferInsert;
export type Conversation = typeof conversations.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;
export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
export type Feedback = typeof feedback.$inferSelect;
export type NewFeedback = typeof feedback.$inferInsert;
